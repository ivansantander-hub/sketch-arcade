// Opens everything the way a player would: keyboard, controller and touch.
import { spawn } from 'node:child_process';
import { beat, open } from './browser.mjs';
const { page, ready, errors, close } = await open({ width: 1100, height: 720 });
let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : JSON.stringify(detail)}`);
};
const app = (p, get) => p.evaluate(`(() => { const app = window.arcade; return ${get}; })()`);
const wait = (p, ms) => p.waitForTimeout(ms);
const tap = async (p, button) => {
  await p.evaluate((b) => window.testPad.press(b, 1), button);
  await beat(p);
  await p.evaluate((b) => window.testPad.press(b, 0), button);
  await beat(p);
};
const PLACE = {
  'toy-racers': 'app.session.entries[0].racer.side',
  'paper-plane': 'app.session.yaw',
  'ink-koi': 'app.session.side',
  'starry-flock': 'app.session.x',
  'chalk-golf': 'app.session.angle',
  'pop-monster': 'app.session.x',
  'rainbow-dragon': 'app.session.yaw',
  'freeze-party': 'app.session.x',
  'shark-swim': 'app.session.x',
  'glow-shapes': 'app.session.x',
  'cape-rescue': 'app.session.x',
  'sleeping-giant': 'app.session.x',
  'dino-nest': 'app.session.x',
  'moon-bounce': 'app.session.x',
  'treasure-parrot': 'app.session.x',
  'snow-roll': 'app.session.x',
};
const ORIGINALS = [
  'toy-racers',
  'paper-plane',
  'ink-koi',
  'starry-flock',
  'chalk-golf',
  'blueprint-tower',
  'pop-monster',
  'rainbow-dragon',
];
const PARTY = [
  'lava-leap',
  'freeze-party',
  'flamingo-lagoon',
  'shark-swim',
  'glow-shapes',
  'tiger-spotter',
  'color-echo',
  'animal-train',
  'cape-rescue',
  'robot-dance',
  'sleeping-giant',
  'jump-rope',
  'dino-nest',
  'moon-bounce',
  'ninja-walls',
  'treasure-parrot',
  'snow-roll',
  'hungry-beasts',
  'shape-frog',
  'minute-mansion',
];

/** Writes down everything that the hand of a party game does from now on. */
const watchHand = (p) =>
  p.evaluate(() => {
    const { session } = window.arcade;
    const step = session.step.bind(session);
    window.seen = new Set();
    session.step = (dt) => {
      const { x, y, press, flick } = session.hand;
      if (press) window.seen.add('press');
      if (flick) window.seen.add(flick);
      if (Math.abs(x) > 0.5) window.seen.add(x > 0 ? 'x+' : 'x-');
      if (Math.abs(y) > 0.5) window.seen.add(y > 0 ? 'y+' : 'y-');
      step(dt);
    };
  });
const handSaw = (p) => p.evaluate(() => [...window.seen].sort().join(' '));
const EVERYTHING = 'down left press right up x+ x- y+ y-';

const catalogue = async () => {
  const p = await page('');
  await p.waitForSelector('.sheet');
  await p.waitForLoadState('networkidle');
  await p.$$eval('.sheet img', (all) => all.forEach((img) => (img.loading = 'eager')));
  await p
    .waitForFunction(() => [...document.images].every((img) => img.naturalWidth > 0), null, { timeout: 8000 })
    .catch(() => {});
  const covers = await p.$$eval('.sheet img', (all) => all.filter((img) => img.naturalWidth > 0).length);
  check('catalogue: 28 games with a cover', covers === 28, covers);
  check('catalogue: Spanish from the browser', (await p.textContent('.sheet h3')) === 'El piso es lava');
  await p.click('.language');
  check('catalogue: changes to English', (await p.textContent('.sheet h3')) === 'The Floor Is Lava');
  await p.click('.language');
  for (const place of [0, 1]) {
    await p.keyboard.press('ArrowRight');
    await p
      .waitForFunction((i) => document.activeElement === document.querySelectorAll('.sheet')[i], place, {
        timeout: 4000,
      })
      .catch(() => {});
  }
  await p.keyboard.press('Enter');
  await ready(p);
  check('catalogue: arrows and Enter open a game', (await app(p, 'app.game.id')) === 'freeze-party');
  await p.keyboard.press('Escape');
  await wait(p, 200);
  check('Escape goes back to the catalogue', (await app(p, 'app.state')) === 'catalogue');
  const rows = new Set();
  for (let i = 0; i < 14; i++) {
    await p.keyboard.press('ArrowDown');
    await wait(p, 60);
    rows.add(await p.evaluate(() => document.activeElement.getAttribute('href')));
  }
  check('catalogue: down goes from one section to the other', rows.has('#/toy-racers') && rows.size >= 9, [...rows]);
  await p.close();
};

const controls = async (game) => {
  // Toy Racers opens its career; with a level it is a single race. e2e/career.mjs plays the career
  const p = await page(`#/${game}${game === 'toy-racers' ? '/1' : ''}`);
  await ready(p);
  await p.evaluate(() => window.testPad.plug());
  await beat(p);
  check(
    `${game}: the menu explains the controller`,
    (await p.textContent('.help')).includes('Start'),
    await p.textContent('.help'),
  );
  await tap(p, 0);
  check(`${game}: A starts`, (await app(p, 'app.state')) === 'playing');
  if (game === 'treasure-parrot')
    check(`${game}: the A that starts does not dig`, (await app(p, 'app.session.digging')) <= 0);
  if (game === 'toy-racers') {
    await wait(p, 3300);
    await p.evaluate(() => window.testPad.press(7, 1));
    await wait(p, 900);
    check(`${game}: RT accelerates`, (await app(p, 'app.session.entries[0].racer.speed')) > 10);
  }
  if (PLACE[game]) {
    const before = await app(p, PLACE[game]);
    await p.evaluate(() => window.testPad.axis(0, 1));
    await wait(p, 420);
    await beat(p);
    await p.evaluate(() => window.testPad.axis(0, 0));
    check(`${game}: the stick moves`, Math.abs((await app(p, PLACE[game])) - before) > 0.15, before);
  }
  const party = PARTY.includes(game);
  if (party) {
    await app(p, 'app.restart()');
    await wait(p, 200);
    await watchHand(p);
    for (const [axis, value] of [
      [0, -1],
      [0, 1],
      [1, -1],
      [1, 1],
    ]) {
      await p.evaluate(([a, v]) => window.testPad.axis(a, v), [axis, value]);
      await beat(p);
      await p.evaluate((a) => window.testPad.axis(a, 0), axis);
      await beat(p);
    }
    await tap(p, 0);
    check(`${game}: the controller does everything`, (await handSaw(p)) === EVERYTHING, await handSaw(p));
    await app(p, 'app.restart()');
  }
  if (game === 'chalk-golf') {
    await wait(p, 200);
    await p.evaluate(() => window.testPad.press(0, 1));
    await wait(p, 500);
    await p.evaluate(() => window.testPad.press(0, 0));
    await wait(p, 200);
    check(`${game}: holding and letting go shoots`, (await app(p, 'app.session.strokes')) === 1);
  }
  if (game === 'blueprint-tower') {
    await tap(p, 0);
    check(`${game}: A drops the floor`, await app(p, 'app.session.level > 1 || app.session.lost > 0'));
  }
  if (await app(p, "app.state === 'playing'")) {
    await tap(p, 9);
    check(`${game}: Start pauses`, (await app(p, 'app.state')) === 'paused');
    const clock = await app(p, 'JSON.stringify(app.session.hud())');
    await wait(p, 300);
    check(`${game}: nothing moves in the pause`, (await app(p, 'JSON.stringify(app.session.hud())')) === clock);
    await p.keyboard.press('Escape');
    await wait(p, 100);
    check(`${game}: Escape continues`, (await app(p, 'app.state')) === 'playing');
  }
  // the same with the keyboard
  await app(p, 'app.restart()');
  if (game === 'toy-racers') {
    await app(p, 'app.session.countdown = 0');
    await p.keyboard.down('ArrowUp');
    await wait(p, 900);
  }
  if (PLACE[game]) {
    const before = await app(p, PLACE[game]);
    await p.keyboard.down('ArrowLeft');
    await wait(p, 420);
    await beat(p);
    await p.keyboard.up('ArrowLeft');
    check(`${game}: the arrows move`, Math.abs((await app(p, PLACE[game])) - before) > 0.15, before);
  }
  if (party) {
    await app(p, 'app.restart()');
    await watchHand(p);
    for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']) {
      await p.keyboard.down(key);
      await beat(p);
      await p.keyboard.up(key);
      await beat(p);
    }
    check(`${game}: the keyboard does everything`, (await handSaw(p)) === EVERYTHING, await handSaw(p));
  }
  // unplugging the controller in use pauses the game
  await app(p, 'app.restart()');
  await tap(p, 4);
  await p.evaluate(() => window.testPad.unplug());
  await beat(p);
  check(`${game}: losing the controller pauses`, (await app(p, 'app.state')) === 'paused');
  await p.close();
};

const touch = async () => {
  const p = await page('#/rainbow-dragon');
  await ready(p);
  await p.click('button.main');
  const finger = (type, x) =>
    p.evaluate(
      ([t, cx]) => {
        const target = t === 'pointerdown' ? document.querySelector('#game > canvas') : window;
        target.dispatchEvent(
          new PointerEvent(t, { pointerId: 5, pointerType: 'touch', clientX: cx, clientY: 400, bubbles: true }),
        );
      },
      [type, x],
    );
  const before = await app(p, 'app.session.yaw');
  await finger('pointerdown', 500);
  await finger('pointermove', 570);
  await wait(p, 400);
  check('touch: dragging turns', (await app(p, 'app.session.yaw')) < before - 0.4);
  await finger('pointerup', 570);
  await p.close();
  const q = await page('#/shape-frog');
  await ready(q);
  await q.click('button.main');
  await watchHand(q);
  const swipe = (type, x) =>
    q.evaluate(
      ([t, cx]) => {
        const target = t === 'pointerdown' ? document.querySelector('#game > canvas') : window;
        target.dispatchEvent(
          new PointerEvent(t, { pointerId: 6, pointerType: 'touch', clientX: cx, clientY: 400, bubbles: true }),
        );
      },
      [type, x],
    );
  for (const x of [600, 400]) {
    await swipe('pointerdown', 500);
    await wait(q, 60);
    await swipe('pointermove', x);
    await wait(q, 120);
    await swipe('pointerup', x);
    await wait(q, 120);
  }
  const saw = await handSaw(q);
  check('touch: swiping chooses a side', saw.includes('left') && saw.includes('right'), saw);
  await q.close();
};

const fullscreen = async () => {
  const p = await page('#/lava-leap');
  await ready(p);
  const full = (on) =>
    p
      .waitForFunction((want) => Boolean(document.fullscreenElement) === want, on, { timeout: 4000 })
      .then(() => true)
      .catch(() => false);
  await p.click('button.main');
  await p.keyboard.press('KeyF');
  check('full screen: F fills the screen', await full(true));
  await wait(p, 500);
  check('full screen: the game goes on', (await app(p, 'app.state')) === 'playing');
  const fits = 'document.querySelector("#game > canvas").getBoundingClientRect().width === innerWidth';
  check('full screen: the drawing fills it', await app(p, fits));
  await p.keyboard.press('KeyF');
  check('full screen: F leaves it', await full(false));
  await wait(p, 200);
  check('full screen: leaving pauses', (await app(p, 'app.state')) === 'paused');
  await p.click('#fullscreen');
  check('full screen: the button works', await full(true));
  await p.keyboard.press('Space');
  await wait(p, 200);
  check('full screen: Space still belongs to the game', (await app(p, 'app.state')) === 'playing');
  await p.click('#fullscreen');
  await full(false);
  await p.close();
};

const drawings = async () => {
  const p = await page('#/toy-racers/3');
  await ready(p);
  const seen = [];
  for (let i = 0; i < 28; i++) {
    const before = await app(p, 'app.style');
    await p.keyboard.press('KeyC');
    await p.waitForFunction((old) => window.arcade.style !== old, before, { timeout: 5000 }).catch(() => {});
    await wait(p, 60);
    seen.push(await app(p, 'app.style'));
  }
  check('C goes through the 28 drawings', new Set(seen).size === 28, seen);
  const q = await page('#/ink-koi');
  await ready(q);
  await app(q, '(app.start(), app.session.autopilot = true, app.session.d = 1880)');
  const end = await q
    .waitForFunction(() => window.arcade.state === 'over' && window.arcade.session.result, null, { timeout: 9000 })
    .then((h) => h.jsonValue())
    .catch(() => null);
  check('ink-koi: the koi becomes a dragon', end?.won, end);
};

// the parts run at the same time: node e2e/smoke.mjs [part of 5]
const jobs = [catalogue, touch, drawings, fullscreen, ...[...ORIGINALS, ...PARTY].map((g) => () => controls(g))];
const PARTS = 5;
const part = process.argv[2];
if (!part) {
  await close();
  const codes = await Promise.all(
    Array.from(
      { length: PARTS },
      (_, i) =>
        new Promise((done) => {
          spawn(process.execPath, [process.argv[1], String(i + 1)], { stdio: 'inherit' }).on('exit', done);
        }),
    ),
  );
  process.exit(codes.some(Boolean) ? 1 : 0);
}
for (const [i, job] of jobs.entries()) if (i % PARTS === Number(part) - 1) await job();
check('no errors in the console', errors.length === 0, errors.slice(0, 4));
await close();
process.exitCode = failed ? 1 : 0;
