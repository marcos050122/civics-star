// Catálogo del álbum: páginas (colecciones) que se abren por etapas. Cada sticker
// enseña algo: al tocarlo la mascota dice su nombre y un dato.
//
// Reglas de progreso:
//   * Cada página se abre al juntar cierta cantidad de stickers (unlockAt). La
//     suma de lo ya abierto siempre alcanza para abrir la siguiente.
//   * Los legendarios no se compran: se gana uno al completar cada página.
//   * Los ids se guardan en el progreso del niño: NUNCA renombrar uno existente.

export type Rarity = 'comun' | 'raro' | 'epico' | 'legendario';

/** Cómo se mueve el sticker en el álbum y en su tarjeta. */
export type StickerMotion = 'salta' | 'mece' | 'late' | 'vuela' | 'gira' | 'ondea' | 'nada' | 'corre';

export interface Sticker {
  id: string;
  name: string;
  /** dato que aprende el niño (frases cortas: también las lee) */
  fact: string;
  rarity: Rarity;
  motion: StickerMotion;
  cost: number;
  /** emoji del sistema (solo Unicode ≤ 12, que existen desde Android 10)... */
  emoji?: string;
  /** ...o dibujo propio (ver stickerArt.ts) */
  art?: string;
  /** instrumento: toca una melodía al tocarlo */
  tune?: string;
}

export interface Collection {
  id: string;
  name: string;
  icon: string;
  color: number;
  /** stickers en total que hay que tener para abrir esta página */
  unlockAt: number;
  stickers: Sticker[];
}

export const RARITY_COST: Record<Rarity, number> = { comun: 12, raro: 20, epico: 35, legendario: 0 };
/** Convertir un sticker en dorado. */
export const GOLD_COST: Record<Rarity, number> = { comun: 15, raro: 25, epico: 40, legendario: 60 };

export const RARITY_INFO: Record<Rarity, { name: string; color: number; css: string }> = {
  comun: { name: 'Común', color: 0x5fb8f0, css: '#1f7fc0' },
  raro: { name: 'Raro', color: 0x2bb673, css: '#1b8a55' },
  epico: { name: 'Épico', color: 0x9b6bf0, css: '#7a45d8' },
  legendario: { name: 'Legendario', color: 0xff8a1f, css: '#d46200' },
};

type Extra = Partial<Pick<Sticker, 'emoji' | 'art' | 'cost' | 'tune'>>;
const make =
  (rarity: Rarity) =>
  (id: string, name: string, motion: StickerMotion, fact: string, extra: Extra): Sticker => ({
    id, name, motion, fact, rarity, cost: RARITY_COST[rarity], ...extra,
  });
const comun = make('comun');
const raro = make('raro');
const epico = make('epico');
const legendario = make('legendario');

export const COLLECTIONS: Collection[] = [
  {
    // los 24 originales: mismos ids y precios bajos (enganche temprano)
    id: 'primeros', name: 'Mis primeros stickers', icon: '📒', color: 0xff8a5c, unlockAt: 0,
    stickers: [
      comun('perro', 'Perro', 'salta', 'Mueve la cola cuando está contento.', { emoji: '🐶', cost: 3 }),
      comun('gato', 'Gato', 'mece', 'Con sus bigotes siente lo que hay cerca.', { emoji: '🐱', cost: 3 }),
      comun('leon', 'León', 'late', 'Su rugido se oye desde muy lejos.', { emoji: '🦁', cost: 5 }),
      comun('elefante', 'Elefante', 'mece', 'Usa su trompa para beber y para agarrar cosas.', { emoji: '🐘', cost: 5 }),
      comun('mariposa', 'Mariposa', 'vuela', 'Antes de volar, fue una oruga.', { emoji: '🦋', cost: 5 }),
      comun('tortuga', 'Tortuga', 'corre', 'Lleva su casa en la espalda.', { emoji: '🐢', cost: 6 }),
      comun('pinguino', 'Pingüino', 'mece', 'Es un ave que no vuela, pero nada muy bien.', { emoji: '🐧', cost: 6 }),
      raro('unicornio', 'Unicornio', 'salta', 'Vive en los cuentos y tiene un cuerno mágico.', { emoji: '🦄', cost: 10 }),
      comun('cohete', 'Cohete', 'vuela', 'Viaja al espacio a toda velocidad.', { emoji: '🚀', cost: 6 }),
      comun('luna', 'Luna', 'mece', 'Da vueltas alrededor de la Tierra.', { emoji: '🌙', cost: 5 }),
      comun('planeta', 'Planeta', 'mece', 'Los planetas giran alrededor del Sol.', { emoji: '🪐', cost: 8 }),
      raro('astronauta', 'Astronauta', 'vuela', 'En el espacio flota como una pluma.', { emoji: '👨‍🚀', cost: 10 }),
      comun('trex', 'Tiranosaurio', 'salta', 'Tenía dientes enormes y brazos muy cortitos.', { emoji: '🦖', cost: 8 }),
      comun('dino', 'Cuello largo', 'mece', 'Comía hojas de los árboles más altos.', { emoji: '🦕', cost: 8 }),
      raro('dragon', 'Dragón', 'nada', 'En los cuentos, echa fuego por la boca.', { emoji: '🐉', cost: 12 }),
      comun('carro', 'Carro', 'corre', 'Tiene cuatro ruedas. ¡Ponte el cinturón!', { emoji: '🚗', cost: 4 }),
      comun('avion', 'Avión', 'vuela', 'Vuela más alto que las nubes.', { emoji: '✈️', cost: 6 }),
      comun('barco', 'Barco de vela', 'nada', 'El viento lo empuja por el mar.', { emoji: '⛵', cost: 6 }),
      comun('helado', 'Helado', 'mece', 'Si no te apuras, ¡se derrite!', { emoji: '🍦', cost: 4 }),
      comun('pastel', 'Pastel', 'late', 'En tu cumpleaños, soplas las velas.', { emoji: '🎂', cost: 5 }),
      comun('arcoiris', 'Arcoíris', 'late', 'Sale cuando hay sol y lluvia a la vez.', { emoji: '🌈', cost: 7 }),
      raro('robot', 'Robot', 'salta', 'Es una máquina que sigue instrucciones.', { emoji: '🤖', cost: 9 }),
      raro('corona', 'Corona', 'late', 'La usan los reyes y las reinas.', { emoji: '👑', cost: 12 }),
      raro('trofeo', 'Trofeo', 'salta', '¡Es el premio de los campeones!', { emoji: '🏆', cost: 15 }),
    ],
  },
  {
    id: 'america', name: 'Banderas de América', icon: '🌎', color: 0x2bb673, unlockAt: 12,
    stickers: [
      comun('b-mexico', 'México', 'ondea', 'Su capital es la Ciudad de México. Su bandera tiene un águila.', { art: 'bandera-mexico' }),
      comun('b-eeuu', 'Estados Unidos', 'ondea', 'Su capital es Washington. Su bandera tiene cincuenta estrellas.', { art: 'bandera-eeuu' }),
      comun('b-cuba', 'Cuba', 'ondea', 'Su capital es La Habana. Es la isla más grande del Caribe.', { art: 'bandera-cuba' }),
      comun('b-colombia', 'Colombia', 'ondea', 'Su capital es Bogotá. Es famosa por su café.', { art: 'bandera-colombia' }),
      comun('b-argentina', 'Argentina', 'ondea', 'Su capital es Buenos Aires. Su bandera tiene un sol.', { art: 'bandera-argentina' }),
      raro('b-puertorico', 'Puerto Rico', 'ondea', 'Su capital es San Juan. Allí canta una ranita llamada coquí.', { art: 'bandera-puertorico' }),
      raro('b-venezuela', 'Venezuela', 'ondea', 'Su capital es Caracas. Tiene la cascada más alta del mundo.', { art: 'bandera-venezuela' }),
      raro('b-peru', 'Perú', 'ondea', 'Su capital es Lima. Allí está Machu Picchu.', { art: 'bandera-peru' }),
      raro('b-chile', 'Chile', 'ondea', 'Su capital es Santiago. Es un país largo y delgadito.', { art: 'bandera-chile' }),
      epico('b-dominicana', 'República Dominicana', 'ondea', 'Su capital es Santo Domingo. Allí se baila merengue.', { art: 'bandera-dominicana' }),
      epico('b-brasil', 'Brasil', 'ondea', 'Su capital es Brasilia. Tiene la selva más grande del mundo.', { art: 'bandera-brasil' }),
      epico('b-canada', 'Canadá', 'ondea', 'Su capital es Ottawa. Su bandera tiene una hoja de arce.', { art: 'bandera-canada' }),
    ],
  },
  {
    id: 'animales', name: 'Animales asombrosos', icon: '🐾', color: 0xe9603d, unlockAt: 24,
    stickers: [
      comun('a-abeja', 'Abeja', 'vuela', 'Baila para avisar dónde hay flores.', { emoji: '🐝' }),
      comun('a-jirafa', 'Jirafa', 'mece', 'Es el animal más alto del mundo.', { emoji: '🦒' }),
      comun('a-canguro', 'Canguro', 'salta', 'Lleva a su bebé en una bolsa.', { emoji: '🦘' }),
      comun('a-cocodrilo', 'Cocodrilo', 'corre', 'Si pierde un diente, le sale otro.', { emoji: '🐊' }),
      comun('a-buho', 'Búho', 'mece', 'De noche ve muy bien y vuela sin hacer ruido.', { emoji: '🦉' }),
      raro('a-delfin', 'Delfín', 'nada', 'No es un pez. Sube a respirar aire.', { emoji: '🐬' }),
      raro('a-flamenco', 'Flamenco', 'mece', 'Es rosado por la comida que come.', { emoji: '🦩' }),
      raro('a-perezoso', 'Perezoso', 'mece', 'Es muy lento y vive colgado de los árboles.', { emoji: '🦥' }),
      raro('a-leopardo', 'Leopardo', 'corre', 'Sube su comida a los árboles.', { emoji: '🐆' }),
      epico('a-pulpo', 'Pulpo', 'nada', 'Tiene ocho brazos y tres corazones.', { emoji: '🐙' }),
      epico('a-tiburon', 'Tiburón', 'nada', 'Ya nadaba en el mar antes de los dinosaurios.', { emoji: '🦈' }),
      epico('a-ballena', 'Ballena azul', 'nada', 'Es el animal más grande del mundo.', { emoji: '🐳' }),
    ],
  },
  {
    id: 'figuras', name: 'Figuras mágicas', icon: '🔷', color: 0x9b6bf0, unlockAt: 34,
    stickers: [
      comun('f-rombo', 'Rombo', 'mece', 'Tiene cuatro lados iguales, como un papalote.', { art: 'figura-rombo' }),
      comun('f-trapecio', 'Trapecio', 'late', 'Tiene cuatro lados. El de arriba es más corto que el de abajo.', { art: 'figura-trapecio' }),
      comun('f-pentagono', 'Pentágono', 'gira', 'Tiene cinco lados.', { art: 'figura-pentagono' }),
      comun('f-hexagono', 'Hexágono', 'gira', 'Tiene seis lados, como un panal de abejas.', { art: 'figura-hexagono' }),
      comun('f-corazon', 'Corazón', 'late', 'Dibújalo para alguien que quieres mucho.', { art: 'figura-corazon' }),
      raro('f-octagono', 'Octágono', 'gira', 'Tiene ocho lados, como la señal de alto.', { art: 'figura-octagono' }),
      raro('f-estrella', 'Estrella', 'gira', 'Tiene cinco puntas. ¡Cuéntalas!', { art: 'figura-estrella' }),
      raro('f-esfera', 'Esfera', 'salta', 'Es redonda por todos lados, como una pelota.', { art: 'figura-esfera' }),
      raro('f-cilindro', 'Cilindro', 'mece', 'Tiene forma de lata y puede rodar.', { art: 'figura-cilindro' }),
      epico('f-cono', 'Cono', 'mece', 'Termina en punta, como un cono de helado.', { art: 'figura-cono' }),
      epico('f-cubo', 'Cubo', 'salta', 'Tiene seis caras, como un dado.', { art: 'figura-cubo' }),
      epico('f-piramide', 'Pirámide', 'late', 'En Egipto hay pirámides gigantes.', { art: 'figura-piramide' }),
    ],
  },
  {
    id: 'espacio', name: 'El espacio', icon: '🪐', color: 0x3d5bd9, unlockAt: 44,
    stickers: [
      comun('e-mercurio', 'Mercurio', 'mece', 'Es el planeta más pequeño y el más cerca del Sol.', { art: 'espacio-mercurio' }),
      comun('e-venus', 'Venus', 'mece', 'Es el planeta más caliente.', { art: 'espacio-venus' }),
      comun('e-tierra', 'Tierra', 'late', 'Es nuestra casa. Casi toda está cubierta de agua.', { art: 'espacio-tierra' }),
      comun('e-marte', 'Marte', 'mece', 'Le dicen el planeta rojo.', { art: 'espacio-marte' }),
      comun('e-fugaz', 'Estrella fugaz', 'vuela', 'No es una estrella. Es una piedrita que brilla al caer.', { art: 'espacio-fugaz' }),
      raro('e-urano', 'Urano', 'mece', 'Es un planeta que gira acostado.', { art: 'espacio-urano' }),
      raro('e-neptuno', 'Neptuno', 'mece', 'Es el planeta más lejos del Sol. Es muy frío.', { art: 'espacio-neptuno' }),
      raro('e-pluton', 'Plutón', 'mece', 'Es un planeta enano con una mancha de corazón.', { art: 'espacio-pluton' }),
      raro('e-sol', 'Sol', 'gira', 'Es una estrella que nos da luz y calor.', { art: 'espacio-sol' }),
      epico('e-jupiter', 'Júpiter', 'mece', 'Es el planeta más grande. Su mancha roja es una tormenta.', { art: 'espacio-jupiter' }),
      epico('e-saturno', 'Saturno', 'mece', 'Sus anillos son de hielo y piedras.', { art: 'espacio-saturno' }),
      epico('e-galaxia', 'Vía Láctea', 'gira', 'Es nuestra galaxia. Tiene muchísimas estrellas.', { art: 'espacio-galaxia' }),
    ],
  },
  {
    id: 'mundo', name: 'Banderas del mundo', icon: '🌍', color: 0x1f8fd6, unlockAt: 56,
    stickers: [
      comun('b-espana', 'España', 'ondea', 'Su capital es Madrid. Allí nació el idioma español.', { art: 'bandera-espana' }),
      comun('b-francia', 'Francia', 'ondea', 'Su capital es París. Allí está la Torre Eiffel.', { art: 'bandera-francia' }),
      comun('b-italia', 'Italia', 'ondea', 'Su capital es Roma. De allí viene la pizza.', { art: 'bandera-italia' }),
      comun('b-alemania', 'Alemania', 'ondea', 'Su capital es Berlín. Tiene muchos castillos.', { art: 'bandera-alemania' }),
      comun('b-japon', 'Japón', 'ondea', 'Su capital es Tokio. El círculo rojo es el Sol.', { art: 'bandera-japon' }),
      raro('b-suiza', 'Suiza', 'ondea', 'Su capital es Berna. Tiene montañas con mucha nieve.', { art: 'bandera-suiza' }),
      raro('b-china', 'China', 'ondea', 'Su capital es Pekín. Tiene una muralla larguísima.', { art: 'bandera-china' }),
      raro('b-india', 'India', 'ondea', 'Su capital es Nueva Delhi. Allí viven tigres y elefantes.', { art: 'bandera-india' }),
      raro('b-reinounido', 'Reino Unido', 'ondea', 'Su capital es Londres. Allí está el reloj Big Ben.', { art: 'bandera-reinounido' }),
      epico('b-corea', 'Corea del Sur', 'ondea', 'Su capital es Seúl. De allí viene el taekwondo.', { art: 'bandera-corea' }),
      epico('b-egipto', 'Egipto', 'ondea', 'Su capital es El Cairo. Tiene pirámides muy antiguas.', { art: 'bandera-egipto' }),
      epico('b-australia', 'Australia', 'ondea', 'Su capital es Canberra. Allí viven los canguros.', { art: 'bandera-australia' }),
    ],
  },
  {
    id: 'musica', name: 'Música', icon: '🎼', color: 0xc44fc9, unlockAt: 66,
    stickers: [
      comun('m-campana', 'Campana', 'mece', 'Es de metal. Suena: ¡talán, talán!', { emoji: '🔔', tune: 'campana' }),
      comun('m-tambor', 'Tambor', 'salta', 'Se toca con dos palitos y marca el ritmo.', { emoji: '🥁', tune: 'tambor' }),
      comun('m-guitarra', 'Guitarra', 'mece', 'Casi siempre tiene seis cuerdas.', { emoji: '🎸', tune: 'guitarra' }),
      raro('m-trompeta', 'Trompeta', 'late', 'Se toca soplando muy fuerte.', { emoji: '🎺', tune: 'trompeta' }),
      raro('m-piano', 'Piano', 'late', 'Tiene teclas blancas y teclas negras.', { emoji: '🎹', tune: 'piano' }),
      raro('m-banjo', 'Banjo', 'mece', 'Es como una guitarra con un tambor.', { emoji: '🪕', tune: 'banjo' }),
      epico('m-violin', 'Violín', 'mece', 'Se toca con un arco y tiene cuatro cuerdas.', { emoji: '🎻', tune: 'violin' }),
      epico('m-saxofon', 'Saxofón', 'mece', 'Es de metal y brilla como el oro.', { emoji: '🎷', tune: 'saxofon' }),
    ],
  },
];

/** Premio por completar cada página (y uno final por completarlas todas). */
export const LEGENDARIES: Collection = {
  id: 'legendarios', name: 'Legendarios', icon: '🌟', color: 0xff8a1f, unlockAt: 0,
  stickers: [
    legendario('l-primeros', 'Dragón de fuego', 'late', '¡Completaste tus primeros stickers!', { emoji: '🐲' }),
    legendario('l-america', 'Estatua de la Libertad', 'mece', 'Está en Nueva York. ¡Ya conoces las banderas de América!', { emoji: '🗽' }),
    legendario('l-animales', 'Pavo real', 'late', 'Abre su cola como un abanico de colores.', { emoji: '🦚' }),
    legendario('l-figuras', 'Diamante', 'gira', 'Es la piedra más dura. ¡Ya conoces todas las figuras!', { emoji: '💎' }),
    legendario('l-espacio', 'Platillo volador', 'vuela', '¡Exploraste todo el espacio!', { emoji: '🛸' }),
    legendario('l-mundo', 'Castillo encantado', 'salta', '¡Le diste la vuelta al mundo!', { emoji: '🏰' }),
    legendario('l-musica', 'Circo musical', 'salta', '¡Ya tienes tu propia banda!', { emoji: '🎪' }),
    legendario('l-todo', 'Genio de la lámpara', 'vuela', '¡Completaste el álbum entero! ¡Eres una leyenda!', { emoji: '🧞' }),
  ],
};

export const ALL_COLLECTIONS: Collection[] = [...COLLECTIONS, LEGENDARIES];
export const ALL_STICKERS: Sticker[] = ALL_COLLECTIONS.flatMap((c) => c.stickers);

const BY_ID = new Map(ALL_STICKERS.map((s) => [s.id, s]));
export function stickerById(id: string): Sticker | undefined {
  return BY_ID.get(id);
}

/** Legendario que se gana al completar una página. */
export function legendaryFor(collectionId: string): Sticker {
  return BY_ID.get(`l-${collectionId}`)!;
}

// ---------------- Ropa de la mascota ----------------

export interface Outfit {
  id: string;
  name: string;
  emoji: string;
  cost: number;
  /** posición y tamaño sobre la mascota (en px de la mascota a escala 1) */
  x: number;
  y: number;
  size: number;
  angle?: number;
}

export const OUTFITS: Outfit[] = [
  { id: 'gorra', name: 'Gorra', emoji: '🧢', cost: 20, x: 2, y: -72, size: 86, angle: -6 },
  { id: 'mono', name: 'Moño', emoji: '🎀', cost: 20, x: 34, y: -66, size: 62, angle: 16 },
  { id: 'sombrero', name: 'Sombrero', emoji: '👒', cost: 30, x: 0, y: -74, size: 96 },
  { id: 'lentes', name: 'Lentes de sol', emoji: '🕶️', cost: 35, x: 2, y: -16, size: 112 },
  { id: 'casco', name: 'Casco', emoji: '⛑️', cost: 40, x: 0, y: -74, size: 88 },
  { id: 'mago', name: 'Mago', emoji: '🎩', cost: 50, x: 0, y: -92, size: 92 },
  { id: 'birrete', name: 'Birrete', emoji: '🎓', cost: 60, x: 0, y: -78, size: 100 },
  { id: 'corona', name: 'Corona', emoji: '👑', cost: 90, x: 0, y: -86, size: 84 },
];
