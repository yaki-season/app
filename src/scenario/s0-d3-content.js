export const FIXED_CHARACTER = Object.freeze({
  AKI: Object.freeze({
    id: 'CHAR-AKI',
    displayName: '아사노 아키',
    japaneseName: '浅野 秋',
    age: 29,
    description: '짧은 흑갈색 머리, 피곤한 눈매, 마른 체형, 걷어 올린 셔츠와 짙은 남색 앞치마',
  }),
  TSUKIOKA: Object.freeze({
    id: 'CHAR-TSUKIOKA',
    displayName: '츠키오카 세이지',
    japaneseName: '月岡 誠司',
    age: 68,
    description: '퇴직한 시내버스 기사',
  }),
});

export const EXTRA_CHARACTER = Object.freeze({
  COMMUTER: Object.freeze({ id: 'EXTRA-COMMUTER', displayName: '퇴근길 손님', anonymous: true }),
  SOLO: Object.freeze({ id: 'EXTRA-SOLO', displayName: '혼술 손님', anonymous: true }),
  OFFICE_PAIR: Object.freeze({ id: 'EXTRA-OFFICE-PAIR', displayName: '직장인 손님 둘', anonymous: true }),
});

export const S0_INTERACTIONS = Object.freeze([
  Object.freeze({
    interactionId: 'S0-KEY-SELECT',
    stateId: 'S0-STATE-KEY',
    screenId: 'SCR-STORY-PROLOGUE',
    phaseId: 'exterior-key',
    actionLabel: '열쇠를 집는다',
    resultText: '손에 쥔 황동 열쇠가 차갑다.',
  }),
  Object.freeze({
    interactionId: 'S0-GATE-OPEN',
    stateId: 'S0-STATE-GATE',
    screenId: 'SCR-STORY-PROLOGUE',
    phaseId: 'gate-open',
    actionLabel: '문을 연다',
    resultText: '문을 살짝 들어 올리니 그제야 열쇠가 돌아갔다.',
  }),
]);

const scene = ({
  sceneId,
  dayId,
  timing,
  sourceMasterId,
  lines,
  summary,
}) => Object.freeze({
  sceneId,
  dayId,
  timing,
  screenId: 'SCR-STORY-BEAT',
  sourceMasterId,
  lines: Object.freeze(lines.map(Object.freeze)),
  skipSummary: Object.freeze(summary),
});

export function d2ClosingText(flagIds) {
  const servedMomo = Array.isArray(flagIds) && flagIds.some(id => /^guest:[^:]+:d2:served:momo$/.test(id));
  return servedMomo
    ? '첫 모모가 나간 날이니까 날짜라도 적어 두자. 어라, 이 장은 왜 안 넘어가?'
    : '카운터 다 닦았다. 노트도 좀 닦아야겠네. 이 장은 왜 안 넘어가?';
}

export const S0_D4_STORY_SCENES = Object.freeze([
  scene({
    sceneId: 'SCN-S0-DECISION',
    dayId: 'S0',
    timing: 'post-interaction',
    sourceMasterId: 'CM-PROLOGUE-INHERITANCE-R1',
    lines: [
      { dialogueId: 'DLG-S0-001', speakerId: 'CHAR-AKI', text: '…열렸다. 오늘은 카운터 밑에 있는 것만 싸 가자.' },
      { dialogueId: 'DLG-S0-002', speakerId: 'CHAR-AKI', text: '할아버지 노트가 여기 있었네. 네기마 옆에 이게 뭐야. ‘파는 빼 주세요.’ …내 글씨잖아.' },
      { dialogueId: 'DLG-S0-003', speakerId: 'CHAR-AKI', text: '하나 구워 먹고 갈까? …숯이 이렇게나 남았어? 이거면 오늘 하루는 장사도 하겠는데.' },
    ],
    summary: ['짐을 정리하러 온 아키가 할아버지의 열쇠로 가게 문을 열었다.', '네기마 만드는 법 옆에 어릴 적 아키의 글씨가 남아 있었다.', '아키는 딱 하루만 장사를 해 보기로 했다.'],
  }),
  scene({
    sceneId: 'SCN-D1-PREOPEN',
    dayId: 'D1',
    timing: 'pre-open',
    sourceMasterId: 'CM-PROLOGUE-INHERITANCE-R1',
    lines: [
      { dialogueId: 'DLG-D1-PRE-001', speakerId: 'CHAR-TSUKIOKA', text: '아키야, 불이 켜져 있길래 와 봤는데… 오늘 장사하니?' },
      { dialogueId: 'DLG-D1-PRE-002', speakerId: 'CHAR-AKI', text: '아, 츠키오카 씨. 저, 아직 네기마밖에 안 되는데 괜찮으세요?' },
      { dialogueId: 'DLG-D1-PRE-003', speakerId: 'CHAR-TSUKIOKA', text: '난 그거 먹으러 왔는데. 들어가도 되지?' },
    ],
    summary: ['아키가 간판에 불을 켜자 츠키오카가 문을 열었다.', '오늘 낼 수 있는 꼬치는 네기마뿐이다.', '츠키오카는 마침 그걸 먹으러 왔다고 했다.'],
  }),
  scene({
    sceneId: 'SCN-D1-POST',
    dayId: 'D1',
    timing: 'post-settlement',
    sourceMasterId: 'CM-SETTLEMENT-R1',
    lines: [
      { dialogueId: 'DLG-D1-POST-001', speakerId: 'CHAR-AKI', text: '내일도 이 시간에 오면 되냐고 하시는데, 나도 모르게 네, 해 버렸네.' },
      { dialogueId: 'DLG-D1-POST-002', speakerId: 'CHAR-AKI', text: '닭이 얼마나 남았지? 내일 모모도 하려면 한 꼬치에 다섯 조각씩인데.' },
      { dialogueId: 'DLG-D1-POST-003', speakerId: 'CHAR-AKI', text: '…여보세요, 정육점이죠? 오늘 아침에 사 간 닭 있잖아요. 내일도 그만큼 주세요.' },
    ],
    summary: ['내일도 문을 여느냐는 말에 아키는 엉겁결에 그러겠다고 했다.', '아키가 비법노트에서 닭다리살 꼬치 모모를 찾았다.', '내일부터는 모모도 판다.'],
  }),
  scene({
    sceneId: 'SCN-D2-PREOPEN',
    dayId: 'D2',
    timing: 'pre-open',
    sourceMasterId: 'CM-PREOPEN-PLANNING-R1',
    lines: [
      { dialogueId: 'DLG-D2-PRE-001', speakerId: 'CHAR-AKI', text: '파 없이 닭다리살만 다섯 조각. 어릴 때 내가 먹던 게 이 모모였구나.' },
      { dialogueId: 'DLG-D2-PRE-002', speakerId: 'CHAR-AKI', text: '어서 오세요. 츠키오카 씨, 문간은 추운데 안쪽으로 옮겨 드릴까요?' },
      { dialogueId: 'DLG-D2-PRE-003', speakerId: 'CHAR-TSUKIOKA', text: '아니, 여기가 좋아. 저기 버스가 모퉁이 도는 게 딱 보이거든.' },
    ],
    summary: ['아키가 메뉴판에 모모를 써 붙였다.', '츠키오카는 오늘도 문가에 앉았다.', '골목에서 버스가 돌아 나가는 게 보이는 자리다.'],
  }),
  scene({
    sceneId: 'SCN-D2-POST',
    dayId: 'D2',
    timing: 'post-settlement',
    sourceMasterId: 'CM-SETTLEMENT-R1',
    lines: [
      { dialogueId: 'DLG-D2-POST-001', speakerId: 'CHAR-AKI', text: d2ClosingText() },
      { dialogueId: 'DLG-D2-POST-002', speakerId: 'CHAR-AKI', text: '아, 타레가 묻어서 붙었구나. 간장이랑 설탕은 있으니까… 내일 한번 끓여 볼까?' },
    ],
    summary: ['마감하고 노트를 펼치니 두 장이 붙어 있었다.', '타레 만드는 법을 적어 둔 자리에 소스가 묻어 있었다.', '아키는 내일 타레를 끓여 보기로 했다.'],
  }),
  scene({
    sceneId: 'SCN-D3-PREOPEN',
    dayId: 'D3',
    timing: 'pre-open',
    sourceMasterId: 'CM-PREOPEN-PLANNING-R1',
    lines: [
      { dialogueId: 'DLG-D3-PRE-001', speakerId: 'CHAR-AKI', text: '할아버지 앞치마에서 나던 게 이 냄새구나. 타레 끓이는 냄새.' },
      { dialogueId: 'DLG-D3-PRE-002', speakerId: 'EXTRA-OFFICE-PAIR', text: '저기서 끓이는 게 타레죠? 둘 다 소금으로 먹으려고 했는데… 하나만 타레로 해 주실래요?' },
      { dialogueId: 'DLG-D3-PRE-003', speakerId: 'CHAR-AKI', text: '그럼요. 나눠 드실 거죠? 소스 안 묻게 접시 따로 드릴게요.' },
    ],
    summary: ['아키가 노트에 적힌 대로 타레를 끓였다.', '어릴 때 할아버지 앞치마에서 나던 냄새가 났다.', '같이 온 두 손님이 소금과 타레를 하나씩 맛보기로 했다.'],
  }),
  scene({
    sceneId: 'SCN-D3-POST',
    dayId: 'D3',
    timing: 'post-settlement',
    sourceMasterId: 'CM-SETTLEMENT-R1',
    lines: [
      { dialogueId: 'DLG-D3-POST-001', speakerId: 'EXTRA-COMMUTER', text: '저, 퇴근하고 친구랑 가끔 한잔하는데… 둘이 와도 될까요? 다들 단골 같아서.' },
      { dialogueId: 'DLG-D3-POST-002', speakerId: 'CHAR-AKI', text: '그럼요. 보통 몇 시쯤 퇴근하세요?' },
      { dialogueId: 'DLG-D3-POST-003', speakerId: 'EXTRA-COMMUTER', text: '아홉 시요. 늦으면 친구부터 여기 와 있으라고 해도 되죠?' },
    ],
    summary: ['셋째 날 마지막 손님이 가게 사진을 친구에게 보냈다.', '두 사람은 퇴근 후 아홉 시쯤 들르고 싶다고 했다.', '내일부터는 양배추 사라다와 하이볼도 낸다.'],
  }),
  scene({
    sceneId: 'SCN-D4-PREOPEN',
    dayId: 'D4',
    timing: 'pre-open',
    sourceMasterId: 'CM-PREOPEN-PLANNING-R1',
    lines: [
      { dialogueId: 'DLG-D4-PRE-001', speakerId: 'CHAR-TSUKIOKA', text: '아키야, 밖에 하이볼이라고 써 붙였던데. 이제 하이볼도 되나?' },
      { dialogueId: 'DLG-D4-PRE-002', speakerId: 'CHAR-AKI', text: '네. 근데 처음이라 좀 걸릴 거예요. 기다리시는 동안 양배추 사라다 좀 드릴까요?' },
      { dialogueId: 'DLG-D4-PRE-003', speakerId: 'CHAR-TSUKIOKA', text: '그럼 조금만 주게. 아까부터 그거 무치는 걸 보고 있었거든.' },
    ],
    summary: ['하이볼을 물어보던 츠키오카는 실은 아키가 무치는 양배추를 눈여겨보고 있었다.', '오늘부터 하이볼도 주문할 수 있다.', '꼬치와 술을 기다리는 손님에게 무료 사라다를 먼저 낸다.'],
  }),
  scene({
    sceneId: 'SCN-D4-POST',
    dayId: 'D4',
    timing: 'post-settlement',
    sourceMasterId: 'CM-SETTLEMENT-R1',
    lines: [
      { dialogueId: 'DLG-D4-POST-001', speakerId: 'CHAR-TSUKIOKA', text: '아키야, 아까 잔 잡을 때 보니까 손이 제법 빠르던데?' },
      { dialogueId: 'DLG-D4-POST-002', speakerId: 'CHAR-AKI', text: '보셨어요? 접시 꺼내다 소매로 칠 뻔했어요. 잔을 이쪽으로 옮기려고요.' },
      { dialogueId: 'DLG-D4-POST-003', speakerId: 'CHAR-TSUKIOKA', text: '그래, 그게 낫겠다. 자네 할아버지도 그 자리에 두고 두 개나 깨셨거든.' },
    ],
    summary: ['츠키오카가 잔을 떨어뜨릴 뻔한 아키를 보고 할아버지 얘기를 꺼냈다.', '아키는 접시를 꺼낼 때 팔이 걸리지 않도록 잔을 옮겨 놨다.', '내일 새로 낼 꼬치는 토리카와다.'],
  }),
]);

export const D6_PREOPEN_SCENE = Object.freeze({
  sceneId: 'SCN-D6-PREOPEN', dayId: 'D6', timing: 'pre-open', screenId: 'SCR-STORY-BEAT',
  lines: [
    { dialogueId: 'DLG-D6-PRE-001', speakerId: 'CHAR-AKI', text: '어서 오세요. 츠키오카 씨, 외투 이리 주세요.' },
    { dialogueId: 'DLG-D6-PRE-002', speakerId: 'CHAR-TSUKIOKA', text: '오늘은 저 빈 의자에 걸쳐 두면 되겠지. 문에다 걸었다가 또 찬바람 들어올라.' },
    { dialogueId: 'DLG-D6-PRE-003', speakerId: 'CHAR-AKI', text: '거기도 손님 앉으실 거예요. 여기, 옷걸이 달았어요. 여섯 분 다 앉으시라고.' },
  ],
  skipSummary: ['츠키오카가 외투를 빈 의자에 걸치려 했다.', '아키는 여섯 자리 모두 손님을 받으려고 옷걸이를 달아 뒀다.'],
});

export const D4_EPILOGUE_PAGES = Object.freeze([
  Object.freeze({
    pageId: 'D4-EPILOGUE-01',
    illustrationAssetId: 'IL-D4-EPILOGUE-CLEANUP-PIXEL',
    kicker: '영업을 마치고',
    title: '하이볼 잔을 옮긴 자리',
    visualLine: '아키는 사라다 접시와 하이볼 잔을 씻어 제자리에 놓았다.',
    paragraphs: Object.freeze([
      '접시를 꺼내고 도로 넣고, 다시 꺼냈다. 이번엔 소매가 잔에 닿지 않았다.',
      '비법노트를 펼쳐 잔을 옮겨 놓은 자리를 그렸다. 그 옆에 작게 적었다. 소매 걷는 게 제일 빠름.',
    ]),
  }),
  Object.freeze({
    pageId: 'D4-EPILOGUE-02',
    illustrationAssetId: 'IL-D4-EPILOGUE-TORIKAWA-PIXEL',
    kicker: '다섯째 날 준비',
    title: '내일부터 토리카와도 됩니다',
    visualLine: '아키가 노트에 닭껍질을 접어 끼우는 법과 굽는 시간을 적었다.',
    paragraphs: Object.freeze([
      '닭껍질은 접어서 한 꼬치에 다섯 조각. 소금구이는 그대로, 타레는 굽기 전에 한 번 칠해 둔다.',
      '할아버지는 장사가 끝나면 꼭 이걸 한 꼬치 구워 드셨다. 아키도 내일 자기 몫을 하나 빼놓기로 했다.',
    ]),
    releaseNote: '닭껍질은 노릇해지면 금세 탄다. 불에서 눈 떼지 말 것.',
  }),
]);

export const D5_EPILOGUE_PAGES = Object.freeze([
  Object.freeze({
    pageId: 'D5-EPILOGUE-01',
    kicker: '다섯째 날, 문을 닫고',
    title: '아직 못 싼 짐',
    visualLine: '불을 낮춘 화로 곁에서 아키는 오늘 날짜를 적었다.',
    paragraphs: Object.freeze([
      '발밑에 빈 상자가 걸렸다. 첫날 가게 짐을 싸려고 가져온 상자였다. 닷새가 지나도록 하나도 담지 못했다.',
      '대신 상자 위에 얹어 둔 비법노트가 잔뜩 불어 있었다. 오늘도 할아버지 글씨 옆에 미처 다 못 적은 걸 주문표 뒷장에 써서 끼웠다.',
      '아키는 상자를 접어 카운터 밑에 밀어 넣고 의자를 가지런히 들였다.',
    ]),
    releaseNote: '닷새째 영업을 기록했습니다. 내일도 같은 가게에서 이어갑니다.',
  }),
]);

export const D6_EPILOGUE_PAGES = Object.freeze([
  Object.freeze({
    pageId: 'D6-EPILOGUE-01', kicker: '여섯째 날, 문을 닫고', title: '사장님이라는 말',
    visualLine: '아키는 마지막 의자를 밀어 넣고 카운터에 잠시 손을 짚었다.',
    paragraphs: Object.freeze([
      '“사장님.” 오늘 처음 그 소리를 들었을 때 아키는 무심코 주방 안쪽을 돌아봤다. 손님이 손을 들었다. “저기요, 사장님.”',
      '두 번째엔 아키가 대답했다. “네!” 젓가락 한 벌 더 달라는 얘기였다. 내일 살 것 맨 위에 나무젓가락을 적었다.',
    ]),
    releaseNote: '내일도 문을 엽니다. 단골들이 가게에서 다시 만나면 이야기가 이어집니다.',
  }),
]);

export function validateS0D4Content() {
  const errors = [];
  const ids = new Set();
  const knownSpeakers = new Set([
    ...Object.values(FIXED_CHARACTER).map((character) => character.id),
    ...Object.values(EXTRA_CHARACTER).map((character) => character.id),
  ]);
  for (const interaction of S0_INTERACTIONS) {
    for (const id of [interaction.interactionId, interaction.stateId]) {
      if (ids.has(id)) errors.push(`중복 ID: ${id}`);
      ids.add(id);
    }
  }
  for (const storyScene of [...S0_D4_STORY_SCENES, D6_PREOPEN_SCENE]) {
    if (ids.has(storyScene.sceneId)) errors.push(`중복 ID: ${storyScene.sceneId}`);
    ids.add(storyScene.sceneId);
    if (storyScene.skipSummary.length > 3) errors.push(`${storyScene.sceneId} 요약은 3줄을 넘습니다.`);
    for (const line of storyScene.lines) {
      if (ids.has(line.dialogueId)) errors.push(`중복 ID: ${line.dialogueId}`);
      ids.add(line.dialogueId);
      if (!knownSpeakers.has(line.speakerId)) errors.push(`알 수 없는 speakerId: ${line.speakerId}`);
    }
  }
  return errors;
}

export function speakerById(speakerId) {
  return [...Object.values(FIXED_CHARACTER), ...Object.values(EXTRA_CHARACTER)]
    .find((character) => character.id === speakerId) ?? null;
}
