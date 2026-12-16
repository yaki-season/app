import { seasoningMatches } from './d1BusinessDay.js';
import { settledEvenings } from './relationshipGroups.js';

// 주문에 실제로 들어 있는 메뉴만 대상으로 삼는다. 취향을 위해 주문이나 보상을 바꾸지 않는다.
export const GUEST_TASTES = Object.freeze({
  tsukioka: { menuId: 'negima', how: 'perfect', hint: '네기마를 모두 완벽하게 굽기' },
  ren:      { menuId: 'momo', how: 'last', hint: '모모는 마지막에 내기' },
  mio:      { menuId: 'negima', how: 'first', hint: '네기마부터 내기' },
  sae:      { menuId: 'negima', how: 'perfect', hint: '파까지 완벽하게 구운 네기마' },
  hayato:   { menuId: 'cabbage-salad', how: 'first', hint: '사라다부터 내기' },
  genji:    { seasoning: 'tare', how: 'perfect', hint: '타레 꼬치를 완벽하게 굽기' },
  akane:    { menuId: 'negima', how: 'last', hint: '네기마는 마지막에 내기' },
  naoko:    { menuId: 'kawa', how: 'perfect', hint: '토리카와를 완벽하게 굽기' },
  shun:     { menuId: 'momo', how: 'first', hint: '모모부터 내기' },
  daichi:   { menuId: 'momo', how: 'perfect', hint: '모모를 모두 완벽하게 굽기' },
  toru:     { menuId: 'beer', how: 'perfect', hint: '생맥주를 완벽하게 따르기' },
  chiyo:    { menuId: 'kawa', how: 'last', hint: '토리카와는 마지막에 내기' },
  fumi:     { menuId: 'negima', seasoning: 'tare', how: 'perfect', hint: '타레 네기마를 완벽하게 굽기' },
  katsu:    { menuId: 'kawa', how: 'first', hint: '토리카와부터 내기' },
  kei:      { menuId: 'cabbage-salad', how: 'first', hint: '사라다부터 내기' },
  rin:      { menuId: 'highball', how: 'perfect', hint: '하이볼을 완벽하게 맞추기' },
  sota:     { menuId: 'negima', seasoning: 'tare', how: 'first', hint: '타레 네기마부터 내기' },
  nagi:     { menuId: 'cabbage-salad', how: 'last', hint: '사라다는 마지막에 내기' },
});

function target(taste, item) {
  return (!taste.menuId || item.menuId === taste.menuId)
    && (!taste.seasoning || item.seasoning === taste.seasoning);
}

export function orderTaste(key, { order, shared }) {
  const taste = GUEST_TASTES[key];
  if (!taste || shared || order?.customerIds?.length > 1 || !Number.isFinite(order?.acceptedAtMs)
    || order.status === 'unaccepted' || !order.lines?.some(item => target(taste, item))) return null;
  if (taste.how !== 'perfect' && order.lines.every(item => target(taste, item))) return null;
  return taste;
}

// 일부 수령 내역이 없는 옛 저장에서 첫·마지막 메뉴를 추정하거나 한 접시를 두 사람에게 기록하지 않는다.
export function matchedTaste(key, visit) {
  const { order, customer, servings } = visit;
  const taste = orderTaste(key, visit);
  if (!taste || order.status !== 'completed' || !customer || customer.departureCause || !order.id
    || servings.length !== order.lines.reduce((n, line) => n + line.quantity, 0)
    || servings.some(item => item.orderId !== order.id || item.customerId !== customer.id || item.quality === 'Fail')) return null;
  for (const line of order.lines) {
    // 첫날 기본 네기마는 주문에는 none, 실제 제공에는 salt가 남는다.
    const received = servings.filter(item => item.menuId === line.menuId && seasoningMatches(line, item.seasoning));
    if (received.length !== line.quantity) return null;
  }
  const matches = servings.filter(item => target(taste, item));
  if (!matches.length) return null;
  if (taste.how === 'perfect') return matches.every(item => item.quality === 'Perfect') ? taste : null;
  return target(taste, taste.how === 'first' ? servings[0] : servings.at(-1)) ? taste : null;
}

export function tasteHistory(campaign) {
  const history = new Map();
  for (const [number, summary] of settledEvenings(campaign)) {
    for (const visit of summary?.visits ?? []) {
      if (visit.shared || visit.tasteMatched !== true) continue;
      const prior = history.get(visit.key);
      history.set(visit.key, { count: (prior?.count ?? 0) + 1, last: number });
    }
  }
  return history;
}
