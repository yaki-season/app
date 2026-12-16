// 비법노트. "어떻게 만드는지"를 언제든 다시 펼쳐 볼 수 있는 곳.
//
// 조립 순서는 화면 위 안내(receipts)가 알려주지만, 그 안내는 처음 만드는 메뉴에만 뜬다.
// 한 번 익힌 뒤에도 잊었을 때 찾아볼 데가 있어야 해서 이 노트를 둔다.
//
// 수치를 여기서 다시 정의하지 않는다. 레시피는 config/recipe.js, 굽기 임계는 COOK_THRESHOLDS_SEC,
// 따르기 목표는 drinkStation의 DRINK가 정본이고 이 모듈은 읽어서 문장으로 바꾸기만 한다.

import { COOK_THRESHOLDS_SEC, DONENESS, EARLY_CAMPAIGN_RECIPES } from '../config/recipe.js';
import { INGREDIENT_LABEL, MENU_LABEL } from '../config/skewerCatalog.js';
import { specialFor, specialFlavor } from '../config/specials.js';
import { DRINK } from './drinkStation.js';

export { INGREDIENT_LABEL, MENU_LABEL };

const round1 = (value) => Number(value.toFixed(1));

// 꼬치는 앞뒤 두 면을 각각 굽는다. 적정 구간은 [perfect, over)이다.
function grillLines(thresholds) {
  const perfect = round1(thresholds[DONENESS.PERFECT]);
  const over = round1(thresholds[DONENESS.OVER]);
  const burnt = round1(thresholds[DONENESS.BURNT]);
  return [
    `한 면당 ${perfect}~${over}초가 적당해요. 양쪽을 모두 구워 주세요.`,
    `한 면을 ${over}초 넘게 구우면 너무 익어요. ${burnt}초를 넘기면 탑니다.`,
  ];
}

// 타레는 조립대에서 바르는 순간 같은 꼬치가 다른 메뉴가 된다. 절차보다 그 결과를 먼저 말한다.
function tareLines(menuId) {
  const label = MENU_LABEL[menuId] ?? menuId;
  return [
    `소스를 바르면 타레 ${label}, 그대로 옮기면 소금 ${label}예요.`,
    '재료를 다 끼우면 조립대에서 소스통을 고르세요. 빈 곳에 고루 덧칠한 뒤 그릴로 보내세요.',
  ];
}

function skewerEntry(menuId, recipe, thresholds, tareAvailable = false) {
  const steps = recipe.map((ingredient) => INGREDIENT_LABEL[ingredient] ?? ingredient);
  // 같은 재료만 반복하는 레시피는 순서를 나열해 봐야 읽기 어렵다. 개수로 알려준다.
  const uniform = new Set(steps).size === 1;
  return {
    menuId,
    label: MENU_LABEL[menuId] ?? menuId,
    steps,
    lines: [
      uniform
        ? `${steps[0]} ${steps.length}조각을 차례로 끼우세요.`
        : `끼우는 순서 · ${steps.join(' → ')}`,
      ...(tareAvailable ? tareLines(menuId) : []),
      ...grillLines(thresholds),
    ],
  };
}

function kawaEntry(recipe, thresholds) {
  return {
    menuId: 'kawa',
    label: MENU_LABEL.kawa,
    steps: recipe.map(() => INGREDIENT_LABEL.foldedChickenSkin),
    lines: [
      '접은 닭껍질 5조각을 빈 곳부터 차례로 끼우세요.',
      ...tareLines('kawa'),
      ...(thresholds ? [grillLines(thresholds)[0]] : []),
      '기름이 떨어져 불꽃이 올라오면 약불로 줄여 보세요.',
    ],
  };
}

function beerEntry(drink) {
  const [beerLow, beerHigh] = drink.beerRange;
  const [foamLow, foamHigh] = drink.foamRange;
  return {
    menuId: 'beer',
    label: MENU_LABEL.beer,
    steps: ['빈 잔', '맥주', '거품'],
    lines: [
      '노즐 아래에 빈 잔을 놓으세요. 레버를 내리면 맥주가, 올리면 거품이 나와요.',
      `맥주 ${beerLow}~${beerHigh}초(목표 ${drink.beerTargetSec.toFixed(1)}) · 거품 ${foamLow}~${foamHigh}초(목표 ${drink.foamTargetSec.toFixed(1)})`,
      `맥주와 거품을 합쳐 ${drink.totalCap}초 넘게 따르면 잔이 넘쳐요.`,
    ],
  };
}

function highballEntry() {
  return {
    menuId: 'highball',
    label: MENU_LABEL.highball,
    steps: ['빈 잔', '얼음', '위스키', '탄산수', '레몬'],
    lines: [
      '빈 잔에 얼음을 넣고 위스키 병과 탄산수 병을 차례로 눌러 따르세요.',
      '위스키 1 : 탄산수 3으로 맞춘 뒤 레몬을 올리세요. 완성한 잔을 누르면 픽업대로 옮겨요.',
      '잔이 넘치면 실패 등급으로 마치거나 다시 만들 수 있어요. 한 가지만 따르다 넘쳤다면 다시 만드세요.',
    ],
  };
}

function cabbageSaladEntry() {
  return {
    menuId: 'cabbage-salad',
    label: MENU_LABEL['cabbage-salad'],
    steps: ['접시', '양배추 사라다'],
    lines: [
      '사이드 메뉴에서 사라다 카드를 2.5초 동안 누르세요.',
      '한 번에 한 접시씩 서빙대에 올라가요.',
      '손을 떼거나 카드 밖으로 움직이면 담기가 취소돼요.',
      '사라다는 무료예요. 주문한 수량만큼 꼭 내주세요.',
    ],
  };
}

export function recipeBookEntries({
  menuIds = ['negima', 'momo', 'beer'],
  recipes = EARLY_CAMPAIGN_RECIPES,
  thresholds = COOK_THRESHOLDS_SEC,
  kawaThresholds,
  drink = DRINK,
  tareAvailable = false,
} = {}) {
  return menuIds
    .map((menuId) => {
      if (menuId === 'beer') return beerEntry(drink);
      if (menuId === 'highball') return highballEntry();
      if (menuId === 'cabbage-salad') return cabbageSaladEntry();
      const recipe = recipes[menuId];
      const item = specialFor(menuId);
      if (item) {
        const cut = item.action === 'shape' ? '반죽을 한 덩이로 빚으세요.'
          : item.action === 'orient' ? '날개 방향을 맞춰 꽂으세요.'
          : '끼우는 순서 · ' + item.labels.join(' → ');
        const instructions = item.id === 'seseri'
          ? ['4초씩 세 번 뒤집고, 마지막 면을 4초 더 구워 꺼내세요.']
          : grillLines(item.thresholds);
        if (item.id === 'bonjiri') instructions.push('양면이 익었을 때 기름을 털고 1~3초 안에 꺼내세요.');
        return { menuId, label: item.name, steps: item.labels, lines: [cut,
          '양념 · ' + specialFlavor(item), ...instructions,
          ...(item.finish ? ['마무리 · ' + item.finish] : [])] };
      }
      if (menuId === 'kawa' && recipe) return kawaEntry(recipe, kawaThresholds);
      return recipe ? skewerEntry(menuId, recipe, thresholds, tareAvailable) : null;
    })
    .filter(Boolean);
}

// 화면 위 조립 안내는 **처음 만드는 메뉴에만** 띄운다. 이미 만들어 본 메뉴까지 매번 단계를
// 짚어주면 잔소리가 되고, 잊었을 때는 비법노트가 있다.
export function shouldShowAssemblyTutorial(menuId, learnedMenuIds) {
  if (!menuId) return false;
  const learned = learnedMenuIds instanceof Set ? learnedMenuIds : new Set(learnedMenuIds ?? []);
  return !learned.has(menuId);
}
