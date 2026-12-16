import { specialFor } from '../../config/specials.js';
import { businessDayUnlocks } from '../../content/businessDay.js';

// 새 메뉴는 다음 영업일부터 손질한다. 첫날 네기마만 두 번째 꼬치에 쓸 한 판을 예약할 수 있다.
export function prepRules(dayId, extra = false, serviceNumber, specialId) {
  if (!/^d[1-6]$/.test(dayId)) return { capacity: 0, menuIds: [] };
  const day = Number(dayId.slice(1));
  const learnedDay = 'd' + Math.max(1, day - 1);
  const menuIds = [...businessDayUnlocks(learnedDay).skewerMenuIds];
  const item = specialFor(specialId);
  if (day === 6 && item && serviceNumber > item.day) menuIds.push(item.id);
  return { capacity: day <= 3 ? 1 : day === 6 && extra ? 3 : 2, menuIds };
}
