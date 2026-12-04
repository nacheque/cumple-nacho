import { Phase, QuizQuestion } from '../types/tournament';

export const MATERO_AVATARS = ['🧉', '🌿', '🔥', '🫖', '🥐', '🤠'] as const;

export const ADMIN_PIN = '0512';

export const YOUTUBE_PLAYLIST_URL =
  'https://youtube.com/playlist?list=PLHg9IE5dePrM&si=YrBVQ06vBjrUbs-b';

export const PHASE_STEPS: Array<{
  phase: Phase;
  shortLabel: string;
  title: string;
  subtitle: string;
}> = [
  {
    phase: 'LOBBY',
    shortLabel: 'Espera',
    title: 'Ronda de Bienvenida',
    subtitle: 'Se va armando la ronda de cebadores',
  },
  {
    phase: 'QUIZ',
    shortLabel: 'Trivia',
    title: 'Trivia Matera',
    subtitle: '11 preguntas a pura velocidad y saber criollo',
  },
  {
    phase: 'RANKING',
    shortLabel: 'Ranking',
    title: 'Tabla de Posiciones',
    subtitle: 'Ordenamiento oficial para los cruces',
  },
  {
    phase: 'ROUND_MONTANA',
    shortLabel: 'Montaña',
    title: 'Montaña o Laguna',
    subtitle: 'Competencia de técnica y armado del mate',
  },
  {
    phase: 'ROUND_SONORIDAD',
    shortLabel: 'Sonoridad',
    title: 'El Ruido del Mate',
    subtitle: '¿Quién logra el sorbido más limpio y folklórico?',
  },
  {
    phase: 'ROUND_VELOCIDAD',
    shortLabel: 'Velocidad',
    title: 'Batalla de Velocidad',
    subtitle: 'Cronómetro en vivo tomando el mate hasta el ruido final',
  },
  {
    phase: 'ROUND_SENSORIAL',
    shortLabel: 'Sensorial',
    title: 'Desafío en Duplas',
    subtitle: 'El Armador con ojos vendados y El Guía de palabra',
  },
  {
    phase: 'ROUND_FINAL',
    shortLabel: 'Final',
    title: 'Mate Invertido 180°',
    subtitle: '3 segundos boca abajo sin perder un granito de yerba',
  },
  {
    phase: 'PODIUM',
    shortLabel: 'Podio',
    title: 'Coronación Matera',
    subtitle: 'Gran Campeón y entrega de bombillas de colores',
  },
];

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    question:
      '¿A qué temperatura ideal se recomienda calentar el agua para el mate (sin que llegue a hervir)?',
    options: [
      'Entre 40°C y 50°C',
      'Entre 70°C y 80°C',
      'Exactamente a 100°C (hirviendo)',
    ],
    correctIndex: 1,
  },
  {
    id: 2,
    question: '¿De qué planta es originaria la yerba mate?',
    options: ['Eucalyptus globulus', 'Ilex paraguariensis', 'Schinus molle'],
    correctIndex: 1,
  },
  {
    id: 3,
    question:
      '¿Cuál es la función principal de la "montaña" de yerba al armar el mate?',
    options: [
      'Decorar visualmente el recipiente',
      'Evitar que el agua toque la bombilla',
      'Dosificar el contacto del agua con la yerba para que no se lave rápido',
    ],
    correctIndex: 2,
  },
  {
    id: 4,
    question:
      '¿Qué pueblo originario fue el principal cultivador y consumidor histórico de la yerba mate en la región de la cuenca del Paraná?',
    options: ['Los diaguitas', 'Los guaraníes', 'Los mapuches'],
    correctIndex: 1,
  },
  {
    id: 5,
    question:
      '¿Cómo se le llama al proceso previo que se le hace a un mate nuevo de calabaza antes de usarlo por primera vez?',
    options: ['Curarlo', 'Sellarlo', 'Templarlo'],
    correctIndex: 0,
  },
  {
    id: 6,
    question:
      '¿Cómo se denomina técnicamente al polvo fino que contiene el paquete de yerba mate y cuál es su función en la molienda?',
    options: [
      'Impureza; debe descartarse antes de armar el mate mediante un tamiz.',
      'Polvillo; aporta cuerpo, espumosidad y sabor intenso, aunque en exceso puede tapar la bombilla',
      'Palo molido; sirve exclusivamente para regular la temperatura del agua.',
    ],
    correctIndex: 1,
  },
  {
    id: 7,
    question:
      '¿Qué función cumple principalmente el "palo" (ramas trituradas) que viene mezclado en la yerba tradicional con palo?',
    options: [
      'Rellenar el paquete para que sea más económico de fabricar',
      'Suavizar el amargor de la infusión y facilitar que el agua drene correctamente al cebar',
      'Aportar un sabor dulce natural a la yerba',
    ],
    correctIndex: 1,
  },
  {
    id: 8,
    question:
      'Cuando un mate empieza a saber a "humedad" o se pone feo por dentro, ¿cuál suele ser el motivo principal?',
    options: [
      'Que se usó agua mineral en lugar de agua de la canilla',
      'Que el mate de calabaza o madera quedó húmedo por dentro y acumuló hongos',
      'Que la bombilla era de aluminio y se oxidó',
    ],
    correctIndex: 1,
  },
  {
    id: 9,
    question:
      '¿Por qué se aconseja tapar con la boca o el dedo la bombilla al momento de introducirla en el mate armado?',
    options: [
      'Para que no entre aire frío al recipiente',
      'Para evitar que el polvillo y las hojitas entren por el extremo inferior y tapen el filtro',
      'Para medir la profundidad exacta del mate',
    ],
    correctIndex: 1,
  },
  {
    id: 10,
    question:
      '¿Cuál es el principal motivo por el cual la yerba mate "se lava" después de varias rondas?',
    options: [
      'Porque el agua estaba demasiado fría y no la activó',
      'Porque los componentes solubles y el sabor de las hojas se van agotando con cada cebada',
      'Porque la yerba tenía demasiada cantidad de palo',
    ],
    correctIndex: 1,
  },
  {
    id: 11,
    question:
      '¿Cuál es la forma correcta de acomodar la bombilla una vez armado el mate con su respectiva montaña?',
    options: [
      'Se clava en el centro de la montaña de manera vertical',
      'Se tira adentro antes de echar la yerba y no se toca más',
      'Se introduce firmemente contra la pared interior del mate, debajo de la montaña, y no se vuelve a mover',
    ],
    correctIndex: 2,
  },
];
