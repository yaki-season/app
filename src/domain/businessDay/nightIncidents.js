import { streetCandidates, streetReport, streetScene } from './streetSeasons.js';
import { NIGHT_CASES } from '../../scenario/nightCases.js';
import { storyGuestForCustomer } from './storyGuests.js';
import { guestSceneId } from './guestMemory.js';
import { settledEvenings } from './relationshipGroups.js';

const scenes = new Map(NIGHT_CASES.map(scene => [scene.id, scene]));
const sceneFor = id => scenes.get(id) ?? streetScene(id);
const waiting = new Set(['thinking', 'order-ready', 'waiting']);
const effects = {
  wait: '이 손님은 주문 후 20초 더 기다려요',
  word: '마감 때 명성 +1',
  prep: '다음 영업에 한 판 더 손질 가능',
  none: '매출과 명성은 그대로',
};
export function effectText(effect, guest) {
  if (effect === 'gift') return `${guest} 주문을 마치면 한 품목은 가게 부담 · 명성 +2`;
  if (effect === 'trade') return `${guest} 주문을 마치면 한 품목 맞교환 · 다음 영업에 한 판 더 손질 가능`;
  return effects[effect];
}

export function nightRecords(campaign) {
  const records = [];
  for (const [number, summary] of settledEvenings(campaign)) {
    const incident = summary?.nightIncident;
    const scene = incident && sceneFor(incident.id);
    if (!scene || ![-1, 0, 1].includes(incident.choice)) continue;
    records.push({ number, scene, choice: incident.choice, exchange: incident.exchange ?? 0 });
  }
  return records;
}

function seated(state) {
  const people = new Map();
  for (const seat of state.seats) {
    const person = state.customers[seat.customerId];
    if (seat.status !== 'occupied' || !person || !waiting.has(person.phase)) continue;
    const key = storyGuestForCustomer(person.id)?.key;
    if (key) people.set(key, person);
  }
  return people;
}

// 여러 후보가 있어도 같은 영업을 다시 불러오면 같은 손님에게 기회가 돌아간다.
export function chooseNightScene(campaign, state) {
  const number = campaign?.campaign?.serviceNumber;
  if (!(number >= 7) || state.nightIncident || state.phase !== 'open') return null;
  const history = nightRecords(campaign);
  const seed = (campaign.openingPlan?.seed ?? state.seatingSeed) >>> 0;
  if (history.length && number - history.at(-1).number < 2 + (seed % 3 === 0 ? 1 : 0)) return null;
  const here = seated(state);
  const seen = new Map(history.map(record => [record.scene.id, record]));
  const candidates = NIGHT_CASES.filter(scene => {
    if (seen.has(scene.id) || !scene.members.every(key => here.has(key))) return false;
    if (scene.foodOnly && state.orders[here.get(scene.members[0]).orderId]?.status !== 'unaccepted') return false;
    if (scene.after) {
      const prior = seen.get(scene.after);
      if (!prior || prior.choice < 0 || number - prior.number < 4
        || (scene.afterChoice != null && prior.choice !== scene.afterChoice)) return false;
      if (prior.scene.choices[prior.choice].effect === 'trade' && !prior.exchange) return false;
    }
    // 혼자 벌이는 일은 매번 첫 손님에게 쏠리지 않게 가끔씩만 연다.
    if (scene.members.length === 1) return seed % 4 === 0 || Boolean(scene.after);
    const id = [...scene.members].sort().join(':');
    if (!state.encounters?.includes(id)) return false;
    if (!(scene.minMeetings > 1)) return true;
    let meetings = 1;
    for (const night of settledEvenings(campaign).values()) {
      if (night?.encounters?.includes(id)) meetings++;
    }
    return meetings >= scene.minMeetings;
  });
  // 같은 시각에 실제로 만난 사람만 후보가 된다. 앞선 사건의 후속편과 오래 기다린 동석을 우선한다.
  const ongoing = streetCandidates(number, history).filter(scene => scene.members.every(key => here.has(key)));
  // 같은 순간에 앉은 손님은 다음 시간 갱신에서 동석으로 기록된다. 그 사이 혼자 하는 일화가 끼어들지 않게 한다.
  const met = scene => state.encounters?.includes([...scene.members].sort().join(':'));
  if (ongoing.some(scene => scene.members.length > 1 && !met(scene))) return null;
  const followUps = candidates.filter(scene => scene.after);
  if (!followUps.length && ongoing.length) {
    const pair = ongoing.find(scene => scene.members.length > 1);
    if (pair) return pair;
    if (!candidates.length || seed % 2 === 1) return ongoing[0];
  }
  const pool = followUps.length ? followUps : candidates;
  return pool.length ? pool[Math.floor(seed / 4) % pool.length] : null;
}

export function beginIncident(state, scene) {
  if (scene.foodOnly) {
    // 취객이 오면 접수하기 전부터 술을 빼고, 식사가 없는 주문에는 소금 모모를 낸다.
    const customer = seated(state).get(scene.members[0]);
    const order = state.orders[customer.orderId];
    const food = order.lines.filter(line => !['beer', 'highball'].includes(line.menuId));
    if (!food.some(line => line.menuId !== 'cabbage-salad')) {
      const drink = order.lines.find(line => !food.includes(line));
      food.unshift({ ...drink, menuId: 'momo', seasoning: 'salt', quantity: 1 });
    }
    order.lines = food;
  }
  state.nightIncident = { id: scene.id, choice: null, closed: false };
}

export function pendingNightScene(state) {
  const incident = state?.nightIncident;
  return incident && incident.choice !== -1 && !incident.closed ? sceneFor(incident.id) : null;
}

export function validNightIncident(state) {
  const incident = state.nightIncident;
  if (incident == null) return true;
  const scene = sceneFor(incident.id);
  if (!scene || state.dayId !== 'd6' || ![null, -1, 0, 1].includes(incident.choice)
    || typeof incident.closed !== 'boolean' || (incident.closed && incident.choice == null)) return false;
  if (scene.members.length > 1 && !state.encounters?.includes([...scene.members].sort().join(':'))) return false;
  return scene.members.every(key => Object.values(state.customers).some(c => storyGuestForCustomer(c.id)?.key === key));
}

export function decideIncident(state, choice) {
  const scene = pendingNightScene(state);
  if (!scene || state.nightIncident.choice !== null || ![-1, 0, 1].includes(choice)) return false;
  state.nightIncident.choice = choice;
  if (choice === -1) state.nightIncident.closed = true;
  if (scene.choices[choice]?.effect === 'wait') {
    const people = seated(state);
    for (const key of scene.members) {
      const guest = people.get(key);
      if (!guest) continue;
      guest.patienceMs += 20000;
      if (guest.waitRemainingMs != null) guest.waitRemainingMs += 20000;
    }
  }
  return true;
}

// 마감할 때 실제로 결제한 품목 중 하나만 대접하거나 교환한다. 무료 반찬과 실패한 주문은 제외한다.
export function settleNight(state, summary) {
  summary.alleyVersion = 1;
  const incident = state.nightIncident;
  const scene = sceneFor(incident?.id);
  if (!scene || incident.choice == null || summary.nightIncident) return;
  const { id, choice } = incident;
  const effect = scene.choices[choice]?.effect;
  const record = { id, choice, exchange: 0 };
  summary.nightIncident = record;
  let note = scene.kicker ? scene.kicker + ' · ' + scene.title : scene.title;
  if (effect === 'gift' || effect === 'trade') {
    const sale = state.ledger.find(row => row.type === 'sale' && row.amount > 0
      && state.orders[row.orderId]?.status === 'completed'
      && storyGuestForCustomer(row.customerId)?.key === scene.members[0]);
    if (sale) {
      record.exchange = sale.amount;
      record.menuId = sale.menuId;
      summary.economy.revenue -= sale.amount;
      summary.economy.total -= sale.amount;
      note += ' · ' + (effect === 'gift' ? '대접' : '맞교환') + ' −' + sale.amount;
      if (effect === 'gift') summary.economy.reputation += 2;
    } else note += ' · 주문을 마치지 못해 정산 금액은 그대로';
  } else if (effect === 'word') {
    summary.economy.reputation += 1;
    note += ' · 명성 +1';
  }
  if (effect === 'prep' || (effect === 'trade' && record.exchange)) note += ' · 내일 손질 한 판 추가';
  summary.eveningNote = note;
}

export function extraPrep(campaign) {
  const number = campaign?.campaign?.serviceNumber;
  if (!(number > 7)) return false;
  const last = campaign.economy.settlements.at(-1);
  if (last?.serviceNumber !== number - 1) return false;
  const record = last.summary?.nightIncident;
  const effect = sceneFor(record?.id)?.choices[record?.choice]?.effect;
  return effect === 'prep' || (effect === 'trade' && record.exchange > 0);
}

// 한 손님에게 밀린 소식이 여러 개여도 한 번 방문할 때 한 줄만 들려준다.
export function nightEcho(campaign, key) {
  const today = campaign?.campaign?.serviceNumber;
  if (!today) return null;
  const heard = new Set(campaign.economy.settlements.flatMap(s => s.summary?.heardNews ?? []));
  for (const { scene, number, choice, exchange } of nightRecords(campaign)) {
    if (today - number < 2 || heard.has(scene.id)) continue;
    if (['trade', 'gift'].includes(scene.choices[choice]?.effect) && !exchange) continue;
    const echo = scene.choices[choice]?.echo;
    if (echo?.[0] === key) return { id: scene.id, text: echo[1] };
  }
  // 다른 가게의 변화도 이웃의 입을 통해 한 번씩 전해진다.
  for (const { id, ending, number } of streetReport(campaign)?.serials ?? []) {
    if (!ending || today - number < 2) continue;
    const newsId = 'neighbor/' + id;
    if (key === ending.neighbor && !heard.has(newsId)) return { id: newsId, text: ending.remark };
  }
  return null;
}

export function heardNews(campaign, state) {
  const heard = [];
  for (const visit of state.settlement.summary.visits) {
    if (!state.guestStory?.completedIds?.includes(guestSceneId(state.dayId, 'arrival', visit.key))) continue;
    const news = nightEcho(campaign, visit.key);
    if (news) heard.push(news.id);
  }
  return heard;
}
