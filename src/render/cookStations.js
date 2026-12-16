// 멀티 잡 조리 모델 (순수 로직, GPL-004 v1.39.0).
//
// 조립·대기·다중 그릴 칸을 분리하고, 그릴 제작물은 방향·접촉면·양면 누적 시간을 독립 보존한다.
// 렌더러는 slotViews snapshot만 소비하며 품질·진행 판정은 이 모듈이 소유한다.

import {
  RECIPE,
  EARLY_CAMPAIGN_RECIPES,
  DONENESS,
  COOK_THRESHOLDS_SEC,
  classifyDoneness,
} from '../config/recipe.js';
import { HEAT_RATE, CRISP_THRESHOLDS, applyContact, freshHeat, heatView, validGrillSlot } from './grillHeat.js';
import { specialFor } from '../config/specials.js';
import { createPrepTrays, restorePrepTrays, prepShortages } from './prepTrays.js';

const FLIP_AIRBORNE_MS = 300;
const INPUT_LOCK_MS = 300;
export const ASSEMBLY_TARE_MIN_COVERAGE = 0.8;
export const ASSEMBLY_TARE_ZONE_COUNT = 10;

// 예전 저장은 붓질한 위치 없이 비율만 남았다. 왼쪽부터 그 분량만큼 채운다.
function tareZones(coverage) {
  const count = Math.floor(Math.max(0, Math.min(1, Number(coverage) || 0)) * ASSEMBLY_TARE_ZONE_COUNT);
  return Array.from({ length: count }, (_, index) => index);
}
const validZone = zone => Number.isInteger(zone) && zone >= 0 && zone < ASSEMBLY_TARE_ZONE_COUNT;

const LEGACY_ASSEMBLY_TARE_COATS = 2;
const FACE = Object.freeze({ FRONT: 'front', BACK: 'back' });

export const COOK_SLOT_NEXT_ACTION = Object.freeze({
  NONE: 'none',
  WAIT: 'wait',
  FLIP: 'flip',
  DRAIN: 'drain',
  RETRIEVE: 'retrieve',
});

const otherFace = (face) => (face === FACE.FRONT ? FACE.BACK : FACE.FRONT);

function qualityFor(frontResult, backResult) {
  const pair = new Set([frontResult, backResult]);
  if (frontResult === DONENESS.BURNT && backResult === DONENESS.BURNT) {
    return { grade: null, good: false, servable: false, discardRequired: true };
  }
  if (pair.has(DONENESS.BURNT)) {
    return { grade: 'Fail', good: false, servable: true, discardRequired: false };
  }
  if (frontResult === DONENESS.PERFECT && backResult === DONENESS.PERFECT) {
    return { grade: 'Perfect', good: true, servable: true, discardRequired: false };
  }
  if (pair.has(DONENESS.PERFECT) && pair.has(DONENESS.OVER)) {
    return { grade: 'Good', good: true, servable: true, discardRequired: false };
  }
  if (
    (frontResult === DONENESS.OVER && backResult === DONENESS.OVER)
    || (pair.has(DONENESS.PERFECT) && pair.has(DONENESS.UNDER))
  ) {
    return { grade: 'OK', good: false, servable: true, discardRequired: false };
  }
  return { grade: 'Fail', good: false, servable: true, discardRequired: false };
}

export function createCookStations({
  slots = 1,
  recipe = RECIPE,
  recipes = null,
  defaultMenuId = 'negima',
  explicitAssemblyTransfer = false,
  tareAvailable = true,
  thresholdsByMenu = {},
  finishByMenu = {},
  dayId = null,
  prepTrays = null,
  extraPrep = false,
  knownSkewers = [],
} = {}) {
  const normalizedSlotCount = Math.max(1, slots);
  const recipeBook = Object.freeze(recipes
    ? Object.fromEntries(Object.entries(recipes).map(([menuId, sequence]) => [menuId, [...sequence]]))
    : { [defaultMenuId]: [...recipe] });
  if (!recipeBook[defaultMenuId]) throw new Error(`기본 조립 레시피 누락: ${defaultMenuId}`);
  const available = (menuId, seasoning) => {
    if (!Object.hasOwn(recipeBook, menuId)) return false;
    if (seasoning == null || seasoning === 'none') return true;
    const required = specialFor(menuId)?.seasoning;
    return (seasoning === 'salt' || (seasoning === 'tare' && tareAvailable))
      && (!required || required === 'both' || required === seasoning);
  };
  const menuThresholds = Object.fromEntries(Object.entries(thresholdsByMenu).map(([menuId, thresholds]) => [
    menuId,
    { ...COOK_THRESHOLDS_SEC, ...thresholds },
  ]));
  const thresholdsFor = (menuId) => menuThresholds[menuId] ?? COOK_THRESHOLDS_SEC;
  const classifyFor = (menuId, elapsedSec) => classifyDoneness(elapsedSec, thresholdsFor(menuId));
  const emptyAssembly = (menuId = defaultMenuId) => ({
    menuId,
    seasoning: 'none',
    index: 0,
    complete: false,
    tarePrepared: false,
    tareCoverage: 0,
    tareZones: [],
  });
  const normalizedSeasoning = (seasoning, fallback = 'salt') => (
    seasoning === 'tare' ? 'tare' : seasoning === 'salt' ? 'salt' : fallback
  );
  let assembly = emptyAssembly();
  let assembledCount = 0;
  const priorMenus = [...knownSkewers].filter(id => available(id));
  const learnedMenuIds = new Set(priorMenus);
  let transferredCount = 0;
  let waitingItems = [];
  let pendingFinishes = [];
  let grill = Array.from({ length: normalizedSlotCount }, () => emptySlot());
  let pausedAtMs = null;
  let productSequence = 0;
  let prep = createPrepTrays(dayId, prepTrays, recipeBook, extraPrep);

  const makeProduct = (
    menuId,
    seasoning = 'salt',
    id = null,
    tarePrepared = false,
    tareCoverage = 0,
  ) => {
    const resolvedSeasoning = normalizedSeasoning(seasoning);
    const prepared = resolvedSeasoning === 'tare' && tarePrepared === true;
    return {
      id: id ?? `COOK-${++productSequence}`,
      menuId,
      seasoning: resolvedSeasoning,
      tarePrepared: prepared,
      tareCoverage: prepared ? Math.max(0, Math.min(1, Number(tareCoverage) || 1)) : 0,
    };
  };

  const effectiveNow = (now) => pausedAtMs ?? now;

  function emptySlot() {
    return {
      ...freshHeat(),
      status: 'empty',
      id: null,
      menuId: null,
      seasoning: 'none',
      tarePrepared: false,
      tareCoverage: 0,
      orientationFaceDown: FACE.FRONT,
      contactFace: null,
      elapsedSec: { front: 0, back: 0 },
      faceReadyAtMs: { front: null, back: null },
      lastUpdatedAt: null,
      flip: null,
      inputLockedUntil: 0,
    };
  }

  function syncSlot(slot, now) {
    now = effectiveNow(now);
    if (!slot || slot.status === 'empty' || slot.lastUpdatedAt == null) return;
    let cursor = slot.lastUpdatedAt;
    if (slot.flip && now >= slot.flip.completeAt) {
      // 공중 회전 시작 전 접촉 시간은 beginFlip에서 이미 반영됐다.
      slot.orientationFaceDown = slot.flip.targetFace;
      slot.contactFace = slot.orientationFaceDown;
      slot.status = slot.orientationFaceDown;
      cursor = Math.max(cursor, slot.flip.completeAt);
      slot.flip = null;
    }
    if (slot.contactFace && now > cursor) {
      applyContact(slot, cursor, now, thresholdsFor(slot.menuId));
    }
    slot.lastUpdatedAt = Math.max(cursor, now);
  }

  // ── 조립 ───────────────────────────────────────────────────
  // 이미 꽂은 조각이 새 꼬치의 앞부분과 정확히 일치할 때만 그대로 이어서 꽂는다.
  function canSelectRecipe(menuId) {
    if (!available(menuId) || assembly.complete || prep.active) return false;
    const next = recipeBook[menuId];
    return assembly.index < next.length
      && recipeBook[assembly.menuId].slice(0, assembly.index).every((part, i) => next[i] === part);
  }

  function selectRecipe(menuId) {
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    if (!available(menuId)) return { ok: false, reason: 'unknown-recipe' };
    if (!canSelectRecipe(menuId)) return { ok: false, reason: 'assembly-in-progress' };
    assembly = { ...emptyAssembly(menuId), index: assembly.index };
    return { ok: true, menuId, recipe: [...recipeBook[menuId]] };
  }

  function removeIngredient() {
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    if (prep.active) return { ok: false, reason: 'use-prep-cancel' };
    if (!assembly.index) return { ok: false, reason: 'empty' };
    const { menuId, index } = assembly;
    if (assembly.complete) assembledCount--;
    assembly = { ...emptyAssembly(menuId), index: index - 1 };
    return { ok: true, ingredient: recipeBook[menuId][index - 1], index: index - 1 };
  }

  // 한 판은 빈 꼬치에만 쓴다. 진행 중인 조립과 선반·그릴의 공용 재고는 추가 제작에서 뺀다.
  function prepOptions(orders = [], finished = []) {
    const menuId = assembly.menuId;
    const stock = [...waitingItems, ...grill.filter(slot => slot.status !== 'empty'), ...finished, ...pendingFinishes];
    if (assembly.index > 0) stock.push(assembly);
    const usable = stock.filter(item => item.quality !== 'Fail' && item.quality?.grade !== 'Fail');
    const choices = prepShortages(orders, menuId, usable)
      .filter(choice => available(menuId, choice.seasoning))
      .map(choice => ({ ...choice, id: prep.sequence + 1 }));
    const reason = assembly.index > 0 || assembly.complete ? 'assembly-in-progress'
      : !prep.remaining[menuId] ? 'no-tray'
        : dayId === 'd1' && !learnedMenuIds.has(menuId) ? 'learn-first'
          : !choices.length ? 'no-demand' : null;
    return { ...structuredClone(prep), choices, reason };
  }

  function usePrepTray(choice, orders, finished) {
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    const { reason, choices } = prepOptions(orders, finished);
    if (reason) return { ok: false, reason };
    const match = choices.find(item => item.id === choice?.id && item.orderId === choice.orderId
      && item.menuId === choice.menuId && item.seasoning === choice.seasoning);
    if (!match) return { ok: false, reason: 'stale-choice' };
    const { id, menuId, orderId, seasoning } = match;
    prep.remaining[menuId] -= 1;
    prep.sequence = id;
    prep.active = { id, menuId, orderId, seasoning };
    assembly = { ...emptyAssembly(menuId), index: recipeBook[menuId].length, complete: true, seasoning };
    assembledCount += 1;
    return { ok: true, ...prep.active };
  }

  function cancelPrepTray(id) {
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    if (!prep.active || prep.active.id !== id) return { ok: false, reason: 'not-active' };
    const { menuId } = prep.active;
    prep.remaining[menuId] += 1;
    prep.active = null;
    assembly = emptyAssembly(menuId);
    assembledCount -= 1;
    return { ok: true, menuId };
  }

  // 영업 저장은 동기식이다. 실패 시 현재 조립만 복구하고 다른 칸의 굽기 시간은 건드리지 않는다.
  function savePrepChange(change, save) {
    const previous = structuredClone({ prep, assembly, assembledCount, transferredCount, productSequence });
    const result = change();
    if (!result.ok && result.reason !== 'insufficient-coverage') return result;
    if (save() !== false) return result;
    if (transferredCount !== previous.transferredCount) waitingItems.pop();
    ({ prep, assembly, assembledCount, transferredCount, productSequence } = previous);
    return { ok: false, reason: 'save-failed' };
  }

  function clickIngredient(ingredient) {
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    if (assembly.complete) return { ok: false, reason: 'transfer-required' };
    const activeRecipe = recipeBook[assembly.menuId];
    const expected = activeRecipe[assembly.index];
    if (ingredient !== expected) return { ok: false, reason: 'order' };
    assembly.index += 1;
    if (assembly.index >= activeRecipe.length) {
      const completedMenuId = assembly.menuId;
      assembledCount += 1;
      if (explicitAssemblyTransfer) {
        assembly.complete = true;
        if (specialFor(completedMenuId)?.seasoning === 'tare') assembly.seasoning = 'tare';
      } else {
        learnedMenuIds.add(completedMenuId);
        waitingItems.push(makeProduct(completedMenuId, 'salt'));
        transferredCount += 1;
        assembly = emptyAssembly(completedMenuId);
      }
      return { ok: true, completed: true, menuId: completedMenuId };
    }
    return { ok: true, completed: false, menuId: assembly.menuId };
  }
  const assemblyIndex = () => assembly.index;
  const assemblyComplete = () => assembly.complete;
  function selectAssemblySeasoning(seasoning) {
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    if (prep.active && prep.active.seasoning !== seasoning) return { ok: false, reason: 'seasoning-locked' };
    if (seasoning === 'tare' && !tareAvailable) return { ok: false, reason: 'tare-locked' };
    if (!assembly.complete) return { ok: false, reason: 'assembly-not-complete' };
    if (seasoning !== 'salt' && seasoning !== 'tare') {
      return { ok: false, reason: 'invalid-seasoning' };
    }
    if (!available(assembly.menuId, seasoning)) return { ok: false, reason: 'seasoning-locked' };
    if (assembly.seasoning !== seasoning) {
      assembly.seasoning = seasoning;
      assembly.tarePrepared = false;
      assembly.tareCoverage = 0;
      assembly.tareZones = [];
    }
    return {
      ok: true,
      seasoning: assembly.seasoning,
      tarePrepared: assembly.tarePrepared === true,
      tareCoverage: assembly.tareCoverage ?? 0,
    };
  }
  // 실제 조작은 왼쪽부터 0~9 구역 번호를 넘긴다. 비율 입력은 예전 디버그/테스트 호환용이다.
  function brushAssemblyTare(stroke = []) {
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    if (!tareAvailable) return { ok: false, reason: 'tare-locked' };
    if (!assembly.complete) return { ok: false, reason: 'assembly-not-complete' };
    if (assembly.seasoning !== 'tare') return { ok: false, reason: 'tare-selection-required' };
    if (assembly.tarePrepared === true) {
      return { ok: true, complete: true, coverage: assembly.tareCoverage };
    }
    const zones = Array.isArray(stroke) ? stroke : tareZones(stroke);
    assembly.tareZones = [...new Set([...assembly.tareZones, ...zones.filter(validZone)])].sort((a, b) => a - b);
    assembly.tareCoverage = assembly.tareZones.length / ASSEMBLY_TARE_ZONE_COUNT;
    if (assembly.tareCoverage < ASSEMBLY_TARE_MIN_COVERAGE) {
      return {
        ok: false,
        reason: 'insufficient-coverage',
        coverage: assembly.tareCoverage,
      };
    }
    assembly.tarePrepared = true;
    return { ok: true, complete: true, coverage: assembly.tareCoverage };
  }
  function transferAssembly() {
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    if (!assembly.complete) return { ok: false, reason: 'not-complete' };
    const menuId = assembly.menuId;
    const seasoning = normalizedSeasoning(assembly.seasoning);
    if (!available(menuId, seasoning)) return { ok: false, reason: 'seasoning-locked' };
    if (seasoning === 'tare' && assembly.tarePrepared !== true) {
      return { ok: false, reason: 'tare-brush-required' };
    }
    const product = makeProduct(
      menuId,
      seasoning,
      null,
      assembly.tarePrepared,
      assembly.tareCoverage,
    );
    waitingItems.push(product);
    // 완성 직후에 빼거나 한 판을 취소하는 것으로 학습과 첫날 직접 조립을 건너뛰지 않는다.
    if (!prep.active) learnedMenuIds.add(menuId);
    if (prep.active) {
      prep.ledger.push({ ...prep.active, productId: product.id });
      prep.active = null;
    }
    transferredCount += 1;
    assembly = emptyAssembly(menuId);
    return {
      ok: true,
      transferred: true,
      menuId,
      seasoning,
      tarePrepared: product.tarePrepared,
      waiting: waitingItems.length,
      transferredCount,
    };
  }
  const waitingCount = (menuId = null, seasoning = null) => waitingItems.filter((item) => (
    (menuId == null || item.menuId === menuId)
    && (seasoning == null || item.seasoning === normalizedSeasoning(seasoning))
  )).length;

  // ── 그릴 ───────────────────────────────────────────────────
  function freeSlotIndex() {
    return grill.findIndex((slot) => slot.status === 'empty');
  }

  function placeToGrill(now, menuId = null, requestedSeasoning = 'salt') {
    if (requestedSeasoning === 'tare' && !tareAvailable) return { ok: false, reason: 'tare-locked' };
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    if (waitingItems.length <= 0) return { ok: false, reason: 'no-waiting' };
    const seasoning = normalizedSeasoning(requestedSeasoning);
    const waitingIndex = waitingItems.findIndex((item) => (
      (menuId == null || item.menuId === menuId) && item.seasoning === seasoning
    ));
    if (waitingIndex < 0) {
      if (menuId != null && !waitingItems.some((item) => item.menuId === menuId)) {
        return { ok: false, reason: 'no-menu-waiting' };
      }
      return { ok: false, reason: 'no-seasoning-waiting', menuId, seasoning };
    }
    const index = freeSlotIndex();
    if (index < 0) return { ok: false, reason: 'no-slot' };
    const [placed] = waitingItems.splice(waitingIndex, 1);
    grill[index] = {
      ...emptySlot(),
      status: FACE.FRONT,
      id: placed.id,
      menuId: placed.menuId,
      seasoning: placed.seasoning,
      tarePrepared: placed.tarePrepared === true,
      tareCoverage: placed.tareCoverage ?? (placed.tarePrepared ? 1 : 0),
      orientationFaceDown: FACE.FRONT,
      contactFace: FACE.FRONT,
      lastUpdatedAt: now,
    };
    return menuId == null
      ? { ok: true, slot: index }
      : { ok: true, slot: index, id: placed.id, menuId: placed.menuId, seasoning };
  }

  function setSlotHeat(index, heat, now) {
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    const slot = grill[index];
    if (heat !== 'warm' && !Object.hasOwn(HEAT_RATE, heat)) return { ok: false, reason: 'invalid-heat' };
    syncSlot(slot, now);
    if (!slot?.contactFace) return { ok: false, reason: 'not-cooking' };
    if (heat === 'warm' && slot.warmRemainingMs <= 0) return { ok: false, reason: 'warm-used' };
    slot.warming = heat === 'warm';
    if (!slot.warming) slot.heat = heat;
    return { ok: true, heat, warmRemainingMs: slot.warmRemainingMs };
  }

  function currentElapsedSec(slot) {
    return slot.contactFace ? (slot.crispSec ?? slot.elapsedSec[slot.contactFace]) : 0;
  }

  function currentThresholds(slot) {
    return slot.crispSec != null ? CRISP_THRESHOLDS : thresholdsFor(slot.menuId);
  }

  // 세세리는 앞·뒤를 두 번씩 굽는다. 이전 왕복의 과다·탐은 다음 왕복으로 지울 수 없다.
  function faceResult(slot, face) {
    const worst = Math.max(slot.firstPass?.[face] ?? 0, slot.elapsedSec[face]);
    const result = classifyFor(slot.menuId, worst);
    if (face !== slot.contactFace || slot.crispSec == null || result === DONENESS.BURNT) return result;
    const crisp = classifyDoneness(slot.crispSec, CRISP_THRESHOLDS);
    return crisp === DONENESS.BURNT || crisp === DONENESS.OVER ? crisp : result;
  }

  function nextActionFor(slot, now) {
    if (!slot || slot.status === 'empty') return COOK_SLOT_NEXT_ACTION.NONE;
    if (
      slot.flip
      || now < slot.inputLockedUntil
      || !slot.contactFace
    ) {
      return COOK_SLOT_NEXT_ACTION.WAIT;
    }
    if (slot.crispSec != null) {
      return slot.crispSec < CRISP_THRESHOLDS.perfect ? COOK_SLOT_NEXT_ACTION.WAIT : COOK_SLOT_NEXT_ACTION.RETRIEVE;
    }
    if (slot.menuId === 'seseri') {
      if (currentElapsedSec(slot) < thresholdsFor(slot.menuId).perfect) return COOK_SLOT_NEXT_ACTION.WAIT;
      return slot.firstPass && slot.contactFace === FACE.BACK ? COOK_SLOT_NEXT_ACTION.RETRIEVE : COOK_SLOT_NEXT_ACTION.FLIP;
    }
    if (Math.min(slot.elapsedSec.front, slot.elapsedSec.back) < thresholdsFor(slot.menuId).perfect) {
      return COOK_SLOT_NEXT_ACTION.FLIP;
    }
    return slot.menuId === 'bonjiri' ? COOK_SLOT_NEXT_ACTION.DRAIN : COOK_SLOT_NEXT_ACTION.RETRIEVE;
  }

  function slotDoneness(index, now) {
    const slot = grill[index];
    if (!slot) return null;
    syncSlot(slot, now);
    if (!slot.contactFace) return null;
    return classifyDoneness(currentElapsedSec(slot), currentThresholds(slot));
  }

  function beginFlip(index, now) {
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    const slot = grill[index];
    if (!slot) return { ok: false, reason: 'invalid-slot' };
    syncSlot(slot, now);
    if (!slot.contactFace) return { ok: false, reason: slot.flip ? 'flipping' : 'not-cooking' };
    if (now < slot.inputLockedUntil) return { ok: false, reason: 'input-locked' };
    const fromFace = slot.contactFace;
    if (slot.crispSec != null) return { ok: false, reason: 'crisping' };
    if (slot.menuId === 'seseri') {
      if (nextActionFor(slot, now) !== COOK_SLOT_NEXT_ACTION.FLIP) return { ok: false, reason: 'not-ready' };
      if (fromFace === FACE.BACK) {
        slot.firstPass = slot.elapsedSec;
        slot.elapsedSec = { front: 0, back: 0 };
        slot.faceReadyAtMs = { front: null, back: null };
      }
    }
    slot.contactFace = null;
    slot.status = 'flipping';
    slot.flip = {
      fromFace,
      targetFace: otherFace(slot.orientationFaceDown),
      completeAt: now + FLIP_AIRBORNE_MS,
    };
    slot.inputLockedUntil = now + INPUT_LOCK_MS;
    slot.lastUpdatedAt = now;
    return {
      ok: true,
      flipping: true,
      fromFace,
      targetFace: slot.flip.targetFace,
      completeAt: slot.flip.completeAt,
    };
  }

  function completeFlip(index, now) {
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    const slot = grill[index];
    if (!slot?.flip) return { ok: false, reason: 'not-flipping' };
    if (now < slot.flip.completeAt) {
      syncSlot(slot, now);
      return { ok: false, reason: 'flip-not-complete', remainingMs: slot.flip.completeAt - now };
    }
    syncSlot(slot, now);
    return {
      ok: true,
      flipped: true,
      orientationFaceDown: slot.orientationFaceDown,
      contactFace: slot.contactFace,
    };
  }

  // 한 면이라도 under이면 현재 접촉면과 무관하게 반대 면으로 뒤집는다. 두 면이 모두
  // under를 벗어난 뒤에만 최종 누적 시간을 다시 분류해 회수 품질을 계산한다.
  function clickSlot(index, now) {
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    const slot = grill[index];
    if (!slot) return { ok: false, reason: 'invalid-slot' };
    syncSlot(slot, now);
    const nextAction = nextActionFor(slot, now);
    if (nextAction === COOK_SLOT_NEXT_ACTION.NONE) {
      return { ok: false, reason: 'not-cooking' };
    }
    if (nextAction === COOK_SLOT_NEXT_ACTION.WAIT) {
      if (slot.flip) return { ok: false, reason: 'flipping' };
      if (now < slot.inputLockedUntil) return { ok: false, reason: 'input-locked' };
      return { ok: false, reason: slot.contactFace ? 'not-ready' : 'not-cooking' };
    }

    if (nextAction === COOK_SLOT_NEXT_ACTION.DRAIN) {
      slot.warming = false;
      slot.crispSec = 0;
      return { ok: true, drained: true };
    }
    if (nextAction === COOK_SLOT_NEXT_ACTION.FLIP) {
      const result = beginFlip(index, now);
      return { ...result, flipped: result.ok };
    }
    const menuId = slot.menuId ?? defaultMenuId;
    const { id, seasoning, tarePrepared } = slot;
    const frontResult = faceResult(slot, FACE.FRONT);
    const backResult = faceResult(slot, FACE.BACK);
    const quality = {
      ...qualityFor(frontResult, backResult),
      frontResult,
      backResult,
    };
    grill[index] = emptySlot();
    const product = { id, menuId, seasoning, tarePrepared, quality };
    if (!quality.servable) {
      return { ...product, ok: false, retrieved: false, discarded: true, reason: 'fully-burnt' };
    }
    const finish = finishByMenu[menuId];
    if (finish && menuId !== 'tebasaki_garlic') {
      pendingFinishes.push({ ...product, finish });
      return { ok: true, needsFinish: true, id, menuId, finish };
    }
    if (finish) product.finish = finish;
    return { ...product, ok: true, retrieved: true };
  }

  function finishProduct(id) {
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    const index = pendingFinishes.findIndex(item => item.id === id);
    if (index === -1) return { ok: false, reason: 'not-pending' };
    const [product] = pendingFinishes.splice(index, 1);
    return { ...product, ok: true, retrieved: true };
  }

  function removeFromGrill(index, now) {
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    const slot = grill[index];
    if (!slot) return { ok: false, reason: 'invalid-slot' };
    syncSlot(slot, now);
    if (!slot.contactFace || slot.flip) return { ok: false, reason: 'not-removable' };
    slot.contactFace = null;
    slot.status = 'off-grill';
    slot.lastUpdatedAt = now;
    return { ok: true, orientationFaceDown: slot.orientationFaceDown };
  }

  function reinsertToGrill(index, now) {
    if (pausedAtMs !== null) return { ok: false, reason: 'paused' };
    const slot = grill[index];
    if (!slot || slot.status !== 'off-grill') return { ok: false, reason: 'not-off-grill' };
    slot.contactFace = slot.orientationFaceDown;
    slot.status = slot.orientationFaceDown;
    slot.lastUpdatedAt = now;
    return { ok: true, contactFace: slot.contactFace };
  }

  // 양면 완전 탄 제작물만 자동 폐기한다. 한 면 탄은 Fail로 제공할 수 있다.
  function tickBurn(now) {
    if (pausedAtMs !== null) return [];
    const discarded = [];
    grill.forEach((slot, index) => {
      syncSlot(slot, now);
      if (
        faceResult(slot, FACE.FRONT) === DONENESS.BURNT
        && faceResult(slot, FACE.BACK) === DONENESS.BURNT
      ) {
        grill[index] = emptySlot();
        discarded.push(index);
      }
    });
    return discarded;
  }

  function setSlots(count) {
    const target = Math.max(1, count);
    if (target > grill.length) {
      while (grill.length < target) grill.push(emptySlot());
    } else if (target < grill.length) {
      const removable = grill.slice(target);
      if (removable.some((slot) => slot.status !== 'empty')) return { ok: false, reason: 'occupied-slot' };
      grill = grill.slice(0, target);
    }
    return { ok: true, slots: grill.length };
  }

  function slotViews(now) {
    now = effectiveNow(now);
    return grill.map((slot, index) => {
      syncSlot(slot, now);
      const faceElapsedSec = currentElapsedSec(slot);
      const settledRotationRad = slot.orientationFaceDown === FACE.BACK ? Math.PI : 0;
      const flipProgress = slot.flip
        ? Math.max(0, Math.min(1, 1 - (slot.flip.completeAt - now) / FLIP_AIRBORNE_MS))
        : null;
      const visualRotationRad = slot.flip
        ? (slot.flip.fromFace === FACE.BACK ? Math.PI : 0)
          + ((slot.flip.targetFace === FACE.BACK ? Math.PI : 0)
            - (slot.flip.fromFace === FACE.BACK ? Math.PI : 0)) * flipProgress
        : settledRotationRad;
      const nextAction = nextActionFor(slot, now);
      const actionReadyAtMs = nextAction === COOK_SLOT_NEXT_ACTION.RETRIEVE
        ? Math.max(slot.faceReadyAtMs?.front ?? now, slot.faceReadyAtMs?.back ?? now)
        : slot.faceReadyAtMs?.[slot.contactFace] ?? Number.POSITIVE_INFINITY;
      return {
        index,
        status: slot.status,
        menuId: slot.menuId,
        id: slot.id,
        seasoning: slot.seasoning,
        tarePrepared: slot.tarePrepared === true,
        tareCoverage: slot.tareCoverage ?? 0,
        ...heatView(slot, faceElapsedSec, currentThresholds(slot)),
        firstPass: slot.firstPass ? {
          front: classifyFor(slot.menuId, slot.firstPass.front),
          back: classifyFor(slot.menuId, slot.firstPass.back),
        } : null,
        doneness: slot.contactFace ? classifyDoneness(faceElapsedSec, currentThresholds(slot)) : null,
        frontDoneness: classifyFor(slot.menuId, slot.elapsedSec.front),
        backDoneness: classifyFor(slot.menuId, slot.elapsedSec.back),
        faceElapsedSec,
        frontElapsedSec: slot.elapsedSec.front,
        backElapsedSec: slot.elapsedSec.back,
        orientationFaceDown: slot.orientationFaceDown,
        contactFace: slot.contactFace,
        flipping: !!slot.flip,
        flipProgress,
        visualRotationRad,
        cooking: slot.contactFace !== null,
        inputLocked: now < slot.inputLockedUntil,
        nextAction,
        actionReadyAtMs,
      };
    });
  }

  function snapshot(now) {
    now = effectiveNow(now);
    grill.forEach((slot) => syncSlot(slot, now));
    return structuredClone({
      stateVersion: 1,
      assembly,
      assembledCount,
      transferredCount,
      waiting: waitingItems.length,
      waitingItems,
      learnedMenuIds: [...learnedMenuIds],
      productSequence,
      prepTrays: prep,
      pendingFinishes,
      grill,
    });
  }

  function validSavedGrill(slot) {
    if (!validGrillSlot(slot, thresholdsFor(slot?.menuId))) return false;
    // 특선에는 조립 도포 이전의 저장이 없다. 과거의 기본 꼬치에 한해서만 아래에서 양념을 이행한다.
    if (!slot.menuId || (Object.hasOwn(EARLY_CAMPAIGN_RECIPES, slot.menuId) && !specialFor(slot.menuId))) return true;
    return available(slot.menuId, slot.seasoning)
      && (slot.seasoning === 'salt' || (slot.seasoning === 'tare' && slot.tarePrepared === true
        && Number.isFinite(slot.tareCoverage) && slot.tareCoverage >= ASSEMBLY_TARE_MIN_COVERAGE && slot.tareCoverage <= 1));
  }

  function validFinishes(saved) {
    if (saved.pendingFinishes !== undefined && !Array.isArray(saved.pendingFinishes)) return false;
    const activeIds = [...saved.grill, ...(Array.isArray(saved.waitingItems) ? saved.waitingItems : [])]
      .map(item => item?.id).filter(Boolean);
    const ids = new Set(activeIds);
    if (ids.size !== activeIds.length) return false;
    return (saved.pendingFinishes ?? []).every(item => {
      if (!item || typeof item.id !== 'string' || !/^COOK-[1-9]\d*$/.test(item.id)
        || !Number.isSafeInteger(saved.productSequence) || Number(item.id.slice(5)) > saved.productSequence || ids.has(item.id)
        || !available(item.menuId, item.seasoning) || !['salt', 'tare'].includes(item.seasoning)
        || !item.finish || item.finish !== finishByMenu[item.menuId] || item.menuId === 'tebasaki_garlic') return false;
      ids.add(item.id);
      const { frontResult, backResult, grade } = item.quality ?? {};
      const done = [DONENESS.PERFECT, DONENESS.OVER, DONENESS.BURNT];
      const expected = qualityFor(frontResult, backResult);
      return done.includes(frontResult) && done.includes(backResult) && expected.servable
        && expected.grade === grade && item.quality.good === expected.good && item.quality.servable === true
        && item.tarePrepared === (item.seasoning === 'tare');
    });
  }

  function restore(saved, now) {
    if (
      saved?.stateVersion !== 1
      || !Array.isArray(saved.grill)
      || !saved.grill.every(validSavedGrill)
      || !validFinishes(saved)
      || !Number.isInteger(saved.waiting)
      || !Number.isInteger(saved.assembly?.index)
    ) {
      return { ok: false, reason: 'invalid-snapshot' };
    }
    // 누락값만 기본 메뉴로 채운다. 아직 잠긴 조리품을 다른 꼬치로 바꾸지 않는다.
    const savedMenuId = saved.assembly.menuId ?? defaultMenuId;
    const length = recipeBook[savedMenuId]?.length;
    assembly = available(savedMenuId, saved.assembly.seasoning)
      && saved.assembly.index >= 0 && saved.assembly.index <= length
      && (saved.assembly.complete === true) === (saved.assembly.index === length)
      ? { ...structuredClone(saved.assembly), menuId: savedMenuId }
      : emptyAssembly();
    assembly.complete = assembly.complete === true;
    assembly.seasoning = normalizedSeasoning(assembly.seasoning, 'none');
    const legacyTareBrushCount = Number.isInteger(assembly.tareBrushCount)
      ? assembly.tareBrushCount
      : 0;
    const coating = assembly.complete && assembly.seasoning === 'tare';
    const legacyDone = legacyTareBrushCount >= LEGACY_ASSEMBLY_TARE_COATS;
    const savedZones = Array.isArray(assembly.tareZones) && !legacyDone
      ? [...new Set(assembly.tareZones.filter(validZone))]
      : tareZones(legacyDone ? 1 : (assembly.tareCoverage ?? (assembly.tarePrepared ? 1 : 0)));
    assembly.tareZones = coating ? savedZones : [];
    assembly.tareCoverage = assembly.tareZones.length / ASSEMBLY_TARE_ZONE_COUNT;
    assembly.tarePrepared = assembly.tareCoverage >= ASSEMBLY_TARE_MIN_COVERAGE;
    delete assembly.tareBrushCount;
    // 개점 때의 계획으로 다시 채우지 않는다. 손질 기능 이전의 영업 저장은 0판이다.
    prep = restorePrepTrays(dayId, saved.prepTrays, assembly, recipeBook, tareAvailable, extraPrep);
    if (saved.prepTrays?.active && !prep.active) assembly = emptyAssembly();
    transferredCount = Number.isInteger(saved.transferredCount) ? saved.transferredCount : saved.waiting;
    assembledCount = Number.isInteger(saved.assembledCount)
      ? saved.assembledCount
      : transferredCount + (assembly.complete ? 1 : 0);
    productSequence = Number.isInteger(saved.productSequence) ? saved.productSequence : 0;
    function validWaitingItem(item) {
      if (typeof item === 'string') return !specialFor(item) && available(item, 'salt');
      if (!available(item?.menuId, item?.seasoning ?? 'salt')) return false;
      if (!specialFor(item.menuId)) return true;
      return item.seasoning === 'salt' || (item.seasoning === 'tare' && item.tarePrepared === true
        && Number.isFinite(item.tareCoverage) && item.tareCoverage >= ASSEMBLY_TARE_MIN_COVERAGE && item.tareCoverage <= 1);
    }
    waitingItems = Array.isArray(saved.waitingItems)
      ? saved.waitingItems.filter(validWaitingItem).map((item) => {
        if (typeof item === 'string') return makeProduct(item, 'salt');
        const seasoning = normalizedSeasoning(item?.seasoning);
        // 구형 대기 재고에서 tare가 명시됐다면 당시 조립 도포를 통과한 제품이다.
        return makeProduct(item.menuId, seasoning, item.id, seasoning === 'tare', item.tareCoverage);
      })
      : Array.from({ length: saved.waiting }, () => makeProduct(defaultMenuId));
    if (waitingItems.length > saved.waiting) waitingItems = waitingItems.slice(0, saved.waiting);
    learnedMenuIds.clear();
    for (const menuId of [...priorMenus, ...(saved.learnedMenuIds ?? [])]) {
      if (available(menuId)) learnedMenuIds.add(menuId);
    }
    pendingFinishes = structuredClone(saved.pendingFinishes ?? []);
    grill = saved.grill.map((slot) => available(slot.menuId ?? defaultMenuId, slot.seasoning)
      ? { ...freshHeat(), ...structuredClone(slot) } : emptySlot());
    pausedAtMs = null;
    for (const slot of grill) {
      slot.menuId = slot.status === 'empty' ? null : (recipeBook[slot.menuId] ? slot.menuId : defaultMenuId);
      slot.id = slot.status === 'empty' ? null : (slot.id ?? `COOK-${++productSequence}`);
      slot.seasoning = slot.seasoning === 'tare' ? 'tare' : 'salt';
      // 이전 버전에서 이미 그릴에 올라간 타래 꼬치는 진행 불능에 빠지지 않도록
      // 조립 도포가 끝난 상태로 승격한다. 새 흐름에서는 미도포 타래가 그릴에 올 수 없다.
      slot.tarePrepared = slot.seasoning === 'tare';
      slot.tareCoverage = slot.tarePrepared ? 1 : 0;
      slot.faceReadyAtMs ??= { front: null, back: null };
      // 구형 D1 저장은 첫 두 꼬치를 staged로 보관했다. 독립 조리 규칙에서는
      // 이어하기 직후 그 꼬치도 앞면 접촉 상태로 전환해 멈춘 제작물을 남기지 않는다.
      if (slot.status === 'staged') {
        slot.status = FACE.FRONT;
        slot.orientationFaceDown = FACE.FRONT;
        slot.contactFace = FACE.FRONT;
      }
      // 저장 이후 실제 경과 시간은 영업 조리에 적용하지 않는다.
      const savedAt = slot.lastUpdatedAt;
      slot.lastUpdatedAt = slot.status === 'empty' ? null : now;
      if (slot.flip) {
        const remaining = Math.max(0, Math.min(FLIP_AIRBORNE_MS, slot.flip.completeAt - savedAt));
        slot.flip.completeAt = now + remaining;
        slot.inputLockedUntil = slot.flip.completeAt;
        slot.contactFace = null;
        slot.status = 'flipping';
      } else {
        // inputLockedUntil은 performance.now() 기준 절대값이다. 새 문서에서 이어하기를 하면
        // 시간 원점이 다시 0부터 시작하므로 저장된 값을 유지할 경우 이미 끝난 0.3초 잠금이
        // 이전 페이지의 전체 실행 시간만큼 되살아난다. 뒤집기 중이 아니면 잠금은 만료 상태다.
        slot.inputLockedUntil = 0;
      }
    }
    return { ok: true };
  }

  function pause(now) {
    if (pausedAtMs !== null) return false;
    grill.forEach((slot) => syncSlot(slot, now));
    pausedAtMs = now;
    return true;
  }

  function resume(now) {
    if (pausedAtMs === null) return false;
    const pausedDurationMs = Math.max(0, now - pausedAtMs);
    for (const slot of grill) {
      if (slot.status === 'empty') continue;
      if (slot.flip?.completeAt > pausedAtMs) slot.flip.completeAt += pausedDurationMs;
      if (slot.inputLockedUntil > pausedAtMs) slot.inputLockedUntil += pausedDurationMs;
      for (const face of [FACE.FRONT, FACE.BACK]) {
        if (slot.faceReadyAtMs?.[face] > pausedAtMs) {
          slot.faceReadyAtMs[face] += pausedDurationMs;
        }
      }
      slot.lastUpdatedAt = now;
    }
    pausedAtMs = null;
    return true;
  }

  return {
    clickIngredient,
    canSelectRecipe,
    removeIngredient,
    prepState: () => structuredClone(prep),
    prepOptions,
    savePrepChange,
    usePrepTray,
    cancelPrepTray,
    selectRecipe,
    selectAssemblySeasoning,
    selectedMenuId: () => assembly.menuId,
    selectedSeasoning: () => assembly.seasoning ?? 'none',
    learnedMenuIds: () => new Set(learnedMenuIds),
    currentRecipe: () => [...recipeBook[assembly.menuId]],
    recipeIds: () => Object.keys(recipeBook),
    assemblyIndex,
    assemblyComplete,
    brushAssemblyTare,
    transferAssembly,
    assemblyProgress: () => ({
      prepTrayId: prep.active?.id ?? null,
      tareZones: [...assembly.tareZones],
      index: assembly.index,
      complete: assembly.complete,
      menuId: assembly.menuId,
      seasoning: assembly.seasoning ?? 'none',
      tarePrepared: assembly.tarePrepared === true,
      tareCoverage: assembly.tareCoverage ?? 0,
      assembledCount,
      transferredCount,
    }),
    waitingCount,
    waitingItems: () => waitingItems.map((item) => item.menuId),
    waitingProducts: () => structuredClone(waitingItems),
    placeToGrill,
    setSlotHeat,
    pendingFinishes: () => structuredClone(pendingFinishes),
    clearPendingFinishes: () => { pendingFinishes = []; },
    finishProduct,
    clickSlot,
    beginFlip,
    completeFlip,
    removeFromGrill,
    reinsertToGrill,
    slotDoneness,
    tickBurn,
    setSlots,
    menuThresholds: menuId => ({ ...thresholdsFor(menuId) }),
    setMenuThresholds(menuId, thresholds) {
      if (!recipeBook[menuId] || !thresholds) return false;
      menuThresholds[menuId] = { ...COOK_THRESHOLDS_SEC, ...thresholds };
      return true;
    },
    slotViews,
    snapshot,
    restore,
    pause,
    resume,
    isPaused: () => pausedAtMs !== null,
    slotCount: () => grill.length,
    debugElapse(sec) {
      for (const slot of grill) {
        if (slot.lastUpdatedAt == null) continue;
        slot.lastUpdatedAt -= sec * 1000;
        // 테스트 훅은 "현재 공정을 sec만큼 진행"하는 의미다. 공중 회전 중 호출되면
        // 회전 0.3초도 함께 경과시키고, 남은 양을 새 접촉면 조리 시간으로 적용한다.
        if (slot.flip) slot.flip.completeAt -= sec * 1000 + FLIP_AIRBORNE_MS;
        if (slot.inputLockedUntil) slot.inputLockedUntil -= sec * 1000;
      }
    },
    debugFillAssembly(menuId = assembly.menuId, seasoning = 'salt') {
      if (prep.active || !available(menuId, seasoning)) return false;
      learnedMenuIds.add(menuId);
      const resolvedSeasoning = normalizedSeasoning(seasoning);
      waitingItems.push(makeProduct(menuId, resolvedSeasoning, null, resolvedSeasoning === 'tare'));
      assembly = emptyAssembly(menuId);
      return true;
    },
    reset() {
      prep = createPrepTrays(dayId, null, recipeBook);
      assembly = emptyAssembly();
      assembledCount = 0;
      transferredCount = 0;
      waitingItems = [];
      pendingFinishes = [];
      learnedMenuIds.clear();
      for (const id of priorMenus) learnedMenuIds.add(id);
      grill = grill.map(() => emptySlot());
    },
  };
}

export function createD1CookStations(options = {}) {
  return createCookStations({
    ...options,
    slots: options.slots ?? 2,
    recipes: options.recipes ?? EARLY_CAMPAIGN_RECIPES,
    defaultMenuId: options.defaultMenuId ?? 'negima',
    explicitAssemblyTransfer: true,
  });
}
