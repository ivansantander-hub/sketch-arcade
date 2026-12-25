import type { Text } from '../../../engine/i18n';

export type Who = 'wind' | 'spark' | 'bubbles' | 'sergeant' | 'shade' | 'magnet';

export interface Line {
  who: Who;
  text: Text;
}

export const people: Record<Who, { name: Text; role: Text }> = {
  wind: { name: { en: 'Windy', es: 'Cuerda' }, role: { en: 'Mechanic', es: 'Mecánica' } },
  spark: { name: { en: 'Spark', es: 'Chispa' }, role: { en: 'Number 5', es: 'Número 5' } },
  bubbles: { name: { en: 'Lady Bubbles', es: 'Doña Burbuja' }, role: { en: 'Number 4', es: 'Número 4' } },
  sergeant: { name: { en: 'Sergeant Tin', es: 'Sargento Hojalata' }, role: { en: 'Number 3', es: 'Número 3' } },
  shade: { name: { en: 'Shade', es: 'Sombra' }, role: { en: 'Number 2', es: 'Número 2' } },
  magnet: { name: { en: 'Don Magnet', es: 'Don Imán' }, role: { en: 'Number 1', es: 'Número 1' } },
};

const line = (who: Who, en: string, es: string): Line => ({ who, text: { en, es } });

export const prologue: readonly Line[] = [
  line(
    'wind',
    'Easy, driver. You rolled all the way under the sofa. Do you remember last night?',
    'Despacio, piloto. Rodaste hasta debajo del sofá. ¿Te acuerdas de anoche?',
  ),
  line(
    'wind',
    'When the giants fall asleep, this house belongs to the cars. And you were winning. You, in your Comet 24.',
    'Cuando los gigantes se duermen, esta casa es de los carros. Y tú ibas ganando. Tú, en tu Cometa 24.',
  ),
  line(
    'magnet',
    'What a pretty car. All metal, right? What a pity. Metal always ends up with me.',
    'Qué carro tan bonito. Puro metal, ¿verdad? Qué lástima. El metal siempre termina conmigo.',
  ),
  line(
    'wind',
    'He pulled it off the track in the last bend. Now Don Magnet is number one on the List, and he drives your car.',
    'Te lo arrancó de la pista en la última curva. Ahora Don Imán es el número uno de la Lista, y maneja tu carro.',
  ),
  line(
    'wind',
    'Five names on the List. Beat them all and he has to race you. But first you need something with four wheels. Choose.',
    'La Lista tiene cinco nombres. Túmbalos todos y tendrá que correr contigo. Pero primero necesitas algo con cuatro ruedas. Escoge.',
  ),
];

export interface Chapter {
  title: Text;
  boss: Who;
  /** When the chapter opens. */
  opening: readonly Line[];
  /** Before the duel. */
  challenge: readonly Line[];
  /** After losing it. */
  mockery: Line;
  /** After winning it. */
  defeat: readonly Line[];
}

export const chapters: readonly Chapter[] = [
  {
    title: { en: 'Under the sofa', es: 'Debajo del sofá' },
    boss: 'spark',
    opening: [
      line(
        'wind',
        'We start at the bottom. Win stars on each track: with eight, the boss of the area cannot say no.',
        'Empezamos por abajo. Gana estrellas en cada pista: con ocho, el jefe de la zona no puede decir que no.',
      ),
      line(
        'spark',
        'A new one! I burn new ones for breakfast. Well, I burn everything. I am a match.',
        '¡Carne nueva! Yo a los nuevos los quemo en el desayuno. Bueno, yo quemo todo. Soy un fósforo.',
      ),
    ],
    challenge: [
      line(
        'spark',
        'Eight stars? Lucky ones. My Rust Rod against yours, three laps. The loser goes home on foot.',
        '¿Ocho estrellas? Pura suerte. Mi Rodillo Oxidado contra el tuyo, tres vueltas. Quien pierda se va a pie.',
      ),
    ],
    mockery: line(
      'spark',
      'You smell of smoke. Come back when it clears!',
      'Hueles a humo. ¡Vuelve cuando se te pase!',
    ),
    defeat: [
      line(
        'spark',
        'I am burnt out. Take the car. But the Lady of the bathtub does not play with fire.',
        'Me apagaste. Llévate el carro. Pero la señora de la tina no juega con fuego.',
      ),
    ],
  },
  {
    title: { en: 'High tide', es: 'Marea alta' },
    boss: 'bubbles',
    opening: [
      line(
        'bubbles',
        'Dear, everybody floats here until I say otherwise. Do you know how to drift, or only how to sink?',
        'Mi amor, aquí todos flotan hasta que yo diga. ¿Sabes derrapar, o solo hundirte?',
      ),
      line(
        'wind',
        'Her bends are long and soapy. Improve the tyres before you go in.',
        'Sus curvas son largas y resbalosas. Mejora las llantas antes de entrar.',
      ),
    ],
    challenge: [
      line(
        'bubbles',
        'Look at you, all grown up. My Surf Van has never lost a race. It has lost its brakes, yes.',
        'Mírate, qué grande estás. Mi Furgo Surfera nunca ha perdido una carrera. Los frenos sí.',
      ),
    ],
    mockery: line('bubbles', 'Quack, dear. That was all: quack.', 'Cuac, mi amor. Nada más: cuac.'),
    defeat: [
      line(
        'bubbles',
        'You pulled my plug! Fine. Listen: Magnet never races at night without his guards. Beware of the Sergeant.',
        '¡Me quitaste el tapón! Está bien. Oye: Imán no corre sin sus guardias. Cuídate del Sargento.',
      ),
    ],
  },
  {
    title: { en: 'Iron discipline', es: 'Mano de hierro' },
    boss: 'sergeant',
    opening: [
      line(
        'sergeant',
        'Halt! This hallway has rules. Rule one: I win. There is no rule two.',
        '¡Alto! Este pasillo tiene reglas. Regla uno: gano yo. No hay regla dos.',
      ),
      line(
        'wind',
        'He keeps the robot vacuum awake to hunt racers. If you see its lights, do not look back.',
        'Él mantiene despierta a la aspiradora para cazar pilotos. Si ves sus luces, no mires atrás.',
      ),
    ],
    challenge: [
      line(
        'sergeant',
        'Your discipline surprises me, recruit. Safari Six, engine on. Let us see if it holds for three laps.',
        'Tu disciplina me sorprende, recluta. Safari Seis, motor encendido. A ver si te dura tres vueltas.',
      ),
    ],
    mockery: line('sergeant', 'Fifty push-ups! With the car on top!', '¡Cincuenta flexiones! ¡Con el carro encima!'),
    defeat: [
      line(
        'sergeant',
        'A soldier knows when he has lost. I served Magnet because he held me by the chest. No more. At your orders.',
        'Un soldado sabe cuándo perdió. Le servía a Imán porque me tenía pegado del pecho. Ya no. A sus órdenes.',
      ),
    ],
  },
  {
    title: { en: 'Lights out', es: 'Apagaron la luz' },
    boss: 'shade',
    opening: [
      line(
        'shade',
        'I was there last night. I saw the bend. I saw his hand.',
        'Yo estaba ahí anoche. Vi la curva. Vi su mano.',
      ),
      line(
        'wind',
        'Nobody has seen Shade’s face. Some say it is only a sock with a flashlight behind.',
        'Nadie le ha visto la cara a Sombra. Dicen que es solo una media con una linterna detrás.',
      ),
    ],
    challenge: [
      line(
        'shade',
        'If you beat me I will tell you how he does it. If not, the dark keeps you.',
        'Si me ganas, te cuento cómo lo hace. Si no, te quedas en lo oscuro.',
      ),
    ],
    mockery: line('shade', 'You raced against yourself. And you lost.', 'Corriste contra ti. Y perdiste.'),
    defeat: [
      line(
        'shade',
        'He needs you close to pull you in. Get ahead and stay ahead: his magnet does not reach that far.',
        'Necesita tenerte cerca para jalarte. Ponte adelante y quédate adelante: su imán no llega tan lejos.',
      ),
    ],
  },
  {
    title: { en: 'Number one', es: 'El número uno' },
    boss: 'magnet',
    opening: [
      line(
        'magnet',
        'You again. How moving. Your Comet and I have got very attached.',
        'Otra vez tú. Qué conmovedor. Tu Cometa y yo nos hemos vuelto muy apegados.',
      ),
      line(
        'wind',
        'Four names crossed out. The whole house is awake to see this. Everything you have, driver.',
        'Cuatro nombres tachados. Toda la casa está despierta para ver esto. Con todo, piloto.',
      ),
    ],
    challenge: [
      line(
        'magnet',
        'The attic. Three laps. If you win, take your car. If I win, I also keep the one you came in.',
        'El ático. Tres vueltas. Si ganas, te llevas tu carro. Si gano, me quedo también con ese en el que viniste.',
      ),
      line(
        'wind',
        'Remember what Shade said: get ahead and do not let him come close!',
        'Acuérdate de lo que dijo Sombra: ¡ponte adelante y no dejes que se acerque!',
      ),
    ],
    mockery: line(
      'magnet',
      'Opposites attract, driver. Winners and losers.',
      'Los opuestos se atraen, piloto. Los que ganan y los que pierden.',
    ),
    defeat: [
      line('magnet', 'Impossible. Nothing gets away from me. Nothing!', 'Imposible. A mí nada se me despega. ¡Nada!'),
      line(
        'wind',
        'The Comet 24 is yours again. And the first name on the List too. Every track of the house is open.',
        'El Cometa 24 vuelve a ser tuyo. Y el primer nombre de la Lista también. Todas las pistas de la casa están abiertas.',
      ),
      line(
        'wind',
        'Ah, the sun is coming up. Quick, everybody still! The giants are waking up.',
        'Uy, está saliendo el sol. ¡Rápido, todos quietos! Los gigantes se están despertando.',
      ),
    ],
  },
];

export const tips: readonly Text[] = [
  { en: 'Hold a drift through the bend and let go: turbo.', es: 'Aguanta el derrape en la curva y suéltalo: turbo.' },
  { en: 'Drifts and paint puddles fill the nitro tank.', es: 'Los derrapes y los charcos de pintura llenan el nitro.' },
  {
    en: 'A hit in the front hurts the engine; on a side, the steering; in the back, the nitro.',
    es: 'Un golpe adelante daña el motor; a un lado, la dirección; atrás, el nitro.',
  },
  { en: 'Drive over a bandage to mend the car.', es: 'Pasa por encima de una curita para arreglar el carro.' },
  { en: 'A heavy car wins the collisions.', es: 'Un carro pesado gana los choques.' },
  {
    en: 'Save the nitro for the straights and the last lap.',
    es: 'Guarda el nitro para las rectas y la última vuelta.',
  },
  { en: 'Second place also opens the next track.', es: 'El segundo puesto también abre la pista siguiente.' },
  {
    en: 'Repeat a track for more stars: bosses count them.',
    es: 'Repite una pista por más estrellas: los jefes las cuentan.',
  },
  { en: 'Better tyres make bends easier to hold.', es: 'Con mejores llantas las curvas se agarran más fácil.' },
];
