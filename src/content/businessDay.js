// DAT-001 · GPL-003. 영업 화면에는 해당 날짜까지 추가한 메뉴와 조립 양념만 전달한다.
// 기존 초반 캠페인과 개발용 공정 검증 자료는 이 경로에서 읽지 않는다.
import { specialFor } from '../config/specials.js';
import schedule from '../../content/releases/business-day-unlocks.v1.json' with { type: 'json' };

function compileUnlocks() {
  if (schedule.schemaVersion !== 1 || schedule.active !== true || schedule.days.length !== 6) {
    throw new TypeError('영업일 해금 정의가 올바르지 않습니다.');
  }
  const days = new Map();
  const skewers = [];
  const others = [];
  const seasonings = [];
  for (const day of schedule.days) {
    if (day.id !== `d${days.size + 1}` || ![1, 2].includes(day.partyOrders)) {
      throw new TypeError(`영업 날짜 또는 일행 주문 수가 올바르지 않습니다: ${day.id}`);
    }
    skewers.push(...(day.skewers ?? []));
    others.push(...(day.otherMenus ?? []));
    seasonings.push(...(day.assemblySeasonings ?? []));
    const menuIds = [...skewers, ...others];
    if (new Set(menuIds).size !== menuIds.length || new Set(seasonings).size !== seasonings.length) {
      throw new TypeError(`메뉴 또는 양념 해금이 중복됐습니다: ${day.id}`);
    }
    days.set(day.id, Object.freeze({
      menuIds: Object.freeze(menuIds),
      skewerMenuIds: Object.freeze([...skewers]),
      seasoningIds: Object.freeze([...seasonings]),
      tareAvailable: seasonings.includes('tare'),
      partyOrders: day.partyOrders,
    }));
  }
  return days;
}

const unlocksByDay = compileUnlocks();

export function businessDayUnlocks(dayId, specialId = null) {
  const unlocks = unlocksByDay.get(dayId);
  if (!unlocks) throw new TypeError(`활성 영업일이 아닙니다: ${dayId}`);
  if (specialId == null) return unlocks;
  if (dayId !== 'd6' || !specialFor(specialId)) throw new TypeError('특선 메뉴를 확인해 주세요.');
  return Object.freeze({
    ...unlocks, menuIds: Object.freeze([...unlocks.menuIds, specialId]),
    skewerMenuIds: Object.freeze([...unlocks.skewerMenuIds, specialId]),
  });
}

function orderLine({ menuId, seasoning = 'none', quantity }, unlocks, orderId) {
  const skewer = unlocks.skewerMenuIds.includes(menuId);
  // D1은 none, D2는 양념 생략으로 저장된 v1 주문이다. 재고 조회 키만 소금으로 통일한다.
  if (skewer && seasoning === 'none' && !unlocks.tareAvailable) seasoning = 'salt';
  const special = specialFor(menuId);
  if ((special && special.seasoning !== 'both' && special.seasoning !== seasoning)
    || !unlocks.menuIds.includes(menuId)
    || (skewer ? !unlocks.seasoningIds.includes(seasoning) : seasoning !== 'none')
    || !Number.isInteger(quantity) || quantity < 1) {
    throw new TypeError(`${orderId} 메뉴·양념 또는 수량이 올바르지 않습니다: ${menuId}/${seasoning}/${quantity}`);
  }
  return Object.freeze({ menuId, seasoning, quantity });
}

// 같은 일행이라도 각자의 주문이면 두 건을 보존한다. 공유 주문만 방문자 둘을 한 건에 묶는다.
export function businessDayOrders(definition) {
  const unlocks = businessDayUnlocks(definition.id, definition.specialId);
  const orders = new Map();
  for (const wave of definition.waves) {
    const groupId = wave.customers[0].groupId;
    if (groupId && (wave.customers.length !== 2
      || wave.customers[1].groupId !== groupId
      || new Set(wave.customers.map(({ order }) => order.id)).size !== unlocks.partyOrders)) {
      throw new TypeError(`${wave.id} 일행의 주문 수 또는 방문자가 올바르지 않습니다.`);
    }
    for (const customer of wave.customers) {
      const { id: orderId, lines } = customer.order;
      const prior = orders.get(orderId);
      const items = lines.map((line) => orderLine(line, unlocks, orderId));
      if (prior) {
        if (!groupId || prior.groupId !== groupId || prior.waveId !== wave.id
          || JSON.stringify(prior.lines) !== JSON.stringify(items)) {
          throw new TypeError(`공유 주문이 일치하지 않습니다: ${orderId}`);
        }
        prior.customerIds.push(customer.id);
      } else {
        orders.set(orderId, {
          orderId, waveId: wave.id, customerIds: [customer.id], groupId: customer.groupId ?? null,
          lines: Object.freeze(items),
        });
      }
    }
  }
  return Object.freeze([...orders.values()].map((order) => {
    Object.freeze(order.customerIds);
    return Object.freeze(order);
  }));
}

export function businessDayContent(definition) {
  const unlocks = businessDayUnlocks(definition.id, definition.specialId);
  const priced = Object.keys(definition.economy.menuPrices);
  if (priced.length !== unlocks.menuIds.length || priced.some((id) => !unlocks.menuIds.includes(id))) {
    throw new TypeError(`${definition.id} 가격표가 해금 메뉴와 다릅니다.`);
  }
  for (const process of Object.values(definition.stationProcesses ?? {})) {
    for (const [id, item] of Object.entries({ ...process.items, ...process.workSurfaces })) {
      if (!unlocks.menuIds.includes(id)) throw new TypeError(`잠긴 메뉴의 공정입니다: ${id}`);
      const seasonings = item.seasoningPolicy?.options ?? item.inventorySelection?.columns ?? [];
      if (seasonings.some(seasoning => !unlocks.seasoningIds.includes(seasoning))) {
        throw new TypeError(`잠긴 양념의 공정입니다: ${id}`);
      }
    }
  }
  const orders = businessDayOrders(definition);
  const totals = Object.freeze({
    customers: orders.reduce((sum, order) => sum + order.customerIds.length, 0),
    orders: orders.length,
    items: orders.flatMap((order) => order.lines).reduce((sum, line) => sum + line.quantity, 0),
  });
  if (definition.totals && Object.keys(totals).some((key) => totals[key] !== definition.totals[key])) {
    throw new TypeError(`${definition.id} 고유 주문 수량이 영업일 합계와 다릅니다.`);
  }
  return { unlocks, orders, totals };
}
