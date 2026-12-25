import type { GameInfo, GameModule, Session, Story, StoryHost } from './engine/game';
import { currentLanguage, integer, read, seconds, setLanguage, t, write, type Text } from './engine/i18n';
import { Input, PAD } from './engine/input';
import { dispose } from './engine/kit';
import { Sound } from './engine/sound';
import { Stage } from './engine/stage';
import { styleIds, styles, type StyleId } from './engine/styles';
import { games, originals, party } from './games';
import { find, h } from './dom';

const words = {
  intro: {
    en: '28 small games, each drawn by hand in a different way. All of them play with keyboard, controller or touch.',
    es: '28 juegos pequeños, cada uno dibujado a mano de una manera distinta. Todos se juegan con teclado, control o dedo.',
  },
  party: { en: 'Up from the chair!', es: '¡Arriba de esa silla!' },
  originals: { en: 'The first eight', es: 'Los primeros ocho' },
  hint: {
    en: 'Arrows and Enter, or d-pad and A',
    es: 'Flechas y Enter, o cruceta y A',
  },
  play: { en: 'Play', es: 'Jugar' },
  again: { en: 'Play again', es: 'Otra vez' },
  next: { en: 'Next', es: 'Siguiente' },
  leave: { en: 'Leave the race', es: 'Dejar la carrera' },
  resume: { en: 'Continue', es: 'Seguir' },
  restart: { en: 'Start over', es: 'Empezar de nuevo' },
  paused: { en: 'Paused', es: 'En pausa' },
  back: { en: 'All games', es: 'Todos los juegos' },
  drawing: { en: 'Drawn in', es: 'Dibujado en' },
  best: { en: 'Best', es: 'Mejor marca' },
  record: { en: 'New best!', es: '¡Nueva mejor marca!' },
  loading: { en: 'Sharpening the pencils…', es: 'Sacando punta…' },
  strokes: { en: 'strokes', es: 'golpes' },
  pause: { en: 'Pause', es: 'Pausa' },
  fullscreen: { en: 'Full screen', es: 'Pantalla completa' },
  change: { en: 'Change the drawing', es: 'Cambiar el dibujo' },
  other: { en: 'Español', es: 'English' },
  failed: {
    en: 'This browser could not start 3D graphics (WebGL 2).',
    es: 'Este navegador no pudo iniciar los gráficos 3D (WebGL 2).',
  },
} satisfies Record<string, Text>;

const PLAYSTATION: Record<string, string> = {
  A: '✕',
  B: '○',
  X: '□',
  Y: '△',
  LB: 'L1',
  RB: 'R1',
  LT: 'L2',
  RT: 'R2',
  START: 'Options',
  BACK: 'Create',
};

const XBOX: Record<string, string> = { START: 'Start', BACK: 'View' };

type State = 'catalogue' | 'loading' | 'ready' | 'playing' | 'paused' | 'over' | 'story';

/** The catalogue, the menus and the loop that runs whichever game is open. */
export class App {
  state: State = 'catalogue';
  session: Session | undefined;
  stage: Stage | undefined;
  game: GameInfo | undefined;
  style: StyleId = 'pencil';
  level = 0;
  choice = 0;
  readonly input: Input;
  readonly sound = new Sound();
  story: Story | undefined;
  private storyShift = 0;
  private module: GameModule | undefined;
  private last = 0;
  private hudText = '';
  private messageText = '';
  private readonly catalogue = find('#catalogue', HTMLElement);
  private readonly screen = find('#game', HTMLElement);
  private readonly hud = find('#hud', HTMLElement);
  private readonly menu = find('#menu', HTMLElement);
  private readonly message = find('#message', HTMLElement);
  private readonly map = find('#map', HTMLCanvasElement);
  private readonly gauge = find('#gauge', HTMLCanvasElement);
  private readonly fullscreen = find('#fullscreen', HTMLButtonElement);

  constructor() {
    this.input = new Input(this.screen);
    this.input.onDevice = () => {
      if (this.state === 'story') this.story?.refresh();
      else if (this.state !== 'playing' && this.state !== 'catalogue') this.showMenu();
    };
    // a key that is held down does not run through several screens
    this.menu.addEventListener('keydown', (e) => {
      if (e.repeat && /^(Enter|Space)$/.test(e.code)) e.preventDefault();
    });
    addEventListener('hashchange', () => void this.route());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
    });
    addEventListener('blur', () => this.pause());
    // iPhones have no full screen for pages
    this.fullscreen.hidden = !document.fullscreenEnabled;
    this.fullscreen.onclick = () => {
      this.fullscreen.blur(); // so that Space and Enter go back to the game
      this.toggleFullscreen();
    };
    addEventListener('keydown', (e) => {
      if (e.code === 'KeyF' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) this.toggleFullscreen();
    });
    // the browser keeps the Escape that leaves full screen, so the game stops here
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement) this.pause();
    });
  }

  open() {
    void this.route();
    requestAnimationFrame(this.frame);
  }

  private toggleFullscreen() {
    if (!document.fullscreenEnabled) return;
    const change = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    change.catch(() => {}); // the browser may refuse; the page stays as it was
  }

  // ---------- pages

  private async route() {
    const [, id = '', level] = location.hash.split('/');
    const game = games.find((g) => g.id === id);
    document.documentElement.lang = currentLanguage();
    this.fullscreen.ariaLabel = this.fullscreen.title = `${t(words.fullscreen)} (F)`;
    if (!game) {
      this.close();
      return this.showCatalogue();
    }
    const wanted = Math.min(game.levels.length, Math.max(1, Number.parseInt(level ?? '1') || 1)) - 1;
    const same = this.game === game && this.session && this.state !== 'catalogue';
    if (same && (this.story ? level === undefined : wanted === this.level)) return;
    this.close();
    this.level = wanted;
    this.choice = Math.min(Number(read(`sketch-arcade:${game.id}:choice`)) || 0, (game.choices?.names.length ?? 1) - 1);
    if (this.game !== game) this.style = game.style;
    this.game = game;
    this.state = 'loading';
    this.catalogue.hidden = true;
    this.screen.hidden = false;
    document.title = `${t(game.title)} · Sketch Arcade`;
    this.dress();
    this.menu.replaceChildren(h('div', { className: 'card' }, h('p', {}, t(words.loading))));
    this.hud.replaceChildren();
    this.hudText = '';
    try {
      this.stage ??= new Stage(this.screen);
    } catch {
      this.menu.replaceChildren(h('div', { className: 'card' }, h('p', {}, t(words.failed)), this.backLink()));
      return;
    }
    const module = await game.load();
    if (this.game !== game) return; // the player already went somewhere else
    this.module = module;
    if (level === undefined && module.story) this.openStory(module.story);
    else this.build();
  }

  /** The game brings its own screens; the application only runs its races. */
  private openStory(create: NonNullable<GameModule['story']>) {
    if (!this.stage) return;
    const app = this;
    const host: StoryHost = {
      panel: this.menu,
      get shift() {
        return app.storyShift;
      },
      set shift(share: number) {
        app.storyShift = share;
      },
      ink: () => styles[this.style].ink,
      show: (session) => {
        this.useSession(session);
        session.autopilot = session.demo = true;
        session.reset();
      },
      play: (session) => {
        this.useSession(session);
        this.state = 'ready';
        this.start();
      },
      toggleFullscreen: () => this.toggleFullscreen(),
      switchLanguage: () => this.switchLanguage(),
      exit: () => (location.hash = '#/'),
    };
    this.story = create({ stage: this.stage, input: this.input, sound: this.sound }, host);
    this.state = 'story';
    this.menu.classList.add('story');
    this.menu.classList.remove('aside');
    this.map.hidden = this.gauge.hidden = true;
    this.story.open();
  }

  private useSession(session: Session) {
    if (this.session !== session) this.drop();
    this.session = session;
    if (this.stage) this.stage.style = this.style;
  }

  private build() {
    if (!this.module || !this.stage) return;
    this.close();
    this.session = this.module.create({ stage: this.stage, input: this.input, sound: this.sound }, this);
    this.stage.style = this.style;
    this.session.autopilot = this.session.demo = true;
    this.session.reset();
    this.state = 'ready';
    this.showMenu();
  }

  private close() {
    this.story?.close();
    this.story = undefined;
    this.menu.classList.remove('story');
    this.drop();
  }

  private drop() {
    if (this.session) dispose(this.session.scene);
    this.session = undefined;
    this.sound.engine(60, 0);
  }

  private showCatalogue() {
    this.state = 'catalogue';
    this.game = undefined;
    this.screen.hidden = true;
    this.catalogue.hidden = false;
    document.title = 'Sketch Arcade';
    this.catalogue.replaceChildren(
      h(
        'header',
        {},
        h('h1', {}, 'Sketch Arcade'),
        h('p', {}, t(words.intro)),
        h('button', { className: 'language', onclick: () => this.switchLanguage() }, t(words.other)),
      ),
      ...this.section(words.party, party),
      ...this.section(words.originals, originals),
      h('footer', {}, t(words.hint)),
    );
  }

  private section(title: Text, list: readonly GameInfo[]) {
    const sheets = list.map((game) => {
      const card = h(
        'a',
        { className: 'sheet', href: `#/${game.id}` },
        h('img', { src: `./covers/${game.id}.jpg`, alt: '', width: 960, height: 600, loading: 'lazy' }),
        h('h3', {}, t(game.title)),
        h('p', {}, t(game.tagline)),
        h('small', {}, t(styles[game.style].name)),
      );
      this.color(card, game.style);
      return card;
    });
    return [h('h2', {}, t(title)), h('div', { className: 'sheets' }, ...sheets)];
  }

  private switchLanguage() {
    setLanguage(currentLanguage() === 'en' ? 'es' : 'en');
    document.documentElement.lang = currentLanguage();
    this.fullscreen.ariaLabel = this.fullscreen.title = `${t(words.fullscreen)} (F)`;
    if (this.state === 'catalogue') this.showCatalogue();
    else if (this.state === 'story') this.story?.refresh();
    else this.showMenu();
  }

  // ---------- menus

  private color(element: HTMLElement, id: StyleId) {
    const { paper, ink, accent, font } = styles[id];
    element.style.setProperty('--paper', paper);
    element.style.setProperty('--ink', ink);
    element.style.setProperty('--accent', accent);
    element.style.setProperty('--font', font);
  }

  private dress() {
    this.color(this.screen, this.style);
    if (this.stage) this.stage.style = this.style;
  }

  setStyle(id: StyleId) {
    this.style = id;
    this.dress();
    if (this.state === 'story') this.story?.refresh();
    else if (this.state !== 'playing') this.showMenu();
  }

  private nextStyle() {
    this.setStyle(styleIds[(styleIds.indexOf(this.style) + 1) % styleIds.length]);
  }

  private bestKey() {
    return `sketch-arcade:${this.game?.id}:best:${this.level}`;
  }

  private score(value: number) {
    if (this.game?.score === 'time') return seconds(value);
    return this.game?.score === 'strokes' ? `${integer(value)} ${t(words.strokes)}` : integer(value);
  }

  private backLink() {
    return h('a', { className: 'quiet', href: '#/' }, t(words.back));
  }

  private showMenu() {
    const { game, state } = this;
    if (!game || state === 'story' || state === 'loading' || state === 'playing' || state === 'catalogue') return;
    const result = this.session?.result;
    const over = state === 'over' && result;
    const best = Number(read(this.bestKey()));
    const picking = state !== 'paused';
    const more = over && result.won && this.level < game.levels.length - 1;
    const isRecord = over && result.score !== undefined && result.score === best;
    const card = h(
      'div',
      { className: 'card' },
      h('h1', {}, t(over ? result.title : state === 'paused' ? words.paused : game.title)),
      over && result.score !== undefined
        ? h('p', { className: 'score' }, this.score(result.score), isRecord && h('em', {}, ` ${t(words.record)}`))
        : h('p', {}, t(this.story?.brief ?? game.goal)),
      picking && game.levels.length > 1 && this.levelPicker(game),
      picking && game.choices && this.choicePicker(game.choices),
      !over && this.help(game),
      h(
        'div',
        { className: 'actions' },
        more && h('button', { className: 'main', onclick: () => this.go(this.level + 1, true) }, t(words.next)),
        h(
          'button',
          { className: more ? 'plain' : 'main', onclick: () => this.start() },
          t(over ? words.again : state === 'paused' ? words.resume : words.play),
        ),
        state === 'paused' && h('button', { className: 'plain', onclick: () => this.restart() }, t(words.restart)),
        this.story && h('button', { className: 'plain', onclick: () => this.leaveRace() }, t(words.leave)),
      ),
      h(
        'div',
        { className: 'actions small' },
        this.backLink(),
        this.stylePicker(),
        h('button', { className: 'quiet', onclick: () => this.switchLanguage() }, t(words.other)),
        best > 0 && h('span', {}, `${t(words.best)}: ${this.score(best)}`),
      ),
    );
    this.menu.replaceChildren(this.story ? h('div', { className: 'full title' }, card) : card);
  }

  private levelPicker(game: GameInfo) {
    return h(
      'div',
      { className: 'levels' },
      ...game.levels.map((name, i) => {
        const button = h('button', { onclick: () => this.go(i) });
        button.ariaPressed = String(i === this.level);
        if (this.module?.drawLevel) {
          const canvas = h('canvas', { width: 120, height: 90 });
          const context = canvas.getContext('2d');
          if (context) {
            context.strokeStyle = context.fillStyle = styles[this.style].ink;
            this.module.drawLevel(context, i);
          }
          button.append(canvas);
        }
        button.append(h('span', {}, t(name)));
        return button;
      }),
    );
  }

  private choicePicker({ label, names }: NonNullable<GameInfo['choices']>) {
    return h(
      'p',
      { className: 'choice' },
      h('button', { className: 'plain', ariaLabel: '←', onclick: () => this.choose(-1) }, '‹'),
      h('span', {}, `${t(label)}: `, h('b', {}, t(names[this.choice]))),
      h('button', { className: 'plain', ariaLabel: '→', onclick: () => this.choose(1) }, '›'),
    );
  }

  private stylePicker() {
    const select = document.createElement('select');
    select.onchange = () => this.setStyle(styleIds[select.selectedIndex]);
    select.append(...styleIds.map((id) => new Option(t(styles[id].name), id, false, id === this.style)));
    return h('label', {}, `${t(words.drawing)} `, select);
  }

  private help(game: GameInfo) {
    const { device, playstation } = this.input;
    if (device === 'touch') return h('p', { className: 'help' }, t(game.touch));
    const pad = (text: string) =>
      text.replace(/\{(\w+)\}/g, (_, name) => (playstation ? (PLAYSTATION[name] ?? name) : (XBOX[name] ?? name)));
    const stick = currentLanguage() === 'es' ? 'Palanca' : 'Left stick';
    const space = currentLanguage() === 'es' ? 'Espacio' : 'Space';
    const rows = [
      ...game.controls,
      { action: words.pause, keys: 'Esc', pad: '{START}' },
      { action: words.change, keys: 'C', pad: '{BACK}' },
      ...(document.fullscreenEnabled ? [{ action: words.fullscreen, keys: 'F', pad: 'F' }] : []),
    ];
    return h(
      'dl',
      { className: 'help' },
      ...rows.flatMap((row) => [
        h('dt', {}, t(row.action)),
        h('dd', {}, device === 'pad' ? pad(row.pad).replace(/^L$/, stick) : row.keys.replace('Space', space)),
      ]),
    );
  }

  // ---------- playing

  private go(level: number, play = false) {
    if (!this.game) return;
    this.level = level;
    history.replaceState(null, '', `#/${this.game.id}/${level + 1}`);
    this.build();
    if (play) this.start();
  }

  private choose(step: number) {
    const total = this.game?.choices?.names.length;
    if (!total || !this.game) return;
    this.choice = (this.choice + step + total) % total;
    write(`sketch-arcade:${this.game.id}:choice`, String(this.choice));
    this.build();
  }

  start() {
    if (!this.session) return;
    this.sound.wake();
    this.input.forget();
    if (this.state !== 'paused') {
      this.session.autopilot = this.session.demo = false;
      this.session.reset();
    }
    this.state = 'playing';
    this.menu.replaceChildren();
  }

  private restart() {
    this.state = 'ready';
    this.start();
  }

  /** Back to the screens of the story, without a result. */
  private leaveRace() {
    this.state = 'story';
    this.story?.abandoned();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.sound.engine(60, 0);
    this.showMenu();
  }

  private finish() {
    const { game, session } = this;
    if (!game || !session?.result) return;
    if (this.story) {
      this.state = 'story';
      this.sound.engine(60, 0);
      session.autopilot = session.demo = true;
      this.story.finished();
      return;
    }
    const { score } = session.result;
    if (score !== undefined && !session.demo) {
      const best = Number(read(this.bestKey()));
      if (!best || (game.score === 'points' ? score > best : score < best)) write(this.bestKey(), String(score));
    }
    this.state = 'over';
    this.sound.engine(60, 0);
    this.showMenu();
  }

  private readMenuKeys() {
    const { input } = this;
    const active = document.activeElement;
    const onControl =
      active instanceof HTMLButtonElement || active instanceof HTMLSelectElement || active instanceof HTMLAnchorElement;
    const step = (low: string, high: string, padLow: number, padHigh: number) =>
      (input.hitButton(padHigh) || (!onControl && input.hitKey(high)) ? 1 : 0) -
      (input.hitButton(padLow) || (!onControl && input.hitKey(low)) ? 1 : 0);
    if (this.state === 'catalogue') {
      const sheets = [...this.catalogue.querySelectorAll('a')];
      const any = (key: string, button: number) => (input.hitKey(key) || input.hitButton(button) ? 1 : 0);
      const across = any('ArrowRight', PAD.RIGHT) - any('ArrowLeft', PAD.LEFT);
      const down = any('ArrowDown', PAD.DOWN) - any('ArrowUp', PAD.UP);
      const at = sheets.findIndex((sheet) => sheet === active);
      if (at < 0 && (across || down)) sheets[0]?.focus();
      else if (across) sheets[at + across]?.focus();
      else if (down) {
        // the nearest sheet of the next row, also from one section to the other
        const from = sheets[at].getBoundingClientRect();
        const rows = sheets
          .map((sheet) => ({ sheet, box: sheet.getBoundingClientRect() }))
          .filter(({ box }) => (box.top - from.top) * down > 60);
        const far = ({ box }: (typeof rows)[number]) =>
          Math.abs(box.top - from.top) * 10 + Math.abs(box.left - from.left);
        rows.sort((a, b) => far(a) - far(b))[0]?.sheet.focus();
      }
      if (input.hitButton(PAD.A) && at >= 0) sheets[at].click();
      return;
    }
    if (this.state === 'loading' || !this.game) return;
    if (input.hitButton(PAD.BACK) || input.hitKey('KeyC')) return this.nextStyle();
    if (this.state === 'paused') {
      if (
        input.hitButton(PAD.A, PAD.START) ||
        input.hitKey('Escape', 'KeyP') ||
        (!onControl && input.hitKey('Enter', 'Space'))
      )
        this.start();
      else if (input.hitButton(PAD.B)) {
        if (this.story) this.leaveRace();
        else location.hash = '#/';
      }
      return;
    }
    if (input.hitButton(PAD.A, PAD.START) || (!onControl && input.hitKey('Enter', 'Space'))) {
      const more = this.state === 'over' && this.session?.result?.won && this.level < this.game.levels.length - 1;
      return more ? this.go(this.level + 1, true) : this.start();
    }
    if (input.hitButton(PAD.B) || input.hitKey('Escape')) {
      location.hash = '#/';
      return;
    }
    const level = step('ArrowLeft', 'ArrowRight', PAD.LEFT, PAD.RIGHT);
    const total = this.game.levels.length;
    if (level && total > 1) return this.go((this.level + level + total) % total);
    const choice = step('ArrowUp', 'ArrowDown', PAD.UP, PAD.DOWN);
    if (choice) this.choose(choice);
  }

  private readonly frame = (now: number) => {
    requestAnimationFrame(this.frame);
    const dt = (now - this.last) / 1000;
    // after a stall two frames can have the same time; nothing would move, and what was pressed would be lost
    if (dt < 1e-4) return;
    this.last = now;
    const { input, stage } = this;
    input.capture = this.state !== 'catalogue';
    input.poll();
    if (this.state === 'playing') {
      if (input.lost || input.hitButton(PAD.START) || input.hitKey('Escape', 'KeyP')) this.pause();
      else if (input.hitButton(PAD.BACK) || input.hitKey('KeyC')) this.nextStyle();
      if (input.hitKey('KeyM')) this.sound.muted = !this.sound.muted;
    } else if (this.state === 'story') {
      if (input.hitButton(PAD.BACK) || input.hitKey('KeyC')) this.nextStyle();
      if (input.hitKey('KeyM')) this.sound.muted = !this.sound.muted;
      this.story?.update(Math.min(0.07, dt));
    } else this.readMenuKeys();
    const { session } = this;
    if (!session || !stage || this.state === 'catalogue') return;
    if (this.state !== 'paused') {
      for (let left = Math.min(0.07, dt); left > 1e-5; left -= 1 / 60) session.update(Math.min(left, 1 / 60));
      stage.paint.update(Math.min(0.07, dt));
      if (session.result) {
        if (this.state === 'playing') this.finish();
        else if (this.state === 'ready') session.reset();
      }
    }
    const playing = this.state === 'playing' || this.state === 'paused';
    const roomForMenu = !this.story && this.state !== 'playing' && this.state !== 'paused' && innerWidth > 1000;
    stage.shift(roomForMenu ? 0.25 : this.story && !playing && innerWidth > innerHeight * 1.25 ? this.storyShift : 0);
    this.map.hidden = !session.map || this.state === 'story';
    this.gauge.hidden = !session.gauge || !playing;
    this.menu.classList.toggle('aside', roomForMenu);
    stage.render(session.scene, now / 1000);
    stage.measure(dt);
    this.showFacts(session);
  };

  private showFacts(session: Session) {
    const facts = this.state === 'ready' || this.state === 'story' ? [] : session.hud();
    const text = facts.join('|');
    if (text !== this.hudText) {
      this.hudText = text;
      while (this.hud.children.length > facts.length) this.hud.lastChild?.remove();
      while (this.hud.children.length < facts.length) this.hud.append(h('span'));
      facts.forEach((fact, i) => {
        if (this.hud.children[i].textContent !== fact) this.hud.children[i].textContent = fact;
      });
    }
    const message = this.state === 'playing' ? (session.message?.() ?? '') : '';
    if (message !== this.messageText) this.message.textContent = this.messageText = message;
    const canvas = this.map.getContext('2d');
    if (session.map && canvas) {
      canvas.clearRect(0, 0, 340, 292);
      canvas.strokeStyle = canvas.fillStyle = styles[this.style].ink;
      session.map(canvas);
    }
    const dial = this.gauge.getContext('2d');
    if (session.gauge && dial && !this.gauge.hidden) {
      dial.clearRect(0, 0, 380, 230);
      dial.strokeStyle = dial.fillStyle = styles[this.style].ink;
      dial.font = `34px ${styles[this.style].font}`;
      session.gauge(dial, styles[this.style].accent);
    }
  }
}
