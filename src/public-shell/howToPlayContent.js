// 시작 메뉴 · 일시정지의 "플레이방법" 화면 내용.
//
// 수치를 여기서 다시 적지 않는다. 굽기 임계는 COOK_THRESHOLDS_SEC, 따르기 목표는 DRINK,
// 하이볼 비율은 HIGHBALL_DEFAULT_CONFIG, 사라다 홀드는 INSTANT_SERVICE_DEFAULT_HOLD_MS가
// 정본이고 이 모듈은 읽어서 문장으로 바꾸기만 한다(비법노트와 같은 규칙).
//
// 이미지 한 장이 아니라 DOM으로 그린다. 창 크기가 바뀌어도 글자가 깨지지 않고,
// 구이 초 수 같은 수치가 바뀌면 이 화면도 저절로 따라간다.

import { COOK_THRESHOLDS_SEC, DONENESS } from '../config/recipe.js';
import { HEAT_RATE, WARM_MS } from '../render/grillHeat.js';
import { DRINK } from '../render/drinkStation.js';
import { HIGHBALL_DEFAULT_CONFIG } from '../application/stations/highballStation.js';
import { INSTANT_SERVICE_DEFAULT_HOLD_MS } from '../application/stations/instantServiceStation.js';

const round1 = (value) => Number(Number(value).toFixed(1));
const seconds = (value) => `${round1(value)}초`;

// 화면 이동 띠. 실제 하단 퀵네비와 같은 순서다.
const SCREEN_CHIPS = Object.freeze([
  { label: '손님' },
  { label: '조립' },
  { label: '그릴' },
  { label: '드링크' },
  { label: '사이드 메뉴', locked: true },
]);

const FLOW_STEPS = Object.freeze([
  { no: '①', title: '주문 받기', detail: '손님 누르기' },
  { no: '②', title: '만들기', detail: '조리대 고르기' },
  { no: '③', title: '픽업대에 올리기', detail: '완성한 음식 확인' },
  { no: '④', title: '손님에게 내기', detail: '음식 먼저 고르기' },
  { no: '⑤', title: '자리 정리', detail: '3초 누르기' },
]);

function stationCards() {
  const perfect = seconds(COOK_THRESHOLDS_SEC[DONENESS.PERFECT]);
  const over = seconds(COOK_THRESHOLDS_SEC[DONENESS.OVER]);
  const [beerLow, beerHigh] = DRINK.beerRange;
  const [foamLow, foamHigh] = DRINK.foamRange;
  const whiskey = round1(HIGHBALL_DEFAULT_CONFIG.whiskeyPerfect.reduce((a, b) => a + b, 0) / 2);
  const soda = round1(HIGHBALL_DEFAULT_CONFIG.sodaPerfect.reduce((a, b) => a + b, 0) / 2);
  const saladHold = seconds(INSTANT_SERVICE_DEFAULT_HOLD_MS / 1000);
  return [
    {
      title: '조립',
      lines: [
        '순서가 틀렸으면 ‘한 조각 빼기’를 누르세요.',
        '한 번 만든 꼬치는 재료통을 꾹 누르면 같은 재료가 연달아 끼워져요.',
        '타레는 소스통을 고르고 빈 곳에 덧칠하세요.',
      ],
    },
    {
      title: '그릴',
      lines: [
        `네기마는 기본 불로 한 면당 ${perfect}~${over}씩 구우세요. 특선은 비법노트를 보세요.`,
        `약불은 ${HEAT_RATE.low}배, 강불은 ${HEAT_RATE.high}배 속도로 익어요.`,
        `보온을 누르면 한 꼬치에 ${seconds(WARM_MS / 1000)}까지 굽기를 멈출 수 있어요.`,
      ],
    },
    {
      title: '드링크',
      lines: [
        `생맥주 · 레버를 내려 맥주를 ${seconds(beerLow)}~${seconds(beerHigh)}, 올려 거품을 ${seconds(foamLow)}~${seconds(foamHigh)} 따르세요.`,
        `합쳐서 ${seconds(DRINK.totalCap)}를 넘기면 잔이 넘쳐요.`,
        `하이볼 · 얼음 → 위스키 ${whiskey} : 탄산수 ${soda} → 레몬 순서예요. 잔을 눌러 픽업대로 보내세요.`,
      ],
    },
    {
      title: '사이드 메뉴',
      lines: [
        `사라다 카드를 ${saladHold} 동안 누르면 한 접시가 나와요.`,
        '무료로 나가는 메뉴예요.',
        '주문한 수량만큼 꼭 내주세요.',
      ],
    },
  ];
}

const QUALITY_GRADES = Object.freeze(['Perfect', 'Good', 'OK', 'Fail']);

// element는 자식을 받지 않으므로 여기서 조립한다.
function section(element, className, titleText) {
  const node = element('div', { className });
  if (titleText) node.append(element('p', { className: 'howto-section-title', text: titleText }));
  return node;
}

export function createHowToPlayContent(element) {
  const root = element('div', { className: 'howto' });

  root.append(element('p', { className: 'howto-lead', text: '손님이 오면 주문부터 받아 주세요.' }));

  // ── 화면 이동 ──
  const nav = section(element, 'howto-nav', '화면 이동 · 아래 버튼이나 좌우 화살표를 누르세요');
  const chips = element('div', { className: 'howto-chips' });
  for (const { label, locked } of SCREEN_CHIPS) {
    chips.append(element('span', {
      className: locked ? 'howto-chip is-locked' : 'howto-chip',
      text: locked ? `${label} (4일차부터)` : label,
    }));
  }
  nav.append(chips);
  root.append(nav);

  // ── 한 접시가 나가는 흐름 ──
  const flow = section(element, 'howto-flow', '주문부터 자리 정리까지');
  const steps = element('ol', { className: 'howto-steps' });
  for (const { no, title, detail } of FLOW_STEPS) {
    const item = element('li', { className: 'howto-step' });
    item.append(
      element('strong', { className: 'howto-step-title', text: `${no} ${title}` }),
      element('span', { className: 'howto-step-detail', text: detail }),
    );
    steps.append(item);
  }
  flow.append(steps);
  flow.append(element('p', {
    className: 'howto-aside',
    text: '일행 중 한 사람만 눌러도 모두의 주문을 받을 수 있어요.',
  }));
  flow.append(element('p', {
    className: 'howto-aside',
    text: '픽업대에서 음식을 먼저 고른 뒤 주문한 손님을 누르세요.',
  }));
  root.append(flow);

  // ── 스테이션별 요령 ──
  const stations = section(element, 'howto-stations', '조리대별 요령');
  const cards = element('div', { className: 'howto-cards' });
  for (const { title, lines } of stationCards()) {
    const card = element('div', { className: 'howto-card' });
    card.append(element('strong', { className: 'howto-card-title', text: title }));
    for (const line of lines) card.append(element('p', { className: 'howto-card-line', text: line }));
    cards.append(card);
  }
  stations.append(cards);
  root.append(stations);

  // ── 품질과 시간 ──
  const quality = section(element, 'howto-quality', '품질과 시간');
  const grades = element('div', { className: 'howto-grades' });
  for (const grade of QUALITY_GRADES) {
    grades.append(element('span', { className: `howto-grade q-${grade}`, text: grade }));
  }
  quality.append(grades);
  quality.append(element('p', {
    className: 'howto-card-line',
    text: '조리 시간을 잘 맞추면 손님 평가가 좋아지고 팁도 늘어요.',
  }));
  quality.append(element('p', {
    className: 'howto-card-line',
    text: '손님 머리 위 막대는 남은 대기 시간이에요. 15초가 남으면 빨갛게 변하고, 시간이 다 되면 손님이 떠나요.',
  }));
  root.append(quality);

  root.append(element('p', {
    className: 'howto-footer',
    text: '만드는 법은 왼쪽 위 비법노트에 있어요. 마감 후에는 손님 수와 음식 평가, 매출을 확인하세요.',
  }));

  // ── 화면 조작 (기존 도움 내용) ──
  const controls = section(element, 'howto-controls', '화면 조작');
  controls.append(
    element('p', { className: 'howto-card-line', text: 'Tab과 Shift+Tab으로 이동하고 Enter나 Space로 선택하세요.' }),
    element('p', { className: 'howto-card-line', text: '이 브라우저에만 자동으로 저장돼요. 파일은 직접 내보내거나 불러와야 해요.' }),
    element('p', { className: 'howto-card-line', text: '상태와 경고는 색과 글자로 함께 알려 드려요.' }),
  );
  root.append(controls);

  return [root];
}
