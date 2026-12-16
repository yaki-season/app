import { specialFor } from '../config/specials.js';
import { prepRules } from '../domain/businessDay/prepRules.js';
import { D1_ORDER_STATUS } from '../domain/businessDay/d1BusinessDay.js';

// 한 판은 양념을 정하지 않은 생재료다. 이틀째부터는 전날까지 배운 꼬치만 준비한다.
export function createPrepTrays(dayId, counts, recipes, extra = false) {
  const initial = { negima: 0, momo: 0, kawa: 0 };
  let { capacity, menuIds } = prepRules(dayId, extra);
  // 특선 해금일과 최대 한 판 제한은 개점 시 validateOpening에서 확인한다.
  const special = dayId === 'd6' && Object.keys(recipes).find(specialFor);
  if (special) menuIds.push(special);
  for (const menuId of menuIds) {
    const count = counts?.[menuId];
    if (!recipes[menuId] || !Number.isInteger(count) || count <= 0) continue;
    initial[menuId] = Math.min(capacity, count, menuId === special ? 1 : capacity);
    capacity -= initial[menuId];
  }
  return { dayId, initial, remaining: { ...initial }, active: null, ledger: [], sequence: 0 };
}

// 잔량을 중복 지급하지 않도록 확정한 판과 조립 중인 판을 원래 수량에서 한 번씩 차감한다.
export function restorePrepTrays(dayId, saved, assembly, recipes, tareAvailable, extra = false) {
  const empty = () => createPrepTrays(dayId, null, recipes);
  if (!saved || saved.dayId !== dayId || !Array.isArray(saved.ledger)) return empty();
  const prep = createPrepTrays(dayId, saved.initial, recipes, extra);
  const ids = new Set();
  const products = new Set();
  if (!Number.isSafeInteger(saved.sequence) || saved.sequence < 0) return empty();
  prep.sequence = saved.sequence;
  for (const entry of [...saved.ledger, ...(saved.active ? [saved.active] : [])]) {
    if (!entry || !(prep.remaining[entry.menuId] > 0) || !entry.orderId
      || !Number.isSafeInteger(entry.id) || entry.id < 1 || entry.id > prep.sequence || ids.has(entry.id)
      || !(entry.seasoning === 'salt' || (tareAvailable && entry.seasoning === 'tare'))) return empty();
    ids.add(entry.id);
    prep.remaining[entry.menuId] -= 1;
    if (entry === saved.active) {
      if (!assembly.complete || assembly.menuId !== entry.menuId || assembly.seasoning !== entry.seasoning
        || assembly.index !== recipes[entry.menuId].length) return empty();
      prep.active = { ...entry };
    } else {
      if (!entry.productId || products.has(entry.productId)) return empty();
      products.add(entry.productId);
      prep.ledger.push({ ...entry });
    }
  }
  return prep;
}

// 공용 재고를 접수 순으로 한 번씩만 배정한다. 같은 주문을 공유하는 일행은 주문 ID가 하나다.
export function prepShortages(orders, menuId, products) {
  const stock = { salt: 0, tare: 0 };
  for (const item of products) {
    if (item.menuId === menuId) stock[item.seasoning === 'tare' ? 'tare' : 'salt'] += 1;
  }
  const accepted = orders.filter(order => order.acceptedAtMs != null
    && [D1_ORDER_STATUS.ACCEPTED, D1_ORDER_STATUS.PARTIAL].includes(order.status))
    .sort((a, b) => a.acceptedAtMs - b.acceptedAtMs);
  const choices = [];
  const seenOrders = new Set();
  for (const { orderId, seatId, customerId, lines } of accepted) {
    if (seenOrders.has(orderId)) continue;
    seenOrders.add(orderId);
    for (const line of lines) {
      if (line.menuId !== menuId || line.remaining <= 0) continue;
      const seasoning = line.seasoning === 'tare' ? 'tare' : 'salt';
      const allocated = Math.min(stock[seasoning], line.remaining);
      stock[seasoning] -= allocated;
      const needed = line.remaining - allocated;
      if (needed > 0) choices.push({ orderId, seatId, customerId, menuId, seasoning, needed });
    }
  }
  return choices;
}
