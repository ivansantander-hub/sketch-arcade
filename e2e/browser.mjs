import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

export const OUT = new URL('./out/', import.meta.url).pathname;

/** Waits until the game has read its controls a few times, however slow the computer is. */
export async function beat(p) {
  const from = await p.evaluate(() => window.arcade.input.frame);
  await p.waitForFunction((f) => window.arcade.input.frame > f + 3, from, { timeout: 20000 });
}

/** Serves the built site and opens it in the Chrome that is already installed. */
export async function open({ width = 1280, height = 800 } = {}) {
  mkdirSync(OUT, { recursive: true });
  const server = await preview({ preview: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
  const url = server.resolvedUrls.local[0];
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--mute-audio'] });
  const context = await browser.newContext({ viewport: { width, height }, locale: 'es-CO' });
  // a controller that the tests can press; real ones are ignored
  await context.addInitScript(() => {
    let pad = null;
    navigator.getGamepads = () => [pad];
    window.testPad = {
      plug(id = 'Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)') {
        pad = {
          id,
          index: 0,
          connected: true,
          axes: [0, 0, 0, 0],
          buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
        };
      },
      unplug: () => (pad = null),
      axis: (i, value) => (pad.axes[i] = value),
      press: (i, value = 1) => (pad.buttons[i] = { pressed: value > 0, value }),
    };
  });
  const errors = [];
  const page = async (hash = '') => {
    const p = await context.newPage();
    p.on('pageerror', (e) => errors.push(`${hash} ${e.message}`));
    p.on(
      'console',
      (m) =>
        ['error', 'warning'].includes(m.type()) &&
        !/GPU stall|ReadPixels|error from the audio device/.test(m.text()) &&
        errors.push(`${hash} ${m.text().slice(0, 600)}`),
    );
    await p.goto(url + hash);
    return p;
  };
  const ready = (p) => p.waitForFunction(() => window.arcade?.state === 'ready', null, { timeout: 20000 });
  return { page, ready, errors, close: async () => (await browser.close(), server.httpServer.close()) };
}
