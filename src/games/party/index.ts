import type { GameInfo } from '../../engine/game';
import { LEVELS as levels } from '../../engine/play';

const all = { keys: '← ↑ ↓ →', pad: 'L' };
const sides = { keys: '← →', pad: 'L' };
const act = { keys: 'Space', pad: '{A}' };
const move = { action: { en: 'Move', es: 'Moverse' }, ...all };
const drag = { en: 'Drag to move.', es: 'Arrastra para moverte.' };
const swipe = { en: 'Swipe towards each side.', es: 'Desliza hacia cada lado.' };

/** Games to jump, dance, hide and copy: the ones that make you want to get up from the chair. */
export const party: readonly GameInfo[] = [
  {
    id: 'lava-leap',
    style: 'crayon',
    title: { en: 'The Floor Is Lava', es: 'El piso es lava' },
    tagline: {
      en: 'The living room caught fire. Only the cushions are safe.',
      es: 'La sala se prendió. Solo los cojines están a salvo.',
    },
    goal: {
      en: 'Hop from cushion to cushion up to the sofa. They sink if you stay too long on one.',
      es: 'Salta de cojín en cojín hasta el sofá. Si te quedas mucho en uno, se hunde.',
    },
    touch: swipe,
    controls: [{ action: { en: 'Hop', es: 'Saltar' }, ...all }],
    score: 'time',
    levels,
    load: () => import('./lava-leap'),
  },
  {
    id: 'freeze-party',
    style: 'sequins',
    title: { en: 'Freeze Party', es: 'Congelados' },
    tagline: {
      en: 'Dance while it plays. When the music stops, be a statue.',
      es: 'Baila mientras suena. Si la música para, eres estatua.',
    },
    goal: {
      en: 'Collect stars on the dance floor and let go of everything as soon as the music stops.',
      es: 'Recoge estrellas en la pista y suelta todo apenas pare la música.',
    },
    touch: drag,
    controls: [move, { action: { en: 'Spin', es: 'Girar' }, ...act }],
    score: 'points',
    levels,
    load: () => import('./freeze-party'),
  },
  {
    id: 'flamingo-lagoon',
    style: 'pastel',
    title: { en: 'Fake Flamingo', es: 'Flamenco falso' },
    tagline: {
      en: 'A fox among flamingos, and a crocodile that counts.',
      es: 'Un zorro entre flamencos y un cocodrilo que los cuenta.',
    },
    goal: {
      en: 'Copy the pose of the flamingos before the crocodile opens its eyes.',
      es: 'Copia la pose de los flamencos antes de que el cocodrilo abra los ojos.',
    },
    touch: swipe,
    controls: [{ action: { en: 'Copy the pose', es: 'Copiar la pose' }, ...all }],
    score: 'points',
    levels,
    load: () => import('./flamingo-lagoon'),
  },
  {
    id: 'shark-swim',
    style: 'mosaic',
    title: { en: 'Shh, Shark!', es: '¡Chito, tiburón!' },
    tagline: {
      en: 'Pearls for you, seaweed to hide, and a very big fin.',
      es: 'Perlas para ti, algas para esconderte y una aleta enorme.',
    },
    goal: {
      en: 'Collect all the pearls. When a shark sees you, hide in the seaweed until it forgets you.',
      es: 'Recoge todas las perlas. Si un tiburón te ve, escóndete en las algas hasta que se le olvide.',
    },
    touch: { en: 'Drag to swim.', es: 'Arrastra para nadar.' },
    controls: [
      { action: { en: 'Swim', es: 'Nadar' }, ...all },
      { action: { en: 'Dash (hold)', es: 'Impulso (mantener)' }, ...act },
    ],
    score: 'time',
    levels,
    load: () => import('./shark-swim'),
  },
  {
    id: 'glow-shapes',
    style: 'light',
    title: { en: 'Firefly Shapes', es: 'Luciérnaga' },
    tagline: {
      en: 'Draw with light in the air, from lamp to lamp.',
      es: 'Dibuja con luz en el aire, de farol en farol.',
    },
    goal: {
      en: 'Follow the lamps in order and close each figure. Moths make you dizzy.',
      es: 'Sigue los faroles en orden y cierra cada figura. Las polillas te marean.',
    },
    touch: { en: 'Drag to fly.', es: 'Arrastra para volar.' },
    controls: [{ action: { en: 'Fly', es: 'Volar' }, ...all }],
    score: 'time',
    levels,
    load: () => import('./glow-shapes'),
  },
  {
    id: 'tiger-spotter',
    style: 'collage',
    title: { en: 'Tiger Spotter', es: 'Cazatigres' },
    tagline: {
      en: 'The paper jungle is full of stripes. Some of them look back.',
      es: 'La selva de papel está llena de rayas. Algunas te miran.',
    },
    goal: {
      en: 'Look around and photograph every tiger. Any other animal costs you four seconds.',
      es: 'Mira alrededor y fotografía todos los tigres. Cualquier otro animal te cuesta cuatro segundos.',
    },
    touch: { en: 'Drag to look, tap for the photo.', es: 'Arrastra para mirar, toca para la foto.' },
    controls: [
      { action: { en: 'Look', es: 'Mirar' }, ...all },
      { action: { en: 'Photo', es: 'Foto' }, ...act },
    ],
    score: 'time',
    levels,
    load: () => import('./tiger-spotter'),
  },
  {
    id: 'color-echo',
    style: 'glass',
    title: { en: 'Four Birds', es: 'Cuatro pájaros' },
    tagline: {
      en: 'They sing a pattern in colours. Sing it back.',
      es: 'Cantan un patrón de colores. Cántaselo de vuelta.',
    },
    goal: {
      en: 'Remember the melody and repeat it, one bird in each direction. It grows each round.',
      es: 'Recuerda la melodía y repítela, un pájaro en cada dirección. Crece en cada ronda.',
    },
    touch: swipe,
    controls: [{ action: { en: 'Sing', es: 'Cantar' }, ...all }],
    score: 'points',
    levels,
    load: () => import('./color-echo'),
  },
  {
    id: 'animal-train',
    style: 'felt',
    title: { en: 'Party Train', es: 'Tren fiestero' },
    tagline: {
      en: 'Everyone is invited, but somebody has to pick them up.',
      es: 'Todos están invitados, pero alguien tiene que recogerlos.',
    },
    goal: {
      en: 'Choose the way at each junction, pick up the animals and take them to the party house. Whistle at the cow.',
      es: 'Elige el camino en cada cruce, recoge a los animales y llévalos a la casa de la fiesta. Pítale a la vaca.',
    },
    touch: { en: 'Swipe to choose the way, tap to whistle.', es: 'Desliza para elegir el camino, toca para pitar.' },
    controls: [
      { action: { en: 'Next turn', es: 'Próximo cruce' }, ...all },
      { action: { en: 'Whistle', es: 'Pitar' }, ...act },
    ],
    score: 'points',
    levels,
    load: () => import('./animal-train'),
  },
  {
    id: 'cape-rescue',
    style: 'comic',
    title: { en: 'Captain Whiskers', es: 'Capitán Bigotes' },
    tagline: { en: 'It is raining kittens. Get your cape.', es: 'Están lloviendo gatitos. Ponte la capa.' },
    goal: {
      en: 'Catch the kittens in the air, one after another to multiply. Keep away from the storm clouds.',
      es: 'Atrapa los gatitos en el aire, uno tras otro para multiplicar. Aléjate de las nubes de tormenta.',
    },
    touch: { en: 'Drag to fly.', es: 'Arrastra para volar.' },
    controls: [
      { action: { en: 'Fly', es: 'Volar' }, ...all },
      { action: { en: 'Super speed (hold)', es: 'Supervelocidad (mantener)' }, ...act },
    ],
    score: 'points',
    levels,
    load: () => import('./cape-rescue'),
  },
  {
    id: 'robot-dance',
    style: 'beads',
    title: { en: 'Robot Rhythm', es: 'Ritmo robot' },
    tagline: {
      en: 'The factory closes at five and opens at disco.',
      es: 'La fábrica cierra a las cinco y abre la disco.',
    },
    goal: {
      en: 'Push each direction when its arrow reaches the line. The closer to the beat, the more points.',
      es: 'Marca cada dirección cuando su flecha llegue a la línea. Entre más a tiempo, más puntos.',
    },
    touch: swipe,
    controls: [{ action: { en: 'Dance', es: 'Bailar' }, ...all }],
    score: 'points',
    levels,
    load: () => import('./robot-dance'),
  },
  {
    id: 'sleeping-giant',
    style: 'engraving',
    title: { en: 'The Sleeping Giant', es: 'El gigante dormido' },
    tagline: {
      en: 'Your music box is next to his bed. Tiptoe.',
      es: 'Tu caja de música está junto a su cama. En puntitas.',
    },
    goal: {
      en: 'Walk while he snores and stay still when he opens his eyes. Loose boards creak and running is noisy.',
      es: 'Camina mientras ronca y quédate quieto si abre los ojos. Las tablas sueltas crujen y correr hace ruido.',
    },
    touch: { en: 'Drag to walk, let go to stop.', es: 'Arrastra para caminar, suelta para parar.' },
    controls: [
      { action: { en: 'Tiptoe', es: 'En puntitas' }, ...all },
      { action: { en: 'Run (noisy)', es: 'Correr (hace ruido)' }, ...act },
    ],
    score: 'time',
    levels,
    load: () => import('./sleeping-giant'),
  },
  {
    id: 'jump-rope',
    style: 'marker',
    title: { en: 'Jump Rope', es: 'Saltar lazo' },
    tagline: {
      en: 'One rope, one beat and friends that keep joining.',
      es: 'Un lazo, un ritmo y amigos que se van metiendo.',
    },
    goal: {
      en: 'Jump each time the rope reaches your feet. In the air, choose a direction to do a trick.',
      es: 'Salta cada vez que el lazo llegue a tus pies. En el aire, elige una dirección para hacer un truco.',
    },
    touch: {
      en: 'Tap to jump, swipe in the air for a trick.',
      es: 'Toca para saltar, desliza en el aire para un truco.',
    },
    controls: [
      { action: { en: 'Jump', es: 'Saltar' }, ...act },
      { action: { en: 'Trick (in the air)', es: 'Truco (en el aire)' }, ...all },
    ],
    score: 'points',
    levels,
    load: () => import('./jump-rope'),
  },
  {
    id: 'dino-nest',
    style: 'cave',
    title: { en: 'Stomp, Mama!', es: '¡Pisa duro, mamá!' },
    tagline: {
      en: 'A mother dinosaur, too many eggs and a rude volcano.',
      es: 'Una mamá dinosaurio, muchos huevos y un volcán grosero.',
    },
    goal: {
      en: 'Take every egg to the nest, three at a time. Dodge the rocks and stomp to scare the thieves.',
      es: 'Lleva todos los huevos al nido, de a tres. Esquiva las rocas y pisa duro para espantar ladrones.',
    },
    touch: { en: 'Drag to walk, tap to stomp.', es: 'Arrastra para caminar, toca para pisar duro.' },
    controls: [move, { action: { en: 'Stomp', es: 'Pisar duro' }, ...act }],
    score: 'time',
    levels,
    load: () => import('./dino-nest'),
  },
  {
    id: 'moon-bounce',
    style: 'spray',
    title: { en: 'Moon Bounce', es: 'Rebote lunar' },
    tagline: {
      en: 'Weigh almost nothing and bounce all the way to the station.',
      es: 'Pesa casi nada y rebota hasta la estación espacial.',
    },
    goal: {
      en: 'You bounce by yourself: steer in the air to land on the next rock. Cracked ones hold you only once.',
      es: 'Rebotas solo: muévete en el aire para caer en la siguiente roca. Las agrietadas aguantan una vez.',
    },
    touch: { en: 'Drag sideways to steer.', es: 'Arrastra a los lados para moverte.' },
    controls: [{ action: { en: 'Steer in the air', es: 'Moverse en el aire' }, ...sides }],
    score: 'time',
    levels,
    load: () => import('./moon-bounce'),
  },
  {
    id: 'ninja-walls',
    style: 'woodblock',
    title: { en: 'Ninja Walls', es: 'Muros ninja' },
    tagline: {
      en: 'Jump, slide, dodge and slice. The dojo does not wait.',
      es: 'Salta, deslízate, esquiva y corta. El dojo no espera.',
    },
    goal: {
      en: 'Jump the bamboo, slide under the beams, find the gap and cut the paper doors.',
      es: 'Salta el bambú, deslízate bajo las vigas, busca el hueco y corta las puertas de papel.',
    },
    touch: { en: 'Swipe to dodge, tap to cut.', es: 'Desliza para esquivar, toca para cortar.' },
    controls: [
      { action: { en: 'Change lane', es: 'Cambiar de carril' }, ...sides },
      { action: { en: 'Jump / slide', es: 'Saltar / deslizarse' }, keys: '↑ / ↓', pad: 'L' },
      { action: { en: 'Cut', es: 'Cortar' }, ...act },
    ],
    score: 'points',
    levels,
    load: () => import('./ninja-walls'),
  },
  {
    id: 'treasure-parrot',
    style: 'map',
    title: { en: 'Hot, Cold, Gold', es: 'Frío, tibio, ¡oro!' },
    tagline: {
      en: 'The parrot knows where the treasure is. It will only give hints.',
      es: 'El loro sabe dónde está el tesoro. Solo da pistas.',
    },
    goal: {
      en: 'Follow the jewel of the parrot, from blue to red, and dig when it burns. Mind the crabs.',
      es: 'Sigue la joya del loro, de azul a rojo, y excava cuando queme. Ojo con los cangrejos.',
    },
    touch: { en: 'Drag to walk, tap to dig.', es: 'Arrastra para caminar, toca para excavar.' },
    controls: [move, { action: { en: 'Dig', es: 'Excavar' }, ...act }],
    score: 'time',
    levels,
    load: () => import('./treasure-parrot'),
  },
  {
    id: 'snow-roll',
    style: 'knit',
    title: { en: 'Snowball', es: 'Bola de nieve' },
    tagline: {
      en: 'It starts with a carrot and ends with the whole village.',
      es: 'Empieza con una zanahoria y termina con el pueblo entero.',
    },
    goal: {
      en: 'Roll over small things to grow, then over bigger ones, before the sun comes out.',
      es: 'Rueda sobre cosas pequeñas para crecer, y luego sobre las grandes, antes de que salga el sol.',
    },
    touch: { en: 'Drag to push.', es: 'Arrastra para empujar.' },
    controls: [{ action: { en: 'Push', es: 'Empujar' }, ...all }],
    score: 'points',
    levels,
    load: () => import('./snow-roll'),
  },
  {
    id: 'hungry-beasts',
    style: 'points',
    title: { en: 'Hungry Monsters', es: 'Monstruos con hambre' },
    tagline: {
      en: 'Three monsters, one picnic and zero patience.',
      es: 'Tres monstruos, un pícnic y cero paciencia.',
    },
    goal: {
      en: 'Throw the food in front of you to the monster that dreams of it. If nobody wants it, push it down.',
      es: 'Lánzale la comida al monstruo que sueña con ella. Si nadie la quiere, bótala hacia abajo.',
    },
    touch: swipe,
    controls: [
      { action: { en: 'Throw', es: 'Lanzar' }, keys: '← ↑ →', pad: 'L' },
      { action: { en: 'Skip', es: 'Descartar' }, keys: '↓', pad: 'L' },
    ],
    score: 'points',
    levels,
    load: () => import('./hungry-beasts'),
  },
  {
    id: 'shape-frog',
    style: 'finger',
    title: { en: 'Picky Frog', es: 'Rana exigente' },
    tagline: {
      en: 'It will only jump on the right lily pad.',
      es: 'Solo salta a la hoja correcta.',
    },
    goal: {
      en: 'The dragonfly shows what to look for: the shape, the colour or how many dots. Jump on that one.',
      es: 'La libélula muestra qué buscar: la figura, el color o cuántos puntos. Salta a esa hoja.',
    },
    touch: swipe,
    controls: [{ action: { en: 'Jump', es: 'Saltar' }, keys: '← ↑ →', pad: 'L' }],
    score: 'time',
    levels,
    load: () => import('./shape-frog'),
  },
  {
    id: 'minute-mansion',
    style: 'shadow',
    title: { en: 'Four-Second Mansion', es: 'Mansión de 4 segundos' },
    tagline: {
      en: 'A silly challenge behind each curtain. Read, react, run.',
      es: 'Un reto bobo detrás de cada telón. Lee, reacciona, corre.',
    },
    goal: {
      en: 'Each room gives one order: jump, duck, freeze, wiggle… Do it before the time runs out.',
      es: 'Cada cuarto da una orden: salta, agáchate, quieto, menéate… Hazla antes de que se acabe el tiempo.',
    },
    touch: { en: 'Drag to move, tap to jump or run.', es: 'Arrastra para moverte, toca para saltar o correr.' },
    controls: [
      { action: { en: 'Move / duck', es: 'Moverse / agacharse' }, ...all },
      { action: { en: 'Jump / run', es: 'Saltar / correr' }, ...act },
    ],
    score: 'points',
    levels,
    load: () => import('./minute-mansion'),
  },
];
