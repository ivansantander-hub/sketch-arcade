// One picture with all the cars, to check their shapes.
import { open, OUT } from './browser.mjs';
const { page, ready, errors, close } = await open({ width: 1100, height: 700 });
const p = await page('#/toy-racers/1');
await ready(p);
await p.addStyleTag({ content: '#menu,#map,#hud{display:none!important}' });
for (let i = 0; i < 25; i++) {
  await p.evaluate((n) => {
    const app = window.arcade;
    app.choice = n - 1;
    app.choose(1);
    app.session.clock = 9.2; // three quarters from the front
    app.stage.setColor(1, 1);
  }, i);
  await p.waitForTimeout(260);
  await p.screenshot({
    path: `${OUT}car-${String(i).padStart(2, '0')}.png`,
    clip: { x: 550, y: 200, width: 550, height: 420 },
  });
}
console.log(errors.join('\n') || 'no errors');
await close();
