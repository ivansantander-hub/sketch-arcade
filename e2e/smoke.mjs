// Opens everything the way a player would: keyboard, controller and touch.
import { open } from './browser.mjs';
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
  await wait(p, 90);
  await p.evaluate((b) => window.testPad.press(b, 0), button);
  await wait(p, 90);
};
const PLACE = {
  'toy-racers': 'app.session.entries[0].racer.side',
  'paper-plane': 'app.session.yaw',
  'ink-koi': 'app.session.side',
  'starry-flock': 'app.session.x',
  'chalk-golf': 'app.session.angle',
  'pop-monster': 'app.session.x',
  'rainbow-dragon': 'app.session.yaw',
};

const catalogue = async () => {
  const p = await page('');
  await p.waitForSelector('.sheet');
  await p.waitForLoadState('networkidle');
  const covers = await p.$$eval('.sheet img', (all) => all.filter((img) => img.naturalWidth > 0).length);
  check('catalogue: 8 games with a cover', covers === 8, covers);
  check('catalogue: Spanish from the browser', (await p.textContent('.sheet h2')) === 'Carritos');
  await p.click('.language');
  check('catalogue: changes to English', (await p.textContent('.sheet h2')) === 'Toy Racers');
  await p.click('.language');
  await p.keyboard.press('ArrowRight');
  await wait(p, 80);
  await p.keyboard.press('ArrowRight');
  await wait(p, 80);
  await p.keyboard.press('Enter');
  await ready(p);
  check('catalogue: arrows and Enter open a game', (await app(p, 'app.game.id')) === 'paper-plane');
  await p.keyboard.press('Escape');
  await wait(p, 200);
  check('Escape goes back to the catalogue', (await app(p, 'app.state')) === 'catalogue');
  await p.close();
};

const controls = async (game) => {
  const p = await page(`#/${game}`);
  await ready(p);
  await p.evaluate(() => window.testPad.plug());
  await wait(p, 120);
  check(
    `${game}: the menu explains the controller`,
    (await p.textContent('.help')).includes('Start'),
    await p.textContent('.help'),
  );
  await tap(p, 0);
  check(`${game}: A starts`, (await app(p, 'app.state')) === 'playing');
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
    await p.evaluate(() => window.testPad.axis(0, 0));
    check(`${game}: the stick moves`, Math.abs((await app(p, PLACE[game])) - before) > 0.15, before);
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
    await p.keyboard.up('ArrowLeft');
    check(`${game}: the arrows move`, Math.abs((await app(p, PLACE[game])) - before) > 0.15, before);
  }
  // unplugging the controller in use pauses the game
  await app(p, 'app.restart()');
  await tap(p, 4);
  await p.evaluate(() => window.testPad.unplug());
  await wait(p, 120);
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
};

const drawings = async () => {
  const p = await page('#/toy-racers/3');
  await ready(p);
  const seen = [];
  for (let i = 0; i < 8; i++) {
    await p.keyboard.press('KeyC');
    await wait(p, 220);
    seen.push(await app(p, 'app.style'));
  }
  check('C goes through the 8 drawings', new Set(seen).size === 8, seen);
  const q = await page('#/ink-koi');
  await ready(q);
  await app(q, '(app.start(), app.session.autopilot = true, app.session.d = 1880)');
  const end = await q
    .waitForFunction(() => window.arcade.state === 'over' && window.arcade.session.result, null, { timeout: 9000 })
    .then((h) => h.jsonValue())
    .catch(() => null);
  check('ink-koi: the koi becomes a dragon', end?.won, end);
};

const only = process.argv[2];
const jobs = [
  catalogue,
  touch,
  drawings,
  ...[
    'toy-racers',
    'paper-plane',
    'ink-koi',
    'starry-flock',
    'chalk-golf',
    'blueprint-tower',
    'pop-monster',
    'rainbow-dragon',
  ].map((g) => () => controls(g)),
];
for (const [i, job] of jobs.entries()) if (!only || only === String(i)) await job();
check('no errors in the console', errors.length === 0, errors.slice(0, 4));
await close();
process.exitCode = failed ? 1 : 0;
