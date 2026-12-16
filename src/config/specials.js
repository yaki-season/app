import { drawSkewer, trayImage as drawnTray } from './skewerDrawing.js';
// 반복 영업에서 고를 수 있는 꼬치. 시간은 기본 화력에서의 게임 초다.
export const CUTS = Object.freeze({
  chicken: '닭다리살', leek: '대파', pepper: '시시토', cartilage: '가슴 연골', breast: '가슴살',
  gizzard: '닭근위', liver: '닭간', tender: '안심', heart: '닭염통', mince: '완자 반죽',
  wing: '통날개', neck: '목살', tail: '꼬리살', shiso: '시소말이', onion: '작은 양파',
  eggplant: '가지', okra: '오크라', tomato: '방울토마토',
});

const regular = [8, 16, 21];
const quick = [7, 12, 16];
const slow = [12, 19, 24];
const repeat = (id, n) => Array(n).fill(id);
function dish(id, name, day, price, recipe, seasoning, [perfect, over, burnt], action = 'thread', finish = null, base = null) {
  return [id, Object.freeze({
    id, name, day, price, recipe: Object.freeze(recipe), seasoning, action, finish, base,
    labels: Object.freeze(recipe.map(key => CUTS[key])),
    thresholds: Object.freeze({ under: 0, perfect, over, burnt }),
  })];
}

export const SPECIALS = Object.freeze(Object.fromEntries([
  dish('shishito', '시시토 닭다리살', 8, 4, ['chicken', 'pepper', 'chicken', 'pepper', 'chicken'], 'tare', regular),
  dish('yagen', '야겐 난코츠', 10, 4, ['cartilage', 'breast', 'cartilage', 'breast', 'cartilage'], 'salt', regular),
  dish('sunagimo', '스나기모', 12, 4, repeat('gizzard', 4), 'tare', quick),
  dish('reba_negi', '레바 네기', 14, 5, ['liver', 'leek', 'liver', 'leek', 'liver'], 'salt', quick),
  dish('sasami_wasabi', '사사미 와사비', 15, 5, repeat('tender', 4), 'salt', regular, 'thread', '와사비'),
  dish('hatsu', '하츠 시치미', 17, 6, repeat('heart', 4), 'tare', quick, 'thread', '시치미'),
  dish('tsukune', '연골 츠쿠네', 19, 6, ['mince'], 'both', slow, 'shape'),
  dish('tebasaki_garlic', '마늘 데바사키', 21, 6, ['wing'], 'salt', slow, 'orient', '흑후추', '마늘소금'),
  dish('seseri', '세세리', 22, 7, repeat('neck', 4), 'both', [4, 7, 10]),
  dish('bonjiri', '본지리', 24, 7, repeat('tail', 3), 'salt', [10, 14, 18]),
  dish('mune_mentai', '명란 시소 가슴살말이', 26, 7, repeat('shiso', 5), 'salt', regular, 'wrap', '명란', '매실 밑간'),
  dish('tori_yasai', '닭과 채소 폰즈구이', 28, 7, ['onion', 'eggplant', 'chicken', 'okra', 'tomato'], 'salt', regular, 'thread', '유자후추', '소금폰즈'),
]));

export const learnedSpecials = day => Object.values(SPECIALS).filter(item => item.day <= day);

export function specialFor(id) {
  return Object.hasOwn(SPECIALS, id) ? SPECIALS[id] : null;
}

export function specialFlavor(item) {
  return item.base ?? ({ salt: '소금', tare: '타레', both: '소금 또는 타레' })[item.seasoning];
}

export { ingredientImage } from './skewerDrawing.js';

// ART-004 §5. 검수용 세로 원화 묶음이 모두 있을 때만 한꺼번에 전환한다.
export const pixelSkewers = typeof __YAKI_PIXEL_SKEWERS__ !== 'undefined' && __YAKI_PIXEL_SKEWERS__;
const png = name => '/charcoal-review/' + name + '-r1-b1.png';

export const binSprite = (key, narrow) => png('bin-' + key + (narrow ? '-slim' : ''));

export function trayImage(key, narrow = false) {
  if (!Object.hasOwn(CUTS, key)) return '';
  return pixelSkewers ? binSprite(key, narrow) : drawnTray(key);
}

export function skewerSprite(item, count, stage, tare) {
  const sauce = tare && item.seasoning !== 'salt' ? '-tare' : '';
  const id = item.id;
  if (stage === 'icon') return png('order-icon-' + id);
  if (stage === 'plate' || stage === 'plate2') {
    return png('pr-' + id + '-served-' + (stage === 'plate2' ? 2 : 1) + sauce);
  }
  if (count < item.recipe.length) return png('spr-' + id + '-assembly-progress-' + count);
  const phase = stage === 'over' ? 'overcooked' : stage;
  return png('spr-' + id + '-grill-' + phase + sauce);
}

const drawings = new Map();
export function specialImage(id, count, stage = 'raw', tare = false) {
  const item = specialFor(id);
  if (!item) return '';
  count ??= item.recipe.length;
  if (pixelSkewers) return skewerSprite(item, count, stage, tare);
  const key = [id, count, stage, tare].join('/');
  if (!drawings.has(key)) drawings.set(key, drawSkewer(item.recipe, count, stage === 'plate' ? 'proper' : stage, tare, stage === 'plate', item.finish));
  return drawings.get(key);
}
