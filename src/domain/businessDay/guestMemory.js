import { STORY_GUESTS, storyGuestForCustomer } from './storyGuests.js';
import { MENU_LABEL } from '../../config/skewerCatalog.js';

export const STORY_CUSTOMER_ID = 'REGULAR_TSUKIOKA';
const DAYS = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'];
const MENUS = Object.keys(MENU_LABEL);
export const guestSceneId = (dayId, beat, key = 'tsukioka') => `SCN-${dayId.toUpperCase()}-${key.toUpperCase()}-${beat.toUpperCase()}`;
export function guestSceneIdentity(sceneId) {
  const match = /^SCN-(D[1-6])-([A-Z]+)-(ARRIVAL|DEPARTURE)$/.exec(sceneId ?? '');
  return match && STORY_GUESTS[match[2].toLowerCase()]
    ? { dayId: match[1].toLowerCase(), key: match[2].toLowerCase(), beat: match[3].toLowerCase() } : null;
}

export function normalizeGuestStoryProgress(value, dayId) {
  const allowed = Object.keys(STORY_GUESTS).flatMap(key => ['arrival', 'departure'].map(beat => guestSceneId(dayId, beat, key)));
  const completedIds = [...new Set(Array.isArray(value?.completedIds) ? value.completedIds.filter(id => allowed.includes(id)) : [])];
  const candidate = value?.active;
  const active = candidate && allowed.includes(candidate.sceneId) && !completedIds.includes(candidate.sceneId)
    && Number.isInteger(candidate.lineIndex) && candidate.lineIndex >= 0 && candidate.lineIndex < 30
    ? { sceneId: candidate.sceneId, lineIndex: candidate.lineIndex } : null;
  const pendingIds = [...new Set(Array.isArray(value?.pendingIds) ? value.pendingIds : [])]
    .filter(id => allowed.includes(id) && !completedIds.includes(id) && id !== active?.sceneId);
  return { completedIds, active, pendingIds };
}

export function guestVisit(business, key = 'tsukioka') {
  const customer = Object.values(business?.customers ?? {}).find(c => storyGuestForCustomer(c.id)?.key === key);
  const order = customer ? business.orders?.[customer.orderId] : null;
  // 공유 주문은 두 동행이 함께 받은 음식이다. 별개 주문은 각자 받은 것만 읽는다.
  const members = customer ? Object.values(business.customers).filter(c => c.orderId === customer.orderId).map(c => c.id) : [];
  const servings = order?.acceptedAtMs != null && Array.isArray(business?.guestServings) ? business.guestServings.filter(item => item
    && members.includes(item.customerId) && (item.orderId == null || item.orderId === customer.orderId)
    && MENUS.includes(item.menuId)
    && ['Perfect', 'Good', 'OK', 'Fail', null].includes(item.quality)) : [];
  return { customer, order, shared: members.length > 1, servings, first: servings[0] ?? null };
}

const TSUKIOKA_VISITS = [
  'complete-beer', 'complete-negima', 'beer-only', 'negima-only',
  'short-negima', 'empty', 'fail-beer', 'fail-negima',
];

export function readTsukiokaVisit(flagIds) {
  if (!Array.isArray(flagIds) || !flagIds.includes('guest:tsukioka:d1:visited')) return null;
  const prefix = 'guest:tsukioka:d1:visit:';
  const results = new Set(flagIds.filter(id => typeof id === 'string' && id.startsWith(prefix)));
  if (results.size !== 1) return null;
  const [flag] = results;
  const result = flag.slice(prefix.length);
  return TSUKIOKA_VISITS.includes(result) ? result : null;
}

function tsukiokaVisitFacts(order, servings) {
  if (!Number.isFinite(order?.acceptedAtMs) || !Array.isArray(order.lines) || order.lines.length !== 2) return [];
  const beer = order.lines.find(line => line?.menuId === 'beer' && line.quantity === 1);
  const negima = order.lines.find(line => line?.menuId === 'negima' && line.quantity === 2);
  // 예전 수령 기록에는 제품 ID가 없다. 실제 전달 순서를 보존하고 주문의 수량·등급과 대조한다.
  if (servings.some(item => (item.orderId != null && item.orderId !== order.id)
    || !['beer', 'negima'].includes(item.menuId) || item.quality == null)) return [];
  for (const line of [beer, negima]) {
    if (!Array.isArray(line?.servedQualities)) return [];
    const items = servings.filter(item => item.menuId === line.menuId);
    if (items.length > line.quantity || items.length !== line.servedQualities.length
      || items.some((item, index) => item.quality !== line.servedQualities[index])) return [];
  }

  const beers = beer.servedQualities.length;
  const skewers = negima.servedQualities.length;
  const failed = servings.find(item => item.quality === 'Fail');
  let result;
  if (failed) {
    if (order.status !== 'failed' || failed !== servings.at(-1)) return [];
    result = `fail-${failed.menuId}`;
  } else if (order.status === 'completed' && beers === 1 && skewers === 2) {
    result = `complete-${servings[0].menuId}`;
  } else if (order.status === 'abandoned' && beers + skewers < 3) {
    if (beers && skewers) result = 'short-negima';
    else if (beers) result = 'beer-only';
    else result = skewers ? 'negima-only' : 'empty';
  } else {
    return [];
  }
  return [`visit:${result}`, `count:beer:${beers}`, `count:negima:${skewers}`];
}

export function buildGuestMemoryFlags(business) {
  if (!DAYS.includes(business?.dayId)) return [];
  return Object.keys(STORY_GUESTS).flatMap(key => {
    const { customer, order, shared, servings } = guestVisit(business, key);
    if (!customer) return [];
    const facts = ['visited'];
    if (order?.acceptedAtMs != null) facts.push('ordered');
    if (shared) facts.push('shared');
    if (order?.status === 'failed') facts.push('failed');
    if (order?.status === 'abandoned') facts.push('left-waiting');
    if (servings[0]) facts.push(`first:${servings[0].menuId}`);
    for (const item of servings) facts.push(`served:${item.menuId}`);
    if (key === 'tsukioka' && business.dayId === 'd1' && Array.isArray(business.guestServings)) {
      facts.push(...tsukiokaVisitFacts(order, servings));
    }
    for (const id of normalizeGuestStoryProgress(business.guestStory, business.dayId).completedIds) {
      const identity = guestSceneIdentity(id);
      if (identity?.key === key) facts.push(`scene:${identity.beat}`);
    }
    return [...new Set(facts)].map(fact => `guest:${key}:${business.dayId}:${fact}`);
  });
}

export function earlierGuestMemory(flagIds, dayId, key = 'tsukioka') {
  const flags = new Set(Array.isArray(flagIds) ? flagIds : []);
  const previous = DAYS.slice(0, DAYS.indexOf(dayId)).reverse()
    .find(day => flags.has(`guest:${key}:${day}:visited`));
  const has = fact => Boolean(previous && flags.has(`guest:${key}:${previous}:${fact}`));
  return { dayId: previous ?? null, has, first: MENUS.find(menu => has(`first:${menu}`)) ?? null };
}
