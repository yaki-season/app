import { MENU_LABEL as MENU } from '../config/skewerCatalog.js';
import { mealFlavor } from './mealFlavor.js';
import { earlierGuestMemory, guestSceneId, guestVisit, normalizeGuestStoryProgress } from '../domain/businessDay/guestMemory.js';
import { STORY_GUESTS } from '../domain/businessDay/storyGuests.js';
import { isTsukiokaRequestOrder, orderForRequest, savedTsukiokaRequest, tsukiokaRequest } from '../domain/businessDay/tsukiokaRequest.js';
import { DEVELOPER_EPISODES, developerGuestScene, response as mealResponse } from './developerGuestStories.js';
import { NEIGHBORHOOD_EPISODES } from './neighborhoodGuestStories.js';
import { streetReport } from '../domain/businessDay/streetSeasons.js';
import { nightEcho } from '../domain/businessDay/nightIncidents.js';
import { guestRelationships, pairHistory, relationshipRemark } from './guestRelationships.js';
import { REGULAR_EPISODES } from './regularGuestStories.js';
const ALL_EPISODES = { ...DEVELOPER_EPISODES, ...NEIGHBORHOOD_EPISODES, ...REGULAR_EPISODES };

// 구 저장에서 후반 날짜에 처음 만난 손님도 첫 사건부터 들려준다. 수첩도 같은 원고를 읽는다.
function episodeFor(key, dayId, memory) {
  const episode = ALL_EPISODES[key]?.[dayId];
  if (!episode || !REGULAR_EPISODES[key] || memory.has('ordered') || memory.has('scene:arrival')) return episode;
  return Object.values(REGULAR_EPISODES[key])[0];
}

const tsukioka = text => ({ speakerName: '츠키오카 세이지', text });
const aki = text => ({ speakerName: '아사노 아키', text });
export const GUEST_EPISODES = Object.freeze({
  d1: { title: '골목이 보이는 자리', note: '골목에서 버스 소리가 나자 벌떡 일어나셨다. 타고 가실 차인 줄 알았는데 예전에 직접 몰던 차였다.' },
  d2: { title: '몸에 남은 시간표', note: '시내버스 일을 그만뒀지만 저녁이면 아직 시간을 확인한다.' },
  d3: { title: '쓰다 지운 한 줄', note: '함께 운전하던 동료에게 연락하려다 말을 고르고 있었다.' },
  d4: { title: '답장을 기다리는 저녁', note: '옛 동료에게 연락했다. 답장에는 아직 같은 노선을 돈다는 말이 있었다.' },
  d5: { title: '비워 둔 시간', note: '동료와 만나기로 했다. 이번에는 자신이 상대의 퇴근 시간을 기다린다.' },
  d6: { title: '돌아오는 길', note: '옛 동료를 만날 약속을 남겼다. 함께 이 골목에 올지도 모른다.' },
});

function actualOrder(order) {
  return (order?.lines ?? []).map(line => {
    const name = `${line.seasoning === 'tare' ? '타레 ' : line.seasoning === 'salt' || line.menuId === 'kawa' ? '소금 ' : ''}${MENU[line.menuId] ?? '음식'}`;
    return `${name} ${line.quantity}${['beer', 'highball'].includes(line.menuId) ? '잔' : '개'}`;
  }).join(', ');
}

function returnGreeting(memory) {
  if (!memory.dayId) return tsukioka('어디 보자. 오늘은 몇 분이나 늦나…');
  if (memory.has('failed')) return tsukioka('지난번 일은 마음에 두지 말게. 오늘은 오늘대로 천천히 먹고 갈 테니.');
  if (memory.has('left-waiting')) return tsukioka('지난번엔 기다리다 일어났지. 오늘은 나도 시간 넉넉히 잡고 왔어.');
  if (memory.first === 'beer') return tsukioka('지난번엔 맥주부터 내줬지. 한 모금 마시니 어깨가 좀 풀리더군.');
  if (memory.first === 'highball') return tsukioka('지난번엔 하이볼부터 줬지. 레몬 냄새가 집에 가서까지 손에 남더군.');
  if (memory.first === 'cabbage-salad') return tsukioka('지난번에 사라다부터 내줬지. 아삭해서 입맛이 돌더군.');
  if (memory.first) return tsukioka(`지난번엔 ${MENU[memory.first]}부터 내줬지. 오늘도 숯 냄새가 골목까지 나더군.`);
  return tsukioka('또 왔네. 오늘은 뭘 먹을까.');
}

const D2_REQUEST_LINES = {
  'complete-beer': '어제처럼 맥주부터 한 잔 주게.',
  'complete-negima': '어젠 네기마부터 받았지. 오늘은 모모부터 주게.',
  'beer-only': '어젠 맥주만 마시고 갔으니 오늘은 모모부터 주게.',
  'negima-only': '어젠 네기마만 먹고 갔으니 오늘은 맥주부터 주게.',
  'short-negima': '어젠 네기마가 한 꼬치 덜 왔더군. 오늘은 모모부터 주게.',
  empty: '어젠 자리만 지키다 갔네. 오늘은 되는 대로 바로 주게.',
  'fail-beer': '어제 그 맥주, 오늘 다시 한번 부탁하네.',
  'fail-negima': '어제 네기마는 먹기 어려웠어. 오늘은 모모를 좀 살펴 주게.',
};

function d2Greeting(order, memory, request) {
  if (!isTsukiokaRequestOrder(order)) return returnGreeting(memory);
  // 옛 저장의 첫 품목만으로는 전부 받은 날과 기다리다 떠난 날을 구분할 수 없다.
  return tsukioka(D2_REQUEST_LINES[request?.memory] ?? '어디 보자. 오늘은 몇 분이나 늦나…');
}

function d2Farewell(request) {
  let reply;
  if (request?.status === 'missed') {
    reply = request.menuId === 'beer'
      ? '모모가 먼저 왔군. 다음엔 맥주부터 부탁하네.'
      : '맥주가 먼저 나왔더군. 다음엔 모모부터 부탁하네.';
  } else if (request?.status === 'fulfilled') {
    if (request.kind === 'any') reply = '오늘은 여기 앉아서 저녁까지 먹고 가는군.';
    else if (request.kind === 'retry') reply = request.menuId === 'beer'
      ? '맥주를 다시 따라 줘서 고맙네.' : '꼬치에 신경 써 줘서 고맙네.';
    else reply = `${MENU[request.firstMenuId]}부터 내줬군. 내 말을 기억했네.`;
  } else {
    return [tsukioka('집에 있을 땐 이 시간이면 나도 모르게 현관에 가 있더라고.'), aki('운전하러 가시던 시간이군요.'), tsukioka('신발까지 신고 나서야 아차 싶지. 내일도 모레도 비번인데.')];
  }
  return [
    tsukioka(reply),
    aki('이번엔 시계를 안 보시네요. 버스가 벌써 지나갔나?'),
    tsukioka('지금쯤 저 모퉁이를 돌걸. 시간표가 머리에 다 들어 있는데 시계는 뭣 하러 꺼냈을까.'),
  ];
}

export function tsukiokaReflection(request) {
  if (!request) return '';
  const first = MENU[request.firstMenuId];
  if (request.status === 'failed') {
    return first ? `${first}부터 냈지만 식사를 마치기 전에 떠나셨다.` : '츠키오카 씨는 식사를 마치지 못하고 떠나셨다.';
  }
  if (request.status === 'missed') return `${MENU[request.menuId]}부터 달라셨는데 ${first}부터 냈다.`;
  if (request.status !== 'fulfilled') return '';
  if (request.kind === 'any') return '어제는 아무것도 못 내 드렸지만 오늘은 두 가지를 다 냈다.';
  if (request.kind === 'retry') return request.menuId === 'beer'
    ? '다시 부탁하신 생맥주도 모모도 다 내 드렸다.'
    : '어제 네기마가 마음에 걸렸는데 오늘은 모모와 생맥주를 다 내 드렸다.';
  return `부탁하신 대로 ${first}부터 내고 ${request.firstMenuId === 'beer' ? '모모' : '생맥주'}를 건넸다.`;
}

function servingResponse(visit) {
  const failed = visit.servings.find(item => item.quality === 'Fail');
  if (failed) return [tsukioka(!['beer', 'highball'].includes(failed.menuId)
    ? '이 꼬치는 먹기 어렵겠네. 오늘은 여기까지 하지.'
    : failed.menuId === 'beer' ? '이 맥주는 마시기 어렵군. 오늘은 여기까지 하지.'
      : '이 잔은 마시기 어렵군. 오늘은 여기까지 하지.'), aki('죄송해요. 다음에는 더 잘 살필게요.')];
  if (visit.order?.status === 'failed') return [tsukioka('오늘 것은 먹기 어렵겠네. 다음에 다시 들르지.'), aki('죄송해요. 다음에는 더 잘 살필게요.')];
  if (visit.order?.status === 'abandoned') return [tsukioka('미안하지만 오늘은 먼저 일어나겠네.'), aki('오래 기다리게 해서 죄송해요. 조심히 가세요.')];
  const flavor = mealFlavor(visit);
  if (flavor) return [tsukioka(flavor)];
  if (visit.servings.length) return [tsukioka('잘 먹었네. 오늘은 이만 일어나야겠군.')];
  // 구형 저장은 순서를 추측하지 않는다. 실제 주문의 제공 여부만 확인한다.
  return [tsukioka(visit.order?.lines.some(line => line.servedQualities?.length) ? '잘 먹었네.' : '오늘은 이만 가 보겠네.')];
}

// 둘 중 누구의 주문을 먼저 받아도 같은 저녁의 이야기가 된다.
const coupleGreetings = {
  3: [
    { akane: '아키 씨, 저희 오늘은 데이트하러 왔어요. 이 사람 가방 수선은 진작 끝났고요.',
      hayato: '아카네 씨랑 손잡고 왔어요. 전엔 이 손으로 가방 끈만 붙들고 다녔는데.' },
    { akane: '남자 친구랑 걷는데 자꾸 소맷단이 눈에 밟혀서요. 이쪽만 조금 길죠?',
      hayato: '아카네 씨가 오는 길에 제 소매를 세 번이나 접어 줬어요.' },
  ],
  4: [
    { akane: '하야토 씨가 자꾸 자기 좀 보래요. 제가 고쳐 드린 앞치마만 보고 있었더니요.',
      hayato: '저도 저쪽에 앉을 걸 그랬어요. 아카네 씨가 아키 씨 앞치마만 보잖아요.' },
    { akane: '수선집에 택배 오면요, 계단에서 나는 발소리만 듣고도 이 사람인 줄 알아요.',
      hayato: '수선집 갈 때마다 문이 저절로 열려요. 제가 계단을 좀 요란하게 오르나 봐요.' },
    { akane: '요즘은 손님한테 수선비부터 똑똑히 말씀드려요. 방금 이 사람한테도요.',
      hayato: '바지 두 벌 맡겼는데요. 영수증 뒤에 다음 데이트 날짜가 적혀 있어요.' },
  ],
  5: [
    { akane: '둘이 집 보고 왔어요. 이번엔 창가에 식탁 놓을 자리부터 같이 쟀어요.',
      hayato: '방금 저희가 보고 온 집에서 여기까지 걸어서 딱 오 분이에요.' },
    { akane: '하야토 씨랑 식탁 보러 다니다 왔어요. 저희는 나란히 앉는 게 좋더라고요.',
      hayato: '식탁 고르다 말고 둘이 여기 왔어요. 이만큼 붙어 앉아도 팔 안 부딪히나 보려고요.' },
    { akane: '저희 같이 살 집에 걸 커튼감 좀 보실래요? 하야토 씨가 골랐어요.',
      hayato: '둘이 집 보러 나갔다가 커튼감만 골라 왔네요.' },
  ],
  6: [
    { akane: '청첩장 여기 있어요. 하마터면 아키 씨 이름 쓴 걸 식탁 다리 밑에 괼 뻔했어요.',
      hayato: '청첩장에 여기 약도도 그릴까요? 식 끝나면 둘이 여기부터 올 건데.' },
    { akane: '예복 소매는 제가 줄여 주기로 했어요. 자꾸 손을 잡아서 치수를 못 재겠어요.',
      hayato: '예복 입어 봤는데요. 아카네 씨 손 잡으려고 팔을 뻗으니까 소매가 짧대요.' },
    { akane: '결혼식 날 여기 와도 돼요? 드레스 자락은 제가 잘 걷어 올리고 앉을게요.',
      hayato: '결혼식 날도 여기 오려고요. 그땐 가방 대신 제가 드레스 자락을 들고 올게요.' },
  ],
  7: [
    { akane: '남편이 근사한 데 데려간대요. 전 여기인 줄 알았죠.',
      hayato: '아내한테 어디 가는지 말도 안 했는데 저보다 먼저 여기 문을 열더라고요.' },
    { akane: '저희 결혼식 날처럼 남편이랑 사진 한 장만 더 찍어 주세요. 저기 반달 흠집 앞에서요.',
      hayato: '아내랑 둘이 인사도 전에 고개부터 숙였네요. 카운터에 반달 흠집 아직 있나 보려고요.' },
    { akane: '남편이 수선집 앞에서 기다리더라고요. 저녁은 둘이 여기서 먹자고요.',
      hayato: '아내 퇴근길에 맞춰 갔어요. 오늘은 같이 먼 길로 돌아왔죠.' },
    { akane: '남편이랑 내기했다가 졌어요. 일주일 동안 설거지는 제 몫이에요.',
      hayato: '아내랑 집에서 여기까지 몇 걸음인지 세면서 왔어요. 제가 이겼어요!' },
  ],
};

// 반복 영업의 같은 자리는 매번 다른 사람이 쓴다. 첫 여섯 날의 원고를 재연하지 않는다.
function laterEvening({ campaign, business, key, dayId, beat }) {
  const visit = guestVisit(business, key);
  const guest = STORY_GUESTS[key];
  if (!guest || !visit.customer || !['arrival', 'departure'].includes(beat)) return null;
  if (beat === 'arrival' && visit.order?.acceptedAtMs == null) return null;
  const say = text => ({ speakerName: guest.name, text });
  const lines = [];
  const story = guestRelationships(campaign).find(s => s.members.includes(key));
  const remark = relationshipRemark(key, story ? [story] : []);
  if (beat === 'arrival') {
    const seatedWith = other => {
      const { customer } = guestVisit(business, other);
      if (!customer || ['leaving', 'done', 'cleanup', 'meal-complete'].includes(customer.phase)) return null;
      return business.encounters?.includes([key, other].sort().join(':')) ? customer : null;
    };
    const partner = story?.id === 'stitches' && seatedWith(story.members.find(member => member !== key));
    const latest = story?.episodes.at(-1);
    const greetings = partner?.groupId && partner.groupId === visit.customer.groupId && coupleGreetings[latest.chapter];
    const news = nightEcho(campaign, key);
    const street = streetReport(campaign);
    const promise = street?.visitor === key && street.serials.find(item => item.ending?.regular === key);
    const inScene = business.nightIncident?.id === 'ray-parade' && key === 'nagi';
    if (news) lines.push(say(news.text));
    if (inScene) {
      lines.push(say('물 한 잔만 먼저 주세요. 이번엔 얌전히 앉아 있을게요.'));
    } else if (promise && !news) {
      lines.push(say(promise.ending.greeting));
    } else if (greetings) {
      const sinceChapter = story.meetings - latest.meeting;
      lines.push(say(greetings[sinceChapter % greetings.length][key]));
    } else if (!news && remark && (latest.serviceNumber === campaign.campaign.serviceNumber - 1
      || story.members.some(seatedWith))) {
      lines.push(say(remark));
    } else if (!news) {
      const familiar = pairHistory(campaign).find(p => p.members.includes(key) && seatedWith(p.members.find(m => m !== key)));
      if (familiar) {
        const other = STORY_GUESTS[familiar.members.find(member => member !== key)].name.split(' ').at(-1);
        lines.push(say(familiar.count < 3 ? other + ' 씨, 여기서 또 뵙네요.' : other + ' 씨, 오늘도 저랑 저녁 시간이 맞네요.'));
      }
    }
    lines.push(say((guest.orderLine ?? '{주문} 부탁하네.').replace('{주문}', actualOrder(visit.order))));
  } else if (key === 'tsukioka') {
    lines.push(...servingResponse(visit));
  } else {
    lines.push(say(mealResponse(visit)));
  }
  return { sceneId: guestSceneId(dayId, beat, key), dayId, beat, key, customerId: visit.customer.id,
    title: story?.title ?? guest.role, lines, summary: lines[0].text };
}

export function buildGuestScene({ dayId, beat, flagIds = [], business, campaign, key = 'tsukioka' }) {
  if (campaign?.campaign?.serviceNumber > 6) return laterEvening({ campaign, business, key, dayId, beat });
  if (key !== 'tsukioka') {
    const profile = STORY_GUESTS[key];
    const visit = guestVisit(business, key);
    if (beat === 'arrival' && visit.order?.acceptedAtMs == null) return null;
    if (!profile || !visit.customer || !['arrival', 'departure'].includes(beat)) return null;
    const memory = earlierGuestMemory(flagIds, dayId, key);
    const result = developerGuestScene({ profile, dayId, beat, visit, memory,
      orderText: actualOrder(visit.order), episode: episodeFor(key, dayId, memory) });
    const remark = beat === 'arrival' && relationshipRemark(key, guestRelationships(campaign));
    if (remark && result) result.lines.splice(-1, 0, { speakerName: profile.name, text: remark });
    return result ? { ...result, sceneId: guestSceneId(dayId, beat, key), dayId, beat, key, customerId: visit.customer.id } : null;
  }
  const episode = GUEST_EPISODES[dayId];
  const visit = guestVisit(business);
  if (beat === 'arrival' && visit.order?.acceptedAtMs == null) return null;
  if (!episode || !visit.customer || !['arrival', 'departure'].includes(beat)) return null;
  const memory = earlierGuestMemory(flagIds, dayId);
  const request = dayId === 'd2' ? tsukiokaRequest(business, flagIds) : null;
  const introductions = {
    d1: [tsukioka('여기 앉겠네. …아이고, 네기마 냄새가 문밖까지 나서 그냥 못 지나가겠더군.'), aki('벗으신 외투는 저한테 주세요. 거기 걸면 문이 잘 안 닫혀서요.'), tsukioka('어이쿠, 미안하네. 난 또 바람이 왜 이렇게 들어오나 했어.')],
    d2: [d2Greeting(visit.order, memory, request), aki('벌써 시계를 꺼내셨어요? 저 버스 타셔야 하면 제가 서두를게요.'), tsukioka('아니, 내 차가 제때 오나 보는 거야. 버스 운전 그만둔 지가 언젠데 아직도 내 차라네.')],
    d3: [tsukioka(memory.has('scene:departure') ? '고맙네. 자네 아버지도 내가 막차를 몰고 오면 여기다 물부터 놓아 줬어.' : '버스 운전은 그만뒀는데, 나갈 때마다 이 시간표를 꼭 챙기게 돼.'), aki('아, 종이가 젖겠어요. 새 시간표면 제가 저쪽에…'), tsukioka('앞은 젖어도 돼. 뒤에 같이 일하던 친구 전화번호를 적어 놔서 그래.')],
    d4: [tsukioka('이것 좀 봐. 옛날에 같이 버스 몰던 친구한테 문자 하나 보냈는데 영 답이 없네.'), aki('“밥은 먹었나?” 어, 이거 방금 보내셨잖아요.'), tsukioka('그래? 한참 된 것 같은데. …아이고, 지금이면 한창 운전할 시간이구먼.')],
    d5: [tsukioka('같이 버스 몰던 친구랑 저녁 먹기로 했어. 그런데 여긴 몇 시까지 하나?'), aki('늦으시면 오시기 전에 전화 주세요. 숯불 남겨 놓을게요.'), tsukioka('퇴근이 들쭉날쭉한 친구라서. 내가 그 차 몰 때도 제때 들어온 적이 드물었지.')],
    d6: [tsukioka('아키, 내일은 여기 둘이 앉을 수 있을까? 같이 버스 몰던 친구랑 오려고.'), aki('그럼요. 그분 퇴근하실 때까지 동네 한 바퀴 돌고 오시게요?'), tsukioka('그 얘길 했더니 자기도 날 찾으러 한 바퀴 돌아야겠대. 그냥 차고지 앞에 있으라네.')],
  };
  const departures = {
    d1: [tsukioka('어, 왔다! ……아이고, 내가 왜 일어나.'), aki('버스 타셔야 돼요? 잠깐만요. 외투, 외투가 어디 있더라.'), tsukioka('그냥 두게. 내가 저 버스를 몰았거든. 저 소리만 나면 아직도 교대하러 뛰어나갈 것 같아.')],
    d2: d2Farewell(request),
    d3: [tsukioka('“밥 한번 먹세.” 쓰는 건 금방이구먼.'), aki('어, 왜 다 지우세요? 저도 거기다 한 줄 보태려고 했는데.'), tsukioka('이 친구가 퇴근하면 녹초가 돼. 쉬지도 못하고 날 보러 나올까 봐 그래.')],
    d4: [tsukioka('어, 답 왔어. 아직도 그 노선 돈대. 잠깐, 한 줄 더 있네.'), aki('여기 안경요. 아까 물잔 옆에 두셨어요.'), tsukioka('“자네, 왜 이제야 연락하나.” …허, 그 친구도 나한테 먼저 한 통 하면 될 걸.')],
    d5: [tsukioka('늦어도 좋으니 차고지로 내가 가겠다고 해 놨어.'), aki('그럼 그분이 서두르시겠는데요. 친구가 밖에서 기다리면요.'), tsukioka('아차. 나도 누가 기다린다 하면 영 신경 쓰였는데. 근처 한 바퀴 돌고 있겠다고 해야겠네.')],
    d6: [tsukioka('내일 그 친구랑 차고지에서 여기까지 걸어오기로 했어.'), aki('두 분 다 버스 잘 보이게 문가에 두 자리 비워 둘까요?'), tsukioka('둘이 걷다 보면 좀 늦을 거야. 좋은 자린 먼저 온 사람 주게. 우린 또 오면 되니까.')],
  };
  const failedVisit = ['failed', 'abandoned'].includes(visit.order?.status);
  const lines = beat === 'arrival'
    ? [...(dayId !== 'd2' && memory.dayId ? [returnGreeting(memory)] : []),
      ...introductions[dayId], tsukioka(`${actualOrder(orderForRequest(visit.order, request))} 부탁하네.`)]
    : [...servingResponse(visit), ...(failedVisit ? [tsukioka('다음에 불이 켜져 있으면 또 들르지.')] : departures[dayId])];
  return {
    sceneId: guestSceneId(dayId, beat), dayId, beat, key, customerId: visit.customer.id, title: episode.title, lines,
    summary: beat === 'arrival' ? introductions[dayId][0].text
      : failedVisit ? '오늘은 식사를 마치지 못했다. 다음에 오시면 문가에 물부터 챙겨 드려야겠다.' : episode.note,
  };
}

export function guestJournalEntries({ flagIds = [], business, campaign }) {
  const flags = new Set(flagIds);
  const entries = [];
  const number = campaign?.campaign?.serviceNumber;
  if (number > 6) {
    // 보관한 첫 여섯 날의 개별 기록 앞에 손님마다 최근 저녁 하나만 펼친다.
    const serials = streetReport(campaign).serials;
    const recent = new Map();
    for (const item of campaign.economy.settlements) {
      if (!item.serviceNumber) continue;
      for (const visit of item.summary?.visits ?? []) {
        recent.set(visit.key, { number: item.serviceNumber, dishes: visit.dishes ?? [], shared: visit.shared });
      }
    }
    for (const guest of Object.values(STORY_GUESTS)) {
      const now = guestVisit(business, guest.key);
      const prior = recent.get(guest.key);
      if (!now.customer && !prior) continue;
      const dishes = now.customer ? now.servings : prior.dishes;
      const shared = now.customer ? now.shared : prior.shared;
      const served = [...new Set(dishes.map(d => MENU[d.menuId]).filter(Boolean))];
      const update = serials.find(item => item.lead === guest.key && item.chapter >= 3);
      entries.push({ key: guest.key, name: guest.name, dayId: 'd' + (now.customer ? number : prior.number),
        title: now.customer ? '오늘의 방문' : '최근의 방문', note: update?.status ?? guest.role,
        served: shared ? '일행과 함께한 저녁' : served.join(' · ') || '기록된 제공 없음' });
    }
  }
  for (const profile of Object.values(STORY_GUESTS)) {
  const episodes = profile.key === 'tsukioka' ? GUEST_EPISODES : ALL_EPISODES[profile.key] ?? {};
  for (const dayId of Object.keys(episodes)) {
    const current = !(number > 6) && business?.dayId === dayId;
    const visit = current ? guestVisit(business, profile.key) : null;
    const prefix = `guest:${profile.key}:${dayId}:`;
    if (!flags.has(prefix + 'visited') && !visit?.customer) continue;
    const episode = profile.key === 'tsukioka' ? episodes[dayId]
      : episodeFor(profile.key, dayId, earlierGuestMemory(flagIds, dayId, profile.key));
    const completed = current ? normalizeGuestStoryProgress(business.guestStory, dayId).completedIds : [];
    const departed = flags.has(prefix + 'scene:departure') || completed.includes(guestSceneId(dayId, 'departure', profile.key));
    const failed = flags.has(prefix + 'failed') || flags.has(prefix + 'left-waiting')
      || ['failed', 'abandoned'].includes(visit?.order?.status);
    const menus = current ? [...new Set(visit.servings.map(item => item.menuId))]
      : Object.keys(MENU).filter(menu => flags.has(prefix + 'served:' + menu));
    let reflection = '';
    if (profile.key === 'tsukioka' && dayId === 'd2') {
      if (!current) reflection = tsukiokaReflection(savedTsukiokaRequest(flagIds));
      else if (failed || visit.order?.status === 'completed') {
        reflection = tsukiokaReflection(tsukiokaRequest(business, flagIds));
      }
    }
    const note = departed ? (failed ? '오늘은 식사를 마치지 못했다. 다음에는 차분히 대접하고 싶다.' : episode.note)
      : '아직 이 저녁의 이야기를 다 듣지 않았다.';
    const shared = current ? visit.shared : flags.has(prefix + 'shared');
    const arrived = flags.has(prefix + 'scene:arrival') || completed.includes(guestSceneId(dayId, 'arrival', profile.key));
    entries.push({ dayId, key: profile.key, name: profile.name, title: arrived || departed ? episode.title : '첫마디를 기다리며',
      note: reflection ? (departed && !failed ? `${reflection} ${note}` : reflection) : note,
      served: menus.length ? (shared ? '일행이 함께 받은 ' : '') + menus.map(menu => MENU[menu]).join(' · ') : '기록된 제공 없음',
    });
  }
  }
  return entries;
}
