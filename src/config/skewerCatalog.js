import { SPECIALS, CUTS, specialImage } from './specials.js';
import { EARLY_CAMPAIGN_RECIPES, INGREDIENT } from './recipe.js';

export const MENU_LABEL = Object.freeze({
  ...Object.fromEntries(Object.values(SPECIALS).map(item => [item.id, item.name])),
  negima: '네기마',
  momo: '모모',
  kawa: '토리카와',
  beer: '생맥주',
  highball: '하이볼',
  'cabbage-salad': '양배추 사라다',
});

export const INGREDIENT_LABEL = Object.freeze({
  ...CUTS,
  [INGREDIENT.CHICKEN]: '닭다리살',
  [INGREDIENT.LEEK]: '대파',
  [INGREDIENT.FOLDED_CHICKEN_SKIN]: '접은 닭껍질',
});

export const RAW_SKEWER_IMAGES = Object.freeze({
  ...Object.fromEntries(Object.keys(SPECIALS).map(id => [id, specialImage(id)])),
  negima: '/assets/core/cooking/spr-negima-grill-raw-r1-b1.png',
  momo: '/assets/campaign/d2/spr-momo-grill-raw-r1-b1.png',
  kawa: '/assets/campaign/d5/spr-kawa-grill-raw-r1-b1.png',
});

export function ingredientName(ingredientId) {
  // 비법노트는 손질 방법까지, 조립대는 재료함에 적힌 부위만 표시한다.
  if (ingredientId === INGREDIENT.FOLDED_CHICKEN_SKIN) return '닭껍질';
  return Object.hasOwn(INGREDIENT_LABEL, ingredientId) ? INGREDIENT_LABEL[ingredientId] : '재료';
}

export function skewerChoices(menuIds, images = RAW_SKEWER_IMAGES) {
  const choices = [];
  for (const menuId of new Set(menuIds)) {
    const recipe = EARLY_CAMPAIGN_RECIPES[menuId];
    if (!Array.isArray(recipe) || !recipe.length) continue;
    // 조립 순서의 첫 재료가 주재료다. 반복되는 조각은 구성 설명에서만 생략한다.
    const ingredients = [...new Set(recipe)].map(ingredientName);
    choices.push({
      menuId,
      name: MENU_LABEL[menuId] ?? menuId,
      cut: ingredients[0],
      combination: ingredients.join(' + '),
      image: images?.[menuId] || null,
      recipe: [...recipe],
    });
  }
  return choices;
}
