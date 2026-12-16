import { STORY_GUESTS, storyGuestForCustomer } from './storyGuests.js';
import { guestVisit } from './guestMemory.js';
import { matchedTaste } from './guestTaste.js';
import { coupleStage } from './relationshipGroups.js';
import { currentRandomizationVersion } from './randomizeBusinessDay.js';
import { extraPrep } from './nightIncidents.js';
import { prepRules } from './prepRules.js';
import { specialFor } from '../../config/specials.js';
import { MENU_LABEL } from '../../config/skewerCatalog.js';

// 수첩에는 마감한 날의 방문·제공 사실만 쓴다. 공동 주문은 개인 메뉴로 돌리지 않는다.
export function recordVisits(business) {
  const customers = Object.values(business.customers ?? {});
  const visits = [];
  for (const customer of customers) {
    const guest = storyGuestForCustomer(customer.id);
    if (!guest) continue;
    const visit = guestVisit(business, guest.key);
    const { shared, servings } = visit;
    const dishes = shared ? [] : servings
      .filter(s => s.customerId === customer.id && s.orderId === customer.orderId && s.quality !== 'Fail')
      .map(s => ({ menuId: s.menuId, seasoning: s.seasoning ?? null }));
    const record = { key: guest.key, shared, dishes };
    if (matchedTaste(guest.key, visit)) record.tasteMatched = true;
    visits.push(record);
  }
  return visits;
}

export function visitHistory(campaign) {
  const flags = new Set(campaign.story?.flagIds ?? []);
  const history = new Map();
  for (const entry of [...campaign.economy.settlements].reverse()) {
    const dayId = entry.serviceNumber ? 'd' + entry.serviceNumber : entry.dayId;
    const visits = entry.summary?.visits;
    // 구 저장의 served 플래그에는 공동 주문과 개인 주문의 구분이 없다.
    const past = Array.isArray(visits) ? visits : Object.keys(STORY_GUESTS)
      .filter(key => flags.has('guest:' + key + ':' + dayId + ':visited')).map(key => ({ key, dishes: [] }));
    for (const { key, dishes, shared } of past) {
      if (!Object.hasOwn(STORY_GUESTS, key)) continue;
      const known = history.get(key);
      if (known) { known.count++; continue; }
      const meals = (dishes ?? []).map(({ menuId, seasoning }) => {
        const base = specialFor(menuId)?.base;
        const flavor = base ? base + ' ' : seasoning === 'tare' ? '타레 ' : seasoning === 'salt' ? '소금 ' : '';
        return flavor + (MENU_LABEL[menuId] ?? '꼬치');
      });
      history.set(key, { guest: STORY_GUESTS[key], dayId, count: 1,
        lastMeal: shared ? '일행과 함께한 저녁' : [...new Set(meals)].join(' · ') });
    }
  }
  return [...history.values()];
}

export function openingVersion(day, campaign) {
  const version = currentRandomizationVersion(day, campaign?.campaign?.serviceNumber);
  return version === 5 && coupleStage(campaign) ? 6 : version;
}

export function validateOpening(plan, campaign) {
  const day = campaign.campaign.dayId;
  const version = openingVersion(day, campaign);
  // 교제 후에도 이미 개점한 v5의 손님은 바꾸지 않는다. 새 영업에는 v6만 허용한다.
  const resumeV5 = version === 6 && campaign.openingPlan?.version === 5 && campaign.openingPlan.id === plan?.id;
  if (!plan || plan.dayId !== day || typeof plan.id !== 'string' || !plan.id.trim()
    || plan.version !== (resumeV5 ? 5 : version)
    || (day === 'd1' ? plan.seed !== null : !Number.isInteger(plan.seed) || plan.seed <= 0 || plan.seed > 0xffffffff)) return false;
  const { serviceNumber } = campaign.campaign;
  const special = specialFor(plan.specialId);
  if (plan.specialId != null && (day !== 'd6' || !Number.isSafeInteger(serviceNumber)
    || !special || serviceNumber < special.day)) return false;
  const { menuIds, capacity } = prepRules(day, extraPrep(campaign), serviceNumber, plan.specialId);
  if (!capacity || !plan.trays || Array.isArray(plan.trays) || typeof plan.trays !== 'object') return false;
  const entries = Object.entries(plan.trays);
  return entries.every(([id, n]) => menuIds.includes(id) && (id !== plan.specialId || n <= 1) && Number.isInteger(n) && n >= 0)
    && entries.reduce((n, [, count]) => n + count, 0) <= capacity
    && (plan.expected === null || visitHistory(campaign).some(row => row.guest.key === plan.expected));
}

export function closingMemory(visits, expected) {
  const name = STORY_GUESTS[expected]?.name;
  if (!name) return null;
  const visit = visits.find(v => v.key === expected);
  if (!visit) return '오늘은 ' + name + ' 씨를 못 뵀다. 다음엔 무슨 얘길 들려주실까.';
  if (visit.shared) return name + ' 씨가 일행과 같이 왔다. 그 자리에 여러 사람이 앉은 건 오랜만이다.';
  const dish = visit.dishes.find(d => ['negima', 'momo', 'kawa'].includes(d.menuId) || specialFor(d.menuId)) ?? visit.dishes[0];
  return dish ? name + ' 씨에게 오늘 내 드린 건 ' + MENU_LABEL[dish.menuId] + '. 다음에도 같은 걸 찾으실까?'
    : '기다리던 ' + name + ' 씨가 들렀다. 다음엔 좀 더 오래 뵙고 싶다.';
}
