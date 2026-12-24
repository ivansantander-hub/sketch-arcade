// One sheet with several games, each after some seconds of autopilot: node e2e/gallery.mjs <game,game…|style:game> <seconds> [level] [name]
import { writeFileSync } from 'node:fs';
import { open, OUT } from './browser.mjs';
const [list, time = '6', level = '1', name = 'gallery'] = process.argv.slice(2);
const { page, ready, errors, close } = await open({ width: 900, height: 562 });
const shots = [];
for (const entry of list.split(',')) {
  const [game, style] = entry.split(':');
  const p = await page(`#/${game}/${level}`);
  const ok = await ready(p).then(
    () => true,
    () => false,
  );
  if (!ok) {
    console.log(game, 'did not open');
    continue;
  }
  await p.evaluate(
    ([seconds, look]) => {
      const app = window.arcade;
      if (look) app.setStyle(look);
      app.start();
      app.session.autopilot = true;
      for (let i = 0; i < seconds * 60 && !app.session.result; i++) app.session.update(1 / 60);
    },
    [Number(time), style],
  );
  await p.waitForTimeout(700);
  shots.push(`data:image/jpeg;base64,${(await p.screenshot({ type: 'jpeg', quality: 85 })).toString('base64')}`);
  console.log(
    entry,
    await p.evaluate(() => [Math.round(window.arcade.stage.fps), ...window.arcade.session.hud()].join(' | ')),
  );
  await p.close();
}
const p = await page('');
await p.setViewportSize({ width: 1640, height: Math.ceil(shots.length / 2) * 512 });
await p.setContent(
  `<style>body{margin:0;display:grid;grid-template-columns:1fr 1fr;gap:4px}img{width:100%;display:block}</style>${shots.map((s) => `<img src="${s}">`).join('')}`,
);
writeFileSync(`${OUT}${name}.jpg`, await p.screenshot({ type: 'jpeg', quality: 85 }));
console.log([...new Set(errors)].slice(0, 8).join('\n') || 'no errors');
await close();
