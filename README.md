# Sketch Arcade

Eight small 3D browser games, each drawn with a different technique. No downloads, no image or sound files for the
games: shapes, textures, drawings and sounds are all made by code while you play.

**Play: https://ivansantander-hub.github.io/sketch-arcade/**

![Catalogue](docs/catalogue.png)

| Game            | Drawn in      | What you do                                                                             |
| --------------- | ------------- | --------------------------------------------------------------------------------------- |
| Toy Racers      | Pencil        | Race 25 die-cast cars on 25 plastic tracks with loops and jumps, through 12 giant rooms |
| Paper Plane     | Watercolour   | Glide through twelve rings over an island town and give it back its colours             |
| Ink Koi         | Brush and ink | Swim up a river, leap over logs, collect lanterns and become a dragon                   |
| Starry Flock    | Oil paint     | Be the sheepdog and drive every sheep into the pen                                      |
| Blackboard Golf | Chalk         | Nine holes of mini golf over a lesson that nobody wiped off                             |
| Blueprint Tower | Blueprint     | Drop each floor exactly on top of the last one                                          |
| Pop Monster     | Screen print  | Flatten a cardboard city in ninety seconds                                              |
| Rainbow Dragon  | Scratch art   | Eat stars, grow, and do not touch your own tail                                         |

Any game can be drawn in any of the eight techniques: press **C** (or the View/Create button) while playing.

## Controls

Every game plays with keyboard, controller (Xbox and PlayStation names are detected) or one finger. The menu of each
game shows its buttons for the device in use. **Esc** or **Start** pauses and **M** mutes. The interface is in English
and Spanish. Best results are kept in the browser.

A browser only reveals a controller after one of its buttons is pressed.

## Development

```sh
pnpm install
pnpm dev      # local server
pnpm check    # types, format, unit tests and build
```

These use the Chrome that is installed on the computer, so run them locally (macOS):

```sh
pnpm build
pnpm e2e                                      # keyboard, controller, touch and pause in every game
node e2e/finish.mjs starry-flock 3 60 5       # the autopilot plays a whole game: name, level, limit, speed
node e2e/circuits.mjs 1 25                    # a full race on each circuit
node e2e/look.mjs ink-koi 1 5,20 watercolor   # pictures in e2e/out: name, level, seconds, drawing
node e2e/covers.mjs                           # takes the covers of the catalogue again
```

## How it works

- `src/engine/stage.ts` renders the 3D scene twice without showing it: colours with depth, and the direction of every
  surface. A full-screen shader then draws the picture by hand from those two.
- `src/engine/styles/` has one file per technique. `common.ts` finds outlines, lays strokes along the surfaces and
  hands each style everything known about a dot of the paper; a style only defines `vec3 draw(Px o)`.
- `src/engine/paint.ts` is a map of the world seen from above. Where it is painted, the drawing has colour.
- `src/engine/kit.ts` melts simple shapes into one mesh, so a whole room is a single draw call. Materials with
  `loud()` or `LOUD` always keep their colour: players and prizes.
- `src/app.ts` runs the catalogue, the menus and the loop. If a computer is slow, it draws fewer dots, not fewer frames.

### Add a game

1. Create `src/games/<id>.ts` that exports `create(context, selection)` and returns a `Session` (see
   `src/engine/game.ts`). Include an autopilot: it plays behind the menu and in the tests.
2. Describe it in `src/games/index.ts`, with its texts in both languages.
3. Run `node e2e/covers.mjs <id>` after adding it to the list in that file.

### Add a circuit or a car

- **Circuit:** a list of points in `src/games/toy-racers/circuits.ts` and its name in `names.ts`. Loops and ramps are
  places along the lap from 0 to 1. The tests refuse a track that leaves the room, runs through itself, bends too
  sharply or cannot be finished.
- **Car:** a side view and a few details in `cars.ts`, and its name in `names.ts`. All the cars are original designs.

## Publishing

Each push to `main` runs `pnpm check` and publishes the site to GitHub Pages (`.github/workflows/publish.yml`).

Fonts come from [Fontsource](https://fontsource.org) under the SIL Open Font License.
