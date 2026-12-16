import { MENU_LABEL } from '../config/skewerCatalog.js';
import { matchedTaste } from '../domain/businessDay/guestTaste.js';
import { storyGuestForCustomer } from '../domain/businessDay/storyGuests.js';

const thanks = {
  tsukioka: '파가 달게 익었군. 두고두고 이 맛이 생각나서 여기까지 오게 돼.',
  ren: '모모를 맨 나중에 주셔서 좋았어요. 하나씩 빼 먹으면서 조금 더 앉아 있었거든요.',
  mio: '네기마부터 주셔서 오늘은 뜨거울 때 한입 먹었어요. 점심엔 그게 참 어렵더라고요.',
  sae: '네기마에 파가 이렇게 달면 곤란한데. 또 파만 다 빼 먹었잖아.',
  hayato: '맨 먼저 나온 양배추요. 한입 베어 무니까 이제야 좀 살겠더라고요.',
  genji: '타레가 가장자리에 살짝 눌어붙었네. 난 그게 제일 맛있더라고.',
  akane: '네기마를 끝에 주시니까 좋네요. 마지막 한입에 파랑 닭이 딱 맞게 남았어요.',
  naoko: '방금 들렸어요? 토리카와 씹을 때 나는 이 소리. 이래야 맛있지.',
  shun: '모모가 제일 먼저 나와서 신났어요. 가게 문 닫을 때부터 그게 먹고 싶었거든요.',
  daichi: '모모가 촉촉해서 한입에 쏙 들어가네요. 책 펴기도 전에 다 먹었어요.',
  toru: '거품이 코끝까지 묻었네. 생맥주는 이렇게 따라 줘야지!',
  chiyo: '마지막에 내 주신 토리카와, 딱 한 점 남겨 뒀다 먹었어요. 저도 결말은 아끼거든요.',
  fumi: '타레 네기마가 이렇게 맛있는데, 소식지에 한 줄만 쓰기 아깝네요.',
  katsu: '토리카와가 맨 먼저 나왔잖나. 바삭, 바삭. 그 장단에 나도 모르게 손이 가더군.',
  kei: '먼저 내 주신 양배추요. 한 장씩 잘 접어 먹다 보니 금방 다음 게 나오던데요.',
  rin: '레몬 향도 좋고 탄산도 딱 좋아요. 하이볼 다 마셨는데도 얼음 소리가 아까워서요.',
  sota: '타레 네기마부터 먹길 잘했어요. 역까지 걷는 내내 그 달큰한 파 맛이 남겠는데요.',
  nagi: '맨 나중에 양배추를 주셨죠. 바닥에 있던 작은 속잎까지 다 먹었어요.',
};

const perfect = {
  negima: '파가 달네요. 파부터 쏙 빼 먹고 싶을 만큼요.',
  momo: '겉은 노릇한데 속은 촉촉하네요. 잘 먹었어요.',
  kawa: '끝이 바삭하네요. 씹을수록 고소해요.',
  highball: '하이볼에 레몬 향이 남네요. 잘 마셨어요.',
  beer: '생맥주 거품이 끝까지 남네요. 시원했어요.',
};
const driver = {
  negima: '파가 달게 익었군. 닭하고 번갈아 먹으니 좋네.',
  momo: '겉은 노릇하고 속은 촉촉하군.',
  kawa: '껍질 끝이 바삭하군. 씹을수록 고소해.',
  highball: '하이볼에 레몬 향이 남는군. 잘 마셨네.',
  beer: '생맥주가 시원했네. 거품도 딱 좋았어.',
};
const drinks = {
  beer: {
    Good: ['생맥주가 시원하네요. 거품은 평소랑 조금 달랐어요.', '생맥주는 시원했어. 거품이 평소랑 조금 다르더군.'],
    OK: ['생맥주 거품이 아쉬웠어요. 잔에 따른 걸 좀 봐 주실래요?', '생맥주는 거품을 좀 더 살펴서 따라 주게.'],
  },
  highball: {
    Good: ['하이볼 잘 마셨어요. 오늘은 위스키랑 탄산수 비율이 살짝 달랐네요.', '하이볼 맛이 살짝 달라졌군. 비율을 좀 바꿨나?'],
    OK: ['다음 하이볼은 위스키랑 탄산수 비율을 좀 맞춰 주세요.', '하이볼은 위스키에 탄산수 세 배쯤이 내 입에 맞아.'],
  },
};

// 판매액과 만족도에 반영되는 메뉴 중 가장 아쉬운 것을 짚는다. 같은 등급이면 꼬치를 먼저 말한다.
export function mealFlavor(visit) {
  const key = storyGuestForCustomer(visit.customer?.id)?.key;
  const regular = key === 'tsukioka';
  const samples = visit.servings.filter(item => item.quality && item.menuId !== 'cabbage-salad');
  const rank = { OK: 0, Good: 1, Perfect: 2 };
  const dish = samples.sort((a, b) => rank[a.quality] - rank[b.quality]
    || Number(!!drinks[a.menuId]) - Number(!!drinks[b.menuId]))[0];
  if (!dish) return '';
  const { menuId, quality } = dish;
  if (quality === 'Perfect') {
    if (matchedTaste(key, visit)) return thanks[key];
    return (regular ? driver : perfect)[menuId] ?? (regular
      ? MENU_LABEL[menuId] + ', 잘 구웠군. 이 맛이면 또 오겠어.'
      : MENU_LABEL[menuId] + ', 오늘 이 꼬치가 제일 맛있었어요.');
  }
  if (drinks[menuId]) return drinks[menuId][quality]?.[regular ? 1 : 0];
  const name = MENU_LABEL[menuId] ?? '꼬치';
  if (quality === 'Good') return name + (regular ? ', 따뜻할 때 먹으니 좋군.' : ', 따뜻할 때 먹으니까 좋네요. 잘 먹었어요.');
  return name + (regular ? ', 조금 더 살펴 구우면 좋겠네.' : ', 조금 더 살펴 구워 주시면 좋겠어요.');
}
