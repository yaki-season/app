// SCN-003·004. 인연은 첫 만남의 배경이다. 방문·단골 여부와 제공 이력은 영업 기록에서만 읽는다.
const profiles = {
  tsukioka: {
    name: '츠키오카 세이지', age: 68, gender: '남', origin: 'father', role: '퇴직한 시내버스 기사',
    habit: '약속보다 일찍 와서 버스가 몇 대나 지나갔는지 센다.',
    profile: '막차 운전을 마치고 오면 아버지가 이분 자리에 물 한 컵을 미리 놓아두셨다.',
    favorite: '파가 달게 익은 네기마와 생맥주', signature: '저 소리 들리나? 저 코너를 돌 때만 꼭 저렇게 덜컹해.',
  },
  ren: {
    name: '후지타 렌', age: 31, gender: '남', origin: 'aki', artVariant: 'a', role: '작은 게임을 만드는 앱 개발자',
    habit: '낯을 가린다. 말이 막히면 손에 쥔 게임기의 방향키를 만지작거린다.',
    orderLine: '저, 정했어요. {주문} 주세요.',
    profile: '골목을 걷는 게임을 만들다가 이 집 창문을 그려도 되냐며 문을 두드렸다.',
    favorite: '한 알씩 천천히 먹는 소금 모모', signature: '거기서 잠깐 서 보세요. 불 켜진 창문 있죠? 그게 이 집이에요.',
  },
  mio: {
    name: '이시다 미오', age: 34, gender: '여', origin: 'aki', artVariant: 'b', role: '신입 교육을 맡은 개발자',
    habit: '가방을 다 뒤지고 나서야 머리에 꽂힌 빨간 연필을 찾아낸다.',
    orderLine: '저는 {주문} 주세요.',
    profile: '신입들 질문에 답하다 저녁을 놓치기 일쑤였다. 여기 오면 휴대폰이 든 가방부터 멀리 걸어 둔다.',
    favorite: '식기 전에 한입에 먹는 네기마', signature: '전자레인지가 땡 하면 옆에서 “선배님!” 해요. 오늘만 세 번이요.',
  },
  sae: {
    name: '모리 사에', age: 47, gender: '여', origin: 'father', artVariant: 'e', role: '골목 꽃집 주인',
    habit: '남의 잔칫날엔 두 팔 가득 꽃을 안고 온다. 자기 몫은 귀에 꽂은 한 송이다.',
    orderLine: '아키 씨, 나도 {주문} 좀 줘요.',
    profile: '아버지가 간장병 옆에 꽂아 두던 줄기 짧은 꽃은 건너편 사에 씨 가게에서 왔다.',
    favorite: '구운 대파부터 빼 먹는 네기마', signature: '싱크대에 꽃이 많으면 설거지에 걸린대요. 그래서 딱 한 송이만 사 가셨어요.',
  },
  hayato: {
    name: '오노 하야토', age: 26, gender: '남', origin: 'aki', artVariant: 'c', role: '골목 배송 기사',
    habit: '어깨에 배송 가방을 멘 채로 저녁을 먹는다. 웃으면 두 눈이 쏙 사라진다.',
    orderLine: '저는 {주문} 주세요! 아, 천천히 주셔도 돼요.',
    profile: '배달 올 때마다 닫혀 있던 가게에 불이 켜진 걸 보고 저녁을 먹으러 왔다.',
    favorite: '걸어온 뒤 아삭한 양배추 사라다', signature: '낮엔 이 앞을 매일 지나는데 밤엔 못 알아볼 뻔했어요.',
  },
  genji: {
    name: '시바타 겐지', age: 55, gender: '남', origin: 'father', artVariant: 'd', role: '철물점 주인',
    habit: '문이 삐걱대면 앉기도 전에 경첩부터 살핀다. 귀 뒤엔 늘 연필이 꽂혀 있다.',
    orderLine: '난 {주문}. 오늘은 그걸로 해요.',
    profile: '아버지와 이 집 문을 달았다. 아직도 철물점 서랍에 그때 쓰던 나사가 남아 있다.',
    favorite: '타레가 가장자리에 눌어붙은 모모', signature: '문 좀 살살 닫아요. 그거 아버님하고 둘이 하루 종일 매달려서 단 거야.',
  },
  akane: {
    name: '고바야시 아카네', age: 29, gender: '여', origin: 'father', artVariant: 'akane', fallbackVariant: 'b', role: '수선집 견습생',
    habit: '생각할 게 있으면 양쪽 소맷단을 당겨 본다. 길이가 같아질 때까지 몇 번이고.',
    orderLine: '아키 씨, 저 {주문} 부탁해요.',
    profile: '어릴 적 부모님과 이 집에 왔다. 의자에 무릎을 꿇고 앉으면 카운터의 반달 모양 흠집이 눈앞에 보였단다.',
    favorite: '파와 닭을 번갈아 먹는 소금 네기마', signature: '저 실밥 하나만 잘라도 돼요? 아까부터 자꾸 눈에 걸려서요.',
  },
  naoko: {
    name: '세키 나오코', age: 49, gender: '여', origin: 'father', artVariant: 'naoko', fallbackVariant: 'solo', role: '라디오 수리공',
    habit: '귀에 익은 소리가 나면 확대경을 이마로 밀어 올리고 가만히 듣는다.',
    orderLine: '나도 {주문} 주세요.',
    profile: '아버지와 야구 중계를 듣던 라디오를 고쳤다. 그날 점수는 몰라도 관중석 함성은 기억한단다.',
    favorite: '한 입 깨물면 소리가 나는 토리카와', signature: '고쳐 놓은 라디오에서 잡음이 안 난다고 서운해하실 줄이야.',
  },
  shun: {
    name: '미즈노 슌', age: 25, gender: '남', origin: 'aki', artVariant: 'shun', fallbackVariant: 'c', role: '자전거 정비사',
    habit: '남의 자전거 얘기를 할 땐 신이 나서 콧잔등의 반창고까지 들썩인다.',
    orderLine: '손 씻고 왔어요. {주문} 주세요.',
    profile: '브레이크가 고장 난 자기 자전거를 끌고 왔다. 가게 처마 밑에 한 자리 내드렸다.',
    favorite: '일을 마친 뒤 따끈한 소금 모모', signature: '손님 자전거는 다 고쳤는데 제 건 또 끌고 가야겠어요.',
  },
  daichi: {
    name: '기타 다이치', age: 37, gender: '남', origin: 'aki', artVariant: 'daichi', fallbackVariant: 'a', role: '역 앞 헌책방 주인',
    habit: '헌책 표지의 금박이 벗겨질까 봐 늘 두 손으로 받쳐 든다.',
    orderLine: '아, 주문이요. {주문} 부탁합니다.',
    profile: '첫날부터 책을 펴도 되냐고 물었다. 그날 주문표는 추리소설에 끼워 갔다.',
    favorite: '책장에 기름이 안 묻게 한입에 먹는 모모', signature: '두 쪽만 읽어도 책갈피는 한 장 필요하거든요.',
  },
  toru: {
    name: '시오다 도루', age: 53, gender: '남', origin: 'father', artVariant: 'd', role: '목욕탕 주인',
    habit: '남의 분실물은 잘 찾아주면서 자기 물건은 잘 잃어버린다. 웃을 때마다 목에 건 열쇠가 달그락거린다.',
    orderLine: '잊기 전에 말해 둬야지. {주문} 주게.',
    profile: '목욕탕 분실물 상자를 비우는 날이면 아버지와 짝 잃은 열쇠를 하나씩 맞춰 봤다.',
    favorite: '거품이 콧수염처럼 붙는 생맥주', signature: '나무패 달린 열쇠 못 봤나? 아까부터 안 보여.',
  },
  chiyo: {
    name: '가타기리 치요', age: 51, gender: '여', origin: 'father', artVariant: 'e', role: '단관 극장 매표원',
    habit: '얘기가 한창 재밌을 때 모자 챙에 손이 간다. 그럼 오늘은 거기까지다.',
    orderLine: '난 {주문} 부탁해요.',
    profile: '극장 마지막 상영이 끝나고 오면 아버지한테 그날 본 영화 이야기를 딱 한 장면씩 들려줬다.',
    favorite: '마지막 한 점까지 바삭한 토리카와', signature: '아이 참, 지금 결말까지 다 들으면 다음에 무슨 재미로 오시게요?',
  },
  fumi: {
    name: '나루세 후미', age: 46, gender: '여', origin: 'father', artVariant: 'e', role: '마을 소식지 편집자',
    habit: '무표정하게 농담을 건넨다. 안경 너머로 내가 웃는지 슬쩍 살핀다.',
    orderLine: '전 {주문} 부탁해요.',
    profile: '소식지 첫 호부터 아버지의 광고를 실었다. 광고료와 밥값은 한 번도 퉁친 적이 없다.',
    favorite: '한 줄로 가지런히 꿴 타레 네기마', signature: '아버님은 매달 “파를 크게 썹니다” 한 줄만 주셨어요.',
  },
  katsu: {
    name: '호리 가쓰오', age: 57, gender: '남', origin: 'father', artVariant: 'd', role: '축제 북 수선 장인',
    habit: '오른손 두 손가락으로 탁자를 두드린다. 처음 본 손님한테도 손뼉을 부탁한다.',
    orderLine: '{주문} 좀 주게. 오늘은 배가 고프네.',
    profile: '해마다 축제 전날이면 아버지와 이 카운터에서 행진 첫발을 맞췄다.',
    favorite: '소리 나게 부서지는 토리카와 끝', signature: '둥, 둥… 거기서 자네가 한 번 쳐 줘야 발이 나간다니까!',
  },
  kei: {
    name: '우노 케이', age: 27, gender: '남', origin: 'aki', artVariant: 'c', role: '우편 배달원',
    habit: '쑥스러워도 먼저 인사한다. 대답을 기다릴 때면 편지라도 내밀듯 두 손을 모은다.',
    orderLine: '전 {주문} 주세요.',
    profile: '내가 매일 우편함을 열어 볼 때, 배달할 게 없는 날도 그냥 지나치지 않고 인사해 줬다.',
    favorite: '한 장씩 접어 먹는 양배추 사라다', signature: '오늘은 우편물 없어요. 제가 저녁 먹으러 왔어요.',
  },
  rin: {
    name: '하세 린', age: 28, gender: '여', origin: 'aki', artVariant: 'b', role: '라디오극 효과음 기사',
    habit: '얘기하다 말고 헤드폰 한쪽을 든다. 무슨 소리를 들었는지 한참 귀를 기울인다.',
    orderLine: '아, 주문부터 할게요. {주문} 주세요.',
    profile: '라디오극에 쓸 소리를 찾다가 문에 달린 종을 녹음해도 되냐고 물었다.',
    favorite: '얼음이 맑게 울리는 하이볼', signature: '딸랑, 하고 나서요. 아키 씨가 숨 들이켜는 소리도 들어갔어요.',
  },
  sota: {
    name: '이누이 소타', age: 33, gender: '남', origin: 'aki', artVariant: 'a', role: '산책 지도 교정자',
    habit: '길을 잃을수록 표정이 밝아진다. 모자에 달린 나침반은 좀처럼 보지 않는다.',
    orderLine: '한 바퀴 돌고 왔더니 배가 고프네요. {주문} 주세요.',
    profile: '산책 지도에서 빠진 골목을 확인하러 왔다. 빵집부터 이 집까지 걸음 수를 세어 봤단다.',
    favorite: '파의 단맛을 따라 먹는 타레 네기마', signature: '여기로 들어오면 지도에선 빵집 오븐 안이거든요.',
  },
  nagi: {
    name: '사카이 나기', age: 32, gender: '여', origin: 'aki', artVariant: 'b', role: '수족관 사육사',
    habit: '말수가 적다. 뭔가 눈에 띄면 불가사리 핀을 꽂은 쪽으로 고개가 기운다.',
    orderLine: '저기… {주문} 주세요.',
    profile: '수족관 일을 마치고 조용한 자리를 찾아왔다. 수조에 새로 온 문어가 사흘째 안 나온다고 걱정했다.',
    favorite: '그릇 맨 아래 숨은 양배추 속잎', signature: '문 앞에서 한참 보고 있었어요. 저 안쪽 자리가 빌 때까지.',
  },
};
export const STORY_GUESTS = Object.freeze(Object.fromEntries(Object.entries(profiles).map(([key, profile]) =>
  [key, Object.freeze({ key, characterId: `CHAR-${key.toUpperCase()}`, ...profile })])));

// v1~3의 방문자 ID는 이미 영업 저장·수령 기록에 들어 있다. 새 방문자에게만 별도 ID를 준다.
const D6_GUESTS = Object.freeze({
  'OFFICE-1':'ren', 'SOLO-2':'sae', 'OFFICE-3':'hayato', 'SOLO-4':'akane',
  'OFFICE-5':'genji', 'SOLO-6':'naoko', 'OFFICE-7':'mio', 'SOLO-8':'shun', 'OFFICE-9':'daichi',
});
const EARLY_GUESTS = Object.freeze({
  'OFFICE-A':'ren', 'OFFICE-B':'mio', 'SOLO-A':'sae', 'SOLO-B':'akane',
  'SOLO-C':'naoko', 'SOLO-D':'shun', 'COMMUTER-A':'hayato', 'COMMUTER-B':'genji',
});
const replacements = {
  'D3-OFFICE-B': 'rin', 'D3-SOLO-A': 'chiyo', 'D3-COMMUTER-A': 'kei', 'D3-SOLO-B': 'toru',
  'D4-OFFICE-A': 'sota', 'D4-SOLO-B': 'nagi', 'D4-COMMUTER-B': 'katsu', 'D4-SOLO-C': 'fumi',
  'D5-OFFICE-B': 'rin', 'D5-SOLO-A': 'chiyo', 'D5-COMMUTER-A': 'kei', 'D5-COMMUTER-B': 'toru', 'D5-SOLO-C': 'daichi',
  'D6-OFFICE-1': 'sota', 'D6-SOLO-2': 'fumi', 'D6-OFFICE-3': 'katsu', 'D6-SOLO-4': 'nagi',
};
const eveningGuests = new Map();
for (const [id, key] of Object.entries(replacements)) {
  const customerId = `${id.slice(0, 2)}-OFFICE-${key.toUpperCase()}`;
  eveningGuests.set(customerId, STORY_GUESTS[key]);
}

// 반복 영업에서는 입장 순번이 바뀌어도 같은 단골 ID로 주문과 방문 기록을 연결한다.
export function returningCustomerId(key) {
  return key === 'tsukioka' ? 'REGULAR_TSUKIOKA' : `D6-OFFICE-${key.toUpperCase()}`;
}

for (const guest of Object.values(STORY_GUESTS)) {
  eveningGuests.set(returningCustomerId(guest.key), guest);
}

const extraSlots = new Set(['D3-OFFICE-A', 'D4-SOLO-A', 'D5-OFFICE-A', 'D6-OFFICE-7']);

export function eveningCustomerId(id, seed) {
  const day = id.slice(0, 2);
  if (extraSlots.has(id)) {
    const variant = ((Number(seed) >>> 0) + Number(day[1]) - 3) % 6 + 1;
    return `${day}-EXTRA-${variant}`;
  }
  return replacements[id] ? `${day}-OFFICE-${replacements[id].toUpperCase()}` : id;
}

export function storyGuestForCustomer(customerId) {
  if (eveningGuests.has(customerId)) return eveningGuests.get(customerId);
  const match = /^D([1-6])-(.+)$/.exec(customerId ?? '');
  return match ? STORY_GUESTS[(match[1] === '6' ? D6_GUESTS : EARLY_GUESTS)[match[2]]] ?? null : null;
}
