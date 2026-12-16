// GPL-011. 화력은 칸에 방금 올린 꼬치에만 적용한다. 보온은 여러 번 나눠 쓸 수 있다.
export const HEAT_RATE = Object.freeze({ low: 0.5, normal: 1, high: 1.5 });
export const WARM_MS = 6000;
export const CRISP_THRESHOLDS = Object.freeze({ under: 0, perfect: 1, over: 3, burnt: 5 });
const FATTY = new Set(['kawa', 'bonjiri', 'tebasaki_garlic']);

export function freshHeat() {
  return { heat: 'normal', warming: false, warmRemainingMs: WARM_MS };
}

// 프레임마다 더한 0.1초가 7.999999999999988초에 그치기도 한다.
// 판정 경계에서 1나노초 이내의 누적 오차만 보정한다.
function snapBoundary(seconds, thresholds) {
  if (Math.abs(seconds - thresholds.perfect) < 1e-9) return thresholds.perfect;
  if (Math.abs(seconds - thresholds.over) < 1e-9) return thresholds.over;
  if (Math.abs(seconds - thresholds.burnt) < 1e-9) return thresholds.burnt;
  return seconds;
}

export function applyContact(slot, cursor, now, thresholds) {
  if (slot.warming) {
    const used = Math.min(now - cursor, slot.warmRemainingMs);
    slot.warmRemainingMs -= used;
    slot.warming = slot.warmRemainingMs > 0;
    cursor += used;
  }
  if (cursor >= now) return;
  const rate = HEAT_RATE[slot.heat];
  const delta = (now - cursor) * rate / 1000;
  // 본지리의 마지막 불질은 이미 확정된 양면을 다시 익히지 않는다.
  if (slot.crispSec != null) {
    slot.crispSec = snapBoundary(slot.crispSec + delta, CRISP_THRESHOLDS);
    return;
  }
  const face = slot.contactFace;
  const before = slot.elapsedSec[face];
  slot.elapsedSec[face] = snapBoundary(before + delta, thresholds);
  if (before < thresholds.perfect && slot.elapsedSec[face] >= thresholds.perfect) {
    slot.faceReadyAtMs[face] = cursor + (thresholds.perfect - before) * 1000 / rate;
  }
}

export function heatView(slot, elapsed, thresholds) {
  const rate = HEAT_RATE[slot.heat];
  const active = slot.contactFace && !slot.warming;
  const overInSec = active ? (thresholds.over - elapsed) / rate : Infinity;
  const burnInSec = active ? (thresholds.burnt - elapsed) / rate : Infinity;
  const crisping = slot.crispSec != null;
  return {
    heat: slot.warming ? 'warm' : slot.heat,
    warmRemainingMs: slot.warmRemainingMs,
    overInSec, burnInSec, crisping,
    flare: !!active && FATTY.has(slot.menuId) && burnInSec > 0
      && (crisping || (elapsed >= thresholds.perfect && overInSec <= 2)),
    contactNumber: slot.menuId === 'seseri'
      ? (slot.firstPass ? 2 : 0) + (slot.orientationFaceDown === 'front' ? 1 : 2)
      : null,
  };
}

// 늦기 전 돌릴 수 있는 꼬치부터 알리고, 모두 과다라면 타기 전 남은 시간이 짧은 순으로 알린다.
export function urgentGrillSlot(views) {
  let closest = null;
  let over = null;
  for (const slot of views) {
    if (slot.burnInSec <= 0 || slot.overInSec > 2 || slot.doneness === 'under') continue;
    if (slot.overInSec > 0) {
      if (!closest || slot.overInSec < closest.overInSec) closest = slot;
    } else if (!over || slot.burnInSec < over.burnInSec) over = slot;
  }
  return closest?.index ?? over?.index ?? -1;
}

const elapsed = sec => Number.isFinite(sec) && sec >= 0 && sec <= Number.MAX_SAFE_INTEGER;
const validPair = pair => elapsed(pair?.front) && elapsed(pair?.back);
export function validGrillSlot(slot, thresholds) {
  if (!slot || !validPair(slot.elapsedSec)) return false;
  if (slot.heat !== undefined && !Object.hasOwn(HEAT_RATE, slot.heat)) return false;
  if (slot.warming !== undefined && typeof slot.warming !== 'boolean') return false;
  if (slot.warmRemainingMs !== undefined
    && (!elapsed(slot.warmRemainingMs) || slot.warmRemainingMs > WARM_MS)) return false;
  if (slot.warming && !(slot.warmRemainingMs > 0)) return false;
  const ready = pair => validPair(pair) && Math.min(pair.front, pair.back) >= thresholds.perfect;
  if (slot.firstPass != null && (slot.menuId !== 'seseri' || !ready(slot.firstPass))) return false;
  if (slot.crispSec != null && (slot.menuId !== 'bonjiri' || !elapsed(slot.crispSec) || !ready(slot.elapsedSec))) return false;
  if (slot.status === 'empty' || slot.status === 'staged') return !slot.flip && !slot.firstPass && slot.crispSec == null;
  if (slot.faceReadyAtMs != null && (!Object.hasOwn(slot.faceReadyAtMs, 'front') || !Object.hasOwn(slot.faceReadyAtMs, 'back'))) return false;
  const face = slot.orientationFaceDown;
  if (face !== 'front' && face !== 'back') return false;
  if (slot.menuId === 'seseri') {
    const nextFace = slot.flip?.targetFace ?? face;
    if (nextFace === 'back' && slot.elapsedSec.front < thresholds.perfect) return false;
    if (nextFace === 'front' && slot.elapsedSec.back > 0) return false;
  }
  if (slot.flip) {
    return slot.status === 'flipping' && Number.isFinite(slot.flip.completeAt) && Number.isFinite(slot.lastUpdatedAt)
      && slot.flip.fromFace === face && slot.flip.targetFace === (face === 'front' ? 'back' : 'front');
  }
  return slot.status === 'off-grill' ? !slot.contactFace : slot.status === face && slot.contactFace === face;
}
