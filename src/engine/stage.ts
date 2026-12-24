import {
  Color,
  DepthTexture,
  DoubleSide,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshNormalMaterial,
  NearestFilter,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Camera,
  Scene,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';
import { Paint } from './paint';
import { styles, type StyleId } from './styles';
import { COMMON, MAIN } from './styles/common';

const NEAR = 0.5;
const FAR = 900;

export interface Sky {
  top: number;
  low: number;
  cloud: number;
  /** Distance at which things melt into the sky. */
  haze?: number;
}

/** Renders a scene and draws it by hand with the chosen style. */
export class Stage {
  readonly camera = new PerspectiveCamera(62, 1, NEAR, FAR);
  readonly renderer: WebGLRenderer;
  paint = new Paint(400);
  fps = 0;
  private readonly normals = new MeshNormalMaterial({ side: DoubleSide });
  private readonly picture: WebGLRenderTarget;
  private readonly directions: WebGLRenderTarget;
  private readonly sheet = new Scene();
  private readonly flat = new Camera();
  private readonly quad: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly materials = new Map<StyleId, ShaderMaterial>();
  private readonly uniforms;
  private scale = Math.min(globalThis.devicePixelRatio || 1, 1.5);
  private frames = 0;
  private elapsed = 0;

  constructor(parent: HTMLElement) {
    this.renderer = new WebGLRenderer({ powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false; // the light never moves: shadows are worked out once per place
    parent.prepend(this.renderer.domElement);
    const options = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter };
    const depthTexture = new DepthTexture(4, 4, UnsignedIntType);
    depthTexture.minFilter = depthTexture.magFilter = NearestFilter;
    this.picture = new WebGLRenderTarget(4, 4, { ...options, depthTexture });
    this.directions = new WebGLRenderTarget(4, 4, options);
    this.uniforms = {
      tColor: { value: this.picture.texture },
      tDepth: { value: depthTexture },
      tNormal: { value: this.directions.texture },
      tPaint: { value: this.paint.texture },
      res: { value: new Vector2() },
      inverseViewProjection: { value: new Matrix4() },
      view: { value: this.camera.matrixWorldInverse },
      eye: { value: this.camera.position },
      skyTop: { value: new Color() },
      skyLow: { value: new Color() },
      cloud: { value: new Color() },
      time: { value: 0 },
      all: { value: 0 },
      skyPaint: { value: 0 },
      wide: { value: 400 },
      reveal: { value: 1 },
      near: { value: NEAR },
      far: { value: FAR },
      haze: { value: 420 },
      seed: { value: 0 },
    };
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.material('pencil'));
    this.quad.frustumCulled = false;
    this.sheet.add(this.quad);
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  private material(id: StyleId) {
    let material = this.materials.get(id);
    if (!material) {
      material = new ShaderMaterial({
        uniforms: this.uniforms,
        depthTest: false,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: COMMON + styles[id].glsl + MAIN,
      });
      this.materials.set(id, material);
    }
    return material;
  }

  set style(id: StyleId) {
    this.quad.material = this.material(id);
  }

  /** Prepares the sheet for a new place. Without `reveal` everything has its colour from the start. */
  begin({ width, sky, reveal, seed = 0 }: { width: number; sky: Sky; reveal: boolean; seed?: number }) {
    this.paint.dispose();
    this.paint = new Paint(width);
    const u = this.uniforms;
    u.tPaint.value = this.paint.texture;
    u.wide.value = width;
    u.reveal.value = reveal ? 1 : 0;
    u.seed.value = seed;
    u.haze.value = sky.haze ?? 420;
    // the shader works with colours as they are seen, so no conversion here
    u.skyTop.value.setHex(sky.top, '');
    u.skyLow.value.setHex(sky.low, '');
    u.cloud.value.setHex(sky.cloud, '');
    this.setColor(0, 0);
    this.camera.up.set(0, 1, 0);
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** @param all Colour everywhere, 0 to 1. @param sky Share of the sky that has colour. */
  setColor(all: number, sky: number) {
    this.uniforms.all.value = all;
    this.uniforms.skyPaint.value = sky;
  }

  private resize() {
    this.renderer.setPixelRatio(this.scale);
    this.renderer.setSize(innerWidth, innerHeight, false);
    const width = Math.max(1, Math.floor(innerWidth * this.scale));
    const height = Math.max(1, Math.floor(innerHeight * this.scale));
    this.picture.setSize(width, height);
    this.directions.setSize(width, height);
    this.uniforms.res.value.set(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  render(scene: Scene, now: number) {
    const { renderer, camera, uniforms } = this;
    uniforms.time.value = now;
    camera.updateMatrixWorld();
    uniforms.inverseViewProjection.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    renderer.setRenderTarget(this.picture);
    renderer.render(scene, camera);
    scene.overrideMaterial = this.normals;
    renderer.setRenderTarget(this.directions);
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    renderer.setRenderTarget(null);
    renderer.render(this.sheet, this.flat);
  }

  /** Call it in every frame in which something with a shadow has moved. */
  castShadows() {
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Moves the picture to the right by a share of its width, to make room for a menu. */
  shift(share: number) {
    const { width, height } = this.picture;
    if (share) this.camera.setViewOffset(width, height, -width * share, 0, width, height);
    else if (this.camera.view?.enabled) this.camera.clearViewOffset();
  }

  /** Slow computers get fewer dots instead of fewer frames. */
  measure(dt: number) {
    if (dt > 0.3) return;
    this.elapsed += dt;
    this.frames++;
    if (this.elapsed < 2) return;
    this.fps = this.frames / this.elapsed;
    this.frames = this.elapsed = 0;
    if (this.fps < 42 && this.scale > 0.7) {
      this.scale = Math.max(0.7, this.scale * 0.8);
      this.resize();
    }
  }
}
