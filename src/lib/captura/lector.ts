/* DRVN · Lector de anuncios por reglas.
   Porte a TypeScript de docs/design/captura/lector.js: misma API (`leer`) y mismos resultados.
   v = valor normalizado, s = fragmento del texto original que lo justifica.
   Todo corre en el dispositivo; no hace llamadas de red ni conoce el esquema de BR-28. */

export const LECTOR_VERSION = "1";

export type CampoLeido =
  | "marca" | "modelo" | "version" | "anio" | "km" | "unidad" | "precio" | "ciudad" | "estado" | "transmision" | "velocidades"
  | "traccion" | "carroceria" | "cilindros" | "config" | "litros" | "aspiracion" | "colorExt" | "colorInt" | "volante"
  | "factura" | "origen" | "emplacado" | "tenencias";
export type Detectado = { v: string | number; s: string | null };
export type TipoDetalle = "Motor" | "Suspensión" | "Rines y llantas" | "Frenos" | "Escape" | "Carrocería" | "Interior" | "Electrónica" | "Tren motriz" | "Otro";
export type DetalleLeido = { tipo: TipoDetalle; descripcion: string };
export type BloqueLeido = { tiene: boolean | null; items: DetalleLeido[]; s: string | null };
export type ServicioLeido = { fecha: string | null; odometro: number | null; descripcion: string; comprobante: true | null };
export type LecturaAnuncio = {
  campos: Partial<Record<CampoLeido, Detectado>>;
  servicios: ServicioLeido[];
  problemas: BloqueLeido;
  mods: BloqueLeido;
  historia: string | null;
  notas: string[];
};



// ---------- utilidades ----------
const sinAcento = (c: string) => c.normalize('NFD').replace(/[̀-ͯ]/g, '');
// Normaliza conservando longitud (1 code point -> 1 code point) para poder recortar el original.
export function normalizar(t: string): string { return [...t].map(c => { const n = sinAcento(c).toLowerCase(); return n.length === c.length ? n : c; }).join(''); }
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const B = '(?<![a-z0-9])', E = '(?![a-z0-9])'; // límites de palabra que respetan ñ ya normalizada
const rx = (src: string, f = 'g') => new RegExp(src, f);
const ANIO_MAX = new Date().getFullYear() + 1;

function num(str: string | null | undefined, mult?: string | null): number | null {
  if (str == null) return null;
  const s = String(str).trim().replace(/\s+/g, '');
  let n;
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) n = parseInt(s.replace(/[.,]/g, ''), 10);
  else if (/^\d+[.,]\d{1,2}$/.test(s)) n = parseFloat(s.replace(',', '.'));
  else n = parseInt(s.replace(/[^\d]/g, ''), 10);
  if (isNaN(n)) return null;
  const m = (mult || '').toLowerCase();
  if (/^(mil|k)$/.test(m)) n *= 1000;
  else if (/^(millones?|mdp|m|mm)$/.test(m)) n *= 1000000;
  return Math.round(n);
}
const NUM = '(\\d{1,3}(?:[.,\\s]\\d{3})+|\\d+(?:[.,]\\d{1,2})?)';

// ---------- catálogo ----------
// m: modelo -> alias. Los alias con * permiten deducir la marca aunque no se mencione.
const MARCAS: Record<string, { a: string[]; m: Record<string, string[]> }> = {
  'Acura': { a: ['acura'], m: { 'Integra': ['integra*'], 'NSX': ['nsx*'], 'RSX': ['rsx*'], 'TL': ['tl'], 'TSX': ['tsx*'] } },
  'Alfa Romeo': { a: ['alfa romeo', 'alfa'], m: { 'Giulia': ['giulia*'], 'Stelvio': ['stelvio*'], '4C': ['4c'], 'Mito': ['mito'], 'Spider': ['spider'], 'GTV': ['gtv'] } },
  'Aston Martin': { a: ['aston martin', 'aston'], m: { 'Vantage': ['vantage*'], 'DB9': ['db9*'], 'DB11': ['db11*'], 'DBS': ['dbs'] } },
  'Audi': { a: ['audi'], m: { 'A1': ['a1'], 'A3': ['a3'], 'A4': ['a4'], 'A5': ['a5'], 'A6': ['a6'], 'S3': ['s3'], 'S4': ['s4'], 'S5': ['s5'], 'RS3': ['rs3*', 'rs 3'], 'RS4': ['rs4*'], 'RS5': ['rs5*'], 'RS6': ['rs6*'], 'TT': ['tt', 'tts', 'tt rs'], 'R8': ['r8*'], 'Q5': ['q5'], 'Q7': ['q7'], 'Quattro': ['ur quattro'] } },
  'BMW': { a: ['bmw'], m: {} },
  'Buick': { a: ['buick'], m: { 'Regal': ['regal'], 'Skylark': ['skylark*'], 'Riviera': ['riviera*'], 'Grand National': ['grand national*'] } },
  'Cadillac': { a: ['cadillac'], m: { 'Escalade': ['escalade*'], 'CTS': ['cts', 'cts-v'], 'DeVille': ['deville*', 'de ville'], 'Eldorado': ['eldorado*'] } },
  'Chevrolet': { a: ['chevrolet', 'chevy', 'chevrolet chevy'], m: { 'Camaro': ['camaro*'], 'Corvette': ['corvette*', 'vette'], 'Chevelle': ['chevelle*'], 'Impala': ['impala*'], 'Nova': ['nova'], 'Malibu': ['malibu*'], 'El Camino': ['el camino*'], 'Silverado': ['silverado*'], 'Cheyenne': ['cheyenne*'], 'C10': ['c10*', 'c-10*'], 'Suburban': ['suburban*'], 'Blazer': ['blazer'], 'Tahoe': ['tahoe*'], 'Chevy': ['chevy monza', 'chevy pop', 'chevy'], 'Monza': ['monza'], 'Cruze': ['cruze*'], 'Sonic': ['sonic'], 'Spark': ['spark'], 'Aveo': ['aveo*'], 'Optra': ['optra*'], 'S10': ['s10*', 's-10*'], 'Bel Air': ['bel air*'], 'Caprice': ['caprice*'] } },
  'Chrysler': { a: ['chrysler'], m: { '300': ['300c', '300'], 'PT Cruiser': ['pt cruiser*'], 'Crossfire': ['crossfire*'], 'Shadow': ['shadow'], 'Phantom': ['phantom'] } },
  'Datsun': { a: ['datsun'], m: { '240Z': ['240z*'], '260Z': ['260z*'], '280Z': ['280z*'], '510': ['510'], 'Sedán': ['sedan'] } },
  'Dodge': { a: ['dodge'], m: { 'Challenger': ['challenger*'], 'Charger': ['charger*'], 'Viper': ['viper*'], 'Dart': ['dart'], 'Neon': ['neon'], 'Ram': ['ram'], 'Durango': ['durango'], 'Coronet': ['coronet*'], 'Attitude': ['attitude*'], 'Journey': ['journey'], 'Stratus': ['stratus*'] } },
  'Ferrari': { a: ['ferrari'], m: { '308': ['308'], '328': ['328'], '348': ['348'], 'F355': ['f355*', '355'], '360': ['360 modena*', '360'], 'F430': ['f430*', '430'], '458': ['458 italia*', '458'], '488': ['488*'], 'California': ['california'], 'Roma': ['roma'], 'Portofino': ['portofino*'], 'Testarossa': ['testarossa*'] } },
  'Fiat': { a: ['fiat'], m: { '500': ['500', 'cinquecento*'], 'Uno': ['uno'], 'Palio': ['palio*'], 'Mobi': ['mobi'], '124 Spider': ['124 spider*', '124'] } },
  'Ford': { a: ['ford'], m: { 'Mustang': ['mustang*'], 'Bronco': ['bronco*'], 'F-150': ['f-150*', 'f150*', 'lobo*'], 'F-100': ['f-100*', 'f100*'], 'Ranger': ['ranger'], 'Raptor': ['raptor*'], 'Thunderbird': ['thunderbird*'], 'Falcon': ['falcon'], 'Galaxie': ['galaxie*'], 'Maverick': ['maverick'], 'Focus': ['focus'], 'Fiesta': ['fiesta'], 'Ikon': ['ikon*'], 'Escort': ['escort'], 'Explorer': ['explorer'], 'GT': ['ford gt'], 'Fairmont': ['fairmont*'], 'Ka': ['ka'], 'Fusion': ['fusion'] } },
  'GMC': { a: ['gmc'], m: { 'Sierra': ['sierra'], 'Yukon': ['yukon*'], 'Jimmy': ['jimmy'] } },
  'Honda': { a: ['honda'], m: { 'Civic': ['civic*'], 'Accord': ['accord*'], 'CR-V': ['cr-v*', 'crv*'], 'Fit': ['fit'], 'S2000': ['s2000*', 's 2000'], 'Prelude': ['prelude*'], 'CRX': ['crx*', 'cr-x*'], 'Element': ['element'], 'Odyssey': ['odyssey'], 'Pilot': ['pilot'], 'Del Sol': ['del sol*'], 'NSX': ['nsx'] } },
  'Hyundai': { a: ['hyundai'], m: { 'Elantra': ['elantra*'], 'Veloster': ['veloster*'], 'Tucson': ['tucson'], 'Genesis': ['genesis coupe'], 'Grand i10': ['i10'] } },
  'Infiniti': { a: ['infiniti'], m: { 'G35': ['g35*'], 'G37': ['g37*'], 'Q50': ['q50*'], 'Q60': ['q60*'], 'FX35': ['fx35*'] } },
  'Jaguar': { a: ['jaguar', 'jag'], m: { 'E-Type': ['e-type*', 'e type*', 'etype*'], 'F-Type': ['f-type*', 'f type*', 'ftype*'], 'XK': ['xk8*', 'xkr*', 'xk'], 'XJ': ['xj6*', 'xj8*', 'xjr*', 'xj'], 'XF': ['xf'], 'S-Type': ['s-type*', 's type'] } },
  'Jeep': { a: ['jeep'], m: { 'Wrangler': ['wrangler*'], 'CJ': ['cj5*', 'cj-5*', 'cj7*', 'cj-7*', 'cj'], 'Cherokee': ['cherokee*'], 'Grand Cherokee': ['grand cherokee*'], 'Gladiator': ['gladiator*'], 'Renegade': ['renegade*'], 'Liberty': ['liberty'], 'Willys': ['willys*'], 'Comanche': ['comanche*'] } },
  'Kia': { a: ['kia'], m: { 'Rio': ['rio'], 'Forte': ['forte*'], 'Stinger': ['stinger*'], 'Soul': ['soul'], 'Sportage': ['sportage*'] } },
  'Lamborghini': { a: ['lamborghini', 'lambo'], m: { 'Huracán': ['huracan*'], 'Gallardo': ['gallardo*'], 'Aventador': ['aventador*'], 'Urus': ['urus*'], 'Murciélago': ['murcielago*'] } },
  'Land Rover': { a: ['land rover', 'landrover', 'range rover'], m: { 'Defender': ['defender*'], 'Discovery': ['discovery'], 'Range Rover': ['range rover*'], 'Evoque': ['evoque*'] } },
  'Lexus': { a: ['lexus'], m: { 'IS': ['is300', 'is 300', 'is250', 'is350', 'is f', 'is'], 'LS': ['ls400*', 'ls 400', 'ls430', 'ls'], 'SC': ['sc300*', 'sc400*', 'sc430*'], 'GS': ['gs300', 'gs400', 'gs'], 'RX': ['rx300', 'rx350', 'rx'], 'LFA': ['lfa*'], 'RC': ['rc f', 'rc350', 'rc'] } },
  'Lincoln': { a: ['lincoln'], m: { 'Continental': ['continental'], 'Town Car': ['town car*'], 'Navigator': ['navigator'], 'Mark': ['mark v', 'mark vii', 'mark viii'] } },
  'Lotus': { a: ['lotus'], m: { 'Elise': ['elise*'], 'Exige': ['exige*'], 'Evora': ['evora*'], 'Esprit': ['esprit*'] } },
  'Maserati': { a: ['maserati'], m: { 'Ghibli': ['ghibli*'], 'Quattroporte': ['quattroporte*'], 'GranTurismo': ['granturismo*', 'gran turismo'], 'Levante': ['levante*'], 'MC20': ['mc20*'] } },
  'Mazda': { a: ['mazda'], m: { 'MX-5': ['mx-5*', 'mx5*', 'miata*', 'mx 5'], 'RX-7': ['rx-7*', 'rx7*'], 'RX-8': ['rx-8*', 'rx8*'], 'Mazda 3': ['mazda 3', 'mazda3*', 'mazdaspeed 3*', 'speed 3'], 'Mazda 2': ['mazda 2', 'mazda2*'], 'Mazda 6': ['mazda 6', 'mazda6*'], 'CX-5': ['cx-5*', 'cx5*'], 'CX-3': ['cx-3*', 'cx3*'], 'CX-30': ['cx-30*', 'cx30*'], 'B2000': ['b2000*', 'b2200*'] } },
  'McLaren': { a: ['mclaren'], m: { '570S': ['570s*'], '720S': ['720s*'], 'MP4-12C': ['12c', 'mp4'], 'GT': ['gt'] } },
  'Mercedes-Benz': { a: ['mercedes-benz', 'mercedes benz', 'mercedes', 'benz'], m: {} },
  'MG': { a: ['mg'], m: { 'MGB': ['mgb*'], 'Midget': ['midget*'], 'MG5': ['mg5'], 'ZS': ['zs'] } },
  'Mini': { a: ['mini cooper', 'mini'], m: { 'Cooper': ['cooper', 'john cooper works', 'jcw'], 'Countryman': ['countryman*'], 'Clubman': ['clubman*'] } },
  'Mitsubishi': { a: ['mitsubishi'], m: { 'Lancer': ['lancer*', 'evo'], 'Eclipse': ['eclipse*'], '3000GT': ['3000gt*'], 'Montero': ['montero*'], 'Pajero': ['pajero*'], 'L200': ['l200*'], 'Outlander': ['outlander*'] } },
  'Nissan': { a: ['nissan'], m: { 'Tsuru': ['tsuru*'], 'Sentra': ['sentra*'], 'Versa': ['versa'], 'Altima': ['altima*'], 'Maxima': ['maxima*'], '350Z': ['350z*', '350 z'], '370Z': ['370z*', '370 z'], '300ZX': ['300zx*', '300 zx'], 'Z': ['nissan z', 'fairlady'], 'GT-R': ['gt-r*', 'gtr*'], 'Skyline': ['skyline*'], 'Silvia': ['silvia*', 's13', 's14', 's15'], '240SX': ['240sx*'], 'Frontier': ['frontier*'], 'NP300': ['np300*', 'estaquitas'], 'Pathfinder': ['pathfinder*'], 'X-Trail': ['x-trail*', 'xtrail*'], 'March': ['march'], 'Pick-up': ['d21*', 'hardbody*'], 'Patrol': ['patrol'] } },
  'Peugeot': { a: ['peugeot'], m: { '206': ['206'], '208': ['208'], '306': ['306'], '308': ['308'], 'RCZ': ['rcz*'] } },
  'Plymouth': { a: ['plymouth'], m: { 'Barracuda': ['barracuda*', 'cuda'], 'Road Runner': ['road runner*', 'roadrunner*'], 'Fury': ['fury'] } },
  'Pontiac': { a: ['pontiac'], m: { 'Firebird': ['firebird*', 'trans am*'], 'GTO': ['gto'], 'Fiero': ['fiero*'], 'Solstice': ['solstice*'], 'G6': ['g6'], 'Matiz': ['matiz*'] } },
  'Porsche': { a: ['porsche'], m: { '911': ['911', '964', '993', '996', '997', '991', '992', '930'], 'Boxster': ['boxster*'], 'Cayman': ['cayman*'], '718': ['718'], '944': ['944'], '928': ['928'], '924': ['924'], '914': ['914'], '356': ['356'], 'Cayenne': ['cayenne*'], 'Macan': ['macan*'], 'Panamera': ['panamera*'], 'Taycan': ['taycan*'] } },
  'Renault': { a: ['renault'], m: { 'R5': ['r5', 'renault 5'], 'Clio': ['clio*'], 'Mégane': ['megane*'], 'Twingo': ['twingo*'], 'Alpine': ['alpine'], 'Duster': ['duster'], 'Sandero': ['sandero*'] } },
  'Seat': { a: ['seat'], m: { 'León': ['leon cupra', 'leon'], 'Ibiza': ['ibiza*'], 'Córdoba': ['cordoba'], 'Toledo': ['toledo'], 'Ateca': ['ateca*'] } },
  'Subaru': { a: ['subaru'], m: { 'Impreza': ['impreza*'], 'WRX': ['wrx*'], 'STI': ['sti'], 'BRZ': ['brz*'], 'Forester': ['forester*'], 'Outback': ['outback*'], 'Legacy': ['legacy'] } },
  'Suzuki': { a: ['suzuki'], m: { 'Swift': ['swift'], 'Jimny': ['jimny*'], 'Samurai': ['samurai*'], 'Vitara': ['vitara*'], 'Ignis': ['ignis'] } },
  'Tesla': { a: ['tesla'], m: { 'Model 3': ['model 3'], 'Model S': ['model s'], 'Model Y': ['model y'], 'Model X': ['model x'] } },
  'Toyota': { a: ['toyota'], m: { 'Supra': ['supra*'], 'Celica': ['celica*'], 'MR2': ['mr2*', 'mr-2*'], 'GR86': ['gr86*', 'gr 86', '86'], 'Corolla': ['corolla*'], 'Camry': ['camry*'], 'Tacoma': ['tacoma*'], 'Hilux': ['hilux*'], 'Land Cruiser': ['land cruiser*', 'fj40*', 'fj60', 'fj62', 'fj80'], 'FJ Cruiser': ['fj cruiser*'], '4Runner': ['4runner*', '4 runner'], 'Tundra': ['tundra*'], 'Yaris': ['yaris*'], 'Prius': ['prius*'], 'Sienna': ['sienna'], 'RAV4': ['rav4*', 'rav 4'], 'GR Yaris': ['gr yaris*'] } },
  'Volkswagen': { a: ['volkswagen', 'vw', 'volks'], m: { 'Sedán': ['vocho*', 'sedan', 'escarabajo*', 'beetle clasico', 'bocho*'], 'Beetle': ['beetle', 'new beetle*', 'beatle'], 'Golf': ['golf*', 'caribe golf'], 'GTI': ['gti'], 'Jetta': ['jetta*', 'bora*', 'clasico'], 'Passat': ['passat*'], 'Corrado': ['corrado*'], 'Scirocco': ['scirocco*'], 'Combi': ['combi*', 'kombi*', 'transporter', 'vanagon*'], 'Caribe': ['caribe*'], 'Atlantic': ['atlantic*'], 'Safari': ['safari'], 'Brasilia': ['brasilia*'], 'Polo': ['polo'], 'Vento': ['vento*'], 'Pointer': ['pointer*'], 'Golf R': ['golf r'], 'Amarok': ['amarok*'], 'Tiguan': ['tiguan*'], 'Karmann Ghia': ['karmann ghia*', 'karman ghia*', 'karmann*'] } },
  'Volvo': { a: ['volvo'], m: { '240': ['240'], 'XC90': ['xc90*'], 'XC60': ['xc60*'], 'V60': ['v60'], 'S60': ['s60'], 'C30': ['c30'], 'P1800': ['p1800*'] } },
  'Triumph': { a: ['triumph'], m: { 'Spitfire': ['spitfire*'], 'TR6': ['tr6*'], 'TR4': ['tr4*'], 'GT6': ['gt6*'] } },
};
// Orden: alias más largo primero para que "grand cherokee" gane sobre "cherokee".
type Modelo = { marca: string; modelo: string; alias: string; infer: boolean };
const MODELOS: Modelo[] = [];
for (const [marca, d] of Object.entries(MARCAS)) for (const [modelo, al] of Object.entries(d.m)) for (const a of al) {
  const infer = a.endsWith('*'); const alias = a.replace(/\*$/, '');
  MODELOS.push({ marca, modelo, alias, infer });
}
MODELOS.sort((x, y) => y.alias.length - x.alias.length);

const VERSIONES = ['mk1', 'mk2', 'mk3', 'mk4', 'mk5', 'mk6', 'mk7', 'mk8', 'cabriolet', 'type r', 'type s', 'type-r', 'si', 'gti', 'gli', 'glx', 'gls', 'gt', 'gts', 'gt3', 'gt3 rs', 'gt2', 'gt500', 'gt350', 'rs', 'r', 'ss', 'srt', 'srt8', 'srt-8', 'srt4', 'srt-4', 'hellcat', 'scat pack', 'r/t', 'rt', 'sxt', 'shelby', 'mach 1', 'boss 302', 'bullitt', 'sti', 'wrx', 'nismo', 'amg', 'm sport', 'm-sport', 'turbo s', 'turbo', 'carrera 4s', 'carrera s', 'carrera 4', 'carrera', 'targa', 'speedster', 'spyder', 'gt4', 'limited', 'premium', 'highline', 'comfortline', 'trendline', 'sportline', 'exclusive', 'gli', 'cupra', 'fr', 'touring', 'sport', 'base', 'le', 'se', 'xle', 'xse', 'sr5', 'trd', 'trd pro', 'raptor', 'z28', 'z/28', 'ls', 'lt', 'ltz', 'zl1', 'z06', 'grand sport', 'stingray', 'rs6', 'evo', 'evolution', 'club', 'club sport', 'mazdaspeed', 'red sport', 'v-spec', 'vspec', 'competition', 'cs', 'csl', 'jcw', 'john cooper works', 's line', 'quattro', 'fox', 'hb', 'luxury', 'platinum', 'king ranch', 'lariat', 'xlt', 'denali', 'rubicon', 'sahara', 'trailhawk', 'overland', 'summit'];
VERSIONES.sort((a, b) => b.length - a.length);

const ESTADOS: Record<string, string[]> = {
  'Aguascalientes': ['aguascalientes', 'ags'], 'Baja California': ['baja california', 'bc'], 'Baja California Sur': ['baja california sur', 'bcs'],
  'Campeche': ['campeche'], 'Chiapas': ['chiapas'], 'Chihuahua': ['chihuahua', 'chih'], 'Ciudad de México': ['ciudad de mexico', 'cdmx', 'df', 'd.f.', 'mexico df'],
  'Coahuila': ['coahuila', 'coah'], 'Colima': ['colima'], 'Durango': ['durango', 'dgo'], 'Estado de México': ['estado de mexico', 'edomex', 'edo mex', 'edo. mex', 'edo de mexico'],
  'Guanajuato': ['guanajuato', 'gto'], 'Guerrero': ['guerrero', 'gro'], 'Hidalgo': ['hidalgo', 'hgo'], 'Jalisco': ['jalisco', 'jal'], 'Michoacán': ['michoacan', 'mich'],
  'Morelos': ['morelos', 'mor'], 'Nayarit': ['nayarit'], 'Nuevo León': ['nuevo leon', 'nl', 'n.l.'], 'Oaxaca': ['oaxaca', 'oax'], 'Puebla': ['puebla', 'pue'],
  'Querétaro': ['queretaro', 'qro'], 'Quintana Roo': ['quintana roo', 'q roo', 'qroo'], 'San Luis Potosí': ['san luis potosi', 'slp'], 'Sinaloa': ['sinaloa', 'sin'],
  'Sonora': ['sonora', 'son'], 'Tabasco': ['tabasco', 'tab'], 'Tamaulipas': ['tamaulipas', 'tamps'], 'Tlaxcala': ['tlaxcala', 'tlax'], 'Veracruz': ['veracruz', 'ver'],
  'Yucatán': ['yucatan', 'yuc'], 'Zacatecas': ['zacatecas', 'zac'],
};
const CIUDADES: Record<string, string[]> = {
  'Monterrey': ['monterrey', 'mty'], 'San Pedro Garza García': ['san pedro garza garcia', 'san pedro', 'spgg'], 'San Nicolás de los Garza': ['san nicolas de los garza', 'san nicolas'],
  'Guadalupe': ['guadalupe nl', 'guadalupe'], 'Apodaca': ['apodaca'], 'Santa Catarina': ['santa catarina'], 'General Escobedo': ['escobedo'], 'García': ['garcia nl'], 'Juárez': ['juarez nl'], 'Santiago': ['santiago nl'], 'Cadereyta': ['cadereyta'],
  'Saltillo': ['saltillo'], 'Torreón': ['torreon'], 'Monclova': ['monclova'], 'Guadalajara': ['guadalajara', 'gdl'], 'Zapopan': ['zapopan'], 'Tlaquepaque': ['tlaquepaque'], 'Puerto Vallarta': ['puerto vallarta', 'vallarta'],
  'Querétaro': ['queretaro'], 'León': ['leon gto', 'leon guanajuato'], 'Irapuato': ['irapuato'], 'Celaya': ['celaya'], 'San Miguel de Allende': ['san miguel de allende'],
  'Puebla': ['puebla'], 'San Luis Potosí': ['san luis potosi', 'slp'], 'Aguascalientes': ['aguascalientes'], 'Mérida': ['merida'], 'Cancún': ['cancun'], 'Playa del Carmen': ['playa del carmen'],
  'Tijuana': ['tijuana', 'tj'], 'Mexicali': ['mexicali'], 'Ensenada': ['ensenada'], 'Hermosillo': ['hermosillo'], 'Chihuahua': ['chihuahua'], 'Ciudad Juárez': ['ciudad juarez', 'cd juarez', 'cd. juarez'],
  'Culiacán': ['culiacan'], 'Mazatlán': ['mazatlan'], 'Morelia': ['morelia'], 'Toluca': ['toluca'], 'Metepec': ['metepec'], 'Cuernavaca': ['cuernavaca'], 'Veracruz': ['veracruz puerto', 'boca del rio'], 'Xalapa': ['xalapa', 'jalapa'],
  'Oaxaca': ['oaxaca de juarez'], 'Tampico': ['tampico'], 'Reynosa': ['reynosa'], 'Matamoros': ['matamoros'], 'Nuevo Laredo': ['nuevo laredo'], 'Ciudad Victoria': ['ciudad victoria', 'cd victoria'],
  'Durango': ['durango'], 'Zacatecas': ['zacatecas'], 'Pachuca': ['pachuca'], 'Tuxtla Gutiérrez': ['tuxtla'], 'Villahermosa': ['villahermosa'], 'Acapulco': ['acapulco'], 'La Paz': ['la paz bcs'], 'Los Cabos': ['los cabos', 'cabo san lucas', 'san jose del cabo'],
  'Colima': ['colima'], 'Tepic': ['tepic'], 'Campeche': ['campeche'], 'Chetumal': ['chetumal'], 'Tlaxcala': ['tlaxcala'], 'Ciudad de México': ['ciudad de mexico', 'cdmx', 'df'],
};
const CIUDAD_ESTADO: Record<string, string> = {
  'Monterrey': 'Nuevo León', 'San Pedro Garza García': 'Nuevo León', 'San Nicolás de los Garza': 'Nuevo León', 'Guadalupe': 'Nuevo León', 'Apodaca': 'Nuevo León', 'Santa Catarina': 'Nuevo León', 'General Escobedo': 'Nuevo León', 'García': 'Nuevo León', 'Juárez': 'Nuevo León', 'Santiago': 'Nuevo León', 'Cadereyta': 'Nuevo León',
  'Saltillo': 'Coahuila', 'Torreón': 'Coahuila', 'Monclova': 'Coahuila', 'Guadalajara': 'Jalisco', 'Zapopan': 'Jalisco', 'Tlaquepaque': 'Jalisco', 'Puerto Vallarta': 'Jalisco', 'Querétaro': 'Querétaro', 'León': 'Guanajuato', 'Irapuato': 'Guanajuato', 'Celaya': 'Guanajuato', 'San Miguel de Allende': 'Guanajuato',
  'Puebla': 'Puebla', 'San Luis Potosí': 'San Luis Potosí', 'Aguascalientes': 'Aguascalientes', 'Mérida': 'Yucatán', 'Cancún': 'Quintana Roo', 'Playa del Carmen': 'Quintana Roo', 'Tijuana': 'Baja California', 'Mexicali': 'Baja California', 'Ensenada': 'Baja California', 'Hermosillo': 'Sonora', 'Chihuahua': 'Chihuahua', 'Ciudad Juárez': 'Chihuahua',
  'Culiacán': 'Sinaloa', 'Mazatlán': 'Sinaloa', 'Morelia': 'Michoacán', 'Toluca': 'Estado de México', 'Metepec': 'Estado de México', 'Cuernavaca': 'Morelos', 'Veracruz': 'Veracruz', 'Xalapa': 'Veracruz', 'Oaxaca': 'Oaxaca', 'Tampico': 'Tamaulipas', 'Reynosa': 'Tamaulipas', 'Matamoros': 'Tamaulipas', 'Nuevo Laredo': 'Tamaulipas', 'Ciudad Victoria': 'Tamaulipas',
  'Durango': 'Durango', 'Zacatecas': 'Zacatecas', 'Pachuca': 'Hidalgo', 'Tuxtla Gutiérrez': 'Chiapas', 'Villahermosa': 'Tabasco', 'Acapulco': 'Guerrero', 'La Paz': 'Baja California Sur', 'Los Cabos': 'Baja California Sur', 'Colima': 'Colima', 'Tepic': 'Nayarit', 'Campeche': 'Campeche', 'Chetumal': 'Quintana Roo', 'Tlaxcala': 'Tlaxcala', 'Ciudad de México': 'Ciudad de México',
};
const COLORES: Record<string, string> = { 'negro': 'Negro', 'negra': 'Negro', 'blanco': 'Blanco', 'blanca': 'Blanco', 'roja': 'Rojo', 'amarilla': 'Amarillo', 'morada': 'Morado', 'dorada': 'Dorado', 'plateada': 'Plata', 'gris oxford': 'Gris Oxford', 'gris': 'Gris', 'plata': 'Plata', 'plateado': 'Plata', 'rojo': 'Rojo', 'azul': 'Azul', 'verde': 'Verde', 'amarillo': 'Amarillo', 'naranja': 'Naranja', 'cafe': 'Café', 'marron': 'Café', 'beige': 'Beige', 'crema': 'Crema', 'vino': 'Vino', 'guinda': 'Guinda', 'dorado': 'Dorado', 'champagne': 'Champagne', 'champan': 'Champagne', 'morado': 'Morado', 'perla': 'Blanco perla', 'grafito': 'Grafito', 'oxford': 'Gris Oxford', 'arena': 'Arena', 'tan': 'Tan', 'cognac': 'Coñac', 'conac': 'Coñac', 'bronce': 'Bronce', 'turquesa': 'Turquesa', 'celeste': 'Azul celeste', 'marino': 'Azul marino' };
const MATERIALES: Record<string, string> = { 'piel': 'piel', 'cuero': 'piel', 'tela': 'tela', 'alcantara': 'alcantara', 'vinil': 'vinil', 'vinipiel': 'vinipiel', 'gamuza': 'gamuza' };

// ---------- lector ----------
export function leer(texto: string): LecturaAnuncio {
  const T = String(texto || '');
  const N = normalizar(T);
  const out: LecturaAnuncio = { campos: {}, servicios: [], problemas: { tiene: null, items: [], s: null }, mods: { tiene: null, items: [], s: null }, historia: null, notas: [] };
  const frag = (i: number, len: number) => { const a = Math.max(0, i - 18), b = Math.min(T.length, i + len + 18); return (a > 0 ? '…' : '') + T.slice(a, b).replace(/\s+/g, ' ').trim() + (b < T.length ? '…' : ''); };
  const set = (k: CampoLeido, v: string | number | null | undefined, i: number, len: number) => { if (v === null || v === undefined || v === '' || out.campos[k]) return; out.campos[k] = { v, s: i >= 0 ? frag(i, len) : null }; };
  const primero = (re: RegExp, src = N) => { re.lastIndex = 0; return re.exec(src); };
  const todos = (re: RegExp, src = N) => { re.lastIndex = 0; const r: RegExpExecArray[] = []; let m: RegExpExecArray | null; while ((m = re.exec(src))) { r.push(m); if (m[0] === '') re.lastIndex++; } return r; };
  const primeraLinea = N.split('\n').find(l => l.trim()) || '';
  const finTitulo = N.indexOf(primeraLinea) + primeraLinea.length;

  // zonas a excluir para otros números (teléfonos)
  const tel = todos(/(?<!\d)(?:\+?52[\s-]?)?(?:\d[\s-]?){10}(?!\d)/g).map(m => [m.index, m.index + m[0].length]);
  const enTel = (i: number) => tel.some(([a, b]) => i >= a && i < b);

  // --- kilometraje ---
  const KM = rx(`${B}${NUM}\\s*(mil|k)?\\s*(kms?|kilometros|kilometraje|km\\.|mi|millas)${E}`, 'g');
  const KM2 = rx(`(kilometraje|recorrido|odometro|kms?)\\s*[:=-]?\\s*${NUM}\\s*(mil|k)?\\s*(millas|mi)?`, 'g');
  let kmM: RegExpExecArray | null = null, kmV: number | null = null, kmU = 'km';
  for (const m of todos(KM)) { if (enTel(m.index)) continue; if (/(a los|cuando tenia|al llegar a|a sus)\s*$/.test(N.slice(Math.max(0, m.index - 14), m.index))) continue; const v = num(m[1], m[2]); if (v !== null && v >= 0 && v < 2000000) { kmM = m; kmV = v; kmU = /mi/.test(m[3]) ? 'millas' : 'km'; break; } }
  if (kmM === null) for (const m of todos(KM2)) { const v = num(m[2], m[3]); if (v !== null && v < 2000000) { kmM = m; kmV = v; kmU = m[4] ? 'millas' : 'km'; break; } }
  const zonasKm: [number, number][] = [];
  if (kmM) { set('km', kmV, kmM.index, kmM[0].length); out.campos.unidad = { v: kmU, s: null }; zonasKm.push([kmM.index, kmM.index + kmM[0].length]); }
  if (/(?:de |del )?(?:odometro|tablero) (?:en )?millas|marca millas|esta en millas/.test(N)) out.campos.unidad = { v: 'millas', s: null };
  const enKm = (i: number) => zonasKm.some(([a, b]) => i >= a && i < b);

  // --- precio ---
  const usd = /(usd|dlls?|dolares|dls|us\$|u\$s)/;
  const cands: { i: number; len: number; v: number | null; p: number }[] = [];
  const P1 = rx(`\\$\\s*${NUM}\\s*(mil|k|millones|millon|mdp|mm|m)?${E}`, 'g');
  const P2 = rx(`(precio|lo dejo en|remato en|pido|a la venta en|vendo en|costo|valor|en venta por)\\s*(?:de|:|=|-)?\\s*\\$?\\s*${NUM}\\s*(mil|k|millones|millon|mdp)?`, 'g');
  const P3 = rx(`${B}${NUM}\\s*(mil|k|millones|millon|mdp)?\\s*(pesos|mxn|m\\.?n\\.?)${E}`, 'g');
  const P5 = rx(`${B}${NUM}\\s*(millones|millon|mdp|mm)${E}`, 'g');
  const P4 = rx(`${B}${NUM}\\s*(mil|k)${E}(?!\\s*(kms?|kilo|mi${E}|millas|recorrid))`, 'g');
  for (const m of todos(P1)) cands.push({ i: m.index, len: m[0].length, v: num(m[1], m[2]), p: 3 });
  for (const m of todos(P2)) cands.push({ i: m.index, len: m[0].length, v: num(m[2], m[3]), p: 4 });
  for (const m of todos(P3)) cands.push({ i: m.index, len: m[0].length, v: num(m[1], m[2]), p: 3 });
  for (const m of todos(P4)) cands.push({ i: m.index, len: m[0].length, v: num(m[1], m[2]), p: 1 });
  for (const m of todos(P5)) cands.push({ i: m.index, len: m[0].length, v: num(m[1], m[2]), p: 2 });
  const okP = cands.filter(c => c.v && c.v >= 10000 && c.v <= 80000000 && !enKm(c.i) && !enTel(c.i)).sort((a, b) => b.p - a.p || a.i - b.i);
  if (okP.length) {
    const c = okP[0]; const cerca = N.slice(Math.max(0, c.i - 15), c.i + c.len + 15);
    if (usd.test(cerca)) out.notas.push('El precio parece estar en dólares: confirma el precio en pesos.');
    else set('precio', c.v, c.i, c.len);
    if (/(a tratar|negociable|escucho ofertas|platicable|tratable)/.test(N)) out.notas.push('El vendedor dice que el precio es negociable.');
  }
  const enPrecio = (i: number) => okP.some(c => i >= c.i && i < c.i + c.len);

  // --- marca y modelo ---
  let marca: string | null = null, marcaI = -1, marcaLen = 0;
  const marcasOrden = Object.entries(MARCAS).flatMap(([k, d]) => d.a.map(a => [k, a])).sort((a, b) => b[1].length - a[1].length);
  let mejor: { k: string; i: number; len: number } | null = null;
  for (const [k, a] of marcasOrden) {
    const m = primero(rx(`${B}${esc(a)}${E}`, 'g'));
    if (m && (mejor === null || m.index < mejor.i || (m.index === mejor.i && a.length > mejor.len))) mejor = { k, i: m.index, len: a.length };
  }
  if (mejor) { marca = mejor.k; marcaI = mejor.i; marcaLen = mejor.len; }
  let modelo: string | null = null, modeloI = -1, modeloLen = 0, version: string | null = null;
  const buscarModelo = (filtro: (mo: Modelo) => boolean) => {
    let r: { mo: Modelo; i: number; len: number; score: number } | null = null;
    for (const mo of MODELOS) {
      if (!filtro(mo)) continue;
      const re = rx(`${B}${esc(mo.alias)}${E}`, 'g');
      for (const m of todos(re)) {
        if (enPrecio(m.index) || enKm(m.index) || enTel(m.index)) continue;
        if (mo.marca === marca && mo.alias === 'sedan' && !/(vw|volkswagen|vocho|datsun)/.test(N)) continue;
        const score = (m.index < finTitulo ? 10 : 0) - m.index / 1000 + mo.alias.length / 100;
        if (!r || score > r.score) r = { mo, i: m.index, len: mo.alias.length, score };
        break;
      }
    }
    return r;
  };
  // BMW y Mercedes por patrón
  if (marca === 'BMW') {
    const m = primero(/(?<![a-z0-9])(m[1-8](?:\s?(?:competition|cs|csl))?|[1-8]\d{2}(?:[a-z]{1,2})?|z[1-8]|x[1-7](?:\s?m)?|i[3-8]|serie\s?[1-8])(?![a-z0-9])/g);
    if (m) {
      const t = m[1];
      if (/^serie/.test(t)) modelo = 'Serie ' + t.replace(/\D/g, '');
      else if (/^[1-8]\d{2}/.test(t)) { modelo = 'Serie ' + t[0]; version = t; }
      else modelo = t.toUpperCase().replace(/\s+/, ' ');
      modeloI = m.index; modeloLen = t.length;
    }
  } else if (marca === 'Mercedes-Benz') {
    const m = primero(/(?<![a-z0-9])(clk|slk|sls|slc|sl|cls|cla|gla|glb|glc|gle|gls|ml|gl|amg gt|clase [a-z]{1,3}|[abcegs])\s?-?\s?(\d{2,3})?(?:\s?(amg|kompressor|cgi|cdi))?(?![a-z0-9])/g);
    if (m && (m[2] || /^(clk|slk|sls|slc|sl|cls|cla|gla|glb|glc|gle|gls|ml|amg gt|clase)/.test(m[1]))) {
      const c = m[1];
      if (/^clase /.test(c)) modelo = 'Clase ' + c.slice(6).toUpperCase();
      else if (/^[abcegs]$/.test(c)) { modelo = 'Clase ' + c.toUpperCase(); version = (c.toUpperCase() + ' ' + (m[2] || '')).trim(); }
      else { modelo = c === 'amg gt' ? 'AMG GT' : c.toUpperCase(); if (m[2]) version = c.toUpperCase() + ' ' + m[2]; }
      if (m[3]) version = ((version || '') + ' ' + m[3].toUpperCase()).trim();
      modeloI = m.index; modeloLen = m[0].length;
    }
  }
  if (!modelo) {
    let r = marca ? buscarModelo(mo => mo.marca === marca) : null;
    if (!r) { r = buscarModelo(mo => mo.infer); if (r && !marca) { marca = r.mo.marca; marcaI = r.i; marcaLen = r.len; } else if (r && r.mo.marca !== marca) r = null; }
    if (r) { modelo = r.mo.modelo; modeloI = r.i; modeloLen = r.len; }
  }
  if (marca) set('marca', marca, marcaI, marcaLen);
  if (modelo) set('modelo', modelo, modeloI, modeloLen);

  // versión: palabras clave en las primeras dos líneas, después del modelo si se puede
  // Versión: solo en la primera frase (hasta coma, punto y coma o punto que no sea decimal).
  const cab = (N.split('\n').find(l => l.trim()) || '').split(/[,;]|\.(?!\d)/)[0].slice(0, 120);
  const desde = modeloI >= 0 && modeloI < cab.length ? modeloI + modeloLen : 0;
  const vs: [number, string][] = [];
  const usados: [number, number][] = [];
  for (const v of VERSIONES) {
    const m = rx(`${B}${esc(v)}${E}`, 'g'); m.lastIndex = desde; const r = m.exec(cab);
    if (r && !usados.some(([a, b]) => r.index < b && r.index + v.length > a) && !(modelo && normalizar(modelo) === v)) { vs.push([r.index, v]); usados.push([r.index, r.index + v.length]); }
  }
  if (vs.length) { const txt = vs.sort((a, b) => a[0] - b[0]).map(x => x[1]).join(' '); const vv = txt.replace(/\b([a-z])/g, c => c.toUpperCase()).replace(/\b(\d[a-z])\b/g, s => s.toUpperCase()).replace(/\bMk(\d)/g, "MK$1").replace(/\b(Gti|Gli|Gt|Gts|Gt3|Rs|Ss|Srt|Srt8|Sti|Wrx|Amg|Jcw|Le|Se|Xle|Xse|Sr5|Trd|Ls|Lt|Ltz|Zl1|Z06|Z28|Sxt|Rt|Glx|Gls|Si|Fr|Hb|Cs|Csl|Xlt|Gt4|Gt2|Gt500|Gt350)\b/g, s => s.toUpperCase()); version = version ? version + ' ' + vv : vv; }
  if (version) set('version', version, desde > 0 ? desde : -1, 10);

  // --- año ---
  let anioMejor = null;
  for (const m of todos(/(?<![\d$.,])(19[3-9]\d|20[0-4]\d)(?![\d.,]*\s*(?:km|cc|mil|kilo|pesos))(?!\d)/g)) {
    const v = +m[1]; if (v > ANIO_MAX || enPrecio(m.index) || enKm(m.index) || enTel(m.index)) continue;
    const antes = N.slice(Math.max(0, m.index - 14), m.index);
    let sc = 0;
    if (/(modelo|ano|del|my|version)\s*:?\s*$/.test(antes)) sc += 3;
    if (m.index < finTitulo) sc += 2;
    if (modeloI >= 0 && Math.abs(m.index - modeloI) < 30) sc += 2;
    if (/(en|desde|hace|servicio|el|cambio|factura|pagad[oa]s?|tenencias?|refrendo|hasta)\s*(de\s*)?$/.test(antes)) sc -= 3;
    if (!anioMejor || sc > anioMejor.sc) anioMejor = { v, i: m.index, sc };
  }
  if (anioMejor && anioMejor.sc > -2) set('anio', anioMejor.v, anioMejor.i, 4);

  // --- transmisión ---
  let m;
  if ((m = primero(/(?<![a-z])(estandar|std|manual|de palanca|mecanic[oa])(?![a-z])/g))) set('transmision', 'manual', m.index, m[0].length);
  else if ((m = primero(/(?<![a-z])(automatic[oa]|aut\.?|automatico|tiptronic|steptronic|cvt|dsg|pdk|smg|secuencial|dct|doble embrague)(?![a-z])/g))) set('transmision', 'automatica', m.index, m[0].length);
  if ((m = primero(/(?<!\d)([4-9]|10)\s*(velocidades|vel\.?|cambios|marchas)(?![a-z])/g))) set('velocidades', +m[1], m.index, m[0].length);

  // --- tracción ---
  if ((m = primero(/(?<![a-z0-9])(4x4|4wd|4 x 4)(?![a-z0-9])/g))) set('traccion', '4x4', m.index, m[0].length);
  else if ((m = primero(/(?<![a-z0-9])(awd|quattro|xdrive|4matic|4motion|sh-awd|traccion integral|traccion total|integral)(?![a-z0-9])/g))) set('traccion', 'integral', m.index, m[0].length);
  else if ((m = primero(/(?<![a-z0-9])(rwd|traccion trasera|propulsion trasera)(?![a-z0-9])/g))) set('traccion', 'trasera', m.index, m[0].length);
  else if ((m = primero(/(?<![a-z0-9])(fwd|traccion delantera)(?![a-z0-9])/g))) set('traccion', 'delantera', m.index, m[0].length);

  // --- carrocería ---
  const CARR: [string, RegExp][] = [['Convertible', /(?<![a-z])(convertible|cabrio|cabriolet|descapotable|roadster|spyder|spider|targa)(?![a-z])/g], ['Coupé', /(?<![a-z])(coupe|cupe|coupé|cupé|2 puertas)(?![a-z])/g], ['Pickup', /(?<![a-z])(pick ?-?up|troca|doble cabina|cabina sencilla)(?![a-z])/g], ['Wagon', /(?<![a-z])(wagon|vagoneta|familiar|avant|station)(?![a-z])/g], ['Hatchback', /(?<![a-z])(hatchback|hatch|hb|3 puertas|5 puertas)(?![a-z])/g], ['SUV', /(?<![a-z])(suv|camioneta)(?![a-z])/g], ['Sedán', /(?<![a-z])(sedan|4 puertas)(?![a-z])/g]];
  for (const [v, re] of CARR) { if (v === 'Sedán' && modelo === 'Sedán') continue; if ((m = primero(re))) { set('carroceria', v, m.index, m[0].length); break; } }

  // --- motor ---
  if ((m = primero(/(?<![a-z0-9])v\s?(6|8|10|12)(?![0-9])/g))) { set('cilindros', +m[1], m.index, m[0].length); set('config', 'V', m.index, m[0].length); }
  if ((m = primero(/(?<![a-z0-9])(\d{1,2})\s*(cil\.?|cilindros)(?![a-z])/g))) set('cilindros', +m[1], m.index, m[0].length);
  if ((m = primero(/(?<![a-z0-9])(?:[li]([3-6])|([3-6])\s*(?:cil\.?|cilindros)?\s*en linea)(?![a-z0-9])/g))) { set('cilindros', +(m[1] || m[2]), m.index, m[0].length); set('config', 'L', m.index, m[0].length); }
  if ((m = primero(/(?<![a-z])(boxer|bóxer|plano|flat ?[46])(?![a-z])/g))) set('config', 'boxer', m.index, m[0].length);
  if ((m = primero(/(?<![a-z])(rotativo|rotary|wankel|13b|20b)(?![a-z])/g))) { set('config', 'rotativo', m.index, m[0].length); }
  if ((m = primero(/(?<![\d.,$])(\d\.\d)t(?![a-z])/g))) { set('litros', parseFloat(m[1]), m.index, m[0].length); set('aspiracion', 'turbo', m.index, m[0].length); }
  if ((m = primero(/(?<![\d.,$])(\d\.\d)\s*(?:l|lt|lts|litros)(?![a-z])/g)) || (m = primero(/motor\s*(?:de\s*)?(\d\.\d)(?!\d)/g)) || (m = primero(/(?<![\d.,$])(\d\.\d)\s*(?=turbo|v\d|tfsi|tsi|fsi|vtec|i-vtec)/g))) { const l = parseFloat(m[1]); if (l >= 0.6 && l <= 8.5) set('litros', l, m.index, m[0].length); }
  else if ((m = primero(/(?:motor\s*(?:de\s*)?|(?<![\d$.,]))(\d{3,4})\s*(?:cc|c\.c\.|centimetros)(?![a-z])/g)) || (m = primero(/motor\s*(?:de\s*)?(1[0-9]00|[5-9]00|2[0-9]00)(?!\d)/g))) { const l = Math.round(+m[1] / 100) / 10; if (l >= 0.5 && l <= 8.5) set('litros', l, m.index, m[0].length); }
  if ((m = primero(/(?<![a-z])(biturbo|bi-turbo|bi turbo|twin ?-?turbo|doble turbo)(?![a-z])/g))) set('aspiracion', 'biturbo', m.index, m[0].length);
  else if ((m = primero(/(?<![a-z])(supercargad[oa]|supercharger|supercharged|compresor|kompressor)(?![a-z])/g))) set('aspiracion', 'supercargado', m.index, m[0].length);
  else if ((m = primero(/(?<![a-z])(turbo|turbocargad[oa]|tsi|tfsi|ecoboost)(?![a-z])/g))) set('aspiracion', 'turbo', m.index, m[0].length);
  else if ((m = primero(/(?<![a-z])(hibrid[oa]|hybrid)(?![a-z])/g))) set('aspiracion', 'hibrido', m.index, m[0].length);
  else if ((m = primero(/(?<![a-z])(100% electrico|electrico|ev)(?![a-z])/g)) && /(bateria|autonomia|carga)/.test(N)) { set('aspiracion', 'electrico', m.index, m[0].length); set('config', 'electrico', m.index, m[0].length); }
  else if ((m = primero(/(?<![a-z])(aspirado|atmosferico|naturalmente aspirado)(?![a-z])/g))) set('aspiracion', 'NA', m.index, m[0].length);

  // --- volante ---
  if ((m = primero(/(volante (?:a la |del lado )?derech[oa]|rhd|manejo derecho)/g))) set('volante', 'derecho', m.index, m[0].length);

  // --- colores ---
  const COL = Object.keys(COLORES).sort((a, b) => b.length - a.length).join('|');
  const reInt = rx(`(interior(?:es)?|vestiduras?|asientos|tapiceria)\\s*(?:de|en|:|color)?\\s*(?:(piel|cuero|tela|alcantara|vinil|vinipiel|gamuza)\\s*)?(?:color\\s*)?(${COL})?(?:\\s*(?:de|en)?\\s*(piel|cuero|tela|alcantara|vinil|vinipiel|gamuza))?`, 'g');
  let zonaInt = null;
  for (const r of todos(reInt)) { const mat = r[2] || r[4]; const col = r[3]; if (col || mat) { set('colorInt', [col ? COLORES[col] : null, mat ? MATERIALES[mat] : null].filter(Boolean).join(', '), r.index, r[0].length); zonaInt = [r.index, r.index + r[0].length]; break; } }
  if (!out.campos.colorInt && (m = primero(rx(`(piel|cuero|alcantara|vinipiel)\\s*(?:color\\s*)?(${COL})`, 'g')))) { set('colorInt', COLORES[m[2]] + ', ' + MATERIALES[m[1]], m.index, m[0].length); zonaInt = [m.index, m.index + m[0].length]; }
  const reExt = rx(`(?:color|exterior|pintura)\\s*(?:exterior)?\\s*:?\\s*(${COL})(?:\\s+(${COL}))?(?:\\s+(metalico|mate|perla|perlado))?`, 'g');
  const tono = (a: string, b?: string, c?: string) => [COLORES[a], b ? COLORES[b].toLowerCase() : null, c ? c.replace('metalico', 'metálico').replace('perlado', 'perla') : null].filter(Boolean).join(' ');
  if ((m = primero(reExt))) set('colorExt', tono(m[1], m[2], m[3]), m.index, m[0].length);
  else for (const r of todos(rx(`${B}(${COL})${E}(?:\\s+(${COL})${E})?(?:\\s+(metalico|mate))?`, 'g'))) { if (zonaInt && r.index >= zonaInt[0] && r.index < zonaInt[1]) continue; const ant = N.slice(Math.max(0, r.index - 25), r.index); if (/(interior|piel|asiento|vestidura|tela|cuero|rines|llantas|cofre|techo|franjas?)\s*(de\s*)?(color\s*)?$/.test(ant)) continue; set('colorExt', tono(r[1], r[2], r[3]), r.index, r[0].length); break; }

  // --- situación legal ---
  if ((m = primero(/carta\s*-?\s*factura/g))) set('factura', 'carta_factura', m.index, m[0].length);
  else if ((m = primero(/(refactura(?:do|da)?|factura de (?:aseguradora|seguro|lote|empresa)|re-?facturad[oa])/g))) set('factura', 'refactura', m.index, m[0].length);
  else if ((m = primero(/(factura original|factura de agencia|primera factura|factura de origen|factura nueva)/g))) set('factura', 'original', m.index, m[0].length);
  if ((m = primero(/(regularizad[oa]|onapafa|decreto|repuve regularizado)/g))) set('origen', 'regularizado', m.index, m[0].length);
  else if ((m = primero(/(importad[oa] (?:legal|legalizad[oa]|con pedimento)|legalizad[oa]|con pedimento|pedimento de importacion|importacion definitiva)/g))) set('origen', 'importado_legalizado', m.index, m[0].length);
  else if ((m = primero(/(?<![a-z])(nacional|de agencia mexicana|version mexicana)(?![a-z])/g))) set('origen', 'nacional', m.index, m[0].length);
  if (/(americano|fronterizo|chocolate|placas? (?:de )?(?:usa|texas|tx|gringas))/.test(N) && !out.campos.origen) out.notas.push('Menciona origen extranjero sin decir si está legalizado: pregunta por el pedimento.');
  const EST = Object.entries(ESTADOS).flatMap(([k, al]) => al.map(a => [k, a])).sort((a, b) => b[1].length - a[1].length);
  const reEst = (s: string) => EST.find(([, a]) => rx(`^${esc(a)}${E}`, '').test(s));
  for (const r of todos(/(placas?|emplacad[oa]|empadronad[oa])\s*(?:del|de|en|:)?\s*(?:el\s*)?(?:estado de\s*)?/g)) { const resto = N.slice(r.index + r[0].length, r.index + r[0].length + 30); const e = reEst(resto); if (e) { set('emplacado', e[0], r.index, r[0].length + e[1].length); break; } const c = Object.entries(CIUDADES).find(([, al]) => al.some(a => rx(`^${esc(a)}${E}`, '').test(resto))); if (c) { set('emplacado', CIUDAD_ESTADO[c[0]] || c[0], r.index, r[0].length + 8); break; } }
  if ((m = primero(/(tenencias?|refrendos?|derechos? vehiculares?)\s*(?:y\s*\w+\s*)?(?:pagad[oa]s?|al corriente|al dia|cubiert[oa]s?|liquidad[oa]s?|en orden)|(?:al corriente|al dia) (?:en|con) (?:tenencias?|refrendos?|pagos)|sin adeudos?/g))) set('tenencias', 'si', m.index, m[0].length);
  else if ((m = primero(/(debe|adeuda|adeudo de|pendientes? de pago (?:de )?)\s*(tenencias?|refrendos?)/g))) set('tenencias', 'no', m.index, m[0].length);

  // --- ubicación ---
  const CIU = Object.entries(CIUDADES).flatMap(([k, al]) => al.map(a => [k, a])).sort((a, b) => b[1].length - a[1].length);
  let ciu = null;
  for (const [k, a] of CIU) {
    for (const r of todos(rx(`${B}${esc(a)}${E}`, 'g'))) {
      const ant = N.slice(Math.max(0, r.index - 24), r.index);
      if (/(placas?|emplacad[oa]|empadronad[oa])\s*(de|del|en)?\s*$/.test(ant)) continue;
      if (k === 'Durango' && marca === 'Dodge' && modelo === 'Durango') continue;
      if (k === 'León' && /seat/.test(N)) continue;
      const antL = N.slice(Math.max(0, r.index - 60), r.index);
      let sc = (/(ubicad[oa]|ubicacion|en|zona|entrego en|cdad|ciudad)\s*:?\s*$/.test(ant) ? 2 : 0) + a.length / 50;
      if (/(ahora|actualmente|hoy|la tengo|lo tengo|esta en|se encuentra|ubicad[oa]|entrego|para verlo|disponible en)[^.]{0,30}$/.test(antL)) sc += 4;
      if (/(encontre|compre|traje|consegui|venia|era de|vivia|abandonad[oa]|origen|nacio|lo trajeron|vino de)[^.]{0,40}$/.test(antL)) sc -= 4;
      if (!ciu || sc > ciu.sc) ciu = { k, i: r.index, len: a.length, sc };
      break;
    }
  }
  if (ciu && ciu.sc <= -3) ciu = null;
  if (ciu) { set('ciudad', ciu.k, ciu.i, ciu.len); if (CIUDAD_ESTADO[ciu.k]) set('estado', CIUDAD_ESTADO[ciu.k], ciu.i, ciu.len); }
  if (!out.campos.estado) {
    let mejorE: { k: string; i: number; len: number; sc: number } | null = null;
    for (const [k, a] of EST) {
      if (a.length < 3) continue;
      for (const r of todos(rx(`${B}${esc(a)}${E}`, 'g'))) {
        const ant = N.slice(Math.max(0, r.index - 24), r.index);
        if (/(placas?|emplacad[oa])\s*(de|del|en)?\s*$/.test(ant)) continue;
        const antL = N.slice(Math.max(0, r.index - 60), r.index);
        let sc = 0;
        if (/(ahora|actualmente|la tengo|lo tengo|esta en|se encuentra|ubicad[oa]|entrego)[^.]{0,30}$/.test(antL)) sc += 4;
        if (/(encontre|compre|traje|consegui|venia|era de|abandonad[oa]|origen|vino de)[^.]{0,40}$/.test(antL)) sc -= 4;
        if (!mejorE || sc > mejorE.sc) mejorE = { k, i: r.index, len: a.length, sc };
      }
    }
    if (mejorE && mejorE.sc > -4) set('estado', mejorE.k, mejorE.i, mejorE.len);
  }

  // --- oraciones para servicios, problemas, mods ---
  const oraciones = [];
  { const partes = T.split(/(?<!\d)\.(?!\d)|\.(?=\s)|[\n!¡?¿;•–*✅👉➡]|\s-\s/u); let i = 0; for (const p of partes) { const s = (p || '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').trim(); if (s.length > 3) oraciones.push({ t: s, n: normalizar(s), i }); i += (p || '').length + 1; } }
  // cláusulas: partes separadas por coma, para que cada problema o modificación quede en su frase
  const clausulas = (o: { t: string; n: string }) => o.t.split(/,\s*/).map(t => ({ t: t.trim(), n: normalizar(t.trim()) })).filter(c => c.t.length > 2);
  const MESES: Record<string, number> = { ene: 1, enero: 1, feb: 2, febrero: 2, mar: 3, marzo: 3, abr: 4, abril: 4, may: 5, mayo: 5, jun: 6, junio: 6, jul: 7, julio: 7, ago: 8, agosto: 8, sep: 9, sept: 9, septiembre: 9, oct: 10, octubre: 10, nov: 11, noviembre: 11, dic: 12, diciembre: 12 };
  const comprobanteGlobal = /(con (?:sus )?(?:facturas|comprobantes|notas)|bitacora|historial de (?:agencia|servicios)|libro de servicios|servicios (?:de|en) agencia (?:documentados|comprobables))/.test(N);
  const SERV = /(servicio|afinacion|cambio de (?:aceite|clutch|embrague|banda|frenos|balatas|llantas|bateria|bomba|amortiguadores|distribucion)|aceite nuevo|banda|cadena de distribucion|distribucion nueva|clutch nuevo|embrague nuevo|bomba de agua|frenos nuevos|balatas|discos nuevos|llantas nuevas|bateria nueva|mantenimiento|amortiguadores nuevos|suspension nueva|rectificad|ajuste de motor|motor ajustado|anticongelante|bujias)/;
  const PROB_NO = /((sin|cero|ningun|nada de|no tiene)\s+(detalles?|fallas?|problemas?|golpes?)|impecable|nada que hacerle|no necesita nada|listo para (usarse|viajar|rodar)|todo funciona|todo jala)/;
  const PROB_SI = /(detalle|detallito|falla|no (sirve|funciona|prende|enfria|jala|abre|cierra)|necesita|requiere|le falta|pendiente|golpe|rayon|rayones|oxido|fuga|tira aceite|consume aceite|truena|zumba|vibra|check engine|testigo|despintad|abollad|estrellad)/;
  const MOD_NO = /((todo|100%|completamente|totalmente) (original|stock|de fabrica)|sin modificaciones|nunca modificado|de agencia sin modificar|stock)/;
  const MOD_SI = /(rines?|escape|coilovers?|suspension (?:ajustable|deportiva|rebajada|de aire)|rebajad[oa]|downpipe|intake|admision|stage ?[123]|reprogramad|repro|chip|turbo kit|kit de turbo|swap|intercooler|big brake|bbk|frenos (?:brembo|wilwood|stoptech)|aleron|body ?kit|polarizad|estereo|pantalla|bocinas|subwoofer|faros? led|luces led|wrap|vinil|modificad|tuneado|tuning|headers|cat ?back|cold air|lift ?kit|levantad[oa]|snorkel|llantas (?:mt|at|todo terreno))/;
  const tipoDe = (s: string): TipoDetalle => /(motor|aceite|junta|compresion|turbo|admision|intake|chip|repro|stage|intercooler|downpipe|bujias|swap)/.test(s) ? 'Motor' : /(suspension|amortiguador|buje|coilover|rebajad|levantad|lift)/.test(s) ? 'Suspensión' : /(freno|balata|disco|bbk|brembo)/.test(s) ? 'Frenos' : /(rin|llanta)/.test(s) ? 'Rines y llantas' : /(escape|silenciador|cat ?back|headers|mofle)/.test(s) ? 'Escape' : /(golpe|rayon|pintura|despint|oxido|abollad|defensa|cofre|puerta|parabrisas|estrellad|aleron|body ?kit|wrap|vinil|polarizad|faro)/.test(s) ? 'Carrocería' : /(asiento|vestidura|tablero|cielo|techo interior|alfombra|volante|consola)/.test(s) ? 'Interior' : /(estereo|pantalla|bocina|electric|clima|aire|a\/c|ac|vidrio|foco|testigo|check engine|alarma|sensor|led)/.test(s) ? 'Electrónica' : /(clutch|embrague|transmision|caja|diferencial|cardan|flecha|homocinetica)/.test(s) ? 'Tren motriz' : 'Otro';
  for (const o of oraciones) {
    const s = o.n;
    for (const c of clausulas(o)) {
      const q = c.n;
      if (q.length > 220) continue;
      if (out.servicios.length && /^(y\s+)?(el|la)\s+(ultim[oa]|mas recient[ea])/.test(q)) {
        const ult = out.servicios[out.servicios.length - 1];
        const f1 = /(ene(?:ro)?|feb(?:rero)?|mar(?:zo)?|abr(?:il)?|may(?:o)?|jun(?:io)?|jul(?:io)?|ago(?:sto)?|sep(?:t(?:iembre)?)?|oct(?:ubre)?|nov(?:iembre)?|dic(?:iembre)?)\.?\s*(?:de\s*|del\s*)?(20\d{2})/.exec(q);
        if (f1 && !ult.fecha) ult.fecha = `${f1[2]}-${String(MESES[f1[1]] || MESES[f1[1].slice(0, 3)] || 1).padStart(2, '0')}-01`;
        const od = rx(`(?:a los|a|en)\\s*${NUM}\\s*(mil|k)?\\s*(kms?|kilometros|millas|mi)${E}`, '').exec(q);
        if (od && !ult.odometro) ult.odometro = num(od[1], od[2]);
        continue;
      }
      if (SERV.test(q) && !/(necesita|requiere|le falta|pendiente)/.test(q)) {
        if (q.length > 140) continue;
        let fecha = null; const f1 = /(ene(?:ro)?|feb(?:rero)?|mar(?:zo)?|abr(?:il)?|may(?:o)?|jun(?:io)?|jul(?:io)?|ago(?:sto)?|sep(?:t(?:iembre)?)?|oct(?:ubre)?|nov(?:iembre)?|dic(?:iembre)?)\.?\s*(?:de\s*|del\s*)?(20\d{2})/.exec(q); const f2 = /(?<!\d)(\d{1,2})[/-](20\d{2})(?!\d)/.exec(q); const f3 = /(?:en|del|desde)\s*(20\d{2})/.exec(q);
        if (f1) fecha = `${f1[2]}-${String(MESES[f1[1]] || MESES[f1[1].slice(0, 3)] || 1).padStart(2, '0')}-01`; else if (f2 && +f2[1] >= 1 && +f2[1] <= 12) fecha = `${f2[2]}-${String(+f2[1]).padStart(2, '0')}-01`; else if (f3) fecha = `${f3[1]}-01-01`;
        const od = rx(`(?:a los|a|en)\\s*${NUM}\\s*(mil|k)?\\s*(kms?|kilometros|millas|mi)${E}`, '').exec(q);
        out.servicios.push({ fecha, odometro: od ? num(od[1], od[2]) : null, descripcion: c.t.charAt(0).toUpperCase() + c.t.slice(1), comprobante: comprobanteGlobal ? true : null });
        continue;
      }
      if (PROB_NO.test(q)) { if (out.problemas.tiene === null) { out.problemas.tiene = false; out.problemas.s = c.t; } }
      else if (PROB_SI.test(q) && !/(sin|cero|ningun|no tiene)\s+\w*\s*(detalle|falla|golpe|problema)/.test(q) && !SERV.test(q)) { out.problemas.tiene = true; out.problemas.items.push({ tipo: tipoDe(q), descripcion: c.t.slice(0, 200) }); out.problemas.s = out.problemas.s || c.t; }
      if (MOD_NO.test(q) && !MOD_SI.test(q)) { if (out.mods.tiene === null) { out.mods.tiene = false; out.mods.s = c.t; } }
      else if (MOD_SI.test(q) && !/(originales?|de agencia|de fabrica|stock)/.test(q) && !/llantas nuevas/.test(q)) { out.mods.tiene = true; out.mods.items.push({ tipo: tipoDe(q), descripcion: c.t.slice(0, 200) }); out.mods.s = out.mods.s || c.t; }
    }
  }
  for (const k of ['problemas', 'mods'] as const) if (out[k].tiene === true) out[k].items = out[k].items.filter((x, i, a) => a.findIndex(y => y.descripcion === x.descripcion) === i);

  // --- dueños (no hay campo: va a notas e historia) ---
  if ((m = primero(/(unico dueno|un solo dueno|1 dueno|primer dueno|primera mano|segundo dueno|2 duenos|segunda mano|tercer dueno|3 duenos)/g))) out.notas.push('Dueños: «' + T.substr(m.index, m[0].length) + '». Inclúyelo en la historia.');

  // --- historia: el texto limpio ---
  const FUERA = /(inbox|whats|whatsapp|wa\.me|mensaje|interesados|informes|info al|llamar|telefono|(?<![a-z])cel(?![a-z])|celular|solo personas|no cambios|no acepto|no tianguis|curiosos|precio|\$\s*\d|a tratar|negociable|lo dejo en|remato en|ubicad[oa]|#|(?<![a-z\d])\d+(?:[.,]\d+)?\s*(?:mil|k|millones?)\s*$)/;
  const lineas = T.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const trozos = l.split(/(?<=[.!?;,])\s+/).filter(t => { const n = normalizar(t); if (FUERA.test(n)) return false; if (/(?<!\d)(?:\d[\s-]?){10}(?!\d)/.test(n)) return false; const solo = n.replace(/[^a-z ]/g, '').trim(); if (CIU.some(([, al]) => al === solo) || EST.some(([, al]) => al === solo)) return false; return true; });
    return trozos.join(' ').replace(/[,;]\s*$/, '');
  }).filter(l => normalizar(l).replace(/[^a-z]/g, '').length >= 8).map(l => l.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/([!¡?¿.])\1+/g, '$1').replace(/\s{2,}/g, ' ').trim()).filter(Boolean);
  const h = lineas.join('\n');
  const mayus = (h.match(/[A-ZÁÉÍÓÚÑ]/g) || []).length / Math.max(1, (h.match(/[A-Za-zÁÉÍÓÚÑáéíóúñ]/g) || []).length);
  out.historia = h ? (mayus > 0.6 ? capitalizar(h) : h) : null;

  return out;
}


/** Historia escrita en mayúsculas: oraciones con mayúscula inicial y nombres propios (marcas, modelos, siglas) bien escritos. */
function capitalizar(t: string): string {
  let r = t.toLowerCase().replace(/(^|[.!?]\s+|\n)([a-záéíóúñ])/g, (_x: string, a: string, b: string) => a + b.toUpperCase());
  const nombres = new Map<string, string>();
  for (const [m, d] of Object.entries(MARCAS)) {
    for (const a of d.a) nombres.set(a, a.length <= 3 ? a.toUpperCase() : m);
    for (const [mo, al] of Object.entries(d.m)) for (const a of al) nombres.set(a.replace(/\*$/, ''), /\d/.test(a) || a.length <= 3 ? a.replace(/\*$/, '').toUpperCase() : mo);
  }
  for (const v of VERSIONES) if (v.length <= 4) nombres.set(v, v.toUpperCase());
  ['km', 'mxn', 'cdmx', 'nl', 'a/c', 'abs', 'gps', 'led', 'usb'].forEach(x => nombres.set(x, x === 'km' ? 'km' : x.toUpperCase()));
  for (const [a, nom] of [...nombres].sort((x, y) => y[0].length - x[0].length)) r = r.replace(rx(`(?<![\\p{L}\\d])${esc(a)}(?![\\p{L}\\d])`, 'giu'), nom);
  return r;
}

/** Marcas que conoce el lector, en orden alfabético (desplegable de Marca). */
export const marcas = (): string[] => Object.keys(MARCAS).sort();
/** Modelos que conoce el lector para una marca. */
export const modelos = (marca: string): string[] => Object.keys((MARCAS[marca] || { m: {} }).m);
