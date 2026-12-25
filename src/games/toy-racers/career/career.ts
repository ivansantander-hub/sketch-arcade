import { h } from '../../../dom';
import { moveFocus } from '../../../engine/focus';
import type { Context, Story, StoryHost } from '../../../engine/game';
import { Groove, SCALES } from '../../../engine/groove';
import { currentLanguage, integer, read, seconds, t, write, type Text } from '../../../engine/i18n';
import { PAD } from '../../../engine/input';
import { clamp, random } from '../../../engine/math';
import { STOCK } from '../driving';
import { cars, circuits } from '../names';
import { Race, type Setup } from '../race';
import { drawPortrait } from './cast';
import { BOSS_STARS, EVENTS, modeNames, modeRules } from './events';
import { CARS, massOf, MAX_UPGRADE, PAINTS, PARTS, STARTERS, tuneOf, type Part } from './garage';
import {
  buyCar,
  chapterStars,
  chaptersWon,
  finishEvent,
  isComplete,
  isOpen,
  newProgress,
  nextEvent,
  offer,
  openCircuits,
  parse,
  type Progress,
  repaint,
  type Reward,
  serialize,
  upgrade,
  upgradePrice,
} from './progress';
import { rivalsOf, vacuumOf } from './rules';
import { Showroom } from './showroom';
import { chapters, type Line, people, prologue, tips, type Who } from './story';
import { StudioLogo } from './studio';

const SAVE = 'sketch-arcade:toy-racers:career';

const words = {
  skip: { en: 'Skip', es: 'Saltar' },
  presents: { en: 'presents', es: 'presenta' },
  loading: { en: 'Loading', es: 'Cargando' },
  subtitle: { en: 'The List', es: 'La Lista' },
  start: { en: 'Press Enter or A', es: 'Pulsa Enter o A' },
  touch: { en: 'Touch to start', es: 'Toca para empezar' },
  resume: { en: 'Continue', es: 'Continuar' },
  begin: { en: 'New game', es: 'Partida nueva' },
  sure: {
    en: 'There is a saved game. A new one erases its cars, coins and stars.',
    es: 'Hay una partida guardada. Una nueva borra sus carros, monedas y estrellas.',
  },
  erase: { en: 'Erase it and start', es: 'Borrarla y empezar' },
  back: { en: 'Back', es: 'Volver' },
  sound: { en: 'Sound', es: 'Sonido' },
  on: { en: 'on', es: 'sí' },
  off: { en: 'off', es: 'no' },
  fullscreen: { en: 'Full screen', es: 'Pantalla completa' },
  language: { en: 'Español', es: 'English' },
  exit: { en: 'All games', es: 'Todos los juegos' },
  choose: { en: 'Choose your first car', es: 'Escoge tu primer carro' },
  take: { en: 'This one', es: 'Este es' },
  locked: { en: 'Locked', es: 'Bloqueado' },
  goal: { en: 'Goal: open every track', es: 'Meta: desbloquear todas las pistas' },
  done: { en: 'Every track is open', es: 'Todas las pistas desbloqueadas' },
  race: { en: 'Race', es: 'Correr' },
  garage: { en: 'Garage', es: 'Garaje' },
  menu: { en: 'Main menu', es: 'Menú principal' },
  drive: { en: 'Drive it', es: 'Usarlo' },
  driving: { en: 'Your car', es: 'Tu carro' },
  buy: { en: 'Buy', es: 'Comprar' },
  paint: { en: 'Paint', es: 'Pintura' },
  max: { en: 'Max', es: 'Máx.' },
  again: { en: 'Try again', es: 'Otra vez' },
  next: { en: 'Go on', es: 'Seguir' },
  won: { en: 'You won!', es: '¡Ganaste!' },
  lost: { en: 'Not this time', es: 'Esta vez no' },
  passed: { en: 'Passed!', es: '¡Pasaste!' },
  time: { en: 'Time', es: 'Tiempo' },
  place: { en: 'Place', es: 'Puesto' },
  weight: { en: 'Weight', es: 'Peso' },
  damage: { en: 'Damage', es: 'Daños' },
  fixed: { en: 'Windy is fixing it', es: 'Cuerda lo está arreglando' },
  points: { en: 'Points', es: 'Puntos' },
  coins: { en: 'Coins', es: 'Monedas' },
  opened: { en: 'New track', es: 'Pista nueva' },
  newCar: { en: 'This car is yours now', es: 'Este carro ahora es tuyo' },
  complete: { en: 'The List is yours', es: 'La Lista es tuya' },
  end: {
    en: 'You opened the 25 tracks and got your Comet 24 back. There are still stars to win and cars to collect.',
    es: 'Desbloqueaste las 25 pistas y recuperaste tu Cometa 24. Todavía quedan estrellas por ganar y carros por reunir.',
  },
} satisfies Record<string, Text>;

const partNames: Record<Part, Text> = {
  speed: { en: 'Engine', es: 'Motor' },
  push: { en: 'Acceleration', es: 'Aceleración' },
  grip: { en: 'Tyres', es: 'Llantas' },
  nitro: { en: 'Nitro', es: 'Nitro' },
};

const starText = (stars: number) => '★'.repeat(stars) + '☆'.repeat(3 - stars);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const bossCar = (chapter: number) =>
  CARS.findIndex(({ origin }) => origin.kind === 'boss' && origin.chapter === chapter);

/** The whole game: studio, title, story, garage and the way up the List. */
export class Career implements Story {
  progress: Progress | undefined = parse(read(SAVE));
  /** Name of the screen, for the tests. */
  screen = '';
  brief: Text | undefined;
  private render: () => void = () => {};
  private back: (() => void) | undefined;
  private sideways: ((step: number) => void) | undefined;
  private everyFrame: ((dt: number) => void) | undefined;
  private showroom: Showroom | undefined;
  private race: Race | undefined;
  private event = 0;
  private viewed = 0;
  private closed = false;
  private readonly groove: Groove;

  constructor(
    private readonly context: Context,
    private readonly host: StoryHost,
    private readonly drawLevel: (canvas: CanvasRenderingContext2D, level: number) => void,
  ) {
    this.groove = new Groove(context.sound, {
      tempo: 104,
      root: 98,
      scale: SCALES.sly,
      lead: 'triangle',
      seed: 77,
      kick: 'x.....x...x.....',
      snare: '....x.......x...',
    });
  }

  // ---------- what the application calls

  open() {
    this.context.sound.wake();
    void this.showStudio();
  }

  close() {
    this.closed = true;
  }

  refresh() {
    this.render();
  }

  update(dt: number) {
    const { input } = this.context;
    if (this.screen !== 'studio' && this.screen !== 'loading') this.groove.update(dt, false);
    this.everyFrame?.(dt);
    const across =
      (input.hitKey('ArrowRight', 'KeyD') || input.hitButton(PAD.RIGHT) ? 1 : 0) -
      (input.hitKey('ArrowLeft', 'KeyA') || input.hitButton(PAD.LEFT) ? 1 : 0);
    const down =
      (input.hitKey('ArrowDown', 'KeyS') || input.hitButton(PAD.DOWN) ? 1 : 0) -
      (input.hitKey('ArrowUp', 'KeyW') || input.hitButton(PAD.UP) ? 1 : 0);
    const shoulder = (input.hitButton(PAD.RB) ? 1 : 0) - (input.hitButton(PAD.LB) ? 1 : 0);
    const active = document.activeElement;
    const inside = active instanceof HTMLButtonElement && this.host.panel.contains(active) ? active : undefined;
    if (shoulder && this.sideways) this.sideways(shoulder);
    else if (across && this.sideways && inside?.dataset.sideways) this.sideways(across);
    else if (across || down) {
      moveFocus(this.host.panel, across, across ? 0 : down);
      this.context.sound.tone(520, 0.05, 0.04, 'square');
    } else if (input.hitButton(PAD.A, PAD.START) || (!inside && input.hitKey('Enter', 'Space')))
      (inside ?? this.host.panel.querySelector<HTMLButtonElement>('[data-first]'))?.click();
    else if (input.hitButton(PAD.B) || input.hitKey('Escape')) this.back?.();
  }

  // ---------- building screens

  private show(name: string, render: () => HTMLElement, back?: () => void, sideways?: (step: number) => void) {
    this.screen = name;
    this.back = back;
    this.sideways = sideways;
    this.everyFrame = undefined;
    this.host.shift = 0;
    let first = true;
    this.render = () => {
      const { panel } = this.host;
      const { activeElement } = document;
      const kept = !first && activeElement instanceof HTMLElement ? activeElement.dataset.key : undefined;
      const scroll = panel.scrollTop;
      panel.replaceChildren(render());
      const button =
        (kept && panel.querySelector<HTMLButtonElement>(`[data-key="${kept}"]:not(:disabled)`)) ||
        panel.querySelector<HTMLButtonElement>('[data-first]') ||
        panel.querySelector('button');
      button?.focus({ preventScroll: true });
      if (!first) panel.scrollTop = scroll;
      first = false;
    };
    this.render();
  }

  /** `key` keeps the focus when the screen is drawn again. */
  private button(key: string, text: string, onclick: () => void, className = 'plain', first = false) {
    const press = () => {
      this.context.sound.wake();
      onclick();
    };
    const button = h('button', { className, onclick: press, type: 'button' }, text);
    button.dataset.key = key;
    if (first) button.dataset.first = 'yes';
    return button;
  }

  private canvas(size: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
    const canvas = h('canvas', { width: size, height });
    const c = canvas.getContext('2d');
    if (c) draw(c);
    return canvas;
  }
  private portrait(who: Who, size: number, beaten = false) {
    return this.canvas(size, size, (c) => drawPortrait(c, who, size, beaten));
  }
  private outline(circuit: number, hidden = false) {
    return this.canvas(120, 90, (c) => {
      c.strokeStyle = c.fillStyle = this.host.ink();
      c.globalAlpha = hidden ? 0.25 : 1;
      this.drawLevel(c, circuit);
    });
  }

  private save() {
    if (this.progress) write(SAVE, serialize(this.progress));
  }

  private exhibit(car: number, paint = 0, hidden = false) {
    if (!this.showroom) {
      this.showroom = new Showroom(this.context);
      this.race = undefined;
      this.host.show(this.showroom);
    }
    this.showroom.show(car, paint, hidden);
  }

  // ---------- studio, loading and title

  private async showStudio() {
    await document.fonts.load('700 40px "Cabin Sketch"').catch(() => []);
    if (this.closed) return;
    const logo = new StudioLogo(this.context.sound);
    const leave = () => void this.loadGame();
    this.show(
      'studio',
      () => {
        const skip = this.button('skip', t(words.skip), leave, 'skip', true);
        const word = h('p', { className: 'presents' }, t(words.presents));
        return h('div', { className: 'full dark' }, logo.canvas, word, skip);
      },
      leave,
    );
    this.everyFrame = (dt) => {
      logo.update(dt);
      if (logo.finished) leave();
    };
  }

  /** Draws the loading screen, lets the browser show it and then does the work. */
  private async load(title: string, about: string | undefined, circuit: number | undefined, work: () => void) {
    const tip = tips[Math.floor(Math.random() * tips.length)];
    this.show('loading', () => {
      const car = h('span', { className: 'runner' }, this.canvas(120, 56, drawRunner));
      return h(
        'div',
        { className: 'full loading' },
        circuit !== undefined && this.outline(circuit),
        h('h1', {}, title),
        about !== undefined && h('p', {}, about),
        h('div', { className: 'track' }, car),
        h('p', { className: 'quiet-text' }, `${t(words.loading)}…`),
        h('p', { className: 'tip' }, t(tip)),
      );
    });
    const { screen } = this;
    const from = performance.now();
    await wait(120); // two frames, so that it is on the screen before the heavy part
    if (this.closed) return false;
    work();
    await wait(Math.max(300, 2100 - (performance.now() - from)));
    return !this.closed && this.screen === screen;
  }

  private async loadGame() {
    if (this.screen === 'loading') return;
    const ready = await this.load(this.title(), t(words.subtitle), undefined, () => {
      // behind the title there is a real race on one of the open tracks
      const open = this.progress ? openCircuits(this.progress) : 1;
      const circuit = [0, 11, 19, 24][Math.floor(Math.random() * 4)];
      this.startRace({
        circuit: circuit < open ? circuit : 0,
        car: 7,
        tune: STOCK,
        mode: 'race',
        rivals: [0, 9, 13, 24, 15].map((car, i) => ({ car, pace: 48 - i * 0.7, hold: 116 })),
        intro: false,
        music: false,
      });
    });
    if (ready) this.showTitle();
  }

  private title = () => (currentLanguage() === 'es' ? 'Carritos' : 'Toy Racers');

  private startRace(setup: Setup) {
    this.showroom = undefined;
    this.race = new Race(this.context, setup);
    this.host.show(this.race);
  }

  private showTitle() {
    this.show('title', () => {
      const text = this.context.input.device === 'touch' ? words.touch : words.start;
      return h(
        'div',
        { className: 'full title' },
        this.logo(),
        this.button('start', t(text), () => this.showMain(), 'press', true),
      );
    });
  }

  private logo() {
    return h('header', { className: 'logo' }, h('h1', {}, this.title()), h('p', {}, t(words.subtitle)));
  }

  private showMain() {
    if (!this.race) return void this.loadGame();
    const { sound } = this.context;
    this.show(
      'main',
      () =>
        h(
          'div',
          { className: 'full title' },
          this.logo(),
          h(
            'nav',
            {},
            this.progress && this.button('resume', t(words.resume), () => this.showList(), 'main', true),
            this.button(
              'begin',
              t(words.begin),
              () => (this.progress ? this.confirmNew() : this.startStory()),
              this.progress ? 'plain' : 'main',
              !this.progress,
            ),
            this.button('sound', `${t(words.sound)}: ${t(sound.muted ? words.off : words.on)}`, () => {
              sound.muted = !sound.muted;
              this.render();
            }),
            document.fullscreenEnabled &&
              this.button('fullscreen', t(words.fullscreen), () => this.host.toggleFullscreen()),
            this.button('language', t(words.language), () => this.host.switchLanguage()),
            this.button('exit', t(words.exit), () => this.host.exit()),
          ),
        ),
      () => this.host.exit(),
    );
  }

  private confirmNew() {
    this.show(
      'confirm',
      () =>
        h(
          'div',
          { className: 'full title' },
          h(
            'div',
            { className: 'card' },
            h('h1', {}, t(words.begin)),
            h('p', {}, t(words.sure)),
            h(
              'div',
              { className: 'actions' },
              this.button('back', t(words.back), () => this.showMain(), 'main', true),
              this.button('erase', t(words.erase), () => this.startStory()),
            ),
          ),
        ),
      () => this.showMain(),
    );
  }

  // ---------- story

  private startStory() {
    this.exhibit(7);
    this.talk(prologue, () => this.showStarter());
  }

  private talk(lines: readonly Line[], then: () => void) {
    let at = 0;
    let letters = 0;
    let output: HTMLElement | undefined;
    const text = () => t(lines[at].text);
    const next = () => {
      if (letters < text().length) {
        letters = text().length;
        if (output) output.textContent = text();
        return;
      }
      if (++at >= lines.length) return then();
      letters = 0;
      this.render();
    };
    this.show(
      'talk',
      () => {
        const { who } = lines[Math.min(at, lines.length - 1)];
        output = h('p', {}, text().slice(0, letters));
        const bubble = h(
          'div',
          { className: 'talk' },
          this.portrait(who, 440),
          h(
            'div',
            { className: 'words' },
            h('h2', {}, t(people[who].name), h('small', {}, t(people[who].role))),
            output,
            h(
              'div',
              { className: 'actions' },
              this.button('next', t(words.next), next, 'main', true),
              lines.length > 1 && this.button('skip', t(words.skip), then, 'quiet'),
            ),
          ),
        );
        return h('div', { className: 'full low' }, bubble);
      },
      then,
    );
    this.everyFrame = (dt) => {
      const whole = text();
      if (letters >= whole.length) return;
      const before = Math.floor(letters);
      letters = Math.min(whole.length, letters + dt * 48);
      if (output) output.textContent = whole.slice(0, Math.floor(letters));
      // everybody has a voice: a few notes of their own
      if (Math.floor(before / 4) !== Math.floor(letters / 4))
        this.context.sound.tone(voices[lines[at].who] * (1 + (before % 5) * 0.06), 0.06, 0.05, 'square');
    };
  }

  /** Runs a conversation only the first time. */
  private once(key: string, lines: readonly Line[], then: () => void) {
    if (!this.progress || this.progress.seen.has(key)) return then();
    this.progress.seen.add(key);
    this.save();
    this.talk(lines, then);
  }

  // ---------- garage

  private bars(car: number) {
    const owned = this.progress?.cars.get(car);
    return h(
      'div',
      { className: 'bars' },
      ...PARTS.flatMap((part) => {
        const base = CARS[car].stats[part];
        const extra = (owned?.upgrades[part] ?? 0) * 1.3;
        const bar = h('i', {});
        bar.style.setProperty('--base', String(base / 14));
        bar.style.setProperty('--all', String(Math.min(1, (base + extra) / 14)));
        return [h('span', {}, t(partNames[part])), bar];
      }),
      h('span', {}, t(words.weight)),
      this.weightBar(car),
    );
  }

  private weightBar(car: number) {
    const bar = h('i', {});
    bar.style.setProperty('--base', String(massOf(car) / 1.9));
    return bar;
  }

  /** The first car: three to choose from, and the silhouettes of all the ones to come. */
  private showStarter() {
    const order = [...STARTERS, ...CARS.map((_, i) => i).filter((i) => !STARTERS.includes(i))];
    let at = 0;
    const step = (by: number) => {
      at = (at + by + order.length) % order.length;
      this.render();
    };
    this.show(
      'starter',
      () => {
        const car = order[at];
        const free = STARTERS.includes(car);
        this.exhibit(car, 0, !free);
        const take = this.button(
          'take',
          t(free ? words.take : words.locked),
          () => {
            if (!free) return this.context.sound.tone(140, 0.2, 0.1, 'square');
            this.progress = newProgress(car);
            this.save();
            this.context.sound.chord([262, 330, 392, 523], 0.08);
            this.showList();
          },
          free ? 'main' : 'plain',
          true,
        );
        take.dataset.sideways = 'yes';
        return h(
          'div',
          { className: 'full side' },
          h(
            'div',
            { className: 'card' },
            h('h2', {}, t(words.choose)),
            this.carousel(free ? t(cars[car]) : '???', step),
            h(
              'div',
              { className: 'dots' },
              ...order.map((id, i) =>
                h('i', { className: `${STARTERS.includes(id) ? 'free' : ''} ${i === at ? 'here' : ''}` }),
              ),
            ),
            free ? this.bars(car) : h('p', { className: 'why' }, this.reason(car)),
            h('div', { className: 'actions' }, take),
          ),
        );
      },
      () => this.showMain(),
      step,
    );
    this.host.shift = 0.2;
  }

  private carousel(name: string, step: (by: number) => void) {
    const left = this.button('left', '‹', () => step(-1));
    const right = this.button('right', '›', () => step(1));
    left.ariaLabel = '←';
    right.ariaLabel = '→';
    return h('div', { className: 'choice' }, left, h('h1', {}, name), right);
  }

  /** How to get a car that is locked. */
  private reason(car: number) {
    const { origin } = CARS[car];
    const es = currentLanguage() === 'es';
    if (origin.kind === 'boss') {
      const boss = t(people[chapters[origin.chapter].boss].name);
      return es ? `Gánaselo a ${boss} en un duelo.` : `Win it from ${boss} in a duel.`;
    }
    const chapter = origin.kind === 'shop' ? origin.chapter : 0;
    if (!chapter) return es ? 'Se compra con las monedas de las carreras.' : 'Bought with coins from the races.';
    const boss = t(people[chapters[chapter - 1].boss].name);
    return es ? `Llega a la tienda cuando venzas a ${boss}.` : `Reaches the shop when you beat ${boss}.`;
  }

  private showGarage() {
    const { progress } = this;
    if (!progress) return;
    this.viewed = progress.car;
    const { sound } = this.context;
    const deal = (ok: boolean) => {
      if (ok) sound.chord([523, 659, 988], 0.06);
      else sound.tone(140, 0.2, 0.1, 'square');
      this.save();
      this.render();
    };
    const step = (by: number) => {
      this.viewed = (this.viewed + by + CARS.length) % CARS.length;
      this.render();
    };
    this.show(
      'garage',
      () => {
        const car = this.viewed;
        const owned = progress.cars.get(car);
        const terms = offer(progress, car);
        const price = 'price' in terms ? terms.price : undefined;
        const hidden = !owned && price === undefined;
        this.exhibit(car, owned ? PAINTS[owned.paint] : 0, hidden);
        const isDriven = progress.car === car;
        const main = owned
          ? this.button(
              'use',
              t(isDriven ? words.driving : words.drive),
              () => {
                progress.car = car;
                deal(true);
              },
              isDriven ? 'plain' : 'main',
              true,
            )
          : this.button(
              'use',
              price === undefined ? t(words.locked) : `${t(words.buy)} · ${coin(price)}`,
              () => deal(buyCar(progress, car)),
              price !== undefined && price <= progress.coins ? 'main' : 'plain',
              true,
            );
        main.dataset.sideways = 'yes';
        return h(
          'div',
          { className: 'full side' },
          h(
            'div',
            { className: 'card' },
            h(
              'div',
              { className: 'top' },
              h('h2', {}, `${t(words.garage)} ${progress.cars.size}/${CARS.length}`),
              h('b', { className: 'coins' }, coin(progress.coins)),
            ),
            this.carousel(hidden ? '???' : t(cars[car]), step),
            hidden ? h('p', { className: 'why' }, this.reason(car)) : this.bars(car),
            h('div', { className: 'actions' }, main),
            owned &&
              h(
                'div',
                { className: 'parts' },
                ...PARTS.map((part) => {
                  const level = owned.upgrades[part];
                  const cost = upgradePrice(level);
                  const button = this.button(part, '', () => deal(upgrade(progress, car, part)), 'part');
                  button.append(
                    h('span', {}, t(partNames[part])),
                    h('small', {}, '●'.repeat(level) + '○'.repeat(MAX_UPGRADE - level)),
                    h('b', {}, cost === undefined ? t(words.max) : coin(cost)),
                  );
                  button.classList.toggle('far', cost !== undefined && cost > progress.coins);
                  return button;
                }),
              ),
            owned &&
              h(
                'div',
                { className: 'paints' },
                ...PAINTS.map((paint, i) => {
                  const button = this.button(`paint${i}`, i ? '' : '↺', () => deal(repaint(progress, car, i)), 'paint');
                  if (i) button.style.background = `#${paint.toString(16).padStart(6, '0')}`;
                  button.ariaLabel = `${t(words.paint)} ${i}`;
                  button.ariaPressed = String(owned.paint === i);
                  return button;
                }),
                h('small', {}, `${t(words.paint)}: ${coin(100)}`),
              ),
            h(
              'div',
              { className: 'actions' },
              this.button('back', t(words.back), () => this.showList()),
            ),
          ),
        );
      },
      () => this.showList(),
      step,
    );
    this.host.shift = 0.2;
  }

  // ---------- the List

  private showList(chapter?: number) {
    const { progress } = this;
    if (!progress) return;
    const next = nextEvent(progress);
    const at = chapter ?? EVENTS[next].chapter;
    const reached = Math.min(chapters.length - 1, chaptersWon(progress));
    const { boss, title, opening } = chapters[at];
    if (at <= reached && !progress.seen.has(`opening${at}`)) {
      this.exhibit(bossCar(at), 0, false);
      return this.once(`opening${at}`, opening, () => this.showList(at));
    }
    this.exhibit(progress.car, PAINTS[progress.cars.get(progress.car)?.paint ?? 0]);
    const step = (by: number) => this.showList(clamp(at + by, 0, reached));
    this.show(
      'list',
      () => {
        const open = openCircuits(progress);
        const stars = chapterStars(progress, at);
        const bar = h('i', {});
        bar.style.setProperty('--all', String(open / EVENTS.length));
        const events = EVENTS.flatMap((event, i) => (event.chapter === at ? [{ ...event, i }] : []));
        const first = events.some(({ i }) => i === next) ? next : events[0].i;
        return h(
          'div',
          { className: 'full board' },
          h(
            'div',
            { className: 'top' },
            h('div', { className: 'goal' }, h('b', {}, t(isComplete(progress) ? words.done : words.goal)), bar),
            h('b', {}, `${open}/${EVENTS.length}`),
            h('b', { className: 'coins' }, coin(progress.coins)),
          ),
          h(
            'div',
            { className: 'bosses' },
            ...chapters.map((other, i) => {
              const tab = this.button(`boss${i}`, '', () => this.showList(i), 'boss');
              tab.disabled = i > reached;
              tab.ariaPressed = String(i === at);
              const known = i <= reached;
              tab.append(
                this.portrait(other.boss, 220, progress.stars[i * 5 + 4] > 0),
                h('b', {}, known ? t(people[other.boss].name) : '???'),
                h('small', {}, t(people[other.boss].role)),
              );
              return tab;
            }),
          ),
          h('h1', {}, t(title)),
          h(
            'div',
            { className: 'events' },
            ...events.map(({ i, mode, circuit }) => {
              const unlocked = isOpen(progress, i);
              const card = this.button(`event${i}`, '', () => this.enter(i), 'event', i === first);
              card.disabled = !unlocked;
              card.classList.toggle('duel', mode === 'duel');
              card.append(
                mode === 'duel' ? this.portrait(boss, 220) : this.outline(circuit, !unlocked),
                h('b', {}, t(circuits[circuit])),
                h('span', {}, t(modeNames[mode])),
                h(
                  'small',
                  {},
                  unlocked
                    ? starText(progress.stars[i])
                    : mode === 'duel'
                      ? `★ ${Math.min(stars, BOSS_STARS)}/${BOSS_STARS}`
                      : t(words.locked),
                ),
              );
              return card;
            }),
          ),
          h(
            'div',
            { className: 'actions' },
            this.button('race', t(words.race), () => this.enter(next), 'main'),
            this.button('garage', t(words.garage), () => this.showGarage()),
            this.button('menu', t(words.menu), () => this.leaveToMain()),
          ),
        );
      },
      () => this.leaveToMain(),
      step,
    );
  }

  private leaveToMain() {
    this.race = undefined;
    void this.loadGame();
  }

  // ---------- racing

  private enter(event: number) {
    const { progress } = this;
    if (!progress || !isOpen(progress, event)) return;
    const { chapter, mode } = EVENTS[event];
    if (mode !== 'duel') return void this.loadRace(event);
    this.exhibit(bossCar(chapter));
    this.once(`challenge${chapter}`, chapters[chapter].challenge, () => void this.loadRace(event));
  }

  private async loadRace(event: number) {
    const { progress } = this;
    const owned = progress?.cars.get(progress.car);
    if (!progress || !owned) return;
    this.event = event;
    const { circuit, mode, chapter } = EVENTS[event];
    this.brief = modeRules[mode];
    const rnd = random(event * 101 + 7);
    const pick = (count: number) => Math.floor(rnd() * count);
    const name = `${t(circuits[circuit])} · ${t(modeNames[mode])}`;
    const ready = await this.load(name, t(modeRules[mode]), circuit, () =>
      this.startRace({
        circuit,
        car: progress.car,
        paint: PAINTS[owned.paint],
        tune: tuneOf(CARS[progress.car].stats, owned.upgrades),
        mode,
        rivals: mode === 'chase' ? [vacuumOf(event)] : rivalsOf(event, progress.car, pick),
        intro: true,
        event,
        music: true,
        magnet: mode === 'duel' && chapters[chapter].boss === 'magnet',
      }),
    );
    if (ready && this.race) this.host.play(this.race);
  }

  /** The application calls it when the race ends. */
  finished() {
    const { progress, race } = this;
    if (!progress || !race?.outcome) return;
    const { stars } = race.outcome;
    const complete = isComplete(progress);
    const reward = finishEvent(progress, this.event, stars);
    this.save();
    this.groove.reset();
    this.showResult(reward, stars, !complete && isComplete(progress));
  }

  abandoned() {
    this.showList(EVENTS[this.event].chapter);
  }

  private showResult(reward: Reward, stars: number, complete: boolean) {
    const outcome = this.race?.outcome;
    if (!outcome) return;
    const { mode, circuit, chapter } = EVENTS[this.event];
    const { place, time, points } = outcome;
    const caught = mode === 'chase' && stars === 0;
    const fact =
      mode === 'drift'
        ? `${t(words.points)}: ${integer(points)}`
        : mode === 'clock' || mode === 'chase'
          ? `${t(words.time)}: ${seconds(time)}`
          : `${t(words.place)}: ${place}`;
    const next = () => this.afterResult(reward, stars, complete);
    this.show(
      'result',
      () =>
        h(
          'div',
          { className: 'full side' },
          h(
            'div',
            { className: 'card' },
            h('h2', {}, `${t(circuits[circuit])} · ${t(modeNames[mode])}`),
            h('h1', {}, t(stars === 3 ? words.won : stars ? words.passed : words.lost)),
            h('p', { className: 'stars' }, starText(stars)),
            !caught && h('p', { className: 'score' }, fact),
            outcome.damage >= 0.01 &&
              h('p', {}, `${t(words.damage)}: ${integer(outcome.damage * 100)} % · ${t(words.fixed)}`),
            reward.coins > 0 && h('p', {}, `${t(words.coins)}: +${integer(reward.coins)}`),
            reward.opened !== undefined &&
              h(
                'div',
                { className: 'opened' },
                this.outline(EVENTS[reward.opened].circuit),
                h('p', {}, `${t(words.opened)}: `, h('b', {}, t(circuits[EVENTS[reward.opened].circuit]))),
              ),
            h(
              'div',
              { className: 'actions' },
              this.button('next', t(words.next), next, stars ? 'main' : 'plain', stars > 0),
              this.button(
                'again',
                t(words.again),
                () => void this.loadRace(this.event),
                stars ? 'plain' : 'main',
                stars === 0,
              ),
              mode === 'duel' && stars === 0 && h('p', {}, `«${t(chapters[chapter].mockery.text)}»`),
            ),
          ),
        ),
      next,
    );
    this.host.shift = 0.2;
  }

  private afterResult(reward: Reward, stars: number, complete: boolean) {
    const { chapter, mode } = EVENTS[this.event];
    if (mode !== 'duel' || stars === 0 || reward.car === undefined) return this.showList();
    const car = reward.car;
    this.exhibit(car);
    this.once(`defeat${chapter}`, chapters[chapter].defeat, () => this.showPrize(car, complete));
  }

  private showPrize(car: number, complete: boolean) {
    const { progress } = this;
    if (!progress) return;
    this.exhibit(car);
    this.context.sound.chord([392, 523, 659, 784, 1046], 0.1);
    const go = () => (complete ? this.showEnding() : this.showList());
    this.show(
      'prize',
      () =>
        h(
          'div',
          { className: 'full side' },
          h(
            'div',
            { className: 'card' },
            h('h2', {}, t(words.newCar)),
            h('h1', {}, t(cars[car])),
            this.bars(car),
            h(
              'div',
              { className: 'actions' },
              this.button(
                'use',
                t(words.drive),
                () => {
                  progress.car = car;
                  this.save();
                  go();
                },
                'main',
                true,
              ),
              this.button('next', t(words.next), go),
            ),
          ),
        ),
      go,
    );
    this.host.shift = 0.2;
  }

  private showEnding() {
    this.exhibit(7);
    this.show(
      'ending',
      () =>
        h(
          'div',
          { className: 'full side' },
          h(
            'div',
            { className: 'card' },
            h('h1', {}, t(words.complete)),
            h('p', { className: 'stars' }, '★★★'),
            h('p', {}, t(words.end)),
            h(
              'div',
              { className: 'crew' },
              ...chapters.map((chapter) => this.portrait(chapter.boss, 160)),
              this.portrait('wind', 160),
            ),
            h('p', {}, h('b', {}, 'Modo 7')),
            h(
              'div',
              { className: 'actions' },
              this.button('next', t(words.next), () => this.showList(), 'main', true),
            ),
          ),
        ),
      () => this.showList(),
    );
    this.host.shift = 0.2;
  }
}

const voices: Record<Who, number> = { wind: 520, spark: 640, bubbles: 430, sergeant: 210, shade: 165, magnet: 120 };
const coin = (amount: number) => `◉ ${integer(amount)}`;

/** The little car of the loading bar, seen from the side. */
function drawRunner(c: CanvasRenderingContext2D) {
  c.lineWidth = 4;
  c.lineJoin = 'round';
  c.strokeStyle = '#2b2a2c';
  c.fillStyle = '#d2431f';
  c.beginPath();
  c.moveTo(6, 40);
  c.lineTo(8, 26);
  c.lineTo(34, 22);
  c.lineTo(48, 8);
  c.lineTo(76, 8);
  c.lineTo(92, 22);
  c.lineTo(112, 28);
  c.lineTo(114, 40);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = '#bfe8f5';
  c.fillRect(48, 13, 28, 10);
  for (const x of [30, 90]) {
    c.fillStyle = '#2b2a2c';
    c.beginPath();
    c.arc(x, 42, 11, 0, 7);
    c.fill();
    c.fillStyle = '#f3eee2';
    c.beginPath();
    c.arc(x, 42, 4, 0, 7);
    c.fill();
  }
}
