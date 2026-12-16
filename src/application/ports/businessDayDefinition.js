import { specialFor } from '../../config/specials.js';
import { businessDayContent, businessDayUnlocks } from '../../content/businessDay.js';
import { createBusinessDayDefinition } from '../../domain/businessDay/d1BusinessDay.js';
import {
  currentRandomizationVersion,
  randomizeBusinessDayRecord,
  randomizeBusinessDayRecordLegacy,
  randomizeReturningGuests,
} from '../../domain/businessDay/randomizeBusinessDay.js';
import {
  D1_BUSINESS_DAY_RELEASE_DEFINITION_URL,
  loadD1BusinessDayReleaseDefinition,
} from './d1BusinessDayDefinition.js';

export function businessDayDefinitionUrl(dayId) {
  businessDayUnlocks(dayId); // 활성 날짜만 조회한다.
  return dayId === 'd1'
    ? D1_BUSINESS_DAY_RELEASE_DEFINITION_URL
    : `/content/releases/${dayId}-business-day-domain.v1.json`;
}

function validateD6(definition, { unlocks, orders, totals }) {
  const skewerCount = orders.flatMap(order => order.lines)
    .filter(line => unlocks.skewerMenuIds.includes(line.menuId))
    .reduce((sum, line) => sum + line.quantity, 0);
  if (totals.customers !== 10 || totals.orders !== 10 || totals.items !== 22 || skewerCount > 12
    || definition.waves.length !== 5
    || definition.waves.some(wave => (wave.requiresOrderCompletionIds ?? []).length > 0)
    || definition.limits.maxActiveOrders !== 3 || definition.limits.maxRiskProcesses !== 2
    || definition.seatIds.length !== 6
    || definition.nextNodeId !== 'd6-complete'
    || definition.arrivalPolicy.receivedGroupOrdersBlockArrival !== false
    || JSON.stringify(definition.campaignReward?.unlockIds) !== JSON.stringify(['day-d6-completed', 'day-d7'])
    || JSON.stringify(definition.stationProcesses).includes('fan')) {
    throw new TypeError('D6는 기존 메뉴 10명·10주문·22항목, 6석, 주문 3·위험 2 상한을 사용해야 합니다.');
  }
}

// D1 고정, D2 첫 약속, D3~6 교대 방문, 이후 전 단골 중 추첨. 진행 중인 영업은 저장된 편성을 유지한다.
export { currentRandomizationVersion };

// 약속한 단골의 고정 자리를 피하고, 손님 추첨을 마친 뒤 일행 한 명의 꼬치만 바꾼다.
function serveSpecial(record, specialId, serviceNumber, seed) {
  const item = specialFor(specialId);
  if (record.id !== 'd6' || !item || !Number.isSafeInteger(serviceNumber) || serviceNumber < item.day) {
    throw new TypeError('아직 판매할 수 없는 특선입니다.');
  }
  const order = record.waves[1].customers.find(c => c.order.id === 'D6-ORDER-002')?.order;
  const line = order?.lines.find(l => l.menuId === 'momo');
  if (!line || line.quantity !== 1) throw new TypeError('특선을 주문할 손님의 자리를 확인해 주세요.');
  record.specialId = item.id;
  line.menuId = item.id;
  line.seasoning = item.seasoning === 'both' ? (seed % 2 ? 'tare' : 'salt') : item.seasoning;
  record.economy.menuPrices[item.id] = item.price;
  record.menuPolicies[item.id] = { ...record.menuPolicies.momo };
  record.stationProcesses.grill.items[item.id] = { faceThresholdsSec: item.thresholds };
}

function consumeRecord(record, dayId, seed, randomizationVersion, streetVisitor, specialId, serviceNumber) {
  let rolled = record;
  if (dayId === 'd6' && (randomizationVersion === 5 || randomizationVersion === 6)) {
    rolled = randomizeReturningGuests(record, seed, { couple: randomizationVersion === 6, streetVisitor });
  } else if (seed !== null && randomizationVersion === 1 && (dayId === 'd2' || dayId === 'd3')) {
    // 구 저장은 공유 주문의 첫 사람만 읽어 메뉴를 다시 뽑는다. 원본 불일치는 그 전에 거부한다.
    businessDayContent(record);
    rolled = randomizeBusinessDayRecordLegacy(record, { seed });
  } else if (seed !== null && randomizationVersion >= 2) {
    rolled = randomizeBusinessDayRecord(record, {
      seed, keepOpeningGuest: dayId === 'd2' && randomizationVersion >= 3,
      eveningCast: randomizationVersion >= 4,
    });
  }
  if (record.specialId != null) throw new TypeError('오늘의 꼬치는 영업 준비에서 고릅니다.');
  if (specialId != null) {
    if (![5, 6].includes(randomizationVersion)) throw new TypeError('반복 영업에서만 특선을 선택할 수 있습니다.');
    serveSpecial(rolled, specialId, serviceNumber, seed);
  }
  const definition = createBusinessDayDefinition(rolled, { expectedId: dayId });
  const content = businessDayContent(definition);
  if (dayId === 'd6') validateD6(definition, content);
  return { ok: true, definition, ...content };
}

export function consumeD6BusinessDayDefinition(record) {
  return consumeRecord(record, 'd6', null).definition;
}

// 첫날은 전용 배포 형식을 유지한다. 이후 날짜는 저장된 알고리즘과 시드로 딱 한 번 편성한다.
export async function loadBusinessDay({
  dayId, url, fetchImpl = globalThis.fetch, seed = null, serviceNumber = 1, streetVisitor = null, specialId = null,
  randomizationVersion = currentRandomizationVersion(dayId, serviceNumber),
} = {}) {
  const label = String(dayId).toUpperCase();
  try {
    const defaultUrl = businessDayDefinitionUrl(dayId);
    if (dayId === 'd1') return loadD1BusinessDayReleaseDefinition({ url: url ?? defaultUrl, fetchImpl });
    const response = await fetchImpl(url ?? defaultUrl);
    if (!response.ok) {
      return { ok: false, error: { code: `${label}_DEFINITION_HTTP`, message: `${label} 정의 HTTP ${response.status}` } };
    }
    return consumeRecord(await response.json(), dayId, seed, randomizationVersion, streetVisitor, specialId, serviceNumber);
  } catch (cause) {
    return { ok: false, error: { code: `${label}_DEFINITION_INVALID`, message: cause.message, cause } };
  }
}
