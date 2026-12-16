import { STORY_GUESTS } from '../domain/businessDay/storyGuests.js';
import { RELATIONSHIP_GROUPS, coupleProgress, settledEvenings } from '../domain/businessDay/relationshipGroups.js';
import { seasonAt } from '../domain/businessDay/streetSeasons.js';
import { ALLEY_STORIES } from './alleyStories.js';

const stitches = {
  id: 'stitches', title: '비가 안 와도',
  episodes: [
    {
      title: '처마 밑의 세 땀',
      lines: [
        ['', '비를 피해 처마 밑으로 들어선 하야토가 가방 끈에서 삐져나온 실을 잡아당겼다.'],
        ['akane', '잠깐만요! 거기서 한 번만 더 당기면 끈이 풀려서 짐 다 쏟아져요.'],
        ['hayato', '배송 끝나서 괜찮아요. 이제 제 저녁밖에 안 들었어요.'],
        ['akane', '자기 거면 쏟아도 돼요? 이리 좀 줘 봐요. 세 땀만 뜨면 돼요.'],
        ['', '아카네가 두 땀을 뜨자 비가 그쳤다.'],
        ['hayato', '저기, 세 땀으로 될까요? 전 시간 많은데요.'],
        ['akane', '그럼 한 땀 풀게요. 아까부터 비뚤어진 게 눈에 밟혀서.'],
      ],
    },
    {
      title: '일부러 먼 길로',
      lines: [
        ['', '가방을 마저 기워 준다고 해서 찾아간 수선집. 아카네가 막 셔터를 내리고 있었다.'],
        ['hayato', '늦었네요. 이거 문 앞에 놓고 갈까요?'],
        ['akane', '안 돼요. 가방에 이 재봉 상자 좀 넣어 주세요. 들어다 주시면 붕어빵 살게요.'],
        ['', '붕어빵을 한 마리씩 먹고 다리를 건너자 아까 지나친 빵집이 또 나왔다.'],
        ['akane', '하야토 씨, 배송할 때도 이렇게 돌아다녀요?'],
        ['hayato', '아뇨, 보통은 빵집 앞에서 헤어지기 싫을 일이 없어서…'],
        ['akane', '그럼 다음번엔 빵집 앞에서 제가 길을 고를게요. 저쪽으로 돌면 더 멀어요.'],
      ],
    },
    {
      title: '수선은 끝났는데',
      lines: [
        ['', '아카네가 다 기운 가방을 내밀었다. 하야토가 안팎을 뒤집어 보더니 끈을 쭉 잡아당겼다.'],
        ['akane', '또 잡아당겨요? 이젠 어지간해선 안 풀려요.'],
        ['hayato', '그러게요. 여기 어디 또 맡길 데 없나 해서요.'],
        ['akane', '저번엔 멀쩡한 지퍼를 갈아 달라더니. 그렇게 자주 오고 싶어요?'],
        ['hayato', '네. 일요일에도 오고 싶은데 그날은 쉬시잖아요.'],
        ['akane', '쉬니까 만날 수 있죠. 일요일엔 저랑 데이트해요.'],
        ['hayato', '일요일까진 너무 먼데… 우리 사귈래요?'],
        ['akane', '네. 오늘부터요. 가방 좀 놔 봐요. 손잡게.'],
      ],
    },
    {
      title: '주머니 하나 값',
      lines: [
        ['', '아키가 고쳐 입은 앞치마 주머니로 주문표를 밀어 넣었다. 아카네가 그제야 젓가락을 들었다.'],
        ['aki', '아까부터 여기만 보시네요. 얼마 드리면 돼요?'],
        ['akane', '천도 자투리고 다는 데 십 분도 안 걸렸어요. 그냥 쓰세요.'],
        ['hayato', '그럼 나도 배달료 받지 말까? 문 앞에 상자 놓는 건 삼 초면 되는데.'],
        ['akane', '넌 그걸 들고 5층까지도 올라가잖아.'],
        ['hayato', '넌 저번에 아키 씨 손이 어디로 가나 본다고 두 시간 내내 내 쪽은 쳐다도 안 봤잖아.'],
        ['akane', '그거 서운했어?'],
        ['hayato', '응. 그러니까 값은 좀 받아 줘.'],
        ['', '아카네가 영수증의 ‘0엔’을 지우고 공임을 적었다. 이번에는 하야토가 젓가락을 들었다.'],
      ],
    },
    {
      title: '방 하나 차이',
      lines: [
        ['', '나란히 앉은 두 사람 사이에 새로 보고 온 집의 평면도가 놓였다.'],
        ['akane', '여기 창가에 벌써 내 재봉틀이 들어가 있네. 난 아직 이 집으로 하잔 말도 안 했는데.'],
        ['hayato', '밤에도 재봉틀 써도 된대. 이 집 보여 주면 네가 제일 좋아할 줄 알았어.'],
        ['akane', '그럼 식탁은 어디다 놔?'],
        ['hayato', '난 새벽에 나가잖아. 아침은 혼자 먹을 테니까 부엌에 작은 거 하나…'],
        ['akane', '난 너랑 살면 저 창가에서 둘이 아침 먹는 게 제일 하고 싶었어.'],
        ['', '하야토가 냅킨을 잘라 작은 식탁을 만들었다. 아카네가 창가로 밀어 넣었다.'],
        ['hayato', '여섯 시에 일어날 수 있겠어?'],
        ['akane', '다섯 시 반. 넌 설거지까지 하고 나가야 되잖아.'],
      ],
    },
    {
      title: '종이 식탁의 뒷면',
      lines: [
        ['', '아카네가 집을 보러 다니던 날 냅킨에서 오려 낸 식탁을 손바닥에 올렸다.'],
        ['akane', '진짜 식탁이 왔는데 한쪽 다리가 짧은 거예요. 이걸 접어 받치자고 하더라고요.'],
        ['hayato', '뒤에 뭘 써 놨는지 그제야 봤어요.'],
        ['', '아키가 종이를 뒤집었다. ‘이 사람하고 결혼하고 싶다.’'],
        ['akane', '창피해서 도로 뺏으려는데, 이 사람이 자꾸 펜을 달래요.'],
        ['', '종이 모서리를 따라 글씨가 점점 작아졌다. ‘나도. 우리 날짜 잡을까?’'],
        ['aki', '그래서 뭐라고 하셨어요?'],
        ['akane', '아키 씨, 지금 저희 식탁 밑에 뭘 받쳐 놨게요?'],
        ['hayato', '청첩장 견본이요. 제일 비싼 게 딱 맞아요.'],
      ],
    },
    {
      title: '반달이 보이는 두 자리', art: 'wedding',
      lines: [
        ['', '결혼식을 마치고 온 아카네가 드레스 자락을 걷고 카운터 밑을 들여다봤다.'],
        ['akane', '찾았다. 아빠랑 오면 이 자리에 꼭 반달이 떴거든.'],
        ['hayato', '어디? 나도 지금 당신만큼 숙였는데.'],
        ['akane', '나 말고, 일곱 살짜리 나만큼.'],
        ['', '신랑 신부가 턱만 겨우 내놓자 나무에 난 반달 모양 흠집이 둘 사이로 보였다.'],
        ['aki', '둘 다 그대로 있어 봐요. 하나, 둘!'],
        ['akane', '이 사진 한 장 더 뽑아 주세요. 아침 먹을 때마다 보게 창가에 둘래요.'],
      ],
    },
  ],
};

export function familiarity(count) {
  if (count >= 9) return '오랜 사이';
  if (count >= 6) return '허물없는 사이';
  if (count >= 4) return '안부를 묻는 사이';
  return count >= 2 ? '낯익은 얼굴' : '첫 인사';
}

function meetingPairs(ids) {
  const pairs = new Map();
  if (!Array.isArray(ids)) return pairs;
  for (const id of ids) {
    if (typeof id !== 'string') continue;
    const [a, b, extra] = id.split(':');
    if (extra === undefined && a < b && Object.hasOwn(STORY_GUESTS, a) && Object.hasOwn(STORY_GUESTS, b)) {
      pairs.set(id, [a, b]);
    }
  }
  return pairs;
}

// 영업일을 식별하는 번호와 D6 조리 템플릿을 구분한다. 구 저장의 주문 기록으로 만남을 추정하지 않는다.
function evenings(campaign) {
  return Array.from(settledEvenings(campaign), ([number, summary]) => ({
    number, pairs: meetingPairs(summary?.encounters),
  }));
}

// 마감 전에는 수첩에만 오늘 만난 사람을 덧붙인다. 장부와 중복해서 더하지 않는다.
export function pairHistory(campaign, business) {
  const history = evenings(campaign);
  if (business) {
    const number = campaign?.campaign?.serviceNumber ?? Number(business.dayId?.slice(1));
    if (history.at(-1)?.number !== number) history.push({ number, pairs: meetingPairs(business.encounters) });
  }
  const pairs = new Map();
  for (const { number, pairs: met } of history) for (const [id, members] of met) {
    const pair = pairs.get(id) ?? { id, members, count: 0 };
    pair.count++;
    pair.last = number;
    pairs.set(id, pair);
  }
  return [...pairs.values()].sort((a, b) => b.last - a.last || b.count - a.count);
}

// 수첩을 다시 펴도 두 사람이 그날 본 창밖 풍경은 바뀌지 않는다.
const windowView = { spring: '꽃잎이 비처럼 내리던 밤', summer: '소나기가 처마를 두드리던 밤',
  autumn: '은행잎이 노랗게 쌓이던 밤', winter: '첫눈이 내리던 밤' };

function weddingPhoto(chapter, expected) {
  const him = expected.has('hayato');
  const her = expected.has('akane');
  if (!him && !her) return chapter;
  const names = him && her ? '하야토, 아카네. 두 이름이 자꾸 나오죠?' : him ? '여기, 하야토.' : '여기, 아카네.';
  const answer = him ? ['akane', '저도 하야토 씨 기다리면서 수선집 선반 하나를 세 번이나 닦은 적 있어요.']
    : ['hayato', '저도 아카네 씨 기다렸어요. 가방 다 됐다는 연락 올까 봐.'];
  return { ...chapter, lines: [...chapter.lines,
    ['aki', '제 옛날 수첩 좀 보세요. ' + names + ' 그날 누가 오면 좋을지 적어 두곤 했어요.'],
    answer,
  ] };
}

// 둘은 마주친 저녁마다, 셋은 일행 안에서 각자가 다른 누군가를 만난 만큼 가까워진다.
// 한 저녁에 세 쌍이 다 만나도 한 장만 열린다. 각자 다른 일행과 만난 저녁 수보다 앞선 장은 열리지 않는다.
export function guestRelationships(campaign) {
  const nights = evenings(campaign);
  const unlocked = [];
  const couple = coupleProgress(campaign);
  if (couple.chapters.length) {
    const episodes = couple.chapters.map(progress => {
      const page = stitches.episodes[progress.chapter - 1];
      const season = seasonAt(progress.serviceNumber);
      if (progress.chapter === 5) return { ...page, ...progress, when: windowView[season?.seasonId] };
      if (page.art === 'wedding') return { ...weddingPhoto(page, couple.expected), ...progress,
        when: season ? season.season + ' 저녁, 식을 마치고' : '식을 마치고' };
      return { ...page, ...progress };
    });
    unlocked.push({ id: stitches.id, title: stitches.title, members: RELATIONSHIP_GROUPS.stitches, meetings: couple.meetings, episodes });
  }
  for (const script of ALLEY_STORIES) {
    const members = RELATIONSHIP_GROUPS[script.id];
    const episodes = [];
    const encounters = new Map(members.map(key => [key, 0]));
    let meetings = 0;
    for (const night of nights) {
      const present = new Set();
      for (const [a, b] of night.pairs.values()) {
        if (members.includes(a) && members.includes(b)) {
          present.add(a);
          present.add(b);
        }
      }
      if (!present.size) continue;
      meetings++;
      for (const key of present) encounters.set(key, encounters.get(key) + 1);
      const index = episodes.length;
      if (!script.episodes[index] || meetings < script.thresholds[index]) continue;
      if (members.length === 3 && Math.min(...encounters.values()) < index + 1) continue;
      episodes.push({ ...script.episodes[index], serviceNumber: night.number, meeting: meetings });
    }
    if (episodes.length) unlocked.push({ id: script.id, title: script.title, members, meetings, episodes });
  }
  return unlocked;
}

const recollections = {
  stitches: {
    akane: [
      '그날 처마 밑에서 한 땀 도로 풀었잖아요. 사실 그렇게 비뚤진 않았어요.',
      '하야토 씨랑 빵집 앞을 몇 번 돌았더니 주인아주머니가 빵을 사 갈 거냐고 나오셨어요.',
      '사귀기로 하고 집까지 손을 잡고 왔거든요. 가방은 수선집에 놓고 가셨어요.',
      '앞치마 고쳐 드린 돈으로 붕어빵 샀어요. 그날은 하야토 씨가 다 식을 때까지 제 얼굴만 봤어요.',
      '요즘은 다섯 시 반에 자명종을 맞춰요. 둘이 아침 먹기로 한 거, 연습 좀 하려고요.',
      '청첩장 견본을 받쳐 놓으니 식탁은 괜찮은데, 이젠 어느 걸로 찍을지가 고민이에요.',
      '아침마다 식탁에서 그 사진을 봐요. 아빠한테 남편을 소개한 것 같아서 참 좋아요.',
    ],
    hayato: [
      '가방 끈에 실밥이 또 삐져나왔어요. 이번엔 손 안 대고 수선집에 가 보려고요.',
      '아카네 씨가 가르쳐 준 먼 길로 가 봤어요. 혼자 걸으니까 진짜 멀더라고요.',
      '아카네 씨가 ‘오늘부터요’라고 했거든요. 저 그날 집까지 뛰어갔어요.',
      '아키 씨가 앞치마에 주문표 넣을 때마다 아카네 씨가 고개를 한 번씩 끄덕여요.',
      '식탁이 창문보다 딱 한 뼘 작아요. 저희 둘이 고른 거예요.',
      '그 종이 식탁이요. 접힐까 봐 책 사이에 끼워 놨어요. 둘이 매일 펴 보는 책이요.',
      '그날 반달 앞에서 찍어 주신 사진요. 아내가 아침 먹다 말고 꼭 저만큼 허리를 숙여 보래요.',
    ],
  },
  window: { mio: ['빨간 연필은 사에 씨한테 맡겼거든요. 그런데도 자꾸 머리부터 더듬게 돼요.', '렌 씨 그림에 저도 빨간색으로 한 명 그려 넣었어요. 이번엔 고맙다고 하던데요.', '그날 달걀말이가 참 맛있었어요. 제가 남의 것까지 다 먹었다는 건 비밀이에요.'] },
  cinema: { kei: ['치요 씨 앞에서 배웅 인사를 연습하는데 등기 백 통보다 떨려요.', '치요 씨가 영화 결말을 다 봤대요. 출구 쪽은 제가 맡았거든요.', '도루 씨 어깨에 또 기댔나 봐요. 다음엔 제가 가운데 앉지 말아야지.'] },
  rain: { rin: ['철물점에 양동이 사러 갔다가 겐지 씨 댁 창고까지 열어 보게 생겼어요.', '나오코 씨 말대로 마이크를 눕혔더니 할머니 집 소리가 났어요.', '빗소리 녹음한 테이프 끝에 국수 주문하는 소리까지 들어 있어요. 그게 제일 재밌어요.'] },
  byline: { katsu: ['후미 씨한테 내가 먼저 말을 걸어야 하는데.', '누이가 후미 씨 기사를 대문에 붙였더라고.', '후미 씨는 남 얘긴 잘도 싣더니 자기 얘기만 나오면 얼굴이 벌게져.'] },
  snail: { nagi: ['츠키오카 씨도 달팽이를 기다리실까요?', '이젠 달팽이가 없어도 그 담 밑에 가요.', '퇴근길에 해파리 보셨어요? 두 분이랑 부두까지 걸어갔다 왔어요.'] },
  alibi: { shun: ['다이치 씨가 구해 준다던 책, 범인이 꿈에까지 나왔어요.', '다이치 씨랑 강변에서 역까지 뛰었는데도 십 분 넘게 걸렸어요.', '앞표지가 두 개거든요. 전 제 이름이 찍힌 쪽을 앞으로 해서 꽂아 놨어요.'] },
};

export function relationshipRemark(key, stories) {
  const story = stories?.find(entry => entry.members.includes(key));
  if (!story) return;
  const chapter = story.episodes.at(-1)?.chapter ?? story.episodes.length;
  return recollections[story.id]?.[key]?.[chapter - 1];
}
