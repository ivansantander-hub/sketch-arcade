// Pictures of a game for the eye: node e2e/look.mjs <game> <level> <seconds,seconds…> [style]
import { open, OUT } from './browser.mjs';
const [game, level = '1', times = '1', style] = process.argv.slice(2);
const { page, ready, errors, close } = await open();
const p = await page(`#/${game}/${level}`);
await ready(p);
await p.waitForTimeout(600);
await p.screenshot({ path: `${OUT}${game}-${level}-menu.png` });
await p.evaluate((s) => {
  if (s) window.arcade.setStyle(s);
  window.arcade.start();
}, style);
let at = 0;
for (const time of times.split(',').map(Number)) {
  await p.waitForTimeout((time - at) * 1000);
  at = time;
  if (at > 0.2) await p.evaluate(() => (window.arcade.session.autopilot = true));
  await p.screenshot({ path: `${OUT}${game}-${level}-${String(time).padStart(3, '0')}.png` });
  console.log(
    time,
    JSON.stringify(
      await p.evaluate(() => ({
        state: window.arcade.state,
        hud: window.arcade.session.hud(),
        fps: Math.round(window.arcade.stage.fps),
        facts: window.arcade.session.facts?.(),
      })),
    ).slice(0, 500),
  );
}
console.log(errors.slice(0, 5).join('\n') || 'no errors');
await close();
