# Sketch Arcade

28 small 3D browser games, each drawn with a different technique. No downloads, no image or sound files for the
games: shapes, textures, drawings and sounds are all made by code while you play.

**Play: https://ivansantander-hub.github.io/sketch-arcade/**

![Catalogue](docs/catalogue.png)

| Game                | Drawn in       | What you do                                                                                |
| ------------------- | -------------- | ------------------------------------------------------------------------------------------ |
| Toy Racers          | Pencil         | A career with a story: 25 cars, 25 tracks, five bosses, nitro, a garage and a robot vacuum |
| Paper Plane         | Watercolour    | Glide through twelve rings over an island town and give it back its colours                |
| Ink Koi             | Brush and ink  | Swim up a river, leap over logs, collect lanterns and become a dragon                      |
| Starry Flock        | Oil paint      | Be the sheepdog and drive every sheep into the pen                                         |
| Blackboard Golf     | Chalk          | Nine holes of mini golf over a lesson that nobody wiped off                                |
| Blueprint Tower     | Blueprint      | Drop each floor exactly on top of the last one                                             |
| Pop Monster         | Screen print   | Flatten a cardboard city in ninety seconds                                                 |
| Rainbow Dragon      | Scratch art    | Eat stars, grow, and do not touch your own tail                                            |
| The Floor Is Lava   | Crayon         | Hop over cushions to the sofa before they sink                                             |
| Freeze Party        | Sequins        | Dance for stars and be a statue when the music stops                                       |
| Fake Flamingo       | Pastel         | Copy the flock before the crocodile opens its eyes                                         |
| Shh, Shark!         | Mosaic         | Collect pearls and hide in the seaweed                                                     |
| Firefly Shapes      | Light painting | Trace figures in the air from lamp to lamp                                                 |
| Tiger Spotter       | Cut paper      | Photograph the tigers that hide in the jungle                                              |
| Four Birds          | Stained glass  | Repeat a melody of colours that keeps growing                                              |
| Party Train         | Felt           | Switch tracks, pick up the animals and whistle at the cow                                  |
| Captain Whiskers    | Comic          | Fly over the city and catch raining kittens                                                |
| Robot Rhythm        | Beads          | Hit the arrows on the beat                                                                 |
| The Sleeping Giant  | Engraving      | Tiptoe to his bed and stay still when he looks                                             |
| Jump Rope           | Markers        | Jump in time and do tricks in the air                                                      |
| Stomp, Mama!        | Cave painting  | Carry eggs to the nest, dodge the volcano, scare the thieves                               |
| Moon Bounce         | Spray paint    | Bounce up to the space station                                                             |
| Ninja Walls         | Woodblock      | Jump, slide, dodge and slice down the dojo path                                            |
| Hot, Cold, Gold     | Old map        | Follow the hints of a parrot and dig                                                       |
| Snowball            | Knitting       | Roll over everything until the village sticks to you                                       |
| Hungry Monsters     | Pointillism    | Throw each dish to the monster that dreams of it                                           |
| Picky Frog          | Finger paint   | Jump to the right shape, colour or number                                                  |
| Four-Second Mansion | Shadow theatre | A tiny challenge behind every curtain                                                      |

Any game can be drawn in any of the 28 techniques: press **C** (or the View/Create button) while playing.

## Controls

Every game plays with keyboard, controller (Xbox and PlayStation names are detected) or one finger. The menu of each
game shows its buttons for the device in use. **Esc** or **Start** pauses, **M** mutes and **F** (or the button in the corner) fills the screen. The interface is in English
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
node e2e/career.mjs                           # the career of Toy Racers from the studio logo to the ending
node e2e/crash.mjs                            # collisions and damage, with pictures
node e2e/finish.mjs starry-flock 3 60 5       # the autopilot plays a whole game: name, level, limit, speed
node e2e/circuits.mjs 1 25                    # a full race on each circuit
node e2e/look.mjs ink-koi 1 5,20 watercolor   # pictures in e2e/out: name, level, seconds, drawing
node e2e/gallery.mjs snow-roll,jump-rope 6    # one sheet with several games: names, seconds, level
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

### The party games

The twenty games in `src/games/party/` share `src/engine/play.ts`: a `Play` reads one `Hand` (a direction, a button and
a quick push to a side) from the keyboard, a controller, a finger or its own autopilot, and brings lives, words, sounds,
the camera and the ending. `buddy.ts` builds the characters and their dances, `groove.ts` makes the music on the beat,
and `shapes.ts` has flat figures and painted floors. A new one only writes `begin`, `step`, `pilot` and `hud`.

### The career of Toy Racers

`#/toy-racers` opens a whole game: the logo of the studio (Modo 7), a loading screen, the title, a story, the choice of a
first car and the way up the List. `#/toy-racers/<level>` is still a single race with any car, for practice and tests.

- `career/events.ts` says what is raced on each track (race, knockout, against the clock, drift show, vacuum chase or
  duel), `career/garage.ts` how good each car is and how it is won, and `career/story.ts` has every line in both languages.
- `career/rules.ts` sets rivals and goals. The tests race every event with the parts expected in its chapter, so a change
  that makes one impossible does not pass.
- `crash.ts` has the collisions and the damage. Cars exchange speed according to their weight; a hard blow spins them. Each
  side breaks something: the front, the engine; the sides, grip and steering; the back, the nitro. Rivals break too, and a
  plaster on the road mends the player. `wreck.ts` folds the metal and throws sparks, pieces and smoke.
- `career/progress.ts` holds stars, coins and cars, and saves them in the browser. The first goal is to open all 25 tracks:
  one star opens the next one, and a boss asks for eight.
- `career/career.ts` has the screens. A game gets its own screens by exporting `story` (see `Story` in
  `src/engine/game.ts`); the application keeps running its races, the pause and the controls.

### Add a game

1. Create `src/games/<id>.ts` that exports `create(context, selection)` and returns a `Session` (see
   `src/engine/game.ts`). Include an autopilot: it plays behind the menu and in the tests.
2. Describe it in `src/games/index.ts` (or `src/games/party/index.ts`), with its texts in both languages.
3. Run `node e2e/covers.mjs <id>` after adding it to the list in that file.

### Add a circuit or a car

- **Circuit:** a list of points in `src/games/toy-racers/circuits.ts` and its name in `names.ts`. Loops and ramps are
  places along the lap from 0 to 1. The tests refuse a track that leaves the room, runs through itself, bends too
  sharply or cannot be finished.
- **Car:** a side view and a few details in `cars.ts`, and its name in `names.ts`. All the cars are original designs.

## Publishing

Each push to `main` runs `pnpm check` and publishes the site to GitHub Pages (`.github/workflows/publish.yml`).

Fonts come from [Fontsource](https://fontsource.org) under the SIL Open Font License.
