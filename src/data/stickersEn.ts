// Los stickers en inglés, para aprender vocabulario básico (nivel A1).
// stickers.ts se copia de Star Boy en cada compilación y no se toca: el inglés
// vive aquí, por id.
//
//  word  → cómo se escribe en inglés
//  say   → cómo suena, escrito para quien habla español (aproximado; la voz
//          es la referencia)
//  line  → una frase muy corta en inglés A1 (presente simple, palabras comunes)

export interface StickerEn {
  word: string;
  say: string;
  line: string;
}

export const STICKERS_EN: Record<string, StickerEn> = {
  // Mis primeros stickers
  perro: { word: 'Dog', say: 'dog', line: 'The dog is happy. It moves its tail.' },
  gato: { word: 'Cat', say: 'kat', line: 'The cat has long whiskers.' },
  leon: { word: 'Lion', say: 'LÁI-on', line: 'The lion is very loud.' },
  elefante: { word: 'Elephant', say: 'É-le-fant', line: 'The elephant drinks water with its trunk.' },
  mariposa: { word: 'Butterfly', say: 'BÁ-ter-flai', line: 'The butterfly was a caterpillar.' },
  tortuga: { word: 'Turtle', say: 'TÉR-tl', line: 'The turtle carries its house.' },
  pinguino: { word: 'Penguin', say: 'PÉN-güin', line: 'The penguin is a bird. It can swim.' },
  unicornio: { word: 'Unicorn', say: 'IÚ-ni-korn', line: 'The unicorn has a magic horn.' },
  cohete: { word: 'Rocket', say: 'RÓ-ket', line: 'The rocket goes to space.' },
  luna: { word: 'Moon', say: 'mun', line: 'The moon goes around the Earth.' },
  planeta: { word: 'Planet', say: 'PLÁ-net', line: 'Planets go around the Sun.' },
  astronauta: { word: 'Astronaut', say: 'ÁS-tro-not', line: 'The astronaut floats in space.' },
  trex: { word: 'T. rex', say: 'ti-REKS', line: 'The T. rex has big teeth and short arms.' },
  dino: { word: 'Long-neck dinosaur', say: 'long-nek DÁI-no-sor', line: 'It eats leaves from tall trees.' },
  dragon: { word: 'Dragon', say: 'DRÁ-gon', line: 'In stories, the dragon breathes fire.' },
  carro: { word: 'Car', say: 'kar', line: 'The car has four wheels.' },
  avion: { word: 'Airplane', say: 'ÉR-plein', line: 'The airplane flies over the clouds.' },
  barco: { word: 'Sailboat', say: 'SÉIL-bout', line: 'The wind moves the sailboat.' },
  helado: { word: 'Ice cream', say: 'áis krim', line: 'Eat your ice cream fast. It melts!' },
  pastel: { word: 'Cake', say: 'keik', line: 'I have a cake on my birthday.' },
  arcoiris: { word: 'Rainbow', say: 'RÉIN-bou', line: 'We see a rainbow with sun and rain.' },
  robot: { word: 'Robot', say: 'RÓU-bot', line: 'The robot follows instructions.' },
  corona: { word: 'Crown', say: 'kráun', line: 'The king and the queen wear a crown.' },
  trofeo: { word: 'Trophy', say: 'TRÓU-fi', line: 'The winner gets a trophy.' },

  // Banderas de América
  'b-mexico': { word: 'Mexico', say: 'MÉK-si-kou', line: 'The capital of Mexico is Mexico City.' },
  'b-eeuu': { word: 'United States', say: 'iu-NÁI-ted steits', line: 'The capital is Washington, D.C. The flag has fifty stars.' },
  'b-cuba': { word: 'Cuba', say: 'KIÚ-ba', line: 'The capital of Cuba is Havana.' },
  'b-colombia': { word: 'Colombia', say: 'ko-LÓM-bia', line: 'The capital of Colombia is Bogotá. It has great coffee.' },
  'b-argentina': { word: 'Argentina', say: 'ar-yen-TÍ-na', line: 'The capital of Argentina is Buenos Aires.' },
  'b-puertorico': { word: 'Puerto Rico', say: 'PUÉR-to RÍ-kou', line: 'The capital of Puerto Rico is San Juan.' },
  'b-venezuela': { word: 'Venezuela', say: 've-ne-SUÉI-la', line: 'The capital of Venezuela is Caracas.' },
  'b-peru': { word: 'Peru', say: 'pe-RÚ', line: 'The capital of Peru is Lima.' },
  'b-chile': { word: 'Chile', say: 'CHÍ-li', line: 'The capital of Chile is Santiago.' },
  'b-dominicana': { word: 'Dominican Republic', say: 'do-MÍ-ni-kan ri-PÁ-blik', line: 'The capital is Santo Domingo.' },
  'b-brasil': { word: 'Brazil', say: 'bra-SÍL', line: 'The capital of Brazil is Brasília.' },
  'b-canada': { word: 'Canada', say: 'KÁ-na-da', line: 'The capital of Canada is Ottawa.' },

  // Animales asombrosos
  'a-abeja': { word: 'Bee', say: 'bi', line: 'The bee looks for flowers.' },
  'a-jirafa': { word: 'Giraffe', say: 'yi-RÁF', line: 'The giraffe is very tall.' },
  'a-canguro': { word: 'Kangaroo', say: 'kan-ga-RÚ', line: 'The kangaroo has a baby in its pouch.' },
  'a-cocodrilo': { word: 'Crocodile', say: 'KRÓ-ko-dail', line: 'The crocodile has many teeth.' },
  'a-buho': { word: 'Owl', say: 'aul', line: 'The owl sees very well at night.' },
  'a-delfin': { word: 'Dolphin', say: 'DÓL-fin', line: 'The dolphin is not a fish.' },
  'a-flamenco': { word: 'Flamingo', say: 'fla-MÍN-gou', line: 'The flamingo is pink.' },
  'a-perezoso': { word: 'Sloth', say: 'slouz', line: 'The sloth is very slow.' },
  'a-leopardo': { word: 'Leopard', say: 'LÉ-pard', line: 'The leopard climbs trees.' },
  'a-pulpo': { word: 'Octopus', say: 'ÓK-to-pus', line: 'The octopus has eight arms.' },
  'a-tiburon': { word: 'Shark', say: 'shark', line: 'The shark lives in the sea.' },
  'a-ballena': { word: 'Blue whale', say: 'blu uéil', line: 'The blue whale is the biggest animal.' },

  // Figuras mágicas
  'f-rombo': { word: 'Diamond', say: 'DÁI-mond', line: 'This shape has four equal sides.' },
  'f-trapecio': { word: 'Trapezoid', say: 'TRÁ-pe-soid', line: 'A trapezoid has four sides.' },
  'f-pentagono': { word: 'Pentagon', say: 'PÉN-ta-gon', line: 'A pentagon has five sides.' },
  'f-hexagono': { word: 'Hexagon', say: 'JÉK-sa-gon', line: 'A hexagon has six sides.' },
  'f-corazon': { word: 'Heart', say: 'jart', line: 'I draw a heart for my family.' },
  'f-octagono': { word: 'Octagon', say: 'ÓK-ta-gon', line: 'A stop sign is an octagon.' },
  'f-estrella': { word: 'Star', say: 'star', line: 'A star has five points.' },
  'f-esfera': { word: 'Sphere', say: 'sfir', line: 'A ball is a sphere.' },
  'f-cilindro': { word: 'Cylinder', say: 'SÍ-lin-der', line: 'A can is a cylinder.' },
  'f-cono': { word: 'Cone', say: 'koun', line: 'An ice cream cone is a cone.' },
  'f-cubo': { word: 'Cube', say: 'kiub', line: 'A cube has six faces.' },
  'f-piramide': { word: 'Pyramid', say: 'PÍ-ra-mid', line: 'Egypt has big pyramids.' },

  // El espacio
  'e-mercurio': { word: 'Mercury', say: 'MÉR-kiu-ri', line: 'Mercury is the smallest planet.' },
  'e-venus': { word: 'Venus', say: 'VÍ-nus', line: 'Venus is the hottest planet.' },
  'e-tierra': { word: 'Earth', say: 'erz', line: 'Earth is our home.' },
  'e-marte': { word: 'Mars', say: 'mars', line: 'Mars is the red planet.' },
  'e-fugaz': { word: 'Shooting star', say: 'SHÚ-ting star', line: 'A shooting star is a small rock.' },
  'e-urano': { word: 'Uranus', say: 'IÚ-ra-nus', line: 'Uranus turns on its side.' },
  'e-neptuno': { word: 'Neptune', say: 'NÉP-tun', line: 'Neptune is very cold.' },
  'e-pluton': { word: 'Pluto', say: 'PLÚ-tou', line: 'Pluto is a dwarf planet.' },
  'e-sol': { word: 'Sun', say: 'san', line: 'The Sun gives us light.' },
  'e-jupiter': { word: 'Jupiter', say: 'YÚ-pi-ter', line: 'Jupiter is the biggest planet.' },
  'e-saturno': { word: 'Saturn', say: 'SÁ-tern', line: 'Saturn has rings of ice and rock.' },
  'e-galaxia': { word: 'Milky Way', say: 'MÍL-ki uei', line: 'The Milky Way is our galaxy.' },

  // Banderas del mundo
  'b-espana': { word: 'Spain', say: 'spein', line: 'The capital of Spain is Madrid.' },
  'b-francia': { word: 'France', say: 'frans', line: 'The capital of France is Paris.' },
  'b-italia': { word: 'Italy', say: 'Í-ta-li', line: 'The capital of Italy is Rome.' },
  'b-alemania': { word: 'Germany', say: 'YÉR-ma-ni', line: 'The capital of Germany is Berlin.' },
  'b-japon': { word: 'Japan', say: 'ya-PÁN', line: 'The capital of Japan is Tokyo.' },
  'b-suiza': { word: 'Switzerland', say: 'SUÍT-ser-land', line: 'The capital of Switzerland is Bern.' },
  'b-china': { word: 'China', say: 'CHÁI-na', line: 'The capital of China is Beijing.' },
  'b-india': { word: 'India', say: 'ÍN-dia', line: 'The capital of India is New Delhi.' },
  'b-reinounido': { word: 'United Kingdom', say: 'iu-NÁI-ted KÍNG-dom', line: 'The capital of the United Kingdom is London.' },
  'b-corea': { word: 'South Korea', say: 'sauz ko-RÍ-a', line: 'The capital of South Korea is Seoul.' },
  'b-egipto': { word: 'Egypt', say: 'Í-yipt', line: 'The capital of Egypt is Cairo.' },
  'b-australia': { word: 'Australia', say: 'os-TRÉI-lia', line: 'The capital of Australia is Canberra.' },

  // Música
  'm-campana': { word: 'Bell', say: 'bel', line: 'The bell goes ding, dong!' },
  'm-tambor': { word: 'Drum', say: 'dram', line: 'I play the drum with two sticks.' },
  'm-guitarra': { word: 'Guitar', say: 'gui-TÁR', line: 'The guitar has six strings.' },
  'm-trompeta': { word: 'Trumpet', say: 'TRÁM-pet', line: 'You blow into the trumpet.' },
  'm-piano': { word: 'Piano', say: 'pi-Á-nou', line: 'The piano has black and white keys.' },
  'm-banjo': { word: 'Banjo', say: 'BÁN-you', line: 'The banjo is like a guitar.' },
  'm-violin': { word: 'Violin', say: 'vai-o-LÍN', line: 'The violin has four strings.' },
  'm-saxofon': { word: 'Saxophone', say: 'SÁK-so-foun', line: 'The saxophone is shiny like gold.' },

  // Legendarios
  'l-primeros': { word: 'Fire dragon', say: 'FÁI-er DRÁ-gon', line: 'You finished your first stickers!' },
  'l-america': { word: 'Statue of Liberty', say: 'STÁ-chu ov LÍ-ber-ti', line: 'It is in New York.' },
  'l-animales': { word: 'Peacock', say: 'PÍ-kok', line: 'The peacock opens its colorful tail.' },
  'l-figuras': { word: 'Diamond', say: 'DÁI-mond', line: 'A diamond is very hard.' },
  'l-espacio': { word: 'Flying saucer', say: 'FLÁI-ing SÓ-ser', line: 'You explored all of space!' },
  'l-mundo': { word: 'Magic castle', say: 'MÁ-yik KÁ-sel', line: 'You traveled around the world!' },
  'l-musica': { word: 'Music circus', say: 'MIÚ-sik SÉR-kus', line: 'Now you have your own band!' },
  'l-todo': { word: 'Genie of the lamp', say: 'YÍ-ni ov de lamp', line: 'You finished the whole album! You are a legend!' },
};

/** El inglés de un sticker (undefined si es uno nuevo que aún no tiene). */
export const stickerEn = (id: string): StickerEn | undefined => STICKERS_EN[id];
