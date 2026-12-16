// 통째로 그린 재료통. 대나무와 닭껍질은 기본 조립대, 좁은 통은 다섯 재료 특선용이다.
export const pixelBins = typeof __YAKI_INGREDIENT_BINS__ !== 'undefined' && __YAKI_INGREDIENT_BINS__;

export function binImage(key, narrow = false) {
  return '/pantry-review/bin-' + key + (narrow ? '-slim' : '') + '-r1-b1.png';
}
