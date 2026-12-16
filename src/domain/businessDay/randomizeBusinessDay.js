import { RELATIONSHIP_GROUPS } from './relationshipGroups.js';
import { STORY_GUESTS, eveningCustomerId, returningCustomerId } from './storyGuests.js';

export function currentRandomizationVersion(dayId, serviceNumber = 1) {
  if (dayId === 'd6' && serviceNumber >= 7) return 5;
  return dayId === 'd1' ? 2 : dayId === 'd2' ? 3 : 4;
}

// Version 2 shuffles existing guest identities without changing workload.
// The legacy implementation remains solely for restoring version 1 saves.

const MENU_CATEGORY = Object.freeze({
  beer: 'drink',
  negima: 'skewer',
  momo: 'skewer',
});

// xorshift32. 저장에 실어도 재현되는 작은 결정적 난수열이면 충분하다.
function createRandom(seed) {
  let state = (Number(seed) || 1) >>> 0;
  if (state === 0) state = 0x9e3779b9;
  return () => {
    state ^= state << 13; state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5; state >>>= 0;
    return state / 0x100000000;
  };
}

const pick = (random, items) => items[Math.floor(random() * items.length) % items.length];

function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// 인연에 따라 자주 들르는 손님은 영업 시간대와 평소 좋아하는 메뉴가 맞는 기존 자리에 배정한다.
export const STREET_APPOINTMENTS = {
  shun:     { orderId: 'D6-ORDER-006', hint: '일 마치고 · 소금 모모 두 꼬치' },
  chiyo:    { orderId: 'D6-ORDER-001', hint: '첫 손님 · 토리카와' },
  mio:      { orderId: 'D6-ORDER-008', hint: '늦은 저녁 · 네기마와 생맥주' },
  ren:      { orderId: 'D6-ORDER-006', hint: '저녁 무렵 · 소금 모모 두 꼬치' },
  rin:      { orderId: 'D6-ORDER-007', hint: '녹음 뒤 · 타레 토리카와와 하이볼' },
  katsu:    { orderId: 'D6-ORDER-001', hint: '첫 손님 · 토리카와' },
  nagi:     { orderId: 'D6-ORDER-009', hint: '막차 뒤 · 토리카와와 사라다' },
  tsukioka: { orderId: 'D6-ORDER-008', hint: '늦은 저녁 · 네기마와 생맥주' },
};

// D6의 입장 시각·일행·주문·인내심을 그대로 두고 손님만 다시 뽑는다.
export function randomizeReturningGuests(record, seed, { couple = false, streetVisitor = null } = {}) {
  const next = structuredClone(record);
  // 연속된 작은 시드도 첫 추첨부터 흩어지도록 섞는다.
  const random = createRandom(Math.imul((Number(seed) >>> 0) + 1, 0x9e3779b9));
  const { stitches, ...friends } = RELATIONSHIP_GROUPS;
  // v6에서만 연인을 따로 추첨한다. 쉬는 날에도 두 사람 모두 일반 후보에서 빠진다.
  const together = couple && random() < 0.5;
  const featured = shuffle(Object.values(couple ? friends : RELATIONSHIP_GROUPS), random)
    .slice(0, random() < 0.5 ? 1 : 2)
    .flatMap(group => shuffle(group, random).slice(0, 2));

  // 첫 손님은 혼자 머문다. 연인이 오지 않을 때만 일행 중 한 자리를 중반 추첨에 쓴다.
  const pair = next.waves[1].customers;
  const middle = next.waves.slice(2, -1).flatMap(wave => wave.customers);
  if (!together) middle.unshift(pick(random, pair));
  const start = Math.floor(random() * (middle.length - featured.length + 1));
  const nearby = new Map(featured.map((key, i) => [middle[start + i], key]));
  if (together) shuffle(stitches, random).forEach((key, i) => nearby.set(pair[i], key));
  if (streetVisitor) {
    const appointment = STREET_APPOINTMENTS[streetVisitor];
    const reserved = next.waves.flatMap(wave => wave.customers)
      .find(c => !c.groupId && c.order.id === appointment?.orderId);
    if (!reserved) throw new TypeError('약속한 단골의 자리를 찾지 못했습니다.');
    for (const [seat, key] of nearby) {
      if (key === streetVisitor) nearby.delete(seat);
    }
    nearby.set(reserved, streetVisitor);
  }
  const assigned = new Set(nearby.values());
  const pool = Object.keys(STORY_GUESTS).filter(key => !assigned.has(key) && !(couple && stitches.includes(key)));
  const others = shuffle(pool, random).slice(0, 9 - nearby.size);
  const remaining = shuffle([...others, null], random);
  for (const customer of next.waves.flatMap(wave => wave.customers)) {
    const key = nearby.get(customer) ?? remaining.pop();
    customer.id = key ? returningCustomerId(key) : `D6-EXTRA-${1 + Math.floor(random() * 6)}`;
    customer.typeId = key === 'tsukioka' ? 'regular' : 'normal';
  }
  return next;
}

function menusByCategory(availableMenuIds, menuCategory) {
  const byCategory = new Map();
  for (const menuId of availableMenuIds) {
    const category = menuCategory[menuId];
    if (!category) continue;
    if (!byCategory.has(category)) byCategory.set(category, []);
    byCategory.get(category).push(menuId);
  }
  return byCategory;
}

// 엑스트라 런타임 id는 아트 결선이 접두사로 종류를 읽는다(D2-OFFICE-A 같은 꼴).
// 유형이 바뀌면 id도 그 유형을 따라가야 그림이 맞는다.
function extraId(dayId, typeId, ordinal) {
  return `${dayId.toUpperCase()}-${typeId.toUpperCase()}-${String.fromCharCode(65 + ordinal)}`;
}

// 뽑을 수 있는 손님 유형을 그날 정의가 이미 쓰고 있는 것들에서 모은다. 콘텐츠를 따로 더
// 받아오지 않아도 되고, 아트 결선이 준비된 유형만 나온다는 보장이 덤으로 따라온다.
export function customerTypesFromRecord(record, fixedCustomerIds = ['REGULAR_TSUKIOKA']) {
  const fixed = new Set(fixedCustomerIds);
  const found = new Map();
  for (const wave of record.waves ?? []) {
    const sharedCount = new Map();
    for (const customer of wave.customers) {
      sharedCount.set(customer.order.id, (sharedCount.get(customer.order.id) ?? 0) + 1);
    }
    for (const customer of wave.customers) {
      if (fixed.has(customer.id) || found.has(customer.typeId)) continue;
      found.set(customer.typeId, {
        id: customer.typeId,
        groupSize: sharedCount.get(customer.order.id) ?? 1,
        patienceSec: customer.patienceMs / 1000,
      });
    }
  }
  return [...found.values()];
}

export function randomizeBusinessDayRecordLegacy(record, {
  seed = 1,
  customerTypes = customerTypesFromRecord(record),
  availableMenuIds = Object.keys(record?.economy?.menuPrices ?? {}),
  fixedCustomerIds = ['REGULAR_TSUKIOKA'],
  menuCategory = MENU_CATEGORY,
} = {}) {
  const next = structuredClone(record);
  const fixed = new Set(fixedCustomerIds);
  const byCategory = menusByCategory(availableMenuIds, menuCategory);
  const usableTypes = customerTypes.filter((type) => type.active !== false);
  if (usableTypes.length === 0 || byCategory.size === 0) return next;

  const random = createRandom(seed);
  const ordinalByType = new Map();
  const dayId = next.id;

  for (const wave of next.waves) {
    // 고정 캐릭터가 섞인 웨이브는 손대지 않는다. 첫 손님은 이야기가 걸려 있다.
    if (wave.customers.some((customer) => fixed.has(customer.id))) continue;

    // 한 주문을 함께 받는 사람들은 한 팀이다. 팀은 유형을 같이 골라야 그룹 id와 주문이
    // 어긋나지 않는다(정의 검증이 "공유 주문은 같은 그룹·같은 항목"을 요구한다).
    const teams = new Map();
    for (const customer of wave.customers) {
      if (!teams.has(customer.order.id)) teams.set(customer.order.id, []);
      teams.get(customer.order.id).push(customer);
    }

    for (const [, members] of teams) {
      const candidates = usableTypes.filter((type) => (type.groupSize ?? 1) === members.length);
      const type = candidates.length > 0 ? pick(random, candidates) : null;

      // 주문은 항목 수와 수량을 그대로 두고 같은 갈래(음료/꼬치) 안에서 메뉴만 다시 고른다.
      const lines = members[0].order.lines.map((line) => {
        const pool = byCategory.get(menuCategory[line.menuId]) ?? [];
        return { ...line, menuId: pool.length > 0 ? pick(random, pool) : line.menuId };
      });

      for (const customer of members) {
        if (type) {
          const ordinal = ordinalByType.get(type.id) ?? 0;
          ordinalByType.set(type.id, ordinal + 1);
          customer.typeId = type.id;
          customer.patienceMs = type.patienceSec * 1000;
          customer.id = extraId(dayId, type.id, ordinal);
          if (customer.groupId) {
            customer.groupId = `${dayId.toUpperCase()}-GROUP-${type.id.toUpperCase()}`;
          }
          if (customer.source?.kind === 'extra-type') customer.source.customerTypeId = type.id;
        }
        customer.order.lines = structuredClone(lines);
      }
    }
  }

  return next;
}

// Shuffle identities between equivalent party slots. Workload belongs to the slot,
// never to the appearance: even patience and exact recipes remain unchanged.
// Keep the legacy algorithm above for saves made before version 2.
export function randomizeBusinessDayRecord(record, { seed = 1, keepOpeningGuest = false, eveningCast = false } = {}) {
  const next = structuredClone(record);
  const random = createRandom(seed);
  const pools = new Map();
  for (const wave of next.waves) {
    const parties = new Map();
    for (const customer of wave.customers) {
      // 손님 ID만 바꾼다. 원래 일행·주문과 난수 소비 순서는 보존한다.
      if (eveningCast) customer.id = eveningCustomerId(customer.id, seed);
      const key = customer.groupId ?? customer.id;
      if (!parties.has(key)) parties.set(key, []);
      parties.get(key).push(customer);
    }
    for (const members of parties.values()) {
      // 재방문 약속은 첫 주문의 두 품목에만 해당한다. 나머지 손님과 좌석은 계속 섞는다.
      if (keepOpeningGuest && members.some(member => member.id === 'REGULAR_TSUKIOKA')) continue;
      // Shared orders and companions with separate orders must stay distinct.
      const key = `${members.length}:${new Set(members.map(c => c.order.id)).size}`;
      if (!pools.has(key)) pools.set(key, []);
      pools.get(key).push(members);
    }
  }
  for (const slots of pools.values()) {
    const appearances = slots.map(members => members.map(({ id, typeId, source }) => (
      { id, typeId, ...(source ? { source: structuredClone(source) } : {}) }
    )));
    const identities = shuffle(appearances, random);
    slots.forEach((members, index) => members.forEach((customer, memberIndex) => {
      delete customer.source;
      Object.assign(customer, identities[index][memberIndex]);
    }));
  }
  return next;
}
