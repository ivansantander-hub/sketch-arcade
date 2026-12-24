// Takes the pictures of the catalogue from the games themselves: node e2e/covers.mjs [game]
import { open } from './browser.mjs';
const COVERS = new URL('../public/covers/', import.meta.url).pathname;
// game, level, seconds of play, style is always the game's own
const shots = [
  ['toy-racers', 12, 19.3],
  ['paper-plane', 1, 33],
  ['ink-koi', 1, 7.4],
  ['starry-flock', 2, 17],
  ['chalk-golf', 5, 1.2],
  ['blueprint-tower', 1, 44],
  ['pop-monster', 1, 15],
  ['rainbow-dragon', 1, 17],
].filter(([game]) => !process.argv[2] || process.argv[2] === game);
const { page, ready, errors, close } = await open({ width: 1200, height: 750 });
for (const [game, level, seconds] of shots) {
  const p = await page(`#/${game}/${game === 'chalk-golf' ? 1 : level}`);
  await ready(p);
  await p.addStyleTag({ content: '#menu,#map,#hud,#message{display:none!important}' });
  await p.evaluate(
    ([time, hole, golf]) => {
      const app = window.arcade;
      app.start();
      const { session } = app;
      session.autopilot = true;
      if (golf) {
        session.index = hole - 1;
        session.open();
        session.autopilot = false;
        session.phase = 'load';
        session.power = 0.8;
      }
      for (let i = 0; i < time * 60; i++) {
        session.update(1 / 60);
        app.stage.paint.update(1 / 60);
        if (golf) Object.assign(session, { phase: 'load', power: 0.8, load: 0.8 });
      }
      session.update = () => {}; // freezes the moment
    },
    [seconds, level, game === 'chalk-golf'],
  );
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${COVERS}${game}.jpg`, type: 'jpeg', quality: 84 });
  await p.close();
}
console.log(errors.join('\n') || 'covers ready');
await close();
