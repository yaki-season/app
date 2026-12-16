// D1 전체 영업 프로덕션 진입점. D1BusinessDayRuntime의 상태를 D1BusinessDayUiPort로만 소비해
// S0 종료→4주문 영업→마감 drain→숯불→정산 5단계→단일 저장 commit→D2 전환을 연결한다.
// 조리 모델은 영업 도메인과 독립이며 이 파일이 완성품·위험 공정 intent만 번역한다.

import * as THREE from 'three';
import { waitForPresentation } from './presentation/imageReadiness.js';
import { finishPageEntry, failPageEntry } from './presentation/pageEntry.js';
import { loadPresentationSettings } from './presentation/settings.js';
import { businessDayUnlocks } from './content/businessDay.js';
import { relationshipButton } from './render/relationshipBook.js';
import { loadBusinessDay } from './application/ports/businessDayDefinition.js';
import { EARLY_CAMPAIGN_RECIPES, INGREDIENT } from './config/recipe.js';
import { GLAZE, createSpecialSkewers, addSpecialCard } from './render/specialSkewers.js';
import { pixelSkewers, specialFor, specialImage, specialFlavor } from './config/specials.js';
import { ingredientName, MENU_LABEL } from './config/skewerCatalog.js';
import { pixelBins, binImage } from './config/ingredientBins.js';
import { createAssemblyBins } from './render/assemblyTrayGeometry.js';
import './render/ingredientTrays.css';
import { createProductionRenderer } from './render/productionRenderer.js';
import { createStationDirector } from './render/stationDirector.js';
import { createD1RawNegimaCompositor } from './render/d1RawNegimaCompositor.js';
import {
  D2_MOMO_RUNTIME_URLS,
  loadD2MomoSpriteRuntime,
} from './render/d2MomoSpriteRuntime.js';
import {
  D5_KAWA_RUNTIME_URLS,
  loadD5KawaSpriteRuntime,
} from './render/d5KawaSpriteRuntime.js';
import {
  ASSEMBLY_TARE_ZONE_COUNT,
  COOK_SLOT_NEXT_ACTION,
  createD1CookStations,
} from './render/cookStations.js';
import { createDrinkPour, drinkVisualFill, DRINK } from './render/drinkStation.js';
import { drinkLeverZoneForDelta } from './render/drinkLeverDrag.js';
import { createBeerLiquidMaterial } from './render/beerLiquidMaterial.js';
import { createBeerCoreVfxMaterial } from './render/beerCoreVfxMaterial.js';
import { elapsedSecToUniform } from './render/grillRenderer.js';
import { createGrillSmokeVfx } from './render/grillSmokeVfx.js';
import { createGrillEmbers } from './render/grillEmbers.js';
import { GRILL_FACE_COPY, grillCraftCopy, applyGrillFlipPose } from './render/grillCraft.js';
import { urgentGrillSlot } from './render/grillHeat.js';
import { createGrillControls, createGrillFinishPanel } from './render/grillControls.js';
import { grillNavStatus } from './render/grillNav.js';
import { createPreparedDock } from './render/preparedDock.js';
import { createStationTickets } from './render/stationTickets.js';
import { qualityLabel } from './render/qualityLabel.js';
import { D4_MENU_ART_URLS } from './assets/d4MenuArt.js';
import { createInstantServiceStation } from './application/stations/instantServiceStation.js';
import { HIGHBALL_DEFAULT_CONFIG, createHighballStation } from './application/stations/highballStation.js';
import { gameAudio, installGameAudio, setBgm, sfx, sfxOff, sfxOnce, loopOn, loopOff, loopRate } from './audio/gameAudio.js';
import { crowdAmbienceId, interiorAmbienceId } from './audio/audioCatalog.js';
import { createCustomerAdapter, requestLabel, visualSeatIds } from './render/customerAdapter.js';
import { seatHasServedMenu, showWaitRecovery, waitRecoveryLabel } from './render/seatServing.js';
import { savedTsukiokaRequest } from './domain/businessDay/tsukiokaRequest.js';
import { tsukiokaReflection } from './scenario/guestStories.js';
import { stageResult } from './render/stageResult.js';
import { createShopClosing } from './render/shopClosing.js';
import { dayOrdinalDay } from './content/dayOrdinal.js';
import { createAssemblyControls } from './render/assemblyControls.js';
import { createSkewerPicker } from './render/skewerPicker.js';
import { createPrepTrayControl } from './render/prepTrayControl.js';
import { recipeBookEntries, shouldShowAssemblyTutorial } from './render/recipeBook.js';
import {
  d1OfficeActorOffsetX,
  d1OfficeCustomerVariant,
  isD1OfficeBeerFrame,
  resolveD1OfficeCustomerFrame,
} from './render/d1OfficeCustomerArt.js';
import {
  isD1SoloBeerFrame,
  resolveD1SoloCustomerFrame,
} from './render/d1SoloCustomerArt.js';
import {
  HIGHBALL_DAY_BEER_KEYS,
  HIGHBALL_DAY_BEER_SHIFT_X,
  SCREENS,
  SCREEN_IDS,
  SCREEN_BY_ID,
  INITIAL_SCREEN,
  SCREEN_TRANSITION_MS,
  OBJECTS,
  SEAT_IDS,
  GRILL_SLOT_KEYS,
  computeGrillSlots,
  COOKING_ART,
  DRINK_ART_STATE,
} from './config/screenLayout.js';
import {
  D1_GRILL_FOOD_FOOTPRINT,
  D1_GRILL_FINISHED_TRAY,
  publicGrillLayout,
  grillStatusLayout,
} from './config/d1GrillLayout.js';
import {
  D1_ASSEMBLY_BUILD_SLOT,
  D1_ASSEMBLY_TRAY_SLOTS,
} from './config/d1AssemblyLayout.js';
import { FIRST_ORDER_RUNTIME_STORAGE_KEY, clearFirstOrderRuntime } from './d1/firstOrderRuntimeStorage.js';
import {
  loadD1RuntimeAssets,
  reportD1RawNegimaExactLoadReadiness,
  resolveD1ReceivedEatingFrame,
} from './assets/runtimeAssetResolver.js';
import {
  D1_UI_INTENT,
  canServeD1MenuToSeat,
} from './application/businessDay/d1BusinessDayUiPort.js';
import {
  createD1BusinessDayBrowserSession,
} from './application/businessDay/d1BusinessDayBrowserSession.js';
import { S0D3CampaignBridge } from './scenario/s0-d3-campaign.js';
import { STORY_CUSTOMER_ID } from './domain/businessDay/guestMemory.js';
import { showNightIncident } from './render/nightIncident.js';
import { streetReport } from './domain/businessDay/streetSeasons.js';
import { extraPrep } from './domain/businessDay/nightIncidents.js';
import { createGuestStoryUi } from './render/guestStoryUi.js';
import { seasoningMatches } from './domain/businessDay/d1BusinessDay.js';
import { customerPortrait, loadGuestPortraits } from './render/guestPortraits.js';
import { indexApprovedRuntimeAssets } from './assets/runtimeAssetResolver.js';
import { openingVersion, validateOpening } from './domain/businessDay/evening.js';
import { storyGuestForCustomer } from './domain/businessDay/storyGuests.js';
import { createStoryGuestArt } from './render/storyGuestArt.js';

// 정적 진입점의 module graph가 평가된 직후부터 동일 객체를 유지한다. manifest fetch와 영업 세션
// 복구가 끝나기 전에도 reload/E2E consumer는 readiness를 안전하게 읽을 수 있고, 준비되지 않은
// 기능 호출은 명시적으로 false를 반환한다. 아래 최종 debug API는 이 객체에 원자적으로 덧붙인다.
const d1GameDebug = window.__d1GameDebug ?? {
  lifecycle: () => 'booting',
  businessReady: () => false,
  texturesReady: () => false,
};
window.__d1GameDebug = d1GameDebug;
let gameplayPresented = false;
const presentationSettings = await loadPresentationSettings();
const reducedPresentationMotion = presentationSettings.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stationRevealMs = reducedPresentationMotion ? 0 : 160;
let stationRevealAnimation = null;

// 오디오는 파일이 없으면 조용히 무음으로 돈다. 결선이 게임 부팅을 막지 않는다.
installGameAudio(window);
// 현재 BGM은 상태별 곡이 따로 없어 한 곡을 계속 흘린다. 상태마다 다시 걸면 같은 파일이
// 매번 처음으로 되감겨 오히려 끊겨 들린다.
setBgm('BGM-SERVICE-QUIET');
loopOn('AMB-SHOP-INTERIOR');

const runtimeParams = new URLSearchParams(window.location.search);
const requestedDayId = runtimeParams.get('day');
const ACTIVE_DAY_ID = ['d2', 'd3', 'd4', 'd5', 'd6'].includes(requestedDayId) ? requestedDayId : 'd1';
let unlocks = businessDayUnlocks(ACTIVE_DAY_ID);
const previousMenuIds = ACTIVE_DAY_ID === 'd1' ? [] : businessDayUnlocks('d' + (Number(ACTIVE_DAY_ID.slice(1)) - 1)).menuIds;
const hasMenu = (menuId) => unlocks.menuIds.includes(menuId);
document.body.dataset.businessDay = ACTIVE_DAY_ID;
// unlockLabels는 정산 5단계에서 "오늘 뭘 얻었나"를 보여주는 용도다. 보상 자체는
// buildBusinessDayCampaignReward가 완료 시점에 계산하므로(그때는 이미 화면이 넘어간다)
// 읽을거리로 쓸 이름만 여기 둔다.
const DAY_META = Object.freeze({
  d1: { label: 'D1', nextLabel: 'D2', nextNodeLabel: '둘째 날 이야기', unlockLabels: ['모모 레시피'] },
  d2: { label: 'D2', nextLabel: 'D3', nextNodeLabel: '셋째 날 이야기', unlockLabels: [] },
  d3: { label: 'D3', nextLabel: 'D4', nextNodeLabel: '넷째 날 이야기', unlockLabels: ['양배추 사라다', '하이볼'] },
  d4: { label: 'D4', nextLabel: 'D5', nextNodeLabel: '다섯째 날 영업', unlockLabels: ['토리카와 레시피'] },
  d5: { label: 'D5', nextLabel: 'D6', nextNodeLabel: '여섯째 날 준비', unlockLabels: [] },
  d6: { label: 'D6', nextLabel: '후일담', nextNodeLabel: '영업 완료', unlockLabels: [] },
});
const ACTIVE_DAY = DAY_META[ACTIVE_DAY_ID];
document.title = `YAKI SEASON — ${ACTIVE_DAY.label} 영업`;
// 타레 해금 전에는 주문서와 선반에 메뉴명만 쓴다. 제공 기록에는 양념까지 남긴다.
const skewerLabel = (menuId, seasoning = 'none', showSalt = unlocks.tareAvailable) => {
  const base = MENU_LABEL[menuId] ?? '꼬치';
  if (specialFor(menuId)?.base) return base;
  if (seasoning === 'tare') return `타레 ${base}`;
  if (showSalt && seasoning === 'salt') return `소금 ${base}`;
  return base;
};

const el = (id) => document.getElementById(id);
const canvas = el('scene');
const runtimeAssets = await loadD1RuntimeAssets(url => fetch(url, { signal:AbortSignal.timeout(15000) }));
const storyGuestArt = createStoryGuestArt(runtimeAssets);
const servedBeerCounterUrl = runtimeAssets.SERVING_PLATE.companions
  .find(({ role }) => role === 'served-beer')?.url;
document.getElementById('dockShelf')?.style.setProperty(
  '--dock-food-art',
  `url("${runtimeAssets.ORDER_NEGIMA.url}")`,
);
document.getElementById('dockShelf')?.style.setProperty(
  '--dock-drink-art',
  `url("${runtimeAssets.ORDER_DRAFT_BEER.url}")`,
);
document.getElementById('dockShelf')?.style.setProperty(
  '--dock-momo-art',
  `url("${D2_MOMO_RUNTIME_URLS.order}")`,
);
document.getElementById('dockShelf')?.style.setProperty(
  '--dock-kawa-art',
  `url("${D5_KAWA_RUNTIME_URLS.order}")`,
);
document.getElementById('dockShelf')?.style.setProperty(
  '--dock-cabbage-salad-art',
  `url("${D4_MENU_ART_URLS.cabbageSaladPlate}")`,
);
document.getElementById('dockShelf')?.style.setProperty(
  '--dock-highball-art',
  `url("${D4_MENU_ART_URLS.highballPickup}")`,
);
document.body.dataset.assetPlaceholderCount = String(runtimeAssets.readiness.placeholderCount);
document.body.dataset.runtimeAssetsReady = String(runtimeAssets.readiness.ready);
document.body.dataset.runtimeContractValid = String(runtimeAssets.readiness.contractAudit.valid);
const ACTIVE_SCREENS = SCREENS.filter(screen => screen.id !== 'SCR-SVC-INSTANT' || hasMenu('cabbage-salad'));
const ACTIVE_SCREEN_IDS = ACTIVE_SCREENS.map((screen) => screen.id);
const R = createProductionRenderer(canvas, { runtimeAssets });
for (const url of loadGuestPortraits(indexApprovedRuntimeAssets(runtimeAssets.manifest))) R.warmTexture(url);
const seatedTsukioka = customerPortrait('REGULAR_TSUKIOKA');
// 승인된 동작을 첫 전환 전에 읽어 인물의 먹기/마시기 시작 프레임 공백을 없앤다.
for (const asset of [runtimeAssets.COMMUTER_CUSTOMER, runtimeAssets.SOLO_CUSTOMER,
  runtimeAssets.TSUKIOKA_WAITING, runtimeAssets.TSUKIOKA_PARTIAL_BEER, runtimeAssets.TSUKIOKA_RECEIVED_EATING,
  ...storyGuestArt.assets]) {
  R.warmTexture(asset.url);
  for (const companion of asset.companions ?? []) R.warmTexture(companion.url);
}
// 첫 손님이 이미 입장한 복구 상태에서도 튜토리얼 배치가 끼어들지 않도록 먼저 결정한다.
if (ACTIVE_DAY_ID !== 'd1') R.setSeatLayoutMode('sequential-guests');
// 하이볼이 열리는 날에는 맥주 세트를 왼쪽으로 비켜 두 작업대가 겹치지 않게 한다.
if (hasMenu('highball')) {
  R.setObjectOffsetX(HIGHBALL_DAY_BEER_KEYS, HIGHBALL_DAY_BEER_SHIFT_X);
}
R.warmTexture(D4_MENU_ART_URLS.cabbageSaladPlate);
for (const seatId of SEAT_IDS) R.setSeatSaladUrl(seatId, D4_MENU_ART_URLS.cabbageSaladPlate);
const director = createStationDirector({ screens: ACTIVE_SCREEN_IDS, initial: INITIAL_SCREEN, transitionMs: stationRevealMs });

// 새로고침은 진행 중 영업일을 복구한다(PM 001·002 "새로고침 복구" 완료 기준, 공개 S0→D1 인계).
// 깨끗한 시작이 필요하면 ?reset=1로 명시한다.
const resetFirstOrderRuntime = runtimeParams.get('reset') === '1';
const developmentStartDay = runtimeParams.get('devUnlock') === '1'
  && ACTIVE_DAY_ID !== 'd1'
  ? ACTIVE_DAY_ID
  : null;
const developmentTestFlow = runtimeParams.get('testFlow');
if (resetFirstOrderRuntime) clearFirstOrderRuntime(window.localStorage);
function readFirstOrderRuntime() {
  try {
    const value = window.localStorage.getItem(FIRST_ORDER_RUNTIME_STORAGE_KEY);
    const parsed = value ? JSON.parse(value) : null;
    if (parsed?.stateVersion !== 1) return null;
    if (parsed.dayId) return parsed.dayId === ACTIVE_DAY_ID ? parsed : null;
    return ACTIVE_DAY_ID === 'd1' ? parsed : null;
  } catch {
    return null;
  }
}
// 같은 날짜라도 다른 준비 계획으로 시작한 조립대와 손님을 섞지 않는다.
const dayReader = new S0D3CampaignBridge({ browserStorage: window.localStorage });
const dayLoaded = await dayReader.loadOrStart();
const dayState = dayLoaded.ok && !resetFirstOrderRuntime && !developmentStartDay ? dayReader.getState() : null;
const serviceNumber = dayState?.campaign.serviceNumber;
const serviceDay = serviceNumber ? 'd' + serviceNumber : ACTIVE_DAY_ID;
const claimed = dayState?.progression?.claimedGrillSlots;
const configuredGrillSlotCount = Number.isInteger(claimed) ? publicGrillLayout(Math.max(2, claimed)).slots.length : 2;
const opening = dayState?.campaign.dayId === ACTIVE_DAY_ID ? dayState.openingPlan : null;
const savedShift = readFirstOrderRuntime();
// 새 회차는 직전 정산의 좌석·쟁반을 다시 꺼내지 않는다.
const snapshot = serviceNumber && savedShift?.business?.phase === 'complete'
  && savedShift.serviceNumber !== serviceNumber ? null : savedShift;
let invalidOpening = opening && !validateOpening(opening, dayState);
const todaySpecial = !invalidOpening && specialFor(opening?.specialId);
// 주문과 완성품은 같은 대각선 아이콘으로 식별한다. 양념과 품질은 각 카드에 따로 쓴다.
const specialIcons = pixelSkewers && todaySpecial
  ? { [todaySpecial.id]: specialImage(todaySpecial.id, undefined, 'icon') } : {};
if (todaySpecial) unlocks = businessDayUnlocks(ACTIVE_DAY_ID, todaySpecial.id);
const samePlan = (snapshot?.planId ?? null) === (opening?.id ?? null);
const restoredFirstOrderRuntime = samePlan && !invalidOpening ? snapshot : null;
if (opening && snapshot && (!samePlan || snapshot.daySeed !== opening.seed
    || (snapshot.specialId ?? null) !== (opening.specialId ?? null)
    || snapshot.customerRandomizationVersion !== opening.version || !snapshot.cook?.prepTrays)) invalidOpening = true;
if (ACTIVE_DAY_ID === 'd1' && restoredFirstOrderRuntime?.business) {
  const savedLayout = restoredFirstOrderRuntime.customerSeatLayout;
  const regularStillSeated = restoredFirstOrderRuntime.business.seats?.some(seat => seat.customerId === 'REGULAR_TSUKIOKA');
  const layout = ['tsukioka', 'centered-guests'].includes(savedLayout) ? savedLayout
    : !regularStillSeated && restoredFirstOrderRuntime.business.customers?.REGULAR_TSUKIOKA ? 'centered-guests' : 'tsukioka';
  R.setSeatLayoutMode(layout);
}
// 그날 손님 구성을 뽑는 씨앗. 영업 중 새로고침해도 같은 손님이 앉아 있어야 하므로 한 번 뽑으면
// 그날 저장에 남긴다. D1은 튜토리얼이라 정의에 적힌 순서를 그대로 쓴다.
const daySeed = ACTIVE_DAY_ID === 'd1'
  ? null
  : (restoredFirstOrderRuntime?.daySeed ?? opening?.seed ?? Math.floor(Math.random() * 0xffffffff) + 1);
// Old in-progress days must restore with their original identity/order algorithm.
const customerRandomizationVersion = restoredFirstOrderRuntime
  ? (restoredFirstOrderRuntime.customerRandomizationVersion ?? 1) : opening?.version ?? openingVersion(ACTIVE_DAY_ID, dayState);
const activeGrillLayout = publicGrillLayout(configuredGrillSlotCount);
// 손질판만 쓴 메뉴는 조립을 익힌 것으로 세지 않는다. 배운 날 장부에 한 번만 남긴다.
const knownSkewers = new Set((dayState?.economy?.settlements ?? [])
  .flatMap(entry => entry.summary?.learnedSkewers ?? []));
const cook = createD1CookStations({
  knownSkewers,
  dayId: ACTIVE_DAY_ID,
  prepTrays: opening?.trays,
  thresholdsByMenu: todaySpecial ? { [todaySpecial.id]: todaySpecial.thresholds } : {},
  finishByMenu: todaySpecial?.finish ? { [todaySpecial.id]: todaySpecial.finish } : {},
  extraPrep: extraPrep(dayState),
  slots: configuredGrillSlotCount,
  recipes: Object.fromEntries(unlocks.skewerMenuIds.map(id => [id, EARLY_CAMPAIGN_RECIPES[id]])),
  tareAvailable: unlocks.tareAvailable,
});
if (restoredFirstOrderRuntime?.cook) {
  const restored = cook.restore(restoredFirstOrderRuntime.cook, performance.now());
  if (!restored.ok || (opening && unlocks.skewerMenuIds.some(id =>
    (cook.prepState().initial[id] ?? 0) !== (opening.trays[id] ?? 0)))) invalidOpening = true;
  cook.setSlots(configuredGrillSlotCount);
}
// 새로고침한 꼬치도 이미지 로딩 시간만큼 더 익지 않는다.
cook.pause(performance.now());
const SLOT_KEYS = GRILL_SLOT_KEYS.slice(0, cook.slotCount());
R.setGrillSlots(activeGrillLayout);
const specialArt = createSpecialSkewers(R, todaySpecial, SLOT_KEYS);
const baseBins = pixelBins ? createAssemblyBins(R, [
  [OBJECTS.binTorikawa.bin, binImage(hasMenu('kawa') ? 'skin' : 'sticks')],
  [OBJECTS.binChicken.bin, binImage('chicken')],
  [OBJECTS.binLeek.bin, binImage('leek')],
]) : null;
document.body.dataset.grillSlotCount = String(configuredGrillSlotCount);
const grillSmoke = createGrillSmokeVfx({
  scene: R.scene,
  slotMeshes: SLOT_KEYS.map((key) => R.objectMesh[key]),
});
let glassPlaced = restoredFirstOrderRuntime?.glassPlaced === true;
const grillReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const grillEmbers = createGrillEmbers({ scene: R.scene, slotMeshes: SLOT_KEYS.map(key => R.objectMesh[key]), reducedMotion: grillReducedMotion.matches || presentationSettings.reducedMotion });
const previousGrillProducts = SLOT_KEYS.map(() => ({ id: null, flipping: false }));
const rawNegimaInstances = {};
const assemblyNegimaInstances = {
  build: null,
  tray: [],
};
const momoInstances = {
  grill: {},
  build: null,
  tray: [],
};
const kawaInstances = {
  grill: {},
  build: null,
  tray: [],
};
const momoRuntime = {
  status: hasMenu('momo') ? 'loading' : 'disabled',
  error: null,
};
const kawaRuntime = {
  status: hasMenu('kawa') ? 'loading' : 'disabled',
  error: null,
};
document.body.dataset.d2MomoBindingStatus = momoRuntime.status;
document.body.dataset.d5KawaBindingStatus = kawaRuntime.status;
let rawNegimaReadiness = runtimeAssets.readiness;
const rawNegimaRuntime = {
  status: runtimeAssets.GRILL_RAW_BUNDLE ? 'loading' : 'unavailable',
  diagnostics: null,
  grillRawTexture: null,
  error: null,
};
document.body.dataset.rawNegimaBindingStatus = rawNegimaRuntime.status;
document.body.dataset.assemblyArtBindingStatus = rawNegimaRuntime.status;

function publishRawNegimaReadiness(readiness) {
  rawNegimaReadiness = readiness;
  document.body.dataset.assetPlaceholderCount = String(readiness.placeholderCount);
  document.body.dataset.runtimeAssetsReady = String(readiness.ready);
  document.body.dataset.runtimeContractValid = String(readiness.contractAudit.valid);
}

async function bootRawNegimaRuntime() {
  if (!runtimeAssets.GRILL_RAW_BUNDLE) return;
  try {
    const compositor = await createD1RawNegimaCompositor({
      bundle: runtimeAssets.GRILL_RAW_BUNDLE,
      renderer: R.renderer,
    });
    for (const key of SLOT_KEYS) {
      const slotMesh = R.objectMesh[key];
      if (!slotMesh) throw new Error(`RAW 네기마 slot mesh 누락: ${key}`);
      const instance = compositor.createInstance(
        slotMesh,
        D1_GRILL_FOOD_FOOTPRINT.sourceModelTransform,
      );
      rawNegimaInstances[key] = instance;
      R.scene.add(instance.holder);
    }
    const buildMesh = R.objectMesh[D1_ASSEMBLY_BUILD_SLOT.key];
    if (!buildMesh) throw new Error('조립 지그 배치 mesh 누락');
    assemblyNegimaInstances.build = compositor.createAssemblyInstance(
      buildMesh,
      D1_ASSEMBLY_BUILD_SLOT.sourceModelTransform,
    );
    R.scene.add(assemblyNegimaInstances.build.holder);
    for (const [index, slot] of D1_ASSEMBLY_TRAY_SLOTS.entries()) {
      const trayMesh = R.objectMesh[slot.key];
      if (!trayMesh) throw new Error(`조립 트레이 배치 mesh 누락: ${slot.key}`);
      const instance = compositor.createTrayInstance(
        trayMesh,
        slot.sourceModelTransform,
        index,
      );
      assemblyNegimaInstances.tray.push(instance);
      R.scene.add(instance.holder);
    }
    rawNegimaRuntime.status = 'ready';
    rawNegimaRuntime.diagnostics = compositor.diagnostics;
    rawNegimaRuntime.grillRawTexture = compositor.grillRawTexture;
    rawNegimaReadiness = reportD1RawNegimaExactLoadReadiness(runtimeAssets.manifest);
    publishRawNegimaReadiness(rawNegimaReadiness);
    document.body.dataset.rawNegimaBindingStatus = 'ready';
    document.body.dataset.assemblyArtBindingStatus = 'ready';
    render();
  } catch (error) {
    rawNegimaRuntime.status = 'failed';
    rawNegimaRuntime.error = error;
    rawNegimaRuntime.diagnostics = error.diagnostics ?? null;
    document.body.dataset.rawNegimaBindingStatus = 'failed';
    document.body.dataset.assemblyArtBindingStatus = 'failed';
    publishRawNegimaReadiness(runtimeAssets.readiness);
    console.error('승인 RAW 네기마 exact-load 실패:', error);
  }
}
void bootRawNegimaRuntime();

async function bootMomoRuntime() {
  if (!hasMenu('momo')) return;
  try {
    const runtime = await loadD2MomoSpriteRuntime();
    for (const key of SLOT_KEYS) {
      const slotMesh = R.objectMesh[key];
      if (!slotMesh) throw new Error(`모모 그릴 slot mesh 누락: ${key}`);
      const instance = runtime.createGrillInstance(
        slotMesh,
        D1_GRILL_FOOD_FOOTPRINT.sourceModelTransform,
      );
      momoInstances.grill[key] = instance;
      R.scene.add(instance.holder);
    }
    const buildMesh = R.objectMesh[D1_ASSEMBLY_BUILD_SLOT.key];
    if (!buildMesh) throw new Error('모모 조립 지그 mesh 누락');
    momoInstances.build = runtime.createAssemblyInstance(
      buildMesh,
      D1_ASSEMBLY_BUILD_SLOT.sourceModelTransform,
    );
    R.scene.add(momoInstances.build.holder);
    for (const [index, slot] of D1_ASSEMBLY_TRAY_SLOTS.entries()) {
      const trayMesh = R.objectMesh[slot.key];
      if (!trayMesh) throw new Error(`모모 조립 트레이 mesh 누락: ${slot.key}`);
      const instance = runtime.createTrayInstance(trayMesh, slot.sourceModelTransform);
      momoInstances.tray.push(instance);
      R.scene.add(instance.holder);
    }
    momoRuntime.status = runtime.status;
    document.body.dataset.d2MomoBindingStatus = momoRuntime.status;
    render();
  } catch (error) {
    momoRuntime.status = 'failed';
    momoRuntime.error = error;
    document.body.dataset.d2MomoBindingStatus = 'failed';
    console.error('D2 모모 후보 아트 로드 실패:', error);
  }
}
void bootMomoRuntime();

async function bootKawaRuntime() {
  if (!hasMenu('kawa')) return;
  try {
    const runtime = await loadD5KawaSpriteRuntime();
    for (const key of SLOT_KEYS) {
      const slotMesh = R.objectMesh[key];
      if (!slotMesh) throw new Error(`토리카와 그릴 slot mesh 누락: ${key}`);
      const instance = runtime.createGrillInstance(
        slotMesh,
        D1_GRILL_FOOD_FOOTPRINT.sourceModelTransform,
      );
      kawaInstances.grill[key] = instance;
      R.scene.add(instance.holder);
    }
    const buildMesh = R.objectMesh[D1_ASSEMBLY_BUILD_SLOT.key];
    if (!buildMesh) throw new Error('토리카와 조립 지그 mesh 누락');
    kawaInstances.build = runtime.createAssemblyInstance(
      buildMesh,
      D1_ASSEMBLY_BUILD_SLOT.sourceModelTransform,
    );
    R.scene.add(kawaInstances.build.holder);
    for (const slot of D1_ASSEMBLY_TRAY_SLOTS) {
      const trayMesh = R.objectMesh[slot.key];
      if (!trayMesh) throw new Error(`토리카와 조립 트레이 mesh 누락: ${slot.key}`);
      const instance = runtime.createTrayInstance(trayMesh, slot.sourceModelTransform);
      kawaInstances.tray.push(instance);
      R.scene.add(instance.holder);
    }
    kawaRuntime.status = runtime.status;
    document.body.dataset.d5KawaBindingStatus = kawaRuntime.status;
    render();
  } catch (error) {
    kawaRuntime.status = 'failed';
    kawaRuntime.error = error;
    document.body.dataset.d5KawaBindingStatus = 'failed';
    console.error('D5 토리카와 아트 로드 실패:', error);
  }
}
void bootKawaRuntime();
const grillStatusLayer = el('grillStatusLayer');
const grillInventory = el('grillInventory');
const grillWaitingNegima = el('grillWaitingNegima');
const grillWaitingNegimaHint = el('grillWaitingNegimaHint');
const grillWaitingNegimaCount = el('grillWaitingNegimaCount');
const grillWaitingMomo = el('grillWaitingMomo');
const grillWaitingMomoHint = el('grillWaitingMomoHint');
const grillWaitingMomoCount = el('grillWaitingMomoCount');
const grillWaitingKawa = el('grillWaitingKawa');
const grillWaitingKawaHint = el('grillWaitingKawaHint');
const grillWaitingKawaCount = el('grillWaitingKawaCount');
const specialCard = addSpecialCard(todaySpecial, grillWaitingKawa);
const grillWaitingActions = Object.freeze({
  ...(specialCard && { [todaySpecial.id]: { salt: el('grillWaitingSpecialSalt'), tare: el('grillWaitingSpecialTare') } }),
  negima: Object.freeze({ salt: el('grillWaitingNegimaSalt'), tare: el('grillWaitingNegimaTare') }),
  momo: Object.freeze({ salt: el('grillWaitingMomoSalt'), tare: el('grillWaitingMomoTare') }),
  kawa: Object.freeze({ salt: el('grillWaitingKawaSalt'), tare: el('grillWaitingKawaTare') }),
});
const grillWaitingActionCounts = Object.freeze({
  ...(specialCard && { [todaySpecial.id]: { salt: el('grillWaitingSpecialSaltCount'), tare: el('grillWaitingSpecialTareCount') } }),
  negima: Object.freeze({ salt: el('grillWaitingNegimaSaltCount'), tare: el('grillWaitingNegimaTareCount') }),
  momo: Object.freeze({ salt: el('grillWaitingMomoSaltCount'), tare: el('grillWaitingMomoTareCount') }),
  kawa: Object.freeze({ salt: el('grillWaitingKawaSaltCount'), tare: el('grillWaitingKawaTareCount') }),
});
const grillFinishedInventoryCount = el('grillFinishedInventoryCount');
const grillFinishedQualityList = el('grillFinishedQualityList');
const customerServePanel = el('customerServePanel');
const customerServeTargets = el('customerServeTargets');
const selectedPreparedItem = el('selectedPreparedItem');
const serveQuantity = el('serveQuantity');
const serveQuantitySummary = el('serveQuantitySummary');
const serveOne = serveQuantity.querySelector('[data-act="serve-one"]');
const serveAll = serveQuantity.querySelector('[data-act="serve-all"]');
const serveRetry = serveQuantity.querySelector('[data-act="serve-retry"]');
const serveCancel = serveQuantity.querySelector('[data-act="serve-cancel"]');
let pendingServe = null;
let draggingProductId = null;
const GRILL_FLIP_AXIS = new THREE.Vector3(0, 1, 0);
const grillFlipQuaternion = new THREE.Quaternion();
const lockUntil = {};
function invokeLockedControl(key, now = performance.now()) {
  if (director.controlsLocked()) return false;
  if (['binChicken', 'binLeek', 'binTorikawa'].includes(key)) {
    handle(key, now);
    return true;
  }
  if ((lockUntil[key] || 0) > now) return false;
  lockUntil[key] = now + 200;
  handle(key, now);
  // 동기 렌더가 오래 걸려도 같은 activation의 중복 intent가 잠금을 소진하지 않게 한다.
  lockUntil[key] = performance.now() + 200;
  return true;
}
for (const [menuId, actions] of Object.entries(grillWaitingActions)) {
  for (const [seasoning, button] of Object.entries(actions)) {
    button.addEventListener('click', () => invokeLockedControl(`grillWait:${menuId}:${seasoning}`));
  }
}
const dockShelf = el('dockShelf');
const dock = createPreparedDock({
  container: dockShelf,
  specialIcons,
  allowItem: item => hasMenu(item.menuId) && (item.seasoning !== 'tare' || unlocks.tareAvailable)
    && (!specialFor(item.menuId) || ['both', item.seasoning].includes(specialFor(item.menuId).seasoning)),
});
let instantStation = createInstantServiceStation();
let highballStation = createHighballStation({ snapshot: restoredFirstOrderRuntime?.highball });
// D4부터 두 음료 공정을 같은 장면에 상시 노출한다. 이전 graybox의 tab 상태는 읽지 않는다.
const drinkMode = hasMenu('highball') ? 'combined' : 'beer';
function assemblyEnabled() {
  return !runtimeIsSuspended() && !director.controlsLocked() && assemblyTarePointerId == null
    && director.activeScreenId() === 'SCR-SVC-ASSEMBLY';
}
const assemblyControls = createAssemblyControls({
  cook, enabled: assemblyEnabled, add: addIngredient, showHint, todaySpecial,
  undo: () => {
    if (!cook.removeIngredient().ok) return;
    assemblyTareModeSelected = false;
    assemblyTarePaintedZones.clear();
    sfx('SFX-ASM-REMOVE');
    persistFirstOrderRuntime();
    render();
  },
});
const renderSkewerPicker = createSkewerPicker(el('assemblyBoard'), unlocks.skewerMenuIds, menuId => {
  if (!assemblyEnabled()) return;
  const result = cook.selectRecipe(menuId);
  if (!result.ok) return;
  persistFirstOrderRuntime();
  render();
  // 특선 버튼과 기본 재료통 이름표가 한 프레임 겹치지 않게 함께 전환한다.
  updateLabels();
}, cook.canSelectRecipe);
const renderPrepTray = createPrepTrayControl(el('assemblyPrep'), {
  guestLabel: serviceGuestLabel,
  use: choice => changePrepTray(choice),
  cancel: id => changePrepTray(null, id),
  transfer: () => invokeLockedControl('jigSkewer'),
});
const assemblyTareCursor = el('assemblyTareCursor');
const assemblyTarePot = el('assemblyTarePot');
const assemblyTarePotArt = el('assemblyTarePotArt');
const assemblyTarePaintedZones = new Set();
const assemblyTareMeter = el('assemblyTareFill').parentElement;
const assemblyTareCells = Array.from({ length: ASSEMBLY_TARE_ZONE_COUNT }, () => {
  const cell = document.createElement('i');
  el('assemblyTareFill').append(cell);
  return cell;
});
let assemblyTareModeSelected = false;
let assemblyTarePointerId = null;
let assemblyTareLastZone = null;

function objectScreenPoint(key) {
  const point = new THREE.Vector3();
  R.objectMesh[key]?.getWorldPosition(point);
  return R.projectToScreen(point);
}

function assemblyTareTargetBounds() {
  const menuId = cook.selectedMenuId();
  if (specialFor(menuId)) {
    const { x, width } = D1_ASSEMBLY_BUILD_SLOT.rect;
    const left = pixelSkewers ? x + width * GLAZE.start : .45;
    const right = pixelSkewers ? left + width * GLAZE.span : .64;
    const start = R.projectScreenPointAtPreset('SCR-SVC-ASSEMBLY', left, .47);
    const end = R.projectScreenPointAtPreset('SCR-SVC-ASSEMBLY', right, .58);
    return { left: start.x, top: start.y, right: end.x, bottom: end.y };
  }
  const instance = menuId === 'momo' ? momoInstances.build
    : menuId === 'kawa' ? kawaInstances.build : assemblyNegimaInstances.build;
  const points = [];
  const projectBounds = (mesh, bounds) => {
    for (const x of [bounds.min.x, bounds.max.x]) {
      for (const y of [bounds.min.y, bounds.max.y]) {
        for (const z of [bounds.min.z, bounds.max.z]) {
          points.push(R.projectToScreen(mesh.localToWorld(new THREE.Vector3(x, y, z))));
        }
      }
    }
  };
  instance?.root.updateWorldMatrix(true, true);
  if (menuId === 'negima') {
    for (const [index, ingredient] of ['chicken', 'green-onion', 'chicken', 'green-onion', 'chicken'].entries()) {
      const component = instance?.root.getObjectByName(`${ingredient}-${String(index + 1).padStart(2, '0')}`);
      component?.traverse(node => {
        if (!node.isMesh) return;
        node.geometry.computeBoundingBox();
        projectBounds(node, node.geometry.boundingBox);
      });
    }
  } else {
    // Complete assembly rasters: crop out transparent margins and the bare stick.
    const plane = instance?.root.getObjectByName('d2MomoSprite:5');
    if (plane) {
      plane.geometry.computeBoundingBox();
      const bounds = plane.geometry.boundingBox.clone();
      const height = bounds.max.y - bounds.min.y;
      bounds.min.x *= 0.78; bounds.max.x *= 0.78;
      bounds.min.y = (0.5 - (menuId === 'kawa' ? 0.74 : 0.77)) * height;
      bounds.max.y = (0.5 - (menuId === 'kawa' ? 0.16 : 0.18)) * height;
      projectBounds(plane, bounds);
    }
  }
  if (points.length) return {
    left: Math.min(...points.map(p => p.x)) - 4,
    right: Math.max(...points.map(p => p.x)) + 4,
    top: Math.min(...points.map(p => p.y)) - 8,
    bottom: Math.max(...points.map(p => p.y)) + 8,
  };
  const center = objectScreenPoint(D1_ASSEMBLY_BUILD_SLOT.key);
  const halfWidth = window.innerWidth * 0.075;
  return { left: center.x - halfWidth, right: center.x + halfWidth, top: center.y - 24, bottom: center.y + 24 };
}

function assemblyTareReady() {
  const progress = cook.assemblyProgress();
  return !runtimeIsSuspended() && !director.controlsLocked()
    && director.activeScreenId() === 'SCR-SVC-ASSEMBLY'
    && assemblyTareModeSelected
    && progress.complete
    && progress.seasoning === 'tare'
    && progress.tarePrepared !== true;
}

function updateAssemblyTareCoverage(zones) {
  assemblyTareCells.forEach((cell, zone) => cell.toggleAttribute('data-painted', zones.includes(zone)));
  const percent = Math.round(zones.length / ASSEMBLY_TARE_ZONE_COUNT * 100);
  assemblyTareMeter.setAttribute('aria-valuenow', String(percent));
  assemblyTareMeter.setAttribute('aria-valuetext', `타레 ${zones.length}칸 도포 · 8칸 이상 필요`);
}

function paintAssemblyTareAt(clientX, clientY) {
  const bounds = assemblyTareTargetBounds();
  const insideTarget = clientX >= bounds.left && clientX <= bounds.right
    && clientY >= bounds.top && clientY <= bounds.bottom;
  if (!insideTarget) {
    assemblyTareLastZone = null;
    return;
  }
  const position = Math.max(0, Math.min(1, (clientX - bounds.left) / Math.max(1, bounds.right - bounds.left)));
  const zone = Math.min(ASSEMBLY_TARE_ZONE_COUNT - 1, Math.floor(position * ASSEMBLY_TARE_ZONE_COUNT));
  const from = assemblyTareLastZone == null ? zone : Math.min(zone, assemblyTareLastZone);
  const to = assemblyTareLastZone == null ? zone : Math.max(zone, assemblyTareLastZone);
  for (let index = from; index <= to; index += 1) assemblyTarePaintedZones.add(index);
  assemblyTareLastZone = zone;
  const coverage = assemblyTarePaintedZones.size / ASSEMBLY_TARE_ZONE_COUNT;
  assemblyTareCursor.dataset.coverage = String(coverage);
  const zones = [...assemblyTarePaintedZones];
  specialArt?.brush(zones);
  updateAssemblyTareCoverage(zones);
}

function changePrepTray(choice, cancelId) {
  if (runtimeIsSuspended() || director.controlsLocked() || assemblyTarePointerId != null) return false;
  // 주문이 방금 만료됐거나 다른 꼬치가 채웠다면 새로 남은 수량으로 다시 판단한다.
  updateBusinessClock(performance.now(), true);
  const view = businessView();
  if (runtimeIsSuspended() || !['open', 'closing-drain'].includes(view?.phase)) return false;
  const result = cook.savePrepChange(() => choice
    ? cook.usePrepTray(choice, view.orders, dock.items())
    : cook.cancelPrepTray(cancelId), persistFirstOrderRuntime);
  if (!result.ok) {
    showHint(result.reason === 'save-failed' ? '손질한 판을 저장하지 못했어요. 다시 시도해 주세요' : '주문과 남은 판을 다시 확인해 주세요');
  } else {
    assemblyTareModeSelected = false;
    assemblyTarePaintedZones.clear();
    sfx(choice ? 'SFX-ASM-COMPLETE' : 'SFX-ASM-REMOVE');
    if (!choice) showHint(`${MENU_LABEL[result.menuId]} 한 판을 돌려놨어요`);
  }
  render();
  if (result.ok) {
    const target = choice ? (choice.seasoning === 'tare' ? assemblyTarePot : el('prepTransfer')) : el('prepUse');
    target.focus({ preventScroll: true });
  }
  return result.ok;
}

function commitAssemblyTareBrush(zones) {
  const usingPrep = cook.assemblyProgress().prepTrayId != null;
  const result = usingPrep
    ? cook.savePrepChange(() => cook.brushAssemblyTare(zones), persistFirstOrderRuntime)
    : cook.brushAssemblyTare(zones);
  if (!result.ok) {
    if (result.reason === 'save-failed') {
      assemblyTarePaintedZones.clear();
      render();
      showHint('양념을 저장하지 못했어요. 다시 칠해 주세요');
      return false;
    }
    if (!usingPrep && result.reason === 'insufficient-coverage') persistFirstOrderRuntime();
    showHint(result.reason === 'insufficient-coverage'
      ? '남은 부분을 칠해 주세요 · 10칸 중 8칸이면 돼요'
      : '타레 소스통을 먼저 선택해 주세요');
    render();
    return false;
  }
  assemblyTareModeSelected = false;
  sfx('SFX-TARE-BRUSH');
  showHint('타레를 다 발랐어요 · 꼬치를 눌러 오른쪽 쟁반에 옮기세요');
  assemblyTarePaintedZones.clear();
  if (!usingPrep) persistFirstOrderRuntime();
  render();
  return true;
}

function finishAssemblyTareBrush(event) {
  if (assemblyTarePointerId == null || (event.pointerId != null && event.pointerId !== assemblyTarePointerId)) return;
  event.preventDefault?.();
  event.stopImmediatePropagation?.();
  assemblyTareCursor.classList.remove('is-brushing');
  assemblyTarePointerId = null;
  assemblyTareLastZone = null;
  commitAssemblyTareBrush([...assemblyTarePaintedZones]);
}

assemblyTarePot.addEventListener('click', () => {
  if (!assemblyEnabled()) return;
  const progress = cook.assemblyProgress();
  if (!progress.complete) {
    showHint('재료를 끝까지 끼운 뒤 타레를 발라 주세요');
    return;
  }
  if (progress.tarePrepared) {
    showHint('타레를 다 발랐어요 · 꼬치를 눌러 오른쪽 쟁반에 옮기세요');
    return;
  }
  if (assemblyTareModeSelected) {
    const needsTare = progress.prepTrayId != null || progress.tareZones.length > 0
      || specialFor(progress.menuId)?.seasoning === 'tare';
    if (!needsTare && !cook.selectAssemblySeasoning('salt').ok) return;
    assemblyTareModeSelected = false;
    assemblyTarePaintedZones.clear();
    showHint(needsTare ? '붓을 내려놨어요 · 남은 부분까지 칠한 뒤 옮기세요'
      : '붓을 내려놨어요 · 지금 꼬치를 누르면 소금구이가 돼요');
  } else {
    const result = progress.seasoning === 'tare'
      ? { ok: true }
      : cook.selectAssemblySeasoning('tare');
    if (!result.ok) return;
    assemblyTareModeSelected = true;
    assemblyTarePaintedZones.clear();
    showHint('꼬치 위를 쓸어 주세요 · 키보드로는 ← 왼쪽과 → 오른쪽을 칠해요');
  }
  persistFirstOrderRuntime();
  render();
});

assemblyTarePot.addEventListener('keydown', (event) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || !assemblyTareReady()) return;
  event.preventDefault();
  if (event.repeat || assemblyTarePointerId != null) return;
  const half = ASSEMBLY_TARE_ZONE_COUNT / 2;
  const offset = event.key === 'ArrowLeft' ? 0 : half;
  commitAssemblyTareBrush(Array.from({ length: half }, (_, i) => offset + i));
});

document.addEventListener('pointermove', (event) => {
  if (!assemblyTareReady()) return;
  assemblyTareCursor.style.left = `${event.clientX}px`;
  assemblyTareCursor.style.top = `${event.clientY}px`;
  if (event.pointerId === assemblyTarePointerId) paintAssemblyTareAt(event.clientX, event.clientY);
});
document.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || !event.isPrimary || event.target !== canvas || !assemblyTareReady()) return;
  const bounds = assemblyTareTargetBounds();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  assemblyTarePointerId = event.pointerId;
  assemblyTarePaintedZones.clear();
  for (const zone of cook.assemblyProgress().tareZones) assemblyTarePaintedZones.add(zone);
  assemblyTareLastZone = null;
  assemblyTareCursor.classList.add('is-brushing');
  canvas.setPointerCapture?.(event.pointerId);
  paintAssemblyTareAt(event.clientX, event.clientY);
}, true);
document.addEventListener('pointerup', finishAssemblyTareBrush, true);
document.addEventListener('pointercancel', finishAssemblyTareBrush, true);
canvas.addEventListener('lostpointercapture', finishAssemblyTareBrush);
const pour = createDrinkPour();
let beerLiquid = null;
createBeerLiquidMaterial().then((controller) => {
  beerLiquid = controller;
  const mesh = R.objectMesh.drinkBeerLiquid;
  if (!mesh) return;
  mesh.material.dispose();
  mesh.material = controller.material;
  mesh.renderOrder = 20.5; // 액체는 승인된 유리잔(order 21) 뒤에 둔다.
}).catch((error) => console.error('맥주 액체 셰이더 로드 실패:', error));
let beerCoreVfx = null;
createBeerCoreVfxMaterial().then((controller) => {
  beerCoreVfx = controller;
  const mesh = R.objectMesh.drinkBeerVfx;
  if (!mesh) return;
  mesh.material.dispose();
  mesh.material = controller.material;
  mesh.renderOrder = 22;
}).catch((error) => console.error('맥주 코어 VFX 셰이더 로드 실패:', error));
let activeDrinkLeverDrag = null;
const customers = createCustomerAdapter({ renderer: R, container: el('bubbleLayer') });

function persistFirstOrderRuntime() {
  // 부팅 중의 null business/불완전한 화면 상태로 기존 영업을 덮어쓰지 않는다.
  if (!gameplayPresented || !businessPort) return false;
  try {
    window.localStorage.setItem(FIRST_ORDER_RUNTIME_STORAGE_KEY, JSON.stringify({
      stateVersion: 1,
      dayId: ACTIVE_DAY_ID,
      serviceNumber,
      planId: opening?.id ?? null,
      specialId: opening?.specialId ?? null,
      cook: cook.snapshot(performance.now()),
      dock: dock.snapshot(),
      glassPlaced,
      highball: highballStation.snapshot(),
      drinkMode,
      daySeed,
      customerRandomizationVersion,
      storyReturnScreenId,
      customerSeatLayout: R.seatLayoutMode(),
      business: businessSession?.port?.runtime?.getState?.() ?? null,
    }));
    return true;
  } catch {
    return false;
  }
}

// 각 조작 대상이 속한 화면 + 레이캐스트로 클릭 가능한 키(이미지 레이어는 제외).
const SCREEN_OF = {};
for (const s of SCREENS) {
  for (const k of s.objects) {
    if (OBJECTS[k].kind !== 'fullframe' && OBJECTS[k].kind !== 'image') SCREEN_OF[k] = s.id;
  }
}
const SEAT_KEYS = SEAT_IDS.map((seatId) => `seatServe:${seatId}`);
const CLICKABLE = new Set([
  ...SEAT_KEYS,
  'binChicken',
  'binLeek',
  'binTorikawa',
  'jigSkewer',
  'grillWaitTray',
  ...SLOT_KEYS,
  'grillFinishedTray',
  'glassRack',
  'drinkLeverDrag',
  'drinkPlacedGlass',
]);

// ── D1BusinessDayUiPort 화면 소비 상태 ───────────────────────
let visitTarget = null;
const renderStationTickets = createStationTickets(el('orderHud'), {
  ...(todaySpecial && { [todaySpecial.id]: specialIcons[todaySpecial.id] ?? specialImage(todaySpecial.id, undefined, 'plate') }),
  beer: '/assets/core/ui/order-icon-draft-beer-r1-b1.png',
  negima: '/assets/core/ui/order-icon-negima-r1-b1.png',
  momo: D2_MOMO_RUNTIME_URLS.order,
  kawa: D5_KAWA_RUNTIME_URLS.order,
  highball: D4_MENU_ART_URLS.highballPickup,
  'cabbage-salad': D4_MENU_ART_URLS.cabbageSaladPlate,
}, ticket => {
  if (runtimeIsSuspended() || director.controlsLocked()) return;
  const seat = ticket.seats.find(seat => seatCanReceiveSelected(seat))
    ?? ticket.seats.find(seat => seat.canServe || seat.canOrder) ?? ticket.seats[0];
  if (director.request('SCR-SVC-CUSTOMERS', performance.now())) visitTarget = seat;
});
const PHASE_LABEL = {
  open: '영업 중',
  'closing-drain': '마감 정리',
  'charcoal-down': '숯불',
  settlement: '정산',
  complete: '영업 종료',
};
const EXTRA_ASSET = {
  office: 'CH-EXTRA-COMMUTER-SERVICE',
  solo: 'CH-EXTRA-SOLO-SERVICE',
};
const EXTRA_ACTOR_FRAME = Object.freeze({
  officeFullBody: Object.freeze({ scale: 1, offsetY: 256 / 1080 }),
  officePortrait: Object.freeze({ scale: 1, offsetY: 256 / 1080 }),
  solo: Object.freeze({ scale: 1, offsetY: 256 / 1080 }),
  empty: Object.freeze({ scale: 1, offsetY: 0 }),
});

function actorVariant(customerId) {
  const guest = storyGuestForCustomer(customerId);
  const extra = /^D[3-6]-EXTRA-([1-6])$/.exec(customerId);
  if (extra) return ['e', 'd', 'b', 'c', 'solo', 'a'][Number(extra[1]) - 1];
  return guest?.fallbackVariant ?? guest?.artVariant;
}

function officeFrameId(customerId) {
  const variant = actorVariant(customerId);
  return /^[a-e]$/.test(variant) ? 'D1-OFFICE-' + variant.toUpperCase() : customerId;
}

function officeActorFrame(customerId) {
  customerId = officeFrameId(customerId);
  const base = ['a', 'b'].includes(d1OfficeCustomerVariant(customerId))
    ? EXTRA_ACTOR_FRAME.officeFullBody
    : EXTRA_ACTOR_FRAME.officePortrait;
  // 캔버스 중앙에서 벗어나 그려진 승인 라스터(developer A/B)를 좌석 중심으로 되돌린다.
  return { ...base, offsetX: d1OfficeActorOffsetX(customerId) };
}
let businessSession = null;
let businessPort = null;
let businessBootError = null;
let businessIntentSequence = Math.max(0, ...(restoredFirstOrderRuntime?.business?.handledEventIds ?? [])
  .map(id => Number(String(id).split(':').at(-1)) || 0));
let cleanupSeatId = null;
let reportedRiskCount = 0;
let businessRenderDue = true;
let lastBusinessFrameAt = null;
let finalizing = false;
let settlementSaveError = false;
let resultFocusState = null;
const shopClosing = createShopClosing({
  dayId: serviceDay,
  manifest: runtimeAssets.manifest,
  reducedMotion: () => presentationSettings.reducedMotion || grillReducedMotion.matches,
  playSound: sfx,
  onSkip: renderBusiness,
});
let departureCutsceneActive = false;
let activeStoryCustomerId = null;
let storyReturnScreenId = (restoredFirstOrderRuntime?.business?.guestStory?.active
  || restoredFirstOrderRuntime?.business?.guestStory?.pendingIds?.length)
  && Object.hasOwn(SCREEN_BY_ID, restoredFirstOrderRuntime?.storyReturnScreenId)
  ? restoredFirstOrderRuntime.storyReturnScreenId : null;
const runtimeSuspensionReasons = new Set();
let animationFrameId = null;
let suspensionStartedAt = null;
let suspendedVisualOffsetMs = 0;

// 연출 시계. 손님 식사 프레임처럼 "몇 번째 그림을 보여줄지"를 정하는 쪽은 전부 이걸 쓴다.
// rAF와 render()가 각자 performance.now()를 읽으면, 정지 구간만큼 어긋난 두 시계가 같은 초에
// 서로 다른 프레임을 골라 매 rAF 덮어써서 그림이 지지직거린다. 정지 중에는 멈춘 값을 준다.
function visualNowMs(now = performance.now()) {
  return (suspensionStartedAt ?? now) - suspendedVisualOffsetMs;
}

const nextIntentId = (type) => `d1-screen:${type}:${++businessIntentSequence}`;
const businessView = () => businessPort?.getViewModel() ?? null;

function dispatchBusiness(type, fields = {}, intentId = nextIntentId(type)) {
  if (!businessPort) return { ok: false };
  const result = businessPort.dispatch({ intentId, type, ...fields });
  businessRenderDue = true;
  if (!result.ok) showHint(result.error.message);
  return result;
}

const guestStoryUi = createGuestStoryUi({
  expectedGuest: opening?.expected,
  dayId: ACTIVE_DAY_ID,
  getBusiness: () => businessPort?.runtime?.getState(),
  getCampaign: () => businessSession?.bridge?.getState(),
  saveProgress: progress => {
    businessPort?.runtime?.setGuestStoryProgress(progress);
    persistFirstOrderRuntime();
  },
  pause: setRuntimeSuspended,
  // 누르고/붓고 있는 손을 대화가 강제로 놓게 하지 않는다. 해당 동작의 release 뒤 연다.
  canPresent: () => instantStation.view().phase === 'idle' && !highballStation.view().activeLiquid
    && !activeDrinkLeverDrag && assemblyTarePointerId === null,
  onDialogue: (active, scene) => {
    if (active && !departureCutsceneActive) storyReturnScreenId ??= director.activeScreenId();
    departureCutsceneActive = active;
    activeStoryCustomerId = scene?.customerId ?? null;
    const departure = businessView()?.seats.find(seat => seat.customerId === activeStoryCustomerId);
    el('guestDepartureReason').textContent = departureMessage(departure?.departureCause, departure?.groupId);
    if (active) {
      const now = performance.now();
      director.request('SCR-SVC-CUSTOMERS', now);
      director.tick(now + SCREEN_TRANSITION_MS);
      R.goToScreen('SCR-SVC-CUSTOMERS', now, 0);
    }
    render();
    // 정지 뒤에는 rAF가 없으므로, 다른 스테이션에서 불러온 대화도 현재 카메라로 한 번 그린다.
    if (active) R.renderStillFrame(performance.now());
    else restoreStoryWorkstation();
  },
});

function restoreStoryWorkstation() {
  if (!storyReturnScreenId || departureCutsceneActive || runtimeIsSuspended()) return;
  const screenId = storyReturnScreenId;
  storyReturnScreenId = null;
  const now = performance.now();
  director.request(screenId, now);
  director.tick(now + SCREEN_TRANSITION_MS);
  R.goToScreen(screenId, now, 0);
  render();
  R.renderStillFrame(now);
  persistFirstOrderRuntime();
}

function presentNightIncident() {
  if (!(serviceNumber >= 7) || !gameplayPresented || runtimeIsSuspended() || !businessPort
    || pendingServe || cleanupSeatId || departureCutsceneActive || guestStoryUi.hasDeferred()
    || director.controlsLocked() || assemblyTarePointerId != null || activeDrinkLeverDrag
    || highballStation.view().activeLiquid || instantStation.view().phase !== 'idle') return;
  const runtime = businessPort.runtime;
  const scene = runtime.nightScene();
  if (!scene) return;
  setRuntimeSuspended('night-incident', true);
  showNightIncident({
    scene, choice: runtime.getState().nightIncident.choice,
    onChoose: index => runtime.decideNight(index, persistFirstOrderRuntime),
    onClose: () => {
      runtime.closeNight();
      setRuntimeSuspended('night-incident', false);
      persistFirstOrderRuntime();
    },
  });
}

function advanceBusinessRuntime(deltaMs, { showDepartureCutscene = true } = {}) {
  if (showDepartureCutscene && guestStoryUi.hasDeferred()) {
    // 대화를 기다리는 손님만 먼저 퇴장·삭제되지 않도록 접객 시계는 잠시 기다린다.
    // 조리 rAF와 현재 누르기 동작은 계속된다. 별도 전역 일시정지로 조리를 취소하지 않는다.
    guestStoryUi.presentPending();
    return { ok: true, applied: false };
  }
  const before = businessView();
  const result = businessPort?.advance(deltaMs) ?? { ok: false };
  const expirations = result.view?.serviceHistory.slice(before?.serviceHistory.length)
    .filter(entry => entry.endReason === 'patience') ?? [];
  if (expirations.length) {
    persistFirstOrderRuntime();
    showHint(expirations.map(entry =>
      `${serviceGuestLabel(entry)} · ${departureMessage(entry.endReason, entry.groupId)}`).join(' / '));
  }
  if (showDepartureCutscene) {
    const departed = result.view?.seats.filter(seat => seat.phase === 'leaving'
      && before?.seats.some(previous => previous.customerId === seat.customerId && previous.phase !== 'leaving')) ?? [];
    guestStoryUi.openMany('departure', departed.map(seat => seat.customerId));
    presentNightIncident();
  }
  businessRenderDue = true;
  return result;
}


function seatView(seatId) {
  return businessView()?.seats.find((seat) => seat.seatId === seatId) ?? null;
}

function seatCanReceiveSelected(seat, selected = dock.selected()) {
  return Boolean(selected && canServeD1MenuToSeat(seat, selected));
}

function serviceGuestLabel(visit) {
  return storyGuestForCustomer(visit.customerId)?.name
    ?? `${visualSeatIds(R).indexOf(visit.seatId) + 1}번 손님`;
}

function departureMessage(reason, groupId) {
  const cause = reason === 'patience' ? '시간 초과' : reason === 'fail-quality' ? '실패 등급 메뉴를 냈어요' : '';
  return cause ? `${cause} · ${groupId ? '일행 모두 ' : '손님 '}이탈 · 명성 −1` : '';
}

function serviceMenuLabel(item) {
  const menu = skewerLabel(item.menuId, item.seasoning, true);
  return [menu, qualityLabel(item.quality)].filter(Boolean).join(' · ');
}

// 누락된 반응은 영업 기록을 기준으로 다시 읽는다. 좌석의 다음 손님과 분리한다.
let notedPairs = 0;
el('guestJournalToggle').addEventListener('click', () => {
  notedPairs = businessView()?.encounterCount ?? 0;
  el('guestJournalToggle').removeAttribute('data-new');
  const history = businessView()?.serviceHistory ?? [];
  const log = el('serviceHistory');
  log.hidden = history.length === 0;
  log.querySelector('ol').replaceChildren(...history.map(entry => {
    const row = document.createElement('li');
    const result = departureMessage(entry.endReason, entry.groupId)
      || (entry.endReason === 'completed' ? '주문 완료' : `${entry.remaining}개 남음`);
    const menu = entry.menuId ? serviceMenuLabel(entry) : '';
    row.textContent = [serviceGuestLabel(entry), menu, result].filter(Boolean).join(' · ');
    row.dataset.endReason = entry.endReason ?? '';
    return row;
  }));
});

// 프레임 사이의 제공도 확정 직전까지 경과한 시간을 먼저 반영한다.
function updateBusinessClock(now, flush = false) {
  if (!businessPort || lastBusinessFrameAt === null || runtimeIsSuspended()) return;
  businessDeltaMs += Math.max(0, now - lastBusinessFrameAt);
  lastBusinessFrameAt = Math.max(now, lastBusinessFrameAt);
  if (!flush && businessDeltaMs < 100) return;
  const delta = businessDeltaMs;
  businessDeltaMs = 0;
  advanceBusinessRuntime(delta);
}

function openServeQuantity(seatId) {
  if (director.controlsLocked() || runtimeIsSuspended() || pendingServe) return;
  const selected = dock.selected();
  if (!selected) {
    showHint('서빙대에서 요리를 고르거나 픽업대에서 음료를 고르세요');
    return;
  }
  const seat = seatView(seatId);
  if (!seatCanReceiveSelected(seat, selected)) {
    const targets = businessView().seats.filter(candidate => seatCanReceiveSelected(candidate, selected));
    showHint(targets.length
      ? `주문과 달라요 · ${serviceMenuLabel(selected)} → ${targets.map(serviceGuestLabel).join(', ')}`
      : `지금은 ${serviceMenuLabel(selected)} 주문이 남아 있지 않아요`);
    return;
  }
  const remaining = seat.remainingItems.reduce((count, line) =>
    line.menuId === selected.menuId && seasoningMatches(line, selected.seasoning ?? 'none')
      ? count + line.remaining : count, 0);
  const fail = selected.quality === 'Fail';
  const productIds = dock.selectedBatchIds(fail ? 1 : remaining);
  pendingServe = { seatId, customerId: seat.customerId, orderId: seat.orderId, productIds };
  if (!fail && productIds.length === 1) {
    confirmServe(false);
    return;
  }
  serveQuantity.dataset.fail = String(fail);
  el('serveQuantityTitle').textContent = fail ? '실패 등급인데 그대로 내시겠어요?' : '몇 개를 낼까요?';
  const warning = fail ? ` · 제공하면 ${seat.groupId ? '일행이 모두' : '손님이'} 떠납니다 (명성 −1)` : '';
  serveQuantitySummary.textContent = `${serviceMenuLabel(selected)} → ${serviceGuestLabel(seat)}${warning}`;
  serveRetry.hidden = !fail || !unlocks.skewerMenuIds.includes(selected.menuId);
  serveAll.hidden = productIds.length <= 1;
  serveAll.textContent = selected.qualityMode === 'none'
    ? `${productIds.length}개 내기` : `같은 등급 ${productIds.length}개`;
  serveOne.textContent = fail ? '그래도 1개 내기' : '1개 내기';
  serveQuantity.hidden = false;
  (fail ? serveCancel : serveOne).focus();
}

function closeServeQuantity() {
  pendingServe = null;
  serveQuantity.hidden = true;
}

function cancelServeQuantity() {
  closeServeQuantity();
  dockShelf.querySelector('.dock-card.selected')?.focus({ preventScroll: true });
}

function confirmServe(all) {
  if (!pendingServe || runtimeIsSuspended() || director.controlsLocked()) return;
  const target = pendingServe;
  closeServeQuantity();
  updateBusinessClock(performance.now(), true);
  const before = businessView()?.seats;
  const seat = before?.find(item => item.seatId === target.seatId);
  if (seat?.customerId !== target.customerId || seat.orderId !== target.orderId
    || !seat.canServe || runtimeIsSuspended()) {
    showHint(departureMessage(seat?.departureCause, seat?.groupId) || '주문이 바뀌어 음식을 내지 않았어요');
    render();
    return;
  }
  const result = dispatchBusiness(D1_UI_INTENT.SERVE_ITEM, {
    ...target, productIds: all ? target.productIds : target.productIds.slice(0, 1),
  });
  if (!result.ok || !result.applied) {
    render();
    return;
  }
  persistFirstOrderRuntime();
  const count = result.appliedProductIds.length;
  const served = `${serviceMenuLabel(result.receipts[0])} ${count}개`;
  const departure = departureMessage(result.endReason, seat.groupId);
  const recovery = waitRecoveryLabel(seat.orderId, before, result.view.seats);
  if (departure) showHint(`${served} · ${departure}`);
  else if (result.completedOrder) {
    const order = result.view.orders.find(order => order.orderId === target.orderId);
    const total = order.lines.reduce((sum, line) => sum + line.served, 0);
    showHint(`주문 제공 완료 · 총 ${total}항목`);
  } else {
    const request = result.view.returnRequest;
    const regular = seat.customerId === STORY_CUSTOMER_ID;
    const reply = regular && request?.status === 'matched' && request.kind === 'first'
      ? '츠키오카 “그래, 이 순서야.”' : '';
    showHint([`${served} 전달 · ${result.remaining}개 남음`, recovery, reply].filter(Boolean).join('  '));
  }
  render();
  showWaitRecovery(seat.seatId, recovery);
  if (result.left) guestStoryUi.openMany('departure',
    result.view.seats.filter(candidate => candidate.phase === 'leaving').map(candidate => candidate.customerId));
}

// 일행의 각 주문을 접수하기 전에 전체 수용량을 확인한다. 한 장부를 공유하면 한 번만 센다.
function orderRequest(view, seat) {
  const members = seat.groupId
    ? view.seats.filter(candidate => candidate.occupied && candidate.groupId === seat.groupId)
    : [seat];
  const ready = members.filter(candidate => candidate.canOrder);
  const orderIds = [...new Set(ready.map(candidate => candidate.orderId))];
  let block = '';
  if (seat.groupId && (members.length < 2 || members.some(candidate => candidate.phase === 'thinking'))) {
    block = '일행이 주문을 고르는 중';
  } else if (view.limits.activeOrderCount + orderIds.length > view.limits.maxActiveOrders) {
    block = '앞 주문을 마치는 중';
  }
  return { ready, orderIds, block };
}

function activateSeat(seatId) {
  const view = businessView();
  const seat = view?.seats.find(candidate => candidate.seatId === seatId);
  if (!seat) return;
  if (seat.canOrder) {
    const { ready, orderIds, block } = orderRequest(view, seat);
    if (block) {
      showHint(block);
      return;
    }
    for (const orderId of orderIds) {
      const result = dispatchBusiness(D1_UI_INTENT.ACCEPT_ORDER, { orderId });
      if (!result.ok || !result.applied) return;
    }
    persistFirstOrderRuntime();
    if (seat.groupId) {
      showHint('그룹 주문 접수');
      guestStoryUi.openMany('arrival', ready.map(candidate => candidate.customerId));
    } else {
      showHint(serviceGuestLabel(seat) + ' · 주문을 받았습니다');
      guestStoryUi.open('arrival', { customerId: seat.customerId });
    }
  } else if (seat.canServe) {
    openServeQuantity(seatId);
  } else if (seat.cleanupNeeded) {
    showHint('좌석을 3초 동안 눌러 정리하세요');
  }
}

function beginCleanupHold(seatId) {
  if (director.controlsLocked() || cleanupSeatId) return false;
  const seat = seatView(seatId);
  if (!seat?.cleanupNeeded) return false;
  const result = dispatchBusiness(D1_UI_INTENT.BEGIN_CLEANUP, { seatId });
  if (!result.ok) return false;
  cleanupSeatId = seatId;
  render();
  return true;
}

serveOne.addEventListener('click', () => confirmServe(false));
serveAll.addEventListener('click', () => confirmServe(true));
// 실패한 꼬치를 버리거나 주문을 소모하지 않고 해당 작업대로만 이동한다.
serveRetry.addEventListener('click', () => {
  const item = dock.selected();
  if (!pendingServe || runtimeIsSuspended() || director.controlsLocked()
    || !item || item.id !== pendingServe.productIds[0] || item.quality !== 'Fail'
    || !unlocks.skewerMenuIds.includes(item.menuId)) return;
  const target = pendingServe;
  closeServeQuantity();
  updateBusinessClock(performance.now(), true);
  const seat = seatView(target.seatId);
  if (seat?.orderId !== target.orderId || !seatCanReceiveSelected(seat, item) || runtimeIsSuspended()) {
    render();
    return;
  }
  const selected = cook.selectRecipe(item.menuId).ok;
  dock.select(null);
  director.request('SCR-SVC-ASSEMBLY', performance.now());
  showHint(selected ? skewerLabel(item.menuId, item.seasoning) + ' · 다시 만들어 주세요'
    : '도마 위의 꼬치부터 옮기거나 한 조각씩 빼 주세요');
  persistFirstOrderRuntime();
  render();
});
serveCancel.addEventListener('click', cancelServeQuantity);
el('serveBackdrop').addEventListener('click', cancelServeQuantity);
serveQuantity.addEventListener('keydown', event => {
  if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
  if (event.key !== 'Tab') return;
  const buttons = [...serveQuantity.querySelectorAll('button:not([hidden])')];
  const edge = event.shiftKey ? buttons[0] : buttons.at(-1);
  if (document.activeElement === edge) {
    event.preventDefault();
    (event.shiftKey ? buttons.at(-1) : buttons[0]).focus();
  }
});

const grillCardLayout = grillStatusLayout(activeGrillLayout);
grillStatusLayer.dataset.slots = String(SLOT_KEYS.length);
grillStatusLayer.dataset.expanded = String(SLOT_KEYS.length >= 4);
const grillStatusEls = SLOT_KEYS.map((_, index) => {
  const navStatus = document.createElement('span');
  navStatus.dataset.testid = `grill-nav-slot-${index}`;
  const card = document.createElement('article');
  card.className = 'grill-slot-status';
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.dataset.testid = `grill-status-${index}`;
  card.setAttribute('aria-keyshortcuts', String(index + 1));
  card.title = `클릭 또는 숫자 ${index + 1}: 뒤집기 / 꺼내기`;
  card.hidden = true;
  const controls = createGrillControls(card, index, grillCardLayout[index], changeGrillHeat);
  card.innerHTML = `
    <div class="grill-face">
      <span class="grill-face-icon front" aria-hidden="true"><span>○</span></span>
      <span class="grill-face-text"></span>
    </div>
    <div class="grill-faces" aria-hidden="true">
      <span data-face="front"><i></i><b>앞면</b><em></em></span>
      <span data-face="back"><i></i><b>뒷면</b><em></em></span>
    </div>
    <p class="grill-action"></p>`;
  grillStatusLayer.appendChild(controls.lane);
  card.addEventListener('click', () => clickGrillSlot(index, performance.now()));
  card.addEventListener('keydown', (event) => {
    if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    clickGrillSlot(index, performance.now());
  });
  return {
    card,
    controls,
    navStatus,
    highlightUntil: 0,
    icon: card.querySelector('.grill-face-icon'),
    iconGlyph: card.querySelector('.grill-face-icon > span'),
    face: card.querySelector('.grill-face-text'),
    action: card.querySelector('.grill-action'),
    faces: [...card.querySelectorAll('.grill-faces > span')],
  };
});

const renderGrillFinishes = createGrillFinishPanel(grillFinishedQualityList, skewerLabel, finishGrillProduct, specialIcons);
const grillFeedbackLayer = document.createElement('div');
grillFeedbackLayer.className = 'grill-feedback-layer';
grillFeedbackLayer.hidden = true;
document.body.appendChild(grillFeedbackLayer);
const grillFeedback = SLOT_KEYS.map((_, index) => {
  const node = document.createElement('p');
  node.className = 'grill-craft-feedback';
  node.dataset.testid = `grill-feedback-${index}`;
  node.setAttribute('role', 'status');
  node.hidden = true;
  const rect = activeGrillLayout.slots[index].approvedVisualRect;
  if (configuredGrillSlotCount >= 4) {
    node.classList.add('is-compact');
    node.style.width = `${rect.width * 100}vw`;
  }
  node.style.left = `${(rect.x + rect.width / 2) * 100}vw`;
  node.style.top = `${(rect.y - 0.065) * 100}vh`;
  grillFeedbackLayer.appendChild(node);
  return { node, until: 0 };
});
function showGrillFeedback(index, text, tone, now) {
  const feedback = grillFeedback[index];
  if (!feedback) return;
  feedback.node.textContent = text;
  feedback.node.dataset.tone = tone;
  feedback.until = visualNowMs(now) + 1700;
  feedback.node.hidden = false;
}

function elapsedLabel(value) {
  return Number(value ?? 0).toFixed(1);
}

function grillStatusCopy(slot) {
  const seasonedLabel = skewerLabel(slot.menuId, slot.seasoning);
  if (slot.status === 'staged') {
    return {
      face: `${seasonedLabel} · 저장 상태 복구 중`,
      icon: { symbol: '·', className: 'airborne' },
      action: '앞면 조리를 다시 시작합니다',
    };
  }
  if (slot.flipping) {
    return {
      face: `${seasonedLabel} · 뒤집는 중`,
      icon: { symbol: '↻', className: 'airborne' },
      action: '꼬치가 돌아가는 중입니다',
    };
  }
  if (slot.nextAction === COOK_SLOT_NEXT_ACTION.RETRIEVE) {
    return {
      face: `${seasonedLabel} · 양면 굽기 완료`,
      icon: { symbol: '✓', className: 'back' },
      action: '다 익었어요 · 꼬치를 눌러 꺼내세요',
    };
  }

  const flipped = slot.contactFace === 'back';
  const face = `${seasonedLabel} · ${flipped ? '뒤집은 면 굽는 중' : '첫 면 굽는 중'}`;
  const icon = flipped
    ? { symbol: 'Ⅱ', className: 'back' }
    : { symbol: 'Ⅰ', className: 'front' };
  const action = slot.doneness === 'perfect'
    ? '노릇해졌어요 · 꼬치를 눌러 뒤집으세요'
    : slot.doneness === 'over'
      ? '많이 익었어요 · 지금 바로 뒤집으세요'
      : slot.doneness === 'burnt'
        ? '타기 시작했어요 · 바로 뒤집으세요'
        : '색이 노릇해질 때까지 지켜보세요';
  return { face, icon, action };
}

function updateGrillStatus(now, views) {
  const onGrill = director.activeScreenId() === 'SCR-SVC-GRILL';
  const returning = onGrill && grillStatusLayer.hidden;
  const visualNow = visualNowMs(now);
  grillStatusLayer.hidden = !onGrill;
  grillFeedbackLayer.hidden = !onGrill;
  grillFeedback.forEach(feedback => { feedback.node.hidden = visualNow >= feedback.until; });
  const urgent = urgentGrillSlot(views);
  views.forEach((slot, index) => {
    const ui = grillStatusEls[index];
    const craft = grillCraftCopy(slot);
    const nav = grillNavStatus(slot, craft);
    const label = `${index + 1} ${nav.text}`;
    if (ui.navStatus.textContent !== label) ui.navStatus.textContent = label;
    if (ui.navStatus.dataset.tone !== nav.tone) ui.navStatus.dataset.tone = nav.tone;
    ui.navStatus.toggleAttribute('data-urgent', urgent === index);
    if (!onGrill) return;
    ui.controls.update(slot, urgent === index);
    const active = slot.status !== 'empty';
    ui.card.hidden = !active;
    if (!nav.action) ui.highlightUntil = 0;
    else if (returning) ui.highlightUntil = visualNow + 400;
    ui.card.toggleAttribute('data-nav-return', visualNow < ui.highlightUntil);
    if (!active) return;
    const copy = grillStatusCopy(slot);
    ui.card.dataset.contactFace = slot.contactFace ?? 'none';
    ui.card.dataset.flipping = String(slot.flipping);
    ui.card.dataset.nextAction = slot.nextAction;
    ui.card.dataset.tone = craft.tone;
    ui.card.setAttribute('aria-disabled', String(slot.inputLocked || slot.flipping));
    ui.card.dataset.frontElapsedSec = elapsedLabel(slot.frontElapsedSec);
    ui.card.dataset.backElapsedSec = elapsedLabel(slot.backElapsedSec);
    ui.icon.className = `grill-face-icon ${copy.icon.className}`;
    ui.iconGlyph.textContent = copy.icon.symbol;
    ui.face.textContent = `${index + 1} · ${skewerLabel(slot.menuId, slot.seasoning)}`;
    ui.action.textContent = craft.tone === 'burnt' && craft.ready ? '실패 · 내면 손님이 떠나요'
      : slot.heat === 'warm' ? (craft.ready ? '보온 중 · 꺼내기' : '보온 중') : craft.action;
    const states = ui.faces.map(face => {
      const side = face.dataset.face;
      const state = slot[`${side}Doneness`];
      const label = slot[`${side}ElapsedSec`] === 0 ? (slot.firstPass ? '두 번째' : '생것') : GRILL_FACE_COPY[state];
      face.dataset.doneness = state;
      face.dataset.contact = String(slot.contactFace === side);
      face.querySelector('em').textContent = label;
      return `${side === 'front' ? '앞면' : '뒷면'} ${label}`;
    });
    const signal = urgent === index ? '먼저 확인하세요. ' : '';
    ui.card.setAttribute('aria-label', `${signal}${index + 1}번 꼬치. ${copy.face}. ${states.join(', ')}. ${ui.action.textContent}. 숫자 ${index + 1} 또는 클릭.`);
  });
}

const serveTargetButtons = new Map(SEAT_IDS.map((seatId) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'customer-serve-target';
  button.id = `serve-target-${seatId}`;
  button.dataset.testid = button.id;
  button.dataset.seatId = seatId;
  const syncFocusVisual = (focused) => {
    const bubble = document.querySelector(`.order-bubble[data-member-seat-ids~="${seatId}"]`);
    if (bubble) bubble.dataset.seatFocus = String(focused);
    const progress = document.querySelector(`[data-testid="cleanup-progress-${seatId}"]`);
    if (progress) progress.dataset.seatFocus = String(focused);
  };
  button.addEventListener('focus', () => syncFocusVisual(true));
  button.addEventListener('blur', () => syncFocusVisual(false));
  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    if (!seatView(seatId)?.cleanupNeeded) return;
    if (beginCleanupHold(seatId)) {
      button.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    }
  });
  button.addEventListener('keydown', (event) => {
    if (!['Enter', ' '].includes(event.key)) return;
    if (event.repeat) {
      event.preventDefault();
      return;
    }
    if (!seatView(seatId)?.cleanupNeeded) return;
    if (beginCleanupHold(seatId)) event.preventDefault();
  });
  button.addEventListener('keyup', (event) => {
    if (!['Enter', ' '].includes(event.key) || cleanupSeatId !== seatId) return;
    event.preventDefault();
    releaseCleanupHold();
  });
  button.addEventListener('click', (event) => {
    if (director.controlsLocked() || pendingServe || event.detail > 1) return;
    // 정리는 click이 아니라 hold로만 진행한다. pointerup 뒤 생성되는 click이
    // 다시 좌석 안내를 띄우지 않도록 여기서 소비한다.
    if (seatView(seatId)?.cleanupNeeded) {
      event.preventDefault();
      return;
    }
    activateSeat(seatId);
    render();
  });
  const cleanupProgress = document.createElement('div');
  cleanupProgress.className = 'customer-cleanup-progress';
  cleanupProgress.dataset.testid = `cleanup-progress-${seatId}`;
  cleanupProgress.dataset.active = 'false';
  cleanupProgress.hidden = true;
  cleanupProgress.setAttribute('role', 'progressbar');
  cleanupProgress.setAttribute('aria-valuemin', '0');
  cleanupProgress.setAttribute('aria-valuemax', '100');
  cleanupProgress.setAttribute('aria-valuenow', '0');
  cleanupProgress.innerHTML = '<span class="customer-cleanup-progress__label">정리</span>';
  customerServeTargets.appendChild(button);
  customerServeTargets.appendChild(cleanupProgress);
  return [seatId, { button, cleanupProgress }];
}));

function renderPreparedSelection() {
  const selected = dock.selected();
  selectedPreparedItem.textContent = selected
    ? `선택 완성품 · ${selected.menu}${selected.label ? ` · ${qualityLabel(selected.label)}` : ''}`
    : '완성품을 먼저 선택하세요';
  for (const card of el('dockShelf').querySelectorAll('.dock-card')) {
    const selectedCard = card.dataset.productId === selected?.id;
    card.draggable = true;
    const menu = card.querySelector('.dock-menu')?.textContent ?? '완성품';
    const quality = card.querySelector('.dock-quality')?.textContent ?? '';
    card.setAttribute('aria-label', `${menu} ${quality} 완성품${selectedCard ? ' · 선택됨' : ''}`);
  }
}

function renderServeTargets() {
  const onCustomers = director.activeScreenId() === 'SCR-SVC-CUSTOMERS';
  const view = businessView();
  customerServePanel.hidden = !onCustomers || !view?.ready;
  if (pendingServe) {
    const seat = view?.seats.find(candidate => candidate.seatId === pendingServe.seatId);
    if (!onCustomers || !seat?.canServe || seat.customerId !== pendingServe.customerId
      || seat.orderId !== pendingServe.orderId || dock.selectedId() !== pendingServe.productIds[0]) {
      cancelServeQuantity();
    }
  }
  if (customerServePanel.hidden) return;
  renderPreparedSelection();
  const selected = dock.selected();
  const seatIds = visualSeatIds(R);
  const orderingGroups = new Set();
  for (const seatId of SEAT_IDS) {
    const seat = view.seats.find((item) => item.seatId === seatId);
    const { button, cleanupProgress } = serveTargetButtons.get(seatId);
    button.hidden = !seat;
    if (!seat) { cleanupProgress.hidden = true; continue; }
    const eligible = seatCanReceiveSelected(seat, selected);
    const cleanupNeeded = Boolean(seat?.cleanupNeeded);
    const block = seat.canOrder ? orderRequest(view, seat).block : '';
    const seatLabel = `${seatIds.indexOf(seatId) + 1}번 좌석`;
    const customerLabel = seat.occupied ? storyGuestForCustomer(seat.customerId)?.name ?? '손님' : '빈 자리';
    const wish = requestLabel(seat, view.returnRequest);
    const remaining = seat.canOrder ? block || (seat.groupId ? '일행 주문 받기' : '주문 받기')
      : seat.phase === 'thinking' ? '주문 고르는 중'
      : seat.phase === 'done' ? '받음'
      : seat.remainingOrderLabel || '남은 주문 없음';
    button.disabled = !((seat.canOrder && !block) || seat.canServe || cleanupNeeded);
    // 일행 한 장의 접수만 한 번 탐색하고, 제공 시에는 수령인을 각각 선택할 수 있다.
    button.tabIndex = seat.canOrder && orderingGroups.has(seat.groupId) ? -1 : 0;
    if (seat.canOrder && seat.groupId) orderingGroups.add(seat.groupId);
    button.dataset.eligible = String(eligible);
    button.dataset.cleanup = String(cleanupNeeded);
    button.dataset.remainingMenuIds = seat.canServe ? seat.remainingItems.map(item => item.menuId).join(',') : '';
    const timer = seat.canServe && document.querySelector(`.order-bubble[data-member-seat-ids~="${seatId}"] .order-time`);
    if (timer) button.setAttribute('aria-describedby', timer.id);
    else button.removeAttribute('aria-describedby');
    button.innerHTML = cleanupNeeded
      ? `<strong>${seatLabel} · 정리 필요</strong><span>3초 동안 눌러 정리</span>`
      : `<strong>${seatLabel} · ${customerLabel}</strong><span>${remaining}</span>`;
    button.setAttribute(
      'aria-label',
      cleanupNeeded
        ? `${seatLabel}. 정리 필요. 3초 동안 눌러 정리하세요.`
        : `${seatLabel} ${customerLabel}. ${wish ? wish + '. ' : ''}${remaining}.${eligible ? ` 선택한 ${selected.menu} 제공 가능.` : ''}`,
    );
    const progress = Math.max(0, Math.min(1, seat?.cleanupProgress ?? 0));
    const active = cleanupSeatId === seatId;
    cleanupProgress.hidden = !cleanupNeeded;
    cleanupProgress.dataset.active = String(active);
    cleanupProgress.style.setProperty('--cleanup-progress', String(progress));
    cleanupProgress.setAttribute('aria-label', `${seatLabel} 정리 진행`);
    cleanupProgress.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
    cleanupProgress.querySelector('.customer-cleanup-progress__label').textContent = '정리';
  }
  positionServeTargets();
}

function positionServeTargets() {
  if (customerServePanel.hidden) return;
  for (const [seatId, { button, cleanupProgress }] of serveTargetButtons) {
    const anchor = R.seatBubbleWorld[seatId];
    if (!anchor) continue;
    const point = R.projectToScreen(anchor);
    button.style.left = `${point.x}px`;
    button.style.top = `${point.y + 24}px`;
    const cleanupAnchor = R.seatCleanupWorld[seatId];
    if (cleanupAnchor) {
      const cleanupPoint = R.projectToScreen(cleanupAnchor);
      cleanupProgress.style.left = `${cleanupPoint.x}px`;
      cleanupProgress.style.top = `${cleanupPoint.y}px`;
    }
  }
}

const dockObserver = new MutationObserver(() => {
  renderPreparedSelection();
  renderServeTargets();
  syncCustomers();
});
dockObserver.observe(el('dockShelf'), { childList: true, subtree: true });
dockShelf.addEventListener('click', event => {
  if (!event.target.closest('.dock-card')) dock.select(null);
  persistFirstOrderRuntime();
  render();
});

dockShelf.addEventListener('dragstart', event => {
  const card = event.target.closest('.dock-card');
  if (!card || director.controlsLocked() || pendingServe) {
    event.preventDefault();
    return;
  }
  draggingProductId = card.dataset.productId;
  dock.select(draggingProductId);
  event.dataTransfer.setData('text/plain', draggingProductId);
  event.dataTransfer.effectAllowed = 'move';
  render();
});
dockShelf.addEventListener('dragend', () => { draggingProductId = null; });
customerServeTargets.addEventListener('dragover', event => {
  if (draggingProductId && event.target.closest('.customer-serve-target')) event.preventDefault();
});
customerServeTargets.addEventListener('drop', event => {
  const seatId = event.target.closest('.customer-serve-target')?.dataset.seatId;
  if (!seatId || !draggingProductId || dock.selectedId() !== draggingProductId) return;
  event.preventDefault();
  draggingProductId = null;
  openServeQuantity(seatId);
});

function syncRiskCount(now = performance.now()) {
  if (!businessPort) return;
  // 뒤집기 공중·그릴 밖에서는 접촉면 시간은 멈추지만, 제작물이 그릴 공정에 남아 있는 동안은
  // 마감 숯불을 낮출 수 없도록 위험 공정 1건을 유지한다.
  const riskCount = cook.slotViews(now).some((slot) => slot.status !== 'empty') ? 1 : 0;
  if (riskCount === reportedRiskCount) return;
  const result = dispatchBusiness(D1_UI_INTENT.SET_RISK_COUNT, { count: riskCount });
  if (result.ok) reportedRiskCount = riskCount;
}

// ── 조리 도구와 재료함 이름표 ──────────────────────────────────
const INGREDIENT_TRAYS = {
  binChicken: INGREDIENT.CHICKEN,
  binLeek: INGREDIENT.LEEK,
  binTorikawa: INGREDIENT.FOLDED_CHICKEN_SKIN,
};
const OBJECT_LABELS = {
  ...Object.fromEntries(Object.entries(INGREDIENT_TRAYS).map(([key, id]) => [key, ingredientName(id)])),
  jigSkewer: '완성 꼬치 눌러 옮기기 →',
  grillBody: '숯불 그릴', grillWaitTray: '대기', grillFinishedTray: '완료 트레이 (개발)',
  drinkTower: '맥주 타워', glassRack: '빈 잔',
  drinkLeverDrag: '레버',
};
const LABEL_UP = { grillBody: 74, drinkTower: 46, glassRack: 24 };
const labelEls = {};
for (const [key, text] of Object.entries(OBJECT_LABELS)) {
  const ingredient = INGREDIENT_TRAYS[key];
  const span = document.createElement(ingredient || key === 'jigSkewer' ? 'button' : 'span');
  span.className = 'obj-label';
  if (ingredient) {
    span.classList.add('ingredient-tray');
    assemblyControls.bind(span, ingredient);
  } else if (key === 'jigSkewer') {
    span.type = 'button';
    span.addEventListener('click', () => {
      if (assemblyEnabled()) invokeLockedControl(key);
    });
  }
  span.textContent = text;
  span.dataset.testid = `label-${key}`;
  span.hidden = true;
  el('labelLayer').appendChild(span);
  labelEls[key] = span;
}
// 재료함 중심을 기준으로 이름표와 그 아래 구획선을 같은 원근으로 배치한다.
function assemblyCenterX(key) {
  const { x, width } = OBJECTS[key].rect;
  return x + width / 2;
}
function ingredientZone(id, name, keys) {
  const span = document.createElement('span');
  span.className = 'ingredient-zone';
  span.dataset.zone = id;
  span.dataset.testid = `ingredient-zone-${id}`;
  span.textContent = name;
  span.hidden = true;
  el('labelLayer').appendChild(span);
  for (const key of keys) labelEls[key].dataset.zone = id;
  const centers = keys.map(assemblyCenterX);
  return { span, left: Math.min(...centers) - .046, right: Math.max(...centers) + .046 };
}
const ingredientZones = [
  ingredientZone('meat', '고기', hasMenu('kawa') ? ['binTorikawa', 'binChicken'] : ['binChicken']),
  ingredientZone('vegetable', '채소', ['binLeek']),
];
function updateLabels() {
  for (const key of Object.keys(OBJECT_LABELS)) {
    const mesh = R.objectMesh[key];
    const span = labelEls[key];
    if (!mesh?.visible || span.dataset.relevant === 'false' || !span.textContent) {
      span.hidden = true;
      continue;
    }
    // 재료와 꼬치가 보이도록 조립대 이름표는 클릭 영역 하단에 붙인다.
    const rect = SCREEN_OF[key] === 'SCR-SVC-ASSEMBLY' ? OBJECTS[key].rect : null;
    const p = rect
      ? R.projectScreenPointAtPreset('SCR-SVC-ASSEMBLY', assemblyCenterX(key),
        INGREDIENT_TRAYS[key] ? .635 : rect.y + rect.height * .75)
      : R.projectToScreen(mesh.position);
    span.style.left = `${p.x}px`;
    span.style.top = `${p.y - (LABEL_UP[key] || 0)}px`;
    span.hidden = false;
  }
  for (const { span, left, right } of ingredientZones) {
    span.hidden = director.activeScreenId() !== 'SCR-SVC-ASSEMBLY' || Boolean(specialFor(cook.selectedMenuId()));
    if (span.hidden) continue;
    const start = R.projectScreenPointAtPreset('SCR-SVC-ASSEMBLY', left, .704);
    const end = R.projectScreenPointAtPreset('SCR-SVC-ASSEMBLY', right, .704);
    span.style.left = `${start.x}px`;
    span.style.top = `${start.y}px`;
    span.style.width = `${end.x - start.x}px`;
  }
}

// ── 드링크 잔 채움 패널 (game.js와 동일) ───────────────────────
const drinkPanel = el('drinkPanel');
const beerEl = drinkPanel.querySelector('.beer');
const foamEl = drinkPanel.querySelector('.foam');
const stampEl = drinkPanel.querySelector('.stamp');
const finishBtn = drinkPanel.querySelector('[data-act="finish"]');
const overflowEl = drinkPanel.querySelector('.drink-overflow');
const beerHint = el('beerHint');
const GLASS_PX = 150;
drinkPanel.querySelector('.target-line').style.bottom = `${GLASS_PX}px`;
const beerPanel = el('beerPanel');
const highballPanel = el('highballPanel');
const highballGuide = el('highballGuide');
const highballWorktop = highballPanel.querySelector('.highball-worktop');
const highballVisual = el('highballVisual');
const highballLiquid = el('highballLiquid');
const highballHint = el('highballHint');
const highballOverflow = el('highballOverflow');
const highballBottleButtons = [...highballPanel.querySelectorAll('[data-liquid]')];
const highballGaugeWhiskey = highballGuide.querySelector('[data-testid="highball-gauge-whiskey"]');
const highballGaugeSoda = highballGuide.querySelector('[data-testid="highball-gauge-soda"]');
const highballReadout = el('highballReadout');
const highballStamp = el('highballStamp');
const HIGHBALL_ART_URLS = [
  '/assets/campaign/d4/prop-highball-workstation-base-draft-r8.png',
  '/assets/campaign/d4/prop-highball-glass-draft-r3.png',
  '/assets/campaign/d4/prop-highball-ice-fill-draft-r2.png',
  '/assets/campaign/d4/prop-highball-bottles-draft-r1.png',
];
const BEER_GLASS_DECK_ALPHA_BOTTOM = 796 / 941;
const HIGHBALL_WORKTOP_ALPHA_BOTTOM = 901 / 1024;

Promise.allSettled(HIGHBALL_ART_URLS.map((src) => {
  const image = new Image();
  image.decoding = 'sync';
  image.fetchPriority = 'high';
  image.src = src;
  return image.decode();
})).then(() => {
  highballPanel.classList.add('is-art-ready');
  render();
});

function beerGlassDeckBaselinePx() {
  return R.projectArtUvAtPreset?.(
    'drinkGlassDeck',
    0.5,
    BEER_GLASS_DECK_ALPHA_BOTTOM,
  )?.y ?? window.innerHeight * 0.71;
}

function alignHighballPanelToBeerGlassDeck() {
  // 기준선은 변형과 무관해야 한다. getBoundingClientRect는 transform까지 반영하므로
  // 레이아웃 높이(offsetHeight)만 읽는다.
  const worktopHeight = highballWorktop.offsetHeight;
  const top = beerGlassDeckBaselinePx()
    - (worktopHeight * HIGHBALL_WORKTOP_ALPHA_BOTTOM);
  highballPanel.style.setProperty('--highball-panel-top', `${top.toFixed(3)}px`);
}

function highballActionMessage(reason) {
  return {
    'glass-required': '빈 잔을 먼저 놓으세요',
    'ice-required': '얼음을 먼저 넣으세요',
    'more-liquid-required': '잔을 절반 이상 채워 주세요',
    'pour-active': '따르기를 멈춘 뒤 레몬을 올리세요',
    'both-liquids-required': '위스키와 탄산수를 모두 따라 주세요',
    'overflow-decision-required': '넘친 잔을 버릴지 그대로 쓸지 골라 주세요',
  }[reason] ?? '지금은 그 조작을 할 수 없어요';
}

// 납품 음원이 조작보다 길어도 단발음은 2초에서 끊는다. 생맥주 잔 덱과 같은 규칙이다.
const HIGHBALL_ONE_SHOT_SFX_SEC = 2;

// 하이볼 잔 덱도 생맥주 잔 덱과 같은 소리를 낸다. 같은 조작이므로 같은 소리여야 한다.
function playGlassDeckSfx() {
  sfx('SFX-DRINK-GLASS-SET', { maxSec: GLASS_RACK_SFX_SEC });
  sfx('SFX-DRINK-TRAY-TAP', { maxSec: GLASS_RACK_SFX_SEC });
}

// 완성된 잔을 눌러 픽업대로 보낸다.
el('highballPickup').addEventListener('click', () => {
  if (pickUpHighball()) playGlassDeckSfx();
});

el('highballGlass').addEventListener('click', () => {
  const result = highballStation.placeGlass();
  if (result.ok) playGlassDeckSfx();
  showHint(result.ok ? '오른쪽 보관대에서 하이볼 잔을 가져왔어요' : '이미 잔이 놓여 있어요');
  persistFirstOrderRuntime();
  render();
});
el('highballIce').addEventListener('click', () => {
  const result = highballStation.addIce();
  if (result.ok) {
    sfx('SFX-DRINK-ICE-SCOOP', { maxSec: HIGHBALL_ONE_SHOT_SFX_SEC });
    sfx('SFX-DRINK-ICE-SETTLE', { maxSec: HIGHBALL_ONE_SHOT_SFX_SEC });
  }
  showHint(result.ok ? '얼음을 채웠어요' : highballActionMessage(result.reason));
  persistFirstOrderRuntime();
  render();
});

function beginHighballPour(button, now = performance.now()) {
  const result = highballStation.press(button.dataset.liquid, now);
  if (!result.ok) {
    showHint(highballActionMessage(result.reason));
    return false;
  }
  button.classList.add('is-pouring');
  // 병을 누르고 있는 동안 물줄기가 이어진다. 탄산수 루프에는 기포음이 함께 구워져 있다.
  loopOn(button.dataset.liquid === 'whiskey' ? 'SFX-DRINK-WHISKEY-POUR' : 'SFX-DRINK-SODA-POUR');
  render();
  return true;
}

function stopHighballPourLoops() {
  loopOff('SFX-DRINK-WHISKEY-POUR');
  loopOff('SFX-DRINK-SODA-POUR');
}

function releaseHighballPour(now = performance.now()) {
  const released = highballStation.release(now);
  highballBottleButtons.forEach((button) => button.classList.remove('is-pouring'));
  stopHighballPourLoops();
  if (released) {
    sfx('SFX-DRINK-BOTTLE-SET', { maxSec: HIGHBALL_ONE_SHOT_SFX_SEC });
    persistFirstOrderRuntime();
  }
  return released;
}

for (const button of highballBottleButtons) {
  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !beginHighballPour(button)) return;
    button.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  });
  button.addEventListener('keydown', (event) => {
    if (!['Enter', ' '].includes(event.key) || event.repeat) return;
    if (beginHighballPour(button)) event.preventDefault();
  });
  button.addEventListener('keyup', (event) => {
    if (!['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    releaseHighballPour();
  });
}
window.addEventListener('pointerup', () => releaseHighballPour());
window.addEventListener('pointercancel', () => releaseHighballPour());

// 완성 잔을 집어 음료 픽업대에 올린다. 생맥주의 '완성'과 같은 자리다.
function pickUpHighball() {
  const result = highballStation.pickUp();
  if (!result.ok) return false;
  const quality = result.completed.quality;
  dock.add({
    menuId: 'highball',
    menu: '하이볼',
    quality,
    good: quality === 'Perfect' || quality === 'Good',
    zone: 'drink',
  });
  persistFirstOrderRuntime();
  showHint('하이볼을 음료 픽업대에 올렸어요');
  render();
  return true;
}

el('highballLemon').addEventListener('click', () => {
  const result = highballStation.addLemon();
  if (!result.ok) {
    showHint(highballActionMessage(result.reason));
    return;
  }
  sfx('SFX-DRINK-LEMON-DROP', { maxSec: HIGHBALL_ONE_SHOT_SFX_SEC });
  persistFirstOrderRuntime();
  showHint(`${qualityLabel(result.completed.quality)} 하이볼 완성 · 잔을 눌러 픽업대에 올리세요`);
  render();
});
highballOverflow.querySelector('[data-highball-act="serve-low"]').addEventListener('click', () => {
  const result = highballStation.acceptOverflow();
  if (!result.ok) { showHint('위스키와 탄산수가 모두 필요해요 · 버리고 다시 만드세요'); return; }
  persistFirstOrderRuntime();
  showHint('실패 등급 · 레몬을 올린 뒤 잔을 눌러 보관하세요');
  render();
});
highballOverflow.querySelector('[data-highball-act="discard"]').addEventListener('click', () => {
  highballStation.discard();
  persistFirstOrderRuntime();
  showHint('하이볼을 버렸어요');
  render();
});

function highballAdvice(state) {
  const { expectedQuality, add } = state.adjustment;
  const expected = expectedQuality ? '예상 ' + qualityLabel(expectedQuality) + ' · ' : '';
  if (!add) return expected + (state.activeLiquid ? '여기서 멈추세요' : '레몬을 올리세요');
  if (state.activeLiquid && add !== state.activeLiquid) return expected + '멈추고 병을 바꾸세요';
  if (state.fillRatio > .95) return expected + (add === 'whiskey' ? '위스키만 살짝' : '탄산수만 살짝');
  return expected + (add === 'whiskey' ? '위스키를 더 따르세요' : '탄산수를 더 따르세요');
}

function updateHighballPanel(show) {
  const state = highballStation.view();
  highballPanel.hidden = !show;
  highballGuide.hidden = !show || !highballPanel.classList.contains('is-art-ready');
  if (!show) {
    highballGuide.classList.remove('is-overflow');
    return;
  }
  alignHighballPanelToBeerGlassDeck();
  const hasWhiskey = state.whiskeyUnits > 0.001;
  const hasSoda = state.sodaUnits > 0.001;
  const fillPercent = Math.min(85, state.fillRatio * 85);
  highballVisual.hidden = !state.glassPlaced;
  highballVisual.classList.toggle('has-ice', state.iceAdded);
  highballVisual.classList.toggle('has-whiskey', hasWhiskey);
  highballVisual.classList.toggle('has-soda', hasSoda);
  highballVisual.classList.toggle('is-mixed', hasWhiskey && hasSoda);
  highballVisual.classList.toggle('is-pouring-whiskey', state.activeLiquid === 'whiskey');
  highballVisual.classList.toggle('is-pouring-soda', state.activeLiquid === 'soda');
  highballVisual.classList.toggle('is-overflow', state.overflow);
  highballVisual.classList.toggle('is-overflow-accepted', state.overflowAccepted);
  // 레몬을 올려 완성한 잔에만 레몬 조각이 걸린다.
  highballVisual.classList.toggle('has-lemon', state.canPickUp === true);
  highballWorktop.classList.toggle('is-pouring-whiskey', state.activeLiquid === 'whiskey');
  highballWorktop.classList.toggle('is-pouring-soda', state.activeLiquid === 'soda');
  highballBottleButtons.forEach((button) => {
    button.classList.toggle('is-pouring', button.dataset.liquid === state.activeLiquid);
  });
  highballLiquid.style.height = `${fillPercent}%`;
  highballVisual.style.setProperty('--highball-fill', state.fillRatio.toFixed(4));
  highballVisual.style.setProperty(
    '--highball-whiskey-share',
    state.totalUnits > 0 ? (state.whiskeyUnits / state.totalUnits).toFixed(4) : '0',
  );
  highballVisual.style.setProperty(
    '--highball-soda-share',
    state.totalUnits > 0 ? (state.sodaUnits / state.totalUnits).toFixed(4) : '0',
  );
  highballVisual.setAttribute(
    'aria-label',
    `하이볼 잔 ${Math.round(state.fillRatio * 100)}% · 위스키 ${state.whiskeyUnits.toFixed(1)} · 탄산수 ${state.sodaUnits.toFixed(1)}`,
  );
  if (state.overflow || state.canPickUp) stopHighballPourLoops();
  const strandedOverflow = state.overflowAccepted && !state.canAddLemon && !state.canPickUp;
  highballOverflow.hidden = !state.overflow && !strandedOverflow;
  highballOverflow.querySelector('[data-highball-act="serve-low"]').disabled = !state.canAcceptOverflow;
  highballOverflow.querySelector('strong').textContent = state.whiskeyUnits > 0 && state.sodaUnits > 0
    ? '잔이 넘쳤어요. 실패 등급이라 이대로 내면 손님이 떠나요.'
    : '한 가지만 따르다 잔이 찼어요 · 버리고 다시 만드세요';
  highballGuide.classList.toggle('is-overflow', !highballOverflow.hidden);
  highballHint.hidden = !highballOverflow.hidden;
  // 완성 잔이 올라와 있으면 같은 자리가 '픽업대에 올리기' 버튼이 된다.
  const readyToPick = state.canPickUp === true;
  el('highballPickup').hidden = !readyToPick;
  el('highballGlass').disabled = state.glassPlaced;
  el('highballIce').disabled = readyToPick || !state.glassPlaced || state.iceAdded;
  el('highballLemon').disabled = !state.canAddLemon;
  updateHighballGauge(state);
  const hint = readyToPick
    ? `${qualityLabel(state.readyQuality)} 하이볼 완성 · 잔을 눌러 픽업대에 올리세요`
    : !state.glassPlaced ? '빈 잔을 가져오세요'
    : !state.iceAdded ? '얼음을 넣으세요'
    : state.overflowAccepted ? '실패 등급 · 레몬을 올려 마무리하세요'
    : state.adjustment ? highballAdvice(state) : '위스키와 탄산수 병을 눌러 따르세요';
  if (highballHint.textContent !== hint) highballHint.textContent = hint;
  highballHint.dataset.expected = state.adjustment?.expectedQuality ?? '';
}

// 지금까지 따라진 양을 생맥주 잔 게이지와 같은 방식으로 보여준다.
// 넘침 기준(4.8 단위)을 잔 전체 높이로 삼아 위스키를 아래, 탄산수를 그 위에 쌓는다.
function updateHighballGauge(state) {
  const cap = HIGHBALL_DEFAULT_CONFIG.overflowThresholdUnits;
  const whiskeyPercent = Math.max(0, Math.min(100, (state.whiskeyUnits / cap) * 100));
  const sodaPercent = Math.max(0, Math.min(100 - whiskeyPercent, (state.sodaUnits / cap) * 100));
  highballGaugeWhiskey.style.height = `${whiskeyPercent.toFixed(2)}%`;
  highballGaugeSoda.style.height = `${sodaPercent.toFixed(2)}%`;
  highballGaugeSoda.style.bottom = `${whiskeyPercent.toFixed(2)}%`;
  highballReadout.textContent = `위스키 ${state.whiskeyUnits.toFixed(1)} · 탄산수 ${state.sodaUnits.toFixed(1)}`
    + `${state.whiskeyUnits > 0 ? ` · 비율 1:${(state.sodaUnits / state.whiskeyUnits).toFixed(1)}` : ''}`;
  const quality = state.overflow || state.overflowAccepted ? 'Fail' : state.readyQuality;
  highballStamp.hidden = !quality;
  if (quality) {
    highballStamp.textContent = state.overflow ? '넘침' : qualityLabel(quality);
    highballStamp.className = `stamp q-${quality}`;
  }
}

// 화면 전환 중에는 하이볼 작업대를 잠깐 감춘다.
//
// 예전에는 도착 카메라로 투영한 위치·배율을 DOM 패널에 얹어 3D 장면을 따라 날아 들어오게 했다.
// 그런데 카메라가 수렴하는 300ms 동안 작업대가 눈에 띄게 움직여(들어올 때 x +178px·배율 1.10에서
// 제자리로) 매번 "위치가 바뀐다"로 읽혔다. 생맥주 안내·하이볼 안내가 이미 전환 중 페이드로
// 처리되므로 작업대도 같은 방식으로 맞춘다. 자리는 항상 고정이다.
function updateHighballSceneMotion(activeScreen) {
  const drinkScreen = 'SCR-SVC-DRINK';
  const entering = director.isTransitioning()
    && activeScreen === drinkScreen
    && director.fromScreenId() !== drinkScreen;
  highballPanel.classList.toggle('is-scene-moving', entering);
  drinkPanel.classList.toggle('is-scene-moving', entering);
  highballPanel.classList.remove('is-scene-leaving');
}

function beerGuideMessage(state) {
  if (!glassPlaced) return '빈 잔을 놓으세요';
  if (state.overflow) return '잔이 넘쳤어요. 실패 등급이라 이대로 내면 손님이 떠나요.';
  if (state.active === 'beer') return '맥주 따르는 중';
  if (state.active === 'foam') return '거품 올리는 중';
  if (state.phase !== 'ready') return '레버를 내리면 맥주, 올리면 거품';
  const expected = `예상 ${qualityLabel(state.expectedQuality)}`;
  if (state.beerOk && state.foamOk) return `비율이 맞았어요 · ${expected}`;
  if (!state.canFinish) return `맥주를 더 채우세요 · ${state.foamSec ? '' : '거품 없음 · '}${expected}`;
  if (!state.foamSec) return `거품을 더할 수 있어요 · ${expected}`;
  const message = !state.beerOk
    ? state.beerSec < DRINK.beerRange[0] ? '맥주가 적어요' : '맥주가 많아요'
    : state.foamSec < DRINK.foamRange[0] ? '거품이 적어요' : '거품이 많아요';
  return `${message} · ${expected}`;
}

function updateDrinkPanel(activeScreen, now = performance.now()) {
  const onDrinkScreen = activeScreen === 'SCR-SVC-DRINK';
  const combined = hasMenu('highball');
  drinkPanel.classList.toggle('is-d4', combined);
  R.setObjectEnabled?.('drinkStation', true);
  R.setObjectEnabled?.('drinkGlassDeck', true);
  R.setObjectEnabled?.('glassRack', true);
  R.setObjectEnabled?.('drinkLeverDrag', true);
  R.setObjectEnabled?.('drinkPlacedGlass', glassPlaced);
  R.setObjectEnabled?.('drinkBeerLiquid', glassPlaced);
  R.setObjectEnabled?.('drinkBeerVfx', glassPlaced);
  drinkPanel.hidden = !onDrinkScreen;
  beerPanel.hidden = combined && !onDrinkScreen;
  updateHighballPanel(onDrinkScreen && combined);
  if (combined) updateHighballSceneMotion(activeScreen);
  const s = pour.state();
  const visualFill = drinkVisualFill(s);
  const guide = beerGuideMessage(s);
  if (beerHint.textContent !== guide) beerHint.textContent = guide;
  beerPanel.classList.toggle('is-overflow', s.phase === 'overflow');
  beerLiquid?.setState({
    beerFill: visualFill.beerFill,
    foamFill: visualFill.foamFill,
    overflow: s.phase === 'overflow',
  });
  beerCoreVfx?.setState({
    active: s.active,
    foamFill: visualFill.foamFill,
    overflow: s.phase === 'overflow',
    finished: s.phase === 'ready' && s.beerOk && s.foamOk,
  });
  if (!onDrinkScreen) return;
  const beerH = visualFill.beerFill * GLASS_PX;
  const foamH = visualFill.foamFill * GLASS_PX;
  beerEl.style.height = `${beerH}px`;
  foamEl.style.height = `${foamH}px`;
  foamEl.style.bottom = `${beerH}px`;
  finishBtn.disabled = !s.canFinish;
  overflowEl.hidden = s.phase !== 'overflow';
  if (s.phase === 'overflow') { stampEl.hidden = false; stampEl.textContent = '넘침'; stampEl.className = 'stamp q-Fail'; }
  else stampEl.hidden = true;
}
function storeBeer(quality) {
  if (!quality) return;
  dock.add({ menuId: 'beer', menu: '생맥주', quality, zone: 'drink' });
  glassPlaced = false;
  pour.reset();
  persistFirstOrderRuntime();
  showHint(quality === 'Fail'
    ? '실패 등급 생맥주를 보관했어요 · 이대로 내면 손님이 떠나요'
    : `${qualityLabel(quality)} 생맥주를 음료 픽업대에 올렸어요`);
  render();
}

function finishDrink() {
  const state = pour.state();
  if (!state.canFinish) {
    showHint(beerGuideMessage(state));
    return;
  }
  storeBeer(pour.finish());
}

function discardDrink() {
  if (!pour.state().overflow) return;
  pour.discard();
  pour.reset();
  glassPlaced = false;
  persistFirstOrderRuntime();
  showHint('잔을 비웠어요');
  render();
}

finishBtn.addEventListener('click', finishDrink);
drinkPanel.querySelector('.glass').addEventListener('click', finishDrink);
drinkPanel.querySelector('[data-act="serve-low"]').addEventListener('click', () => storeBeer(pour.serveOverflow()));
drinkPanel.querySelector('[data-act="discard"]').addEventListener('click', discardDrink);

const instantPanel = el('instantPanel');
const instantArtScene = el('instantArtScene');
const cabbageSaladPrepare = el('cabbageSaladPrepare');
const cabbageSaladProgress = el('cabbageSaladProgress');
const instantMessage = el('instantMessage');

function beginInstantPreparation(now = performance.now()) {
  if (!hasMenu('cabbage-salad') || director.activeScreenId() !== 'SCR-SVC-INSTANT') return false;
  if (!instantStation.begin(now)) return false;
  instantMessage.textContent = '사라다 담는 중';
  cabbageSaladPrepare.classList.add('is-holding');
  render();
  return true;
}

function releaseInstantPreparation() {
  const completed = instantStation.release();
  cabbageSaladPrepare.classList.remove('is-holding');
  if (!completed) instantMessage.textContent = '접시에 담으려면 2.5초 동안 계속 누르세요';
  render();
  return completed;
}

function cancelInstantPreparation() {
  const changed = instantStation.cancel();
  cabbageSaladPrepare.classList.remove('is-holding');
  if (changed) instantMessage.textContent = '담기를 멈췄어요 · 처음부터 다시 눌러 주세요';
  return changed;
}

cabbageSaladPrepare.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || !beginInstantPreparation()) return;
  cabbageSaladPrepare.setPointerCapture?.(event.pointerId);
  event.preventDefault();
});
cabbageSaladPrepare.addEventListener('pointerup', releaseInstantPreparation);
cabbageSaladPrepare.addEventListener('pointercancel', cancelInstantPreparation);
cabbageSaladPrepare.addEventListener('lostpointercapture', cancelInstantPreparation);
cabbageSaladPrepare.addEventListener('pointermove', event => {
  if (instantStation.view().phase !== 'holding') return;
  const rect = cabbageSaladPrepare.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right
    || event.clientY < rect.top || event.clientY > rect.bottom) cancelInstantPreparation();
});
cabbageSaladPrepare.addEventListener('blur', cancelInstantPreparation);
cabbageSaladPrepare.addEventListener('keydown', (event) => {
  if (!['Enter', ' '].includes(event.key) || event.repeat) return;
  if (beginInstantPreparation()) event.preventDefault();
});
cabbageSaladPrepare.addEventListener('keyup', (event) => {
  if (!['Enter', ' '].includes(event.key)) return;
  event.preventDefault();
  releaseInstantPreparation();
});

function updateInstantPanel(activeScreen) {
  const show = hasMenu('cabbage-salad') && activeScreen === 'SCR-SVC-INSTANT';
  instantPanel.hidden = !show;
  instantArtScene.hidden = !show;
  const state = instantStation.view();
  cabbageSaladProgress.style.setProperty('--instant-progress', `${state.ratio * 360}deg`);
  cabbageSaladProgress.setAttribute('aria-valuenow', String(Math.round(state.ratio * 100)));
  cabbageSaladPrepare.classList.toggle('is-holding', state.phase === 'holding');
}

// ── 상태 → 장면·HUD ──────────────────────────────────────────
const slotIndexOf = (key) => SLOT_KEYS.indexOf(key);
function shouldShow(key) {
  const active = director.activeScreenId();
  if (SCREEN_OF[key] !== active) return false;
  if (INGREDIENT_TRAYS[key] && specialFor(cook.selectedMenuId())) return false;
  if (key === 'binTorikawa') return hasMenu('kawa');
  const si = slotIndexOf(key);
  if (si >= 0) return si < cook.slotCount() && cook.slotViews(performance.now())[si].status !== 'empty';
  return true;
}

function extraKind(customerId) {
  const variant = actorVariant(customerId);
  if (variant === 'solo') return 'solo';
  if (variant) return 'office';
  if (/^D[1-6]-(OFFICE|COMMUTER)/.test(customerId ?? '')) return 'office';
  if (/^D[1-6]-SOLO/.test(customerId ?? '')) return 'solo';
  return null;
}

function tsukiokaArtFor(seat, nowMs) {
  if (!seat || seat.departureCause) return runtimeAssets.TSUKIOKA_WAITING;
  const view = businessView();
  // D1 전용 손 프레임에는 네기마·맥주가 이미 그려져 있다. 다른 메뉴로 대체하지 않는다.
  const servedBeer = seatHasServedMenu(view, seat, 'beer');
  const servedSkewer = seatHasServedMenu(view, seat, 'negima');
  if (seat.phase === 'eating' || seat.phase === 'done') {
    if (servedBeer && servedSkewer) return resolveD1ReceivedEatingFrame(runtimeAssets, nowMs);
    if (servedBeer) return runtimeAssets.TSUKIOKA_PARTIAL_BEER;
    if (servedSkewer) return runtimeAssets.TSUKIOKA_RECEIVED_EATING;
  }
  const order = view?.orders.find((item) => item.orderId === seat.orderId);
  const partiallyServed = order?.lines.some((line) => line.served > 0)
    && order.lines.some((line) => line.remaining > 0);
  if (partiallyServed && servedBeer) return runtimeAssets.TSUKIOKA_PARTIAL_BEER;
  if (partiallyServed && servedSkewer) return runtimeAssets.TSUKIOKA_RECEIVED_EATING;
  return runtimeAssets.TSUKIOKA_WAITING;
}


function updateTsukiokaArt(nowMs = visualNowMs(), resolvedArt = null) {
  if (seatedTsukioka) {
    R.setObjectVisible('custTsukioka', false);
    return null;
  }
  const view = businessView();
  const seat = view?.seats.find((item) => item.customerId === 'REGULAR_TSUKIOKA');
  const visible = !!seat && director.activeScreenId() === 'SCR-SVC-CUSTOMERS'
    && ((departureCutsceneActive && activeStoryCustomerId === 'REGULAR_TSUKIOKA') || (
      !!seat?.occupied
      && !seat.cleanupNeeded
      && !['empty', 'leaving', 'cleanup'].includes(seat.phase)
    ));
  R.setObjectVisible('custTsukioka', visible && ACTIVE_DAY_ID === 'd1');
  if (ACTIVE_DAY_ID !== 'd1') return resolvedArt;
  if (!visible) return null;
  const art = resolvedArt ?? tsukiokaArtFor(seat, nowMs);
  R.setArtUrl('custTsukioka', art.url);
  // 교대로 뜨는 짝 프레임(먹기 ↔ 마시기)을 미리 받아 둔다.
  for (const companion of art.companions ?? []) R.warmTexture(companion.url);
  const holdingBeer = art.id === runtimeAssets.TSUKIOKA_PARTIAL_BEER.id
    || art.frameRole === 'drink-frame';
  // actor 프레임은 매 rAF마다 바뀐다. 같은 프레임에서 테이블 잔도 함께 숨겨
  // 손과 테이블에 잔이 한 프레임이라도 중복되는 현상을 막는다.
  R.setSeatBeerVisible(seat.seatId, (
    seatHasServedMenu(view, seat, 'beer') || seatHasServedMenu(view, seat, 'highball')
  ) && !holdingBeer && !seat.departureCause);
  const genericActor = R.seatActorMesh[seat.seatId];
  if (genericActor) genericActor.visible = false;
  return art;
}

function servedSpecialPlate(view, seat) {
  if (!todaySpecial || !seatHasServedMenu(view, seat, todaySpecial.id)) return null;
  // 츠쿠네와 세세리는 주문마다 양념이 다르다. 옛 저장에 수령 내역이 없으면 그 주문의 제공 줄을 읽는다.
  const receipt = view.serviceHistory?.find(entry => entry.orderId === seat.orderId
    && entry.customerId === seat.customerId && entry.menuId === todaySpecial.id);
  const seasoning = receipt?.seasoning ?? view.orders.find(order => order.orderId === seat.orderId)
    ?.lines.find(line => line.menuId === todaySpecial.id && line.served > 0)?.seasoning ?? todaySpecial.seasoning;
  return specialImage(todaySpecial.id, undefined, 'plate', seasoning === 'tare');
}

function syncCustomers() {
  const view = businessView();
  const seats = view?.seats ?? [];
  if (cleanupSeatId && !seats.find((seat) => seat.seatId === cleanupSeatId)?.cleanupNeeded) {
    cleanupSeatId = null;
  }
  // D1만 첫 손님 단독 구도를 유지한다. D2 이후 대화는 실제 동석 인물·좌석을 보존한다.
  const onCustomers = director.activeScreenId() === 'SCR-SVC-CUSTOMERS'
    && !(!seatedTsukioka && departureCutsceneActive && ACTIVE_DAY_ID === 'd1' && activeStoryCustomerId === 'REGULAR_TSUKIOKA');
  const nowMs = visualNowMs();
  const tsukiokaSeat = seats.find((item) => item.customerId === 'REGULAR_TSUKIOKA');
  // D1 keeps its tutorial composition. Later days use fixed left-to-right seats,
  // so any regular or party can arrive without moving the other guests.
  if (tsukiokaSeat) tsukiokaSeatedBefore = true;
  const desiredSeatLayout = ACTIVE_DAY_ID === 'd1' && (tsukiokaSeat || !tsukiokaSeatedBefore)
    ? 'tsukioka'
    : ACTIVE_DAY_ID === 'd1' ? 'centered-guests' : 'sequential-guests';
  if (seats.every((seat) => !seat.occupied)) R.setSeatLayoutMode(desiredSeatLayout);
  const tsukiokaArt = tsukiokaSeat ? tsukiokaArtFor(tsukiokaSeat, nowMs) : null;
  for (const seatId of SEAT_IDS) {
    const seat = seats.find((item) => item.seatId === seatId);
    const servedNegima = seatHasServedMenu(view, seat, 'negima');
    const servedMomo = seatHasServedMenu(view, seat, 'momo');
    const servedKawa = seatHasServedMenu(view, seat, 'kawa');
    const servedSalad = seatHasServedMenu(view, seat, 'cabbage-salad');
    const specialPlate = servedSpecialPlate(view, seat);
    const servedGrilledFood = servedNegima || servedMomo || servedKawa || !!specialPlate;
    // 손님 자세는 구운 꼬치를 받았을 때만 먹는 그림으로 바뀐다. 사라다는 접시만 놓인다.
    const servedSkewer = servedNegima && !seat.departureCause;
    const servedHighball = seatHasServedMenu(view, seat, 'highball');
    const servedBeer = !seat?.departureCause && seatHasServedMenu(view, seat, 'beer');
    const kind = extraKind(seat?.customerId);
    const portrait = customerPortrait(seat?.customerId);
    const identityArt = storyGuestArt.resolve({ customerId: seat?.customerId, phase: seat?.phase,
      servedNegima: servedSkewer, servedBeer, nowMs });
    const officeArt = kind === 'office'
      ? identityArt ?? resolveD1OfficeCustomerFrame(runtimeAssets.COMMUTER_CUSTOMER, {
        customerId: officeFrameId(seat.customerId),
        phase: seat.phase,
        servedNegima: servedSkewer,
        servedBeer,
        nowMs,
      })
      : null;
    const soloArt = kind === 'solo'
      ? identityArt ?? resolveD1SoloCustomerFrame(runtimeAssets.SOLO_CUSTOMER, {
        servedSkewer,
        servedBeer,
        nowMs,
      })
      : null;
    const tsukiokaHoldingBeer = seat?.customerId === 'REGULAR_TSUKIOKA'
      && (tsukiokaArt?.id === runtimeAssets.TSUKIOKA_PARTIAL_BEER.id
        || tsukiokaArt?.frameRole === 'drink-frame');
    const officeHoldingBeer = isD1OfficeBeerFrame(officeArt);
    const soloHoldingBeer = isD1SoloBeerFrame(soloArt) || isD1OfficeBeerFrame(soloArt);
    const storyGuestPresent = departureCutsceneActive && !!seat?.customerId
      && (seat.customerId === activeStoryCustomerId || seat.phase === 'leaving');
    const customerPresent = (storyGuestPresent && !seat.departureCause) || (!!seat?.occupied
      && !seat.cleanupNeeded
      && !['empty', 'leaving', 'cleanup'].includes(seat.phase));
    const dirtyTable = (!storyGuestPresent || seat?.departureCause) && Boolean(seat?.cleanupNeeded || seat?.phase === 'leaving');
    R.setSeatPlateUrl(
      seatId,
      specialPlate ?? (servedKawa && !servedNegima
        ? D5_KAWA_RUNTIME_URLS.servedPlate
        : servedMomo && !servedNegima
          ? D2_MOMO_RUNTIME_URLS.servedPlate
          : '/assets/core/customer/pr-served-negima-plate-r2-b1.png'),
    );
    R.setSeatFoodLayout(seatId, { grilled: servedGrilledFood, salad: servedSalad });
    R.setSeatPlateVisible(seatId, onCustomers && customerPresent && servedGrilledFood);
    R.setSeatSaladVisible(seatId, onCustomers && customerPresent && servedSalad);
    R.setSeatBeerUrl(
      seatId,
      servedHighball ? D4_MENU_ART_URLS.servedHighball : servedBeerCounterUrl,
    );
    R.setSeatBeerVisible(seatId, onCustomers && customerPresent
      && (servedBeer || servedHighball) && (portrait || (!tsukiokaHoldingBeer && !officeHoldingBeer && !soloHoldingBeer)));
    R.setSeatEmptyDishesVisible(seatId, onCustomers && dirtyTable);
    R.setSeatCleanupOverlayVisible(seatId, onCustomers && cleanupSeatId === seatId);
    const target = R.objectMesh[`seatServe:${seatId}`];
    if (target) {
      target.visible = onCustomers && !!seat
        && (seat.canOrder || seat.canServe || seat.cleanupNeeded);
    }
    const actor = R.seatActorMesh[seatId];
    if (actor) {
      if (portrait) {
        R.setSeatActorTexture(seatId, portrait.url);
        R.setSeatActorFrame(seatId, { portrait });
      } else if (seat?.customerId === 'REGULAR_TSUKIOKA' && ACTIVE_DAY_ID !== 'd1') {
        R.setSeatActorTexture(seatId, tsukiokaArt.url);
        R.setSeatActorFrame(seatId, { scale: 1, offsetY: 256 / 1080, offsetX: 0.5 - 1086 / 1920 });
      } else if (kind === 'office') {
        for (const companion of officeArt?.companions ?? []) R.warmTexture(companion.url);
        R.setSeatActorTexture(seatId, officeArt?.url ?? runtimeAssets.COMMUTER_CUSTOMER.url);
        R.setSeatActorFrame(seatId, officeActorFrame(seat.customerId));
      } else if (kind === 'solo') {
        for (const companion of soloArt?.companions ?? []) R.warmTexture(companion.url);
        R.setSeatActorTexture(seatId, soloArt?.url ?? runtimeAssets.SOLO_CUSTOMER.url);
        R.setSeatActorFrame(seatId, EXTRA_ACTOR_FRAME.solo);
      } else if (actor.material.map) {
        actor.material.map = null;
        actor.material.needsUpdate = true;
        R.setSeatActorFrame(seatId, EXTRA_ACTOR_FRAME.empty);
      }
    }
    const bubble = document.querySelector(`[data-testid="bubble-${seatId}"]`);
    if (bubble) {
      if (kind) {
        delete bubble.dataset.placeholder;
        bubble.dataset.componentId = kind === 'office'
          ? 'customers.actor.commuter'
          : 'customers.actor.solo';
        bubble.dataset.requiredAssetId = EXTRA_ASSET[kind];
      } else {
        delete bubble.dataset.placeholder;
        delete bubble.dataset.componentId;
        delete bubble.dataset.requiredAssetId;
      }
    }
  }
  const displaySeats = visualSeatIds(R).map(seatId => seats.find(seat => seat.seatId === seatId))
    .filter(Boolean).map(seat => ({
      ...seat,
      guestLabel: seat.occupied ? serviceGuestLabel(seat) : '',
      requestLabel: requestLabel(seat, view.returnRequest),
      orderTargetId: seat.canOrder ? serveTargetButtons.get(seat.seatId).button.id : null,
      orderBlock: seat.canOrder ? orderRequest(view, seat).block : '',
      serveEligible: seatCanReceiveSelected(seat),
    }));
  customers.apply(displaySeats, { actorsVisible: onCustomers });
  if (departureCutsceneActive) {
    for (const seat of seats) {
      if ((seat.customerId === activeStoryCustomerId || seat.phase === 'leaving')
        && !(!seatedTsukioka && ACTIVE_DAY_ID === 'd1' && seat.customerId === 'REGULAR_TSUKIOKA')) {
        const actor = R.seatActorMesh[seat.seatId];
        if (actor) actor.visible = true;
      }
    }
  }
  updateTsukiokaArt(nowMs, tsukiokaArt);
}

function render() {
  const now = performance.now();
  for (const key of Object.keys(SCREEN_OF)) {
    R.setObjectVisible(key, shouldShow(key));
  }
  // 그릴 칸 익힘 색 폴백(셰이더 로드 전)
  const views = cook.slotViews(now);
  syncAssemblyVisual();
  renderGrillWaitingControl(views);
  renderGrillFinishedInventory();
  renderGrillFinishes(cook.pendingFinishes());
  // 클릭 결과를 다음 rAF까지 미루지 않는다. 0.3초 뒤집기 잠금처럼 짧은 상태도
  // 입력과 같은 렌더에서 DOM에 반영돼야 저사양·소형 화면에서도 건너뛰지 않는다.
  updateGrillStatus(now, views);
  for (const key of SLOT_KEYS) {
    const i = slotIndexOf(key);
    const mesh = R.objectMesh[key];
    if (mesh && views[i] && views[i].cooking && mesh.material.color) {
      const c = { under: 0xd98a5f, perfect: 0xc97a2a, over: 0x8a5220, burnt: 0x2a1a10 }[views[i].doneness] ?? 0xd98a5f;
      mesh.material.color.setHex(c);
    }
  }

  el('svcStation').textContent = SCREEN_BY_ID[director.activeScreenId()].name;
  renderReceipts();
  renderBusiness();
  updateDrinkPanel(director.activeScreenId());
  updateInstantPanel(director.activeScreenId());
  syncCustomers();
  renderServeTargets();
  renderOrderHud();
  for (const btn of document.querySelectorAll('.quick-nav button')) {
    const selected = btn.dataset.screen === director.activeScreenId();
    btn.classList.toggle('active', selected);
    btn.setAttribute('aria-pressed', String(selected));
  }
  el('navLeft').disabled = !director.canLeft();
  el('navRight').disabled = !director.canRight();
  businessRenderDue = false;
}

const ASSEMBLY_TARE_TINT = new THREE.Color(0x5e281a);

function setAssemblyTareTint(instance, amount, { ingredientsOnly = false } = {}) {
  const normalized = Math.max(0, Math.min(1, Number(amount) || 0));
  if (typeof instance?.setTare === 'function') {
    instance.setTare(normalized);
    return;
  }
  instance?.root?.traverse((node) => {
    if (!node.isMesh) return;
    if (ingredientsOnly) {
      let parent = node;
      let ingredient = false;
      while (parent && parent !== instance.root) {
        if (/^(chicken|green-onion)-\d{2}$/.test(parent.name)) {
          ingredient = true;
          break;
        }
        parent = parent.parent;
      }
      if (!ingredient) return;
    }
    for (const material of (Array.isArray(node.material) ? node.material : [node.material])) {
      if (!material?.color) continue;
      material.userData.assemblyTareBaseColor ??= material.color.clone();
      material.color.copy(material.userData.assemblyTareBaseColor).lerp(
        ASSEMBLY_TARE_TINT,
        normalized * 0.22,
      );
    }
  });
}

function syncAssemblyVisual() {
  const onAssembly = director.activeScreenId() === 'SCR-SVC-ASSEMBLY';
  const selectedMenuId = cook.selectedMenuId();
  if (baseBins) baseBins.visible = onAssembly && !specialFor(selectedMenuId);
  // 닭껍질을 처음 집을 때부터 세 번째 재료함이 있는 도마를 쓴다.
  R.setArtAsset('workbench', hasMenu('kawa')
    ? COOKING_ART.torikawaAssemblyStation
    : COOKING_ART.assemblyStation);
  const negimaReady = rawNegimaRuntime.status === 'ready';
  const momoReady = momoRuntime.status === 'approved';
  const kawaReady = kawaRuntime.status === 'approved';
  const progress = cook.assemblyProgress();
  const assembledTare = progress.complete && progress.tarePrepared;
  if (assemblyNegimaInstances.build) {
    // 네기마 조립 compositor가 가진 온전한 3D 대나무 꼬치를 모든 꼬치 메뉴의 공통
    // 베이스로 유지한다. 모모·토리카와 단계 PNG는 재료만 얹고 자체 막대는 그리지 않는다.
    const usesCommonSkewerBase = ['negima', 'momo', 'kawa'].includes(selectedMenuId);
    assemblyNegimaInstances.build.setIngredientCount(
      selectedMenuId === 'negima' ? progress.index : 0,
    );
    assemblyNegimaInstances.build.holder.visible = onAssembly && negimaReady && usesCommonSkewerBase;
    setAssemblyTareTint(
      assemblyNegimaInstances.build,
      selectedMenuId === 'negima' && assembledTare ? 1 : 0,
      { ingredientsOnly: true },
    );
  }
  if (momoInstances.build) {
    momoInstances.build.setIngredientCount(progress.index);
    momoInstances.build.holder.visible = onAssembly && momoReady && selectedMenuId === 'momo';
    setAssemblyTareTint(momoInstances.build, selectedMenuId === 'momo' && assembledTare ? 1 : 0);
  }
  if (kawaInstances.build) {
    kawaInstances.build.setIngredientCount(progress.index);
    kawaInstances.build.holder.visible = onAssembly && kawaReady && selectedMenuId === 'kawa';
    setAssemblyTareTint(kawaInstances.build, selectedMenuId === 'kawa' && assembledTare ? 1 : 0);
  }
  const waitingItems = cook.waitingItems();
  const waitingProducts = cook.waitingProducts();
  specialArt?.assembly(onAssembly, progress, waitingProducts);
  assemblyNegimaInstances.tray.forEach((instance, index) => {
    instance.holder.visible = onAssembly && negimaReady && waitingItems[index] === 'negima';
    setAssemblyTareTint(instance, waitingProducts[index]?.seasoning === 'tare' ? 1 : 0);
  });
  momoInstances.tray.forEach((instance, index) => {
    instance.holder.visible = onAssembly && momoReady && waitingItems[index] === 'momo';
    setAssemblyTareTint(instance, waitingProducts[index]?.seasoning === 'tare' ? 1 : 0);
  });
  kawaInstances.tray.forEach((instance, index) => {
    instance.holder.visible = onAssembly && kawaReady && waitingItems[index] === 'kawa';
    setAssemblyTareTint(instance, waitingProducts[index]?.seasoning === 'tare' ? 1 : 0);
  });
}

function assemblyInstanceGeometry(instance) {
  if (!instance) return null;
  instance.root.updateWorldMatrix(true, true);
  const screenPoint = (name) => {
    const node = instance.root.getObjectByName(name);
    if (!node) return null;
    return R.projectToScreen(node.getWorldPosition(new THREE.Vector3()));
  };
  return {
    handle: screenPoint('handle'),
    tip: screenPoint('tip'),
    slots: Array.from({ length: 5 }, (_, index) => (
      screenPoint(`slot-${String(index + 1).padStart(2, '0')}`)
    )),
  };
}

function renderGrillWaitingControl(slotViews) {
  const onGrill = director.activeScreenId() === 'SCR-SVC-GRILL';
  const onCustomers = director.activeScreenId() === 'SCR-SVC-CUSTOMERS';
  const waitingByMenu = Object.fromEntries(Object.keys(grillWaitingActions).map((menuId) => [menuId, {
    salt: cook.waitingCount(menuId, 'salt'),
    tare: cook.waitingCount(menuId, 'tare'),
  }]));
  const hasEmptySlot = slotViews.some((slot) => slot.status === 'empty');
  const tareUnlocked = unlocks.tareAvailable;
  grillInventory.hidden = !onGrill;
  // The prepared inventory is shared state, but selecting it is a customer-station action.
  // Keep the stock while hiding the service-counter art from every work station.
  dockShelf.classList.toggle('station-context-hidden', !onCustomers);
  dockShelf.setAttribute('aria-hidden', String(!onCustomers));
  const syncCard = (menuId, card, countEl, hintEl) => {
    const counts = waitingByMenu[menuId];
    const count = counts.salt + counts.tare;
    const label = MENU_LABEL[menuId] ?? '꼬치';
    card.hidden = !unlocks.skewerMenuIds.includes(menuId);
    const disabled = !onGrill || count === 0 || !hasEmptySlot;
    card.classList.toggle('is-disabled', disabled);
    card.dataset.waitingCount = String(count);
    card.dataset.hasEmptySlot = String(hasEmptySlot);
    countEl.textContent = `× ${count}`;
    hintEl.textContent = count === 0
      ? `조립대에서 ${label}를 완성해 주세요`
      : hasEmptySlot
        ? tareUnlocked ? `소금 ${counts.salt} · 타레 ${counts.tare}` : `소금 ${counts.salt}`
        : '그릴에 빈자리가 나면 올릴 수 있어요';
    for (const [seasoning, button] of Object.entries(grillWaitingActions[menuId])) {
      const seasoningCount = counts[seasoning];
      button.hidden = (seasoning === 'tare' && !tareUnlocked)
        || (card === specialCard && !['both', seasoning].includes(todaySpecial.seasoning));
      button.disabled = disabled || seasoningCount === 0;
      button.dataset.waitingCount = String(seasoningCount);
      grillWaitingActionCounts[menuId][seasoning].textContent = `× ${seasoningCount}`;
      const seasoningLabel = seasoning === 'tare' ? '타레' : '소금';
      button.setAttribute('aria-label', seasoningCount === 0
        ? `${seasoningLabel} ${label}. 대기 중인 꼬치 없음.`
        : hasEmptySlot
          ? `${seasoningLabel} ${label}. 대기 ${seasoningCount}개. 첫 빈 그릴 칸에 올리기.`
          : `${seasoningLabel} ${label}. 대기 ${seasoningCount}개. 빈 그릴 칸 없음.`);
    }
  };
  syncCard('negima', grillWaitingNegima, grillWaitingNegimaCount, grillWaitingNegimaHint);
  syncCard('momo', grillWaitingMomo, grillWaitingMomoCount, grillWaitingMomoHint);
  syncCard('kawa', grillWaitingKawa, grillWaitingKawaCount, grillWaitingKawaHint);
  if (specialCard) syncCard(todaySpecial.id, specialCard, el('grillWaitingSpecialCount'), el('grillWaitingSpecialHint'));
}

const GRILL_QUALITY_ORDER = Object.freeze(['Perfect', 'Good', 'OK', 'Fail']);
const GRILL_QUALITY_LABEL = Object.freeze({
  Perfect: '완벽',
  Good: '좋음',
  OK: '보통',
  Fail: '실패',
});

function renderGrillFinishedInventory() {
  const skewerItems = dock.items().filter((item) => unlocks.skewerMenuIds.includes(item.menuId));
  grillFinishedInventoryCount.textContent = `총 ${skewerItems.length}개`;
  grillFinishedQualityList.innerHTML = '';

  if (skewerItems.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'grill-inventory-empty';
    empty.innerHTML = '<strong>아직 다 구운 꼬치가 없어요</strong><span>그릴에서 꺼낸 꼬치는 종류와 품질별로 여기에 모여요.</span>';
    grillFinishedQualityList.appendChild(empty);
    return;
  }

  const grouped = new Map();
  for (const item of skewerItems) {
    const key = `${item.menu}\u0000${item.label}`;
    if (!grouped.has(key)) grouped.set(key, { menuId: item.menuId, count: 0 });
    grouped.get(key).count++;
  }
  const labels = [...grouped.keys()].sort((a, b) => {
    const [aMenu, aQuality] = a.split('\u0000');
    const [bMenu, bQuality] = b.split('\u0000');
    if (aMenu !== bMenu) return aMenu.localeCompare(bMenu, 'ko');
    const ai = GRILL_QUALITY_ORDER.indexOf(aQuality);
    const bi = GRILL_QUALITY_ORDER.indexOf(bQuality);
    return (ai < 0 ? GRILL_QUALITY_ORDER.length : ai) - (bi < 0 ? GRILL_QUALITY_ORDER.length : bi);
  });
  for (const key of labels) {
    const [menuLabel, label] = key.split('\u0000');
    const card = document.createElement('div');
    card.className = `grill-finished-quality grill-finished-quality--${label.toLowerCase()}`;
    card.dataset.quality = label;
    card.dataset.menu = menuLabel;
    card.setAttribute('role', 'listitem');

    const marker = document.createElement('span');
    marker.className = 'grill-finished-quality-marker';
    marker.setAttribute('aria-hidden', 'true');
    card.append(marker);
    const group = grouped.get(key);
    const icon = specialIcons[group.menuId];
    if (icon) {
      const image = document.createElement('img');
      image.alt = '';
      image.src = icon;
      card.append(image);
    }

    const copy = document.createElement('span');
    copy.className = 'grill-finished-quality-copy';
    const menu = document.createElement('strong');
    menu.textContent = menuLabel;
    const quality = document.createElement('span');
    quality.textContent = GRILL_QUALITY_LABEL[label] ?? label;
    copy.append(menu, quality);

    const count = document.createElement('strong');
    count.className = 'grill-finished-quality-count';
    count.textContent = `× ${group.count}`;
    card.append(copy, count);
    grillFinishedQualityList.appendChild(card);
  }
}

function renderReceipts() {
  const ol = el('receipts');
  ol.innerHTML = '';
  const { index, menuId, complete, seasoning, tarePrepared } = cook.assemblyProgress();
  const recipe = cook.currentRecipe();
  const learning = !complete && shouldShowAssemblyTutorial(menuId, cook.learnedMenuIds());
  for (const [key, ingredient] of Object.entries(INGREDIENT_TRAYS)) {
    labelEls[key].dataset.next = String(learning && !complete && recipe[index] === ingredient);
  }
  labelEls.jigSkewer.dataset.relevant = String(complete && (seasoning !== 'tare' || tarePrepared));

  // 같은 부위만 반복하면 수량으로, 재료를 번갈아 끼우면 순서로 보여 준다.
  const repeated = recipe.every(ingredient => ingredient === recipe[0]);
  ol.dataset.tutorial = String(learning);
  if (learning && !repeated) {
    recipe.forEach((ingredient, i) => {
      const li = document.createElement('li');
      const name = ingredientName(ingredient);
      const shortName = ingredient === INGREDIENT.LEEK ? '파' : name[0];
      li.textContent = i < index ? '✓' : i === index ? name : shortName;
      li.dataset.testid = `order-slot-${i}`;
      li.setAttribute('aria-label', `${i + 1}번째 ${name}${i < index ? ' 완료' : ''}`);
      if (i < index) li.classList.add('done');
      if (i === index) {
        li.classList.add('next');
        li.setAttribute('aria-current', 'step');
      }
      ol.appendChild(li);
    });
  }
  if (learning && repeated) {
    const progress = document.createElement('li');
    progress.textContent = `${ingredientName(recipe[0])} ${index}/${recipe.length}`;
    progress.dataset.testid = `${menuId}-assembly-progress`;
    progress.className = 'part-count';
    ol.appendChild(progress);
  }
  const w = document.createElement('li');
  const waiting = cook.waitingProducts().map((item) => skewerLabel(item.menuId, item.seasoning));
  const waitingCounts = new Map();
  for (const label of waiting) waitingCounts.set(label, (waitingCounts.get(label) ?? 0) + 1);
  w.dataset.testid = 'wait-count';
  const stock = [...waitingCounts].map(([label, count]) => `${label} ×${count}`);
  w.textContent = ['그릴 대기', ...stock].join(' · ');
  ol.appendChild(w);
}
function renderOrderHud() {
  const customers = director.activeScreenId() === 'SCR-SVC-CUSTOMERS';
  renderStationTickets(customers ? null : businessView(), dock.items(), dock.selectedId(), visualSeatIds(R));
  if (!customers || !visitTarget) return;
  const { seatId, orderId, customerId } = visitTarget;
  visitTarget = null;
  const seat = businessView()?.seats.find(seat => seat.seatId === seatId);
  if (seat?.orderId !== orderId || seat.customerId !== customerId) return;
  serveTargetButtons.get(seatId)?.button.focus({ preventScroll: true });
  const bubble = el('bubbleLayer').querySelector(`[data-member-seat-ids~="${seatId}"]`);
  if (!reducedPresentationMotion) {
    bubble?.animate([{ outline: '4px solid #ffd478' }, { outline: '4px solid transparent' }], { duration: 850 });
  }
}

let previousOccupiedSeatCount = null;
// 첫 손님이 이미 다녀갔는지. 좌석 배치를 언제 손님용으로 되돌릴지 정한다.
let tsukiokaSeatedBefore = Boolean(restoredFirstOrderRuntime?.business?.customers?.REGULAR_TSUKIOKA);
const customerMotion = new Map();
function updateCustomerMotion(nowMs) {
  const onCustomers = director.activeScreenId() === 'SCR-SVC-CUSTOMERS' && !departureCutsceneActive;
  for (const seat of businessView()?.seats ?? []) {
    if (!seatedTsukioka && ACTIVE_DAY_ID === 'd1' && seat.customerId === 'REGULAR_TSUKIOKA') continue;
    const actor = R.seatActorMesh[seat.seatId];
    if (!actor?.userData.restPosition || !actor.material.map) continue;
    let motion = customerMotion.get(seat.seatId);
    if (!seat.occupied || !seat.customerId || seat.cleanupNeeded) {
      customerMotion.delete(seat.seatId);
      actor.position.copy(actor.userData.restPosition);
      actor.material.opacity = 1;
      continue;
    }
    if (motion?.customerId !== seat.customerId) {
      motion = { customerId: seat.customerId, enteredAt: nowMs, leavingAt: null };
      customerMotion.set(seat.seatId, motion);
    }
    if (seat.phase === 'leaving') motion.leavingAt ??= nowMs;
    const enter = Math.min(1, Math.max(0, (nowMs - motion.enteredAt) / 450));
    const leave = motion.leavingAt === null ? 0 : Math.min(1, (nowMs - motion.leavingAt) / 450);
    const width = actor.geometry.parameters.width;
    const height = actor.geometry.parameters.height;
    const drift = (1 - enter) ** 2 * 0.025 + leave ** 2 * 0.025;
    const breath = Math.sin(nowMs / 800 + Number(seat.seatId.slice(-2))) * 0.0012;
    actor.position.copy(actor.userData.restPosition);
    actor.position.add(new THREE.Vector3(width * drift, height * breath, 0).applyQuaternion(actor.quaternion));
    actor.material.opacity = enter * (1 - leave);
    actor.visible = onCustomers && leave < 1;
  }
}

function syncCustomerAmbience(view) {
  const occupied = view?.seats?.filter((seat) => seat.occupied).length ?? 0;
  // 한 명까지는 대화 없는 조용한 가게다. 두 명부터만 좌석 수에 맞는 군중음을 한 단계씩 켠다.
  const nextCrowd = crowdAmbienceId(occupied);
  for (const id of ['AMB-CROWD-L1', 'AMB-CROWD-L2']) {
    if (id === nextCrowd) loopOn(id);
    else loopOff(id);
  }
  // 빈 가게는 조용해야 한다(interiorAmbienceId 주석 참고).
  const nextInterior = interiorAmbienceId(occupied);
  if (nextInterior) loopOn(nextInterior);
  else loopOff('AMB-SHOP-INTERIOR');
  if (previousOccupiedSeatCount !== null && occupied !== previousOccupiedSeatCount) {
    sfx(occupied > previousOccupiedSeatCount ? 'AMB-DOOR-OPEN' : 'AMB-DOOR-CLOSE');
  }
  previousOccupiedSeatCount = occupied;
}

function renderAssemblyTareControl(activeDayFeatureOpen, progress) {
  const unlocked = activeDayFeatureOpen
    && unlocks.tareAvailable
    && director.activeScreenId() === 'SCR-SVC-ASSEMBLY';
  const panel = el('assemblyTarePanel');
  panel.hidden = !unlocked;
  if (!unlocked) {
    assemblyTareModeSelected = false;
    assemblyTarePointerId = null;
    assemblyTareLastZone = null;
    assemblyTarePaintedZones.clear();
    assemblyTareCursor.classList.remove('is-brushing');
    assemblyTareCursor.hidden = true;
    document.body.classList.remove('assembly-tare-cursor-ready');
    return;
  }

  if (!progress.complete || progress.tarePrepared) assemblyTareModeSelected = false;
  const special = specialFor(progress.menuId);
  const saltOrder = special?.seasoning === 'salt' || (progress.prepTrayId != null && progress.seasoning === 'salt');
  const ready = progress.complete && !progress.tarePrepared && !saltOrder;
  assemblyTarePot.disabled = !ready;
  assemblyTarePot.setAttribute('aria-pressed', String(assemblyTareModeSelected));
  assemblyTarePotArt.src = assemblyTareModeSelected
    ? '/assets/campaign/d3/prop-tare-sauce-pot-open-r2-b1.png'
    : '/assets/campaign/d3/prop-tare-sauce-pot-r2-b1.png';
  assemblyTareCursor.hidden = !assemblyTareReady();
  document.body.classList.toggle('assembly-tare-cursor-ready', assemblyTareReady());

  const status = el('assemblyTareProgress');
  if (saltOrder) status.textContent = special ? `${specialFlavor(special)} 전용` : '소금 주문 · 그대로 이동';
  else if (progress.tarePrepared) status.textContent = '도포 완료 · 쟁반에 옮기기';
  else if (assemblyTareModeSelected) status.textContent = `${progress.tareZones.length}/10칸 · 8칸 이상 칠하기`;
  else if (!progress.complete) status.textContent = special?.seasoning === 'tare' ? '조립 후 타레 필수' : '조립 후 사용';
  else if (progress.seasoning === 'tare') status.textContent = '타레를 선택해 칠하기';
  else status.textContent = '그대로 옮기면 소금구이';
  if (assemblyTarePointerId == null) updateAssemblyTareCoverage(progress.tareZones);
}

function renderBusiness() {
  const view = businessView();
  syncCustomerAmbience(view);
  const activeDayFeatureOpen = businessSession?.ok === true
    && businessSession.completed !== true
    && view?.dayId?.toLowerCase() === ACTIVE_DAY_ID;
  el('recipeBookToggle').disabled = !activeDayFeatureOpen;
  const journal = el('guestJournalToggle');
  journal.toggleAttribute('data-new', view?.encounterCount > notedPairs);
  journal.title = view?.encounterCount ? '오늘 마주친 단골 ' + view.encounterCount + '쌍' : '손님 기록';
  const assembly = cook.assemblyProgress();
  const onAssembly = activeDayFeatureOpen && director.activeScreenId() === 'SCR-SVC-ASSEMBLY';
  const repeatable = cook.learnedMenuIds().has(assembly.menuId)
    && cook.currentRecipe().some((cut, i, recipe) => i && cut === recipe[i - 1]);
  renderSkewerPicker(onAssembly, assembly, repeatable);
  assemblyControls.render(onAssembly, assembly);
  renderPrepTray(onAssembly && ['open', 'closing-drain'].includes(view.phase)
    ? cook.prepOptions(view.orders, dock.items()) : null, assembly);
  renderAssemblyTareControl(activeDayFeatureOpen, assembly);
  el('businessClock').textContent = view?.clock?.label ?? '--:--';
  const manuallyPaused = runtimeSuspensionReasons.has('manual-pause');
  el('businessPhase').textContent = manuallyPaused
    ? '일시정지'
    : (PHASE_LABEL[view?.phase] ?? (businessBootError ? '오류' : '준비'));
  el('businessPhase').setAttribute('aria-pressed', String(manuallyPaused));
  el('runtimePausePanel').hidden = !manuallyPaused;
  const panel = el('postBusinessPanel');
  const action = el('postBusinessAction');
  const completed = view?.phase === 'complete' || businessSession?.completed;
  const resultVisible = completed || view?.phase === 'settlement';
  const showPost = resultVisible || view?.phase === 'charcoal-down';
  if (showPost || view?.phase === 'closing-drain') shopClosing.prepare(resultVisible);
  const playing = shopClosing.playing;
  panel.hidden = !showPost;
  panel.classList.toggle('is-result', resultVisible);
  document.body.classList.toggle('show-stage-result', resultVisible);
  el('resultCard').hidden = playing;
  el('ledgerArt').hidden = !resultVisible || playing;
  el('resultDay').textContent = dayOrdinalDay(serviceDay) + (resultVisible ? '　·　아키의 장부' : '');
  el('resultRewards').hidden = !resultVisible;
  el('resultOverlay').hidden = !completed || playing;
  el('resultSaveStatus').hidden = !resultVisible || completed;
  action.hidden = resultVisible && !settlementSaveError;
  el('postBusinessSummary').hidden = resultVisible;
  if (view?.phase === 'charcoal-down') {
    el('postBusinessTitle').textContent = '오늘 영업을 마칠까요?';
    el('postBusinessSummary').textContent = view.closing.canLowerCharcoal
      ? '숯불을 낮추고 하루를 마무리하세요.' : '불 위의 꼬치를 먼저 꺼내 주세요.';
    action.textContent = '숯불 낮추기';
    action.disabled = !view.closing.canLowerCharcoal;
  }
  if (resultVisible) {
    const campaign = businessSession?.bridge?.getState?.();
    const overlay = el('resultOverlay');
    if (completed && !overlay.dataset.storiesReady) {
      const stories = relationshipButton(campaign);
      if (stories) overlay.prepend(stories);
      overlay.dataset.storiesReady = 'true';
    }
    const saved = campaign?.economy?.settlements?.findLast(item => item.dayId === ACTIVE_DAY_ID);
    // 저장 뒤 다시 연 결과 화면에는 영업 중 상태가 없다. 정산과 함께 기록한 사실만 읽는다.
    const reflection = ACTIVE_DAY_ID === 'd2'
      ? tsukiokaReflection(view?.returnRequest ?? savedTsukiokaRequest(campaign?.story?.flagIds))
      : '';
    const result = stageResult(view?.settlement?.summary, saved);
    el('resultGuestNote').hidden = !reflection && !result.eveningNote;
    el('resultGuestName').hidden = !reflection;
    el('resultGuestText').textContent = reflection || result.eveningNote;
    el('postBusinessTitle').textContent = '영업 종료';
    el('resultSales').textContent = result.revenue?.toLocaleString('ko-KR') ?? '—';
    el('resultTip').textContent = result.tip?.toLocaleString('ko-KR') ?? '—';
    el('resultEarnings').textContent = '+' + result.earnings.toLocaleString('ko-KR');
    el('resultOrders').textContent = result.orders;
    el('resultReputation').textContent = result.signedReputation;
    el('resultReputation').dataset.negative = String(result.reputation < 0);
    el('resultSaveStatus').textContent = settlementSaveError
      ? '저장하지 못했어요. 다시 시도해 주세요.' : '저장 중…';
    action.textContent = finalizing ? '저장 중…' : '저장 다시 시도';
    action.disabled = finalizing;
    el('resultMessage').textContent = dayOrdinalDay(serviceDay) + ' 영업 종료';
    el('continueButton').textContent = serviceNumber ? '오늘의 만남' : ACTIVE_DAY_ID === 'd6' ? '후일담 보기' : '다음 날로';
    el('continueButton').href = ACTIVE_DAY_ID === 'd6'
      ? './s0-d3.html' : './s0-d3.html?post=' + ACTIVE_DAY_ID;
  }
  // The result owns pointer and keyboard focus; hidden cooking controls cannot activate.
  for (const child of document.body.children) {
    if (child === panel || ['SCRIPT', 'STYLE', 'LINK'].includes(child.tagName)) continue;
    if (resultVisible && !child.inert) { child.inert = true; child.dataset.resultInert = 'true'; }
    else if (!resultVisible && child.dataset.resultInert) { child.inert = false; delete child.dataset.resultInert; }
  }
  if (resultVisible) {
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', playing ? 'closingTitle' : 'postBusinessTitle');
    const focusState = playing ? 'closing' : completed ? 'complete' : settlementSaveError ? 'error' : 'saving';
    // 결과로 다시 들어오면 로딩 중 숨겨진 버튼에는 초점을 줄 수 없다.
    if (gameplayPresented && focusState !== resultFocusState) {
      resultFocusState = focusState;
      focusResultControl();
    }
  }

}

function focusResultControl() {
  const target = shopClosing.playing ? 'closingSkip'
    : !el('resultOverlay').hidden ? 'continueButton'
    : !el('postBusinessAction').hidden ? 'postBusinessAction' : 'postBusinessTitle';
  el(target).focus();
}

// ── 비법노트 ────────────────────────────────────────────────
function renderRecipeBook() {
  const container = el('recipeBookEntries');
  container.replaceChildren();
  const menuIds = [...unlocks.menuIds];
  const station = director.activeScreenId();
  const priority = station === 'SCR-SVC-DRINK' ? ['highball', 'beer']
    : station === 'SCR-SVC-INSTANT' ? ['cabbage-salad']
      : station === 'SCR-SVC-ASSEMBLY' || station === 'SCR-SVC-GRILL' ? [cook.selectedMenuId(), ...unlocks.skewerMenuIds]
        : menuIds.filter(id => !previousMenuIds.includes(id));
  menuIds.sort((a, b) => {
    const rank = id => priority.includes(id) ? priority.indexOf(id) : priority.length;
    return rank(a) - rank(b);
  });
  for (const entry of recipeBookEntries({
    menuIds,
    kawaThresholds: cook.menuThresholds('kawa'),
    tareAvailable: unlocks.tareAvailable,
  })) {
    const article = document.createElement('article');
    article.className = 'recipe-book-entry';
    article.dataset.testid = `recipe-book-${entry.menuId}`;
    const title = document.createElement('p');
    title.className = 'recipe-book-entry-title';
    title.textContent = entry.label;
    article.appendChild(title);
    for (const line of entry.lines) {
      const body = document.createElement('p');
      body.className = 'recipe-book-line';
      body.textContent = line;
      article.appendChild(body);
    }
    container.appendChild(article);
  }
}

function setRecipeBookOpen(open) {
  const panel = el('recipeBook');
  const toggle = el('recipeBookToggle');
  if (open) renderRecipeBook();
  panel.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  setRuntimeSuspended('recipe-book', open);
  (open ? el('recipeBookClose') : toggle).focus();
}

el('recipeBookToggle').addEventListener('click', () => {
  setRecipeBookOpen(el('recipeBook').hidden);
});
el('recipeBookClose').addEventListener('click', () => setRecipeBookOpen(false));
window.addEventListener('keydown', (event) => {
  if (event.target?.closest?.('dialog.alley-book, dialog.night-incident')) return;
  if (event.key !== 'Escape' || event.repeat || departureCutsceneActive || document.body.classList.contains('show-stage-result')) return;
  event.preventDefault();
  if (!el('guestJournal').hidden) guestStoryUi.closeJournal();
  else if (!el('recipeBook').hidden) setRecipeBookOpen(false);
  else if (pendingServe && !runtimeIsSuspended()) cancelServeQuantity();
  else {
    setRuntimeSuspended('manual-pause', !runtimeSuspensionReasons.has('manual-pause'));
    render();
    (runtimeSuspensionReasons.has('manual-pause') ? el('runtimePauseResume') : el('businessPhase')).focus();
  }
});

let hintTimeout = null;
function showHint(text) {
  const h = el('hint');
  h.textContent = text;
  h.classList.add('show');
  clearTimeout(hintTimeout);
  hintTimeout = setTimeout(() => h.classList.remove('show'), Math.max(1400, Math.min(4000, text.length * 65)));
}

// ── 입력: 레이캐스트 ─────────────────────────────────────────
const raycaster = new THREE.Raycaster();
const ptr = new THREE.Vector2();
function hitTest(e) {
  const rect = canvas.getBoundingClientRect();
  ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ptr, R.camera);
  const targets = [...CLICKABLE]
    .map((key) => R.interactionMesh[key] ?? R.objectMesh[key] ?? R.artMesh[key])
    .filter((mesh) => mesh?.visible);
  const hit = raycaster.intersectObjects(targets, false)[0];
  return hit ? hit.object.userData.objectKey : null;
}

function setDrinkLeverDragZone(zone, now) {
  if (!activeDrinkLeverDrag || activeDrinkLeverDrag.zone === zone) return;
  pour.release(now);
  if (zone) pour.press(zone, now);
  activeDrinkLeverDrag.zone = zone;
  const companion = zone === 'beer'
    ? DRINK_ART_STATE.leverBeer
    : zone === 'foam'
      ? DRINK_ART_STATE.leverFoam
      : DRINK_ART_STATE.leverNeutral;
  R.setObjectTexture?.('drinkStation', COOKING_ART.drinkStation, companion);
}

function updateDrinkLeverDrag(e) {
  if (!activeDrinkLeverDrag || e.pointerId !== activeDrinkLeverDrag.pointerId) return;
  const zone = drinkLeverZoneForDelta(
    e.clientY - activeDrinkLeverDrag.startY,
    undefined,
    activeDrinkLeverDrag.zone,
  );
  setDrinkLeverDragZone(zone, performance.now());
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || (e.pointerType === 'touch' && !e.isPrimary)
    || runtimeIsSuspended() || director.controlsLocked()) return;
  const key = hitTest(e);
  if (!key) {
    if (director.activeScreenId() === 'SCR-SVC-CUSTOMERS' && dock.selectedId()) {
      dock.select(null);
      persistFirstOrderRuntime();
      render();
    }
    return;
  }
  const now = performance.now();
  if (key === 'drinkPlacedGlass') {
    finishDrink();
    return;
  }
  if (key === 'drinkLeverDrag') {
    if (activeDrinkLeverDrag || pour.state().overflow) return;
    if (!glassPlaced) {
      showHint('빈 잔을 먼저 놓으세요');
      render();
      return;
    }
    activeDrinkLeverDrag = { pointerId: e.pointerId, startY: e.clientY, zone: null };
    canvas.setPointerCapture?.(e.pointerId);
    e.preventDefault();
    return;
  }
  if (key.startsWith('seatServe:')) {
    const seatId = key.slice('seatServe:'.length);
    const seat = seatView(seatId);
    if (seat?.cleanupNeeded) {
      beginCleanupHold(seatId);
      return;
    }
  }
  if (INGREDIENT_TRAYS[key]) {
    canvas.setPointerCapture?.(e.pointerId);
    assemblyControls.press(INGREDIENT_TRAYS[key]);
    return;
  }
  invokeLockedControl(key, now);
});
canvas.addEventListener('pointermove', updateDrinkLeverDrag);
function releaseCleanupHold() {
  if (!cleanupSeatId) return;
  const seatId = cleanupSeatId;
  cleanupSeatId = null;
  if (seatView(seatId)?.cleanupNeeded) {
    dispatchBusiness(D1_UI_INTENT.CANCEL_CLEANUP, { seatId });
    showHint('좌석 정리를 멈췄어요');
  }
  render();
}

function releasePointers(e) {
  assemblyControls.stop();
  const now = performance.now();
  const wasPouring = activeDrinkLeverDrag || pour.state().active;
  if (activeDrinkLeverDrag && e && e.pointerId !== activeDrinkLeverDrag.pointerId) return;
  if (activeDrinkLeverDrag) {
    setDrinkLeverDragZone(null, now);
    if (canvas.hasPointerCapture?.(activeDrinkLeverDrag.pointerId)) {
      canvas.releasePointerCapture(activeDrinkLeverDrag.pointerId);
    }
    activeDrinkLeverDrag = null;
  } else {
    pour.release(now);
  }
  R.setObjectTexture?.('drinkStation', COOKING_ART.drinkStation, DRINK_ART_STATE.leverNeutral);
  if (wasPouring || cleanupSeatId) persistFirstOrderRuntime();
  releaseCleanupHold();
}
window.addEventListener('pointerup', releasePointers);
window.addEventListener('pointercancel', releasePointers);

function runtimeIsSuspended() {
  return runtimeSuspensionReasons.size > 0;
}

function scheduleLoop() {
  if (runtimeIsSuspended() || animationFrameId !== null) return;
  animationFrameId = requestAnimationFrame(loop);
}

function setRuntimeSuspended(reason, suspended) {
  const wasSuspended = runtimeIsSuspended();
  if (suspended) runtimeSuspensionReasons.add(reason);
  else runtimeSuspensionReasons.delete(reason);
  const isSuspended = runtimeIsSuspended();
  if (wasSuspended === isSuspended) return false;

  const now = performance.now();
  if (isSuspended) {
    stationRevealAnimation?.pause();
    cancelInstantPreparation();
    releaseHighballPour(now);
    releasePointers();
    finishAssemblyTareBrush({});
    cook.pause(now);
    pour.pause(now);
    grillSmoke.pause(now);
    director.pause(now);
    R.pause?.(now);
    dispatchBusiness(D1_UI_INTENT.PAUSE);
    businessDeltaMs = 0;
    lastBusinessFrameAt = null;
    suspensionStartedAt = now;
    if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
    document.body.dataset.runtimePaused = 'true';
    persistFirstOrderRuntime();
    render();
    return true;
  }

  cook.resume(now);
  if (stationRevealAnimation?.playState === 'paused') stationRevealAnimation.play();
  pour.resume(now);
  grillSmoke.resume(now);
  director.resume(now);
  R.resume?.(now);
  if (suspensionStartedAt !== null) {
    suspendedVisualOffsetMs += Math.max(0, now - suspensionStartedAt);
  }
  suspensionStartedAt = null;
  dispatchBusiness(D1_UI_INTENT.RESUME);
  businessDeltaMs = 0;
  lastBusinessFrameAt = now;
  delete document.body.dataset.runtimePaused;
  render();
  restoreStoryWorkstation();
  scheduleLoop();
  return true;
}

function blockSuspendedInput(event) {
  if (event.target?.closest?.('dialog.alley-book, dialog.night-incident')) return;
  if (!gameplayPresented) {
    if (event.target?.closest?.('#entry-status')) return;
    event.preventDefault(); event.stopImmediatePropagation(); return;
  }
  if (document.body.classList.contains('show-stage-result')) {
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      const stories = el('resultOverlay').querySelector('.alley-open');
      if (stories && document.activeElement === el('continueButton')) stories.focus();
      else focusResultControl();
      return;
    }
    if (event.target?.closest?.('#postBusinessPanel')) return;
    event.preventDefault(); event.stopImmediatePropagation();
    return;
  }
  if (!runtimeIsSuspended()) return;
  if (event.key === 'Escape') return;
  if (event.key === 'Tab') {
    const modal = !el('departureCutscene').hidden ? el('departureCutscene')
      : !el('guestJournal').hidden ? el('guestJournal')
      : !el('recipeBook').hidden ? el('recipeBook')
      : !el('runtimePausePanel').hidden ? el('runtimePausePanel') : null;
    const controls = modal ? [...modal.querySelectorAll('button, a[href], [tabindex="0"]')] : [];
    if (controls.length) {
      const first = controls[0]; const last = controls.at(-1);
      if (!modal.contains(document.activeElement) || (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
      return;
    }
  }
  if (event.target?.closest?.('#departureCutscene, #guestJournal, #runtimePausePanel, #recipeBook, #recipeBookToggle')) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}
window.addEventListener('pointerdown', blockSuspendedInput, true);
window.addEventListener('click', blockSuspendedInput, true);
window.addEventListener('keydown', blockSuspendedInput, true);
el('businessPhase').addEventListener('click', () => setRuntimeSuspended('manual-pause', true));
el('runtimePauseResume').addEventListener('click', () => {
  setRuntimeSuspended('manual-pause', false);
  el('businessPhase').focus();
});

const GLASS_RACK_SFX_SEC = 2;

function addIngredient(ingredient) {
  const result = cook.clickIngredient(ingredient);
  if (!result.ok) {
    sfx('SFX-ASM-REJECT');
    const progress = cook.assemblyProgress();
    if (result.reason === 'transfer-required') {
      showHint(progress.seasoning === 'tare' && !progress.tarePrepared
        ? '붓으로 꼬치 양 끝까지 타레를 고르게 발라 주세요'
        : '완성한 꼬치를 눌러 오른쪽 쟁반에 옮기세요');
    } else {
      showHint(`다음 재료 · ${ingredientName(cook.currentRecipe()[progress.index])}`);
    }
    return false;
  }
  sfx('SFX-ASM-PIERCE');
  if (result.completed) {
    sfx('SFX-ASM-COMPLETE');
    const special = specialFor(result.menuId);
    const label = MENU_LABEL[result.menuId];
    if (special?.seasoning === 'tare') showHint(`${label} · 소스통을 눌러 타레를 발라 주세요`);
    else if (special?.seasoning === 'salt' || !unlocks.tareAvailable) {
      showHint(`${label} 완성 · 꼬치를 눌러 오른쪽 쟁반에 옮기세요`);
    } else showHint(`${label} 조립 완료 · 소금구이는 꼬치를, 타레는 소스통을 누르세요`);
  }
  persistFirstOrderRuntime();
  render();
  return true;
}

function handle(key, now) {
  const si = slotIndexOf(key);
  if (si >= 0) { clickGrillSlot(si, now); return; }
  if (key.startsWith('grillWait:')) {
    const [, menuId, seasoning] = key.split(':');
    const r = cook.placeToGrill(now, menuId, seasoning);
    const label = skewerLabel(menuId, seasoning);
    if (!r.ok) {
      const noWaiting = ['no-waiting', 'no-menu-waiting', 'no-seasoning-waiting'].includes(r.reason);
      showHint(noWaiting ? `대기 중인 ${label}가 없어요` : '빈 그릴 칸이 없어요');
    } else {
      sfx('SFX-GRILL-PLACE-METAL');
      sfx('SFX-GRILL-PLACE-SIZZLE', { maxSec: GRILL_CUE_SEC });
      showHint(`${r.slot + 1}번에 ${label}를 올렸어요 · 앞면부터 익습니다`);
    }
    persistFirstOrderRuntime();
    syncRiskCount(now);
    render();
    return;
  }
  switch (key) {
    case 'glassRack':
      if (glassPlaced) { showHint(beerGuideMessage(pour.state())); break; }
      // 납품 음원이 연출보다 길어 잔 하나 놓는 데 계속 울린다. 2초에서 끊는다.
      sfx('SFX-DRINK-GLASS-SET', { maxSec: GLASS_RACK_SFX_SEC });
      sfx('SFX-DRINK-TRAY-TAP', { maxSec: GLASS_RACK_SFX_SEC });
      glassPlaced = true;
      persistFirstOrderRuntime();
      showHint('빈 잔을 노즐 아래에 놓았어요');
      break;
    case 'binChicken':
    case 'binTorikawa':
    case 'binLeek':
      if (!specialFor(cook.selectedMenuId())) addIngredient(INGREDIENT_TRAYS[key]);
      return;
    case 'jigSkewer': {
      const usingPrep = cook.assemblyProgress().prepTrayId != null;
      const r = usingPrep ? cook.savePrepChange(cook.transferAssembly, persistFirstOrderRuntime) : cook.transferAssembly();
      if (!r.ok) {
        if (r.reason === 'save-failed') {
          showHint('저장하지 못했어요 · 꼬치를 다시 쟁반으로 옮겨 주세요');
          break;
        }
        showHint(r.reason === 'tare-brush-required'
          ? '붓으로 꼬치 양 끝까지 타레를 고르게 발라 주세요'
          : '아직 완성된 꼬치가 없어요');
      } else {
        assemblyTareModeSelected = false;
        assemblyTarePaintedZones.clear();
        if (!usingPrep) persistFirstOrderRuntime();
        showHint(`${skewerLabel(r.menuId, r.seasoning)} · 쟁반에 옮겼어요`);
      }
      break;
    }
    case 'grillFinishedTray': {
      const pending = cook.pendingFinishes()[0];
      if (pending) showHint(`오른쪽 접시에서 ${pending.finish} 고명을 얹어 주세요`);
      else showHint(dock.items().some(item => unlocks.skewerMenuIds.includes(item.menuId))
        ? '다 구운 꼬치는 오른쪽에 종류와 품질별로 모여요'
        : '아직 다 구운 꼬치가 없어요');
      break;
    }
    default:
      if (key.startsWith('seatServe:')) activateSeat(key.slice('seatServe:'.length));
      break;
  }
  render();
}

function grillControlsReady() {
  return !runtimeIsSuspended() && !director.controlsLocked() && director.activeScreenId() === 'SCR-SVC-GRILL';
}

function changeGrillHeat(index, heat, description) {
  if (!grillControlsReady()) return;
  const now = performance.now();
  const result = cook.setSlotHeat(index, heat, now);
  if (!result.ok) return;
  persistFirstOrderRuntime();
  showHint(`${index + 1}번 · ${description}`);
  render();
}

function plateGrillProduct(r) {
  const label = skewerLabel(r.menuId, r.seasoning);
  sfx(`SFX-JUDGE-${r.quality.grade.toUpperCase()}`, { gain: .65, maxSec: 1.1 });
  dock.add({ menuId: r.menuId, menu: label, seasoning: r.seasoning, quality: r.quality.grade, good: r.quality.good, zone: 'food' });
  persistFirstOrderRuntime();
  showHint(r.quality.grade === 'Fail' ? `${label} · 한쪽이 탔어요. 이대로 내면 손님이 떠나요`
    : `${label} · ${qualityLabel(r.quality.grade)} · ${r.finish ? r.finish + ' 마무리 완료' : '다 구운 꼬치를 꺼냈어요'}`);
}

function finishGrillProduct(id) {
  if (!grillControlsReady()) return;
  const result = cook.finishProduct(id);
  if (!result.ok) return;
  plateGrillProduct(result);
  render();
}

function clickGrillSlot(i, now) {
  if (runtimeIsSuspended() || director.controlsLocked() || document.body.classList.contains('show-stage-result')) {
    return { ok: false, reason: 'input-locked' };
  }
  const before = cook.slotViews(now)[i];
  const r = cook.clickSlot(i, now);
  if (r.drained) {
    persistFirstOrderRuntime();
    showGrillFeedback(i, '기름을 뺐어요', 'perfect', now);
    showHint('불꽃이 올라오면 잠깐만 더 구워 바삭해질 때 꺼내세요');
  } else if (r.needsFinish) {
    sfx('SFX-GRILL-RETRIEVE', { maxSec: .8 });
    persistFirstOrderRuntime();
    showHint(`오른쪽 접시에서 ${r.finish} 고명을 얹어 주세요`);
    showGrillFeedback(i, `${r.finish} 얹기 →`, 'perfect', now);
  } else if (r.retrieved) {
    sfx('SFX-GRILL-RETRIEVE', { maxSec: .8 });
    plateGrillProduct(r);
    const resultText = r.quality.grade === 'Fail' ? '내면 손님이 떠나요' : r.quality.grade === 'Perfect' ? '양쪽 다 잘 익었어요' : r.quality.grade === 'Good' ? '한쪽이 조금 많이 익었어요' : '양쪽이 고르게 익었는지 살펴보세요';
    showGrillFeedback(i, `${qualityLabel(r.quality.grade)} · ${resultText}`, r.quality.grade === 'Perfect' ? 'perfect' : 'over', now);
  }
  else if (r.flipped) {
    sfx('SFX-GRILL-FLIP', { maxSec: .5 });
    persistFirstOrderRuntime();
    const faceName = before.contactFace === 'front' ? '앞면' : '뒷면';
    const text = before.doneness === 'perfect' ? `${faceName}이 노릇해졌어요` : before.doneness === 'under' ? `${faceName}은 더 익혀야 해요` : `${faceName} ${GRILL_FACE_COPY[before.doneness]}`;
    showGrillFeedback(i, text, before.doneness, now);
  }
  else if (!r.ok && r.reason === 'not-ready') {
    const view = cook.slotViews(now)[i];
    showHint(view.crisping ? '기름을 뺀 뒤 잠깐 더 익혀 주세요'
      : view.contactNumber ? '세세리는 매번 노릇해질 때까지 익혀서 세 번 뒤집으세요'
        : '아직 익는 중입니다 · 꼬치 색을 살펴보세요');
  }
  syncRiskCount(now);
  render();
  return r;
}

function grillNegimaStage(view) {
  if (!view?.cooking) return 'raw';
  if (view.doneness === 'under' && view.faceElapsedSec <= 1.2) return 'raw';
  if (view.doneness === 'perfect') return 'proper';
  if (view.doneness === 'over') return 'overcooked';
  if (view.doneness === 'burnt') return 'burnt';
  return 'cooking';
}

// 뒤집는 동안에는 단계 표시를 고정한다. 회전 중 판정이 잠깐 비조리로 보여 'raw'로 튀면
// 화면·회귀 모두에서 단계가 깜빡인다. 마지막으로 확정된 단계를 들고 있는다.
const rawNegimaStageBySlot = {};
const momoStageBySlot = {};
const kawaStageBySlot = {};

let drinkLeverAudioZone = null;
let previousDrinkPhase = null;

// 채움 피치. 예전엔 0.8~2.0배(한 옥타브 넘게)를 매 프레임 그대로 꽂아 톱질하듯 들렸다.
// 두어 반음 폭으로 좁히고 glide로 이어 붙인다.
const FILL_PITCH_GAIN = 0.55;
const FILL_PITCH_GLIDE_SEC = 0.08;
const fillPitchRate = (beerFill) => 0.94 + Math.min(1, Math.max(0, beerFill)) * 0.22;

// 45초짜리 공명 파일을 끝까지 울리면 잔을 회수한 뒤에도 계속 운다. 신호로 들릴 만큼만 쓴다.
const GLASS_RESONANCE_SEC = 2.5;

// 레버 소리는 입력 경로가 아니라 pour 상태에서 끌어온다. 드래그·클릭·포인터 취소가 각각
// 다른 경로로 끝나기 때문에 입력마다 걸면 흐름음이 남아 돈다.
function updateDrinkAudio(state) {
  const next = state.active ?? null;
  // 입력 종료를 한 프레임 놓치거나 HMR 뒤 로컬 상태가 초기화돼도 흐름음이 남지 않게
  // 현재 pour 상태를 매 프레임 오디오의 최종 기준으로 삼는다.
  if (next !== 'beer') {
    loopOff('SFX-DRINK-BEER-FLOW');
    loopOff('SFX-DRINK-FILL-PITCH');
  }
  if (next !== 'foam') loopOff('SFX-DRINK-FOAM-FLOW');
  if (next !== drinkLeverAudioZone) {
    if (drinkLeverAudioZone === 'beer') {
      loopOff('SFX-DRINK-BEER-FLOW');
      loopOff('SFX-DRINK-FILL-PITCH');
      sfx('SFX-DRINK-BEER-LEVER-OFF');
    } else if (drinkLeverAudioZone === 'foam') {
      loopOff('SFX-DRINK-FOAM-FLOW');
      sfx('SFX-DRINK-BEER-LEVER-OFF');
    }
    if (next === 'beer') {
      sfx('SFX-DRINK-BEER-LEVER-ON');
      loopOn('SFX-DRINK-BEER-FLOW');
      const beerFill = Math.min(1, state.beerSec / DRINK.glassCapacity);
      loopOn('SFX-DRINK-FILL-PITCH', { gain: FILL_PITCH_GAIN, rate: fillPitchRate(beerFill) });
    } else if (next === 'foam') {
      sfx('SFX-DRINK-BEER-LEVER-ON');
      loopOn('SFX-DRINK-FOAM-FLOW');
    }
    drinkLeverAudioZone = next;
  }

  // 잔을 비우고 새로 시작하면 70%·넘침·완성이 다시 울어야 한다.
  if (state.phase === 'idle') gameAudio()?.resetOnce('SFX-DRINK-');
  // 잔이 손을 떠나는 순간(완성·폐기·초기화) 잔에 붙은 소리도 같이 끊는다.
  if (state.phase !== previousDrinkPhase) {
    if (state.phase === 'idle') sfxOff('SFX-DRINK-GLASS-RESONANCE');
    previousDrinkPhase = state.phase;
  }

  const fill = Math.min(1, state.totalSec / DRINK.glassCapacity);
  // 차오를수록 조금 높아진다. 파일이 아니라 여기서 만든다.
  if (next === 'beer') {
    const beerFill = Math.min(1, state.beerSec / DRINK.glassCapacity);
    loopRate('SFX-DRINK-FILL-PITCH', fillPitchRate(beerFill), { glideSec: FILL_PITCH_GLIDE_SEC });
  }
  if (fill >= 0.7) sfxOnce('SFX-DRINK-GLASS-RESONANCE', 'fill70', { maxSec: GLASS_RESONANCE_SEC });
  if (state.phase === 'overflow') sfxOnce('SFX-DRINK-OVERFLOW', 'overflow');
  if (state.phase === 'done') sfxOnce('SFX-DRINK-COMPLETE', 'done');
}

const GRILL_COOK_LOOP = 'SFX-GRILL-COOK-LOOP';
const GRILL_CRACKLES = ['SFX-GRILL-CRACKLE-A', 'SFX-GRILL-CRACKLE-B', 'SFX-GRILL-CRACKLE-C'];
// 상태 진입 신호. 납품 파일이 22초·2분이라 그대로 두면 꼬치를 회수한 뒤에도 계속 운다.
// 신호는 짧게 자르고, 그릴이 비면 남은 꼬리도 끊는다.
const GRILL_STATE_CUES = ['SFX-GRILL-PROPER-ENTER', 'SFX-GRILL-BURNT', 'SFX-GRILL-PLACE-SIZZLE'];
const GRILL_CUE_SEC = 2.5;
let grillCookLoopActive = false;
let nextGrillCrackleAt = null;
const previousGrillDoneness = Array(GRILL_SLOT_KEYS.length).fill(null);
const grillFlareActive = Array(GRILL_SLOT_KEYS.length).fill(false);
let previousUrgentSlot = -1;

function updateGrillStateCues(views) {
  const urgent = urgentGrillSlot(views);
  let flareStarted = false;
  views.forEach((view, index) => {
    if (view.flare && !grillFlareActive[index]) flareStarted = true;
    grillFlareActive[index] = view.flare;
    const next = view?.cooking ? view.doneness : null;
    const previous = previousGrillDoneness[index];
    if (next !== previous) {
      if (next === 'perfect') sfx('SFX-GRILL-PROPER-ENTER', { gain: .5, maxSec: .8 });
      if (next === 'burnt') sfx('SFX-GRILL-BURNT', { maxSec: 1.1 });
      previousGrillDoneness[index] = next;
    }
  });
  if (flareStarted || (urgent >= 0 && urgent !== previousUrgentSlot)) {
    sfx('SFX-GRILL-CRACKLE-B', { gain: 1, maxSec: .7 });
  }
  previousUrgentSlot = urgent;
}

// 기본 지글거림은 하나만 유지한다. 가장 많이 익은 칸을 기준으로 타닥 단발음의
// 간격을 줄여, 여러 슬롯이 있어도 루프가 뭉개지지 않으면서 익힘 진행을 들려준다.
function updateGrillCookAudio(views, now) {
  let peak = -1;
  for (const v of views) {
    if (!v?.cooking) continue;
    peak = Math.max(peak, elapsedSecToUniform(v.faceElapsedSec));
  }
  if (peak < 0) {
    // 비어 있는 동안 매 프레임 끊지 않는다. 막 울린 배치음이 취소될 수 있다.
    if (grillCookLoopActive) {
      loopOff(GRILL_COOK_LOOP);
      loopOff('AMB-CHARCOAL-BED');
      for (const id of [...GRILL_CRACKLES, ...GRILL_STATE_CUES]) sfxOff(id);
    }
    grillCookLoopActive = false;
    nextGrillCrackleAt = null;
    return;
  }
  if (!grillCookLoopActive) {
    loopOn('AMB-CHARCOAL-BED', { gain: 0.55 });
    loopOn(GRILL_COOK_LOOP);
    grillCookLoopActive = true;
  }
  const progress = Math.max(0, Math.min(1, peak));
  const minInterval = 3000 - progress * 2500;
  const maxInterval = 6000 - progress * 4500;
  if (nextGrillCrackleAt === null) {
    nextGrillCrackleAt = now + minInterval + Math.random() * (maxInterval - minInterval);
    return;
  }
  if (now < nextGrillCrackleAt) return;
  const id = GRILL_CRACKLES[Math.floor(Math.random() * GRILL_CRACKLES.length)];
  sfx(id, {
    gain: 0.65 + progress * 0.3 + Math.random() * 0.05,
    rate: 0.94 + Math.random() * 0.12,
  });
  nextGrillCrackleAt = now + minInterval + Math.random() * (maxInterval - minInterval);
}

function updateGrillVisual(now, views = cook.slotViews(now)) {
  updateGrillCookAudio(views, now);
  updateGrillStateCues(views);
  const grillVisible = director.activeScreenId() === 'SCR-SVC-GRILL';
  const craftNow = visualNowMs(now);
  views.forEach((view, index) => {
    const previous = previousGrillProducts[index];
    if (grillVisible && view.id && view.cooking && (previous.id !== view.id || previous.flipping)) {
      grillSmoke.burst(index, now);
      grillEmbers.burst(index, craftNow);
      if (previous.flipping) sfx('SFX-GRILL-PLACE-SIZZLE', { gain: .45, maxSec: .7 });
    }
    previous.id = view.id;
    previous.flipping = view.flipping;
  });
  grillEmbers.update(craftNow, views, grillVisible);
  for (const key of SLOT_KEYS) {
    const slotView = views[slotIndexOf(key)];
    const v = slotView;
    const mesh = R.objectMesh[key];
    if (!mesh) continue;
    const visibleStage = grillNegimaStage(v);
    const skewerVisibleStage = visibleStage;
    mesh.userData.grillBaseQuaternion ??= mesh.quaternion.clone();
    mesh.quaternion.copy(mesh.userData.grillBaseQuaternion).multiply(
      grillFlipQuaternion.setFromAxisAngle(GRILL_FLIP_AXIS, v?.visualRotationRad ?? 0),
    );
    const rawInstance = rawNegimaInstances[key];
    const momoInstance = momoInstances.grill[key];
    const kawaInstance = kawaInstances.grill[key];
    const menuId = v?.menuId ?? 'negima';
    // 세 메뉴 모두 확정된 상태 텍스처를 교체한다. 네기마는 사용자 지정 tray 원본에서 파생한다.
    const showApprovedSprite = (
      rawNegimaRuntime.status === 'ready'
      && v != null
      && v.status !== 'empty'
      && menuId === 'negima'
      && director.activeScreenId() === 'SCR-SVC-GRILL'
    );
    if (rawInstance) {
      rawInstance.holder.visible = showApprovedSprite;
      if (!v?.flipping) {
        rawNegimaStageBySlot[key] = visibleStage;
        rawInstance.setStage(visibleStage);
        rawInstance.setTare(v?.tarePrepared ? 1 : 0);
      }
      // The approved grill artwork is a front-facing 2D sprite. Rotating its zero-thickness
      // plane around Y makes the skewer collapse into a sheet of paper mid-flip. Keep the
      // artwork facing the camera; the cook state still switches contact faces normally.
      rawInstance.flipPivot.rotation.y = 0;
      if (!v?.flipping) {
        rawInstance.flipPivot.scale.x = v?.orientationFaceDown === 'back' ? -1 : 1;
      }
    }
    const showMomoSprite = (
      momoRuntime.status === 'approved'
      && v != null
      && v.status !== 'empty'
      && menuId === 'momo'
      && director.activeScreenId() === 'SCR-SVC-GRILL'
    );
    if (momoInstance) {
      momoInstance.holder.visible = showMomoSprite;
      if (!v?.flipping) {
        momoStageBySlot[key] = skewerVisibleStage;
        momoInstance.setStage(skewerVisibleStage);
        momoInstance.setTare(v?.tarePrepared ? 1 : 0);
        momoInstance.flipPivot.scale.x = v?.orientationFaceDown === 'back' ? -1 : 1;
      }
      momoInstance.flipPivot.rotation.y = 0;
    }
    const showKawaSprite = (
      kawaRuntime.status === 'approved'
      && v != null
      && v.status !== 'empty'
      && menuId === 'kawa'
      && director.activeScreenId() === 'SCR-SVC-GRILL'
    );
    if (kawaInstance) {
      kawaInstance.holder.visible = showKawaSprite;
      if (!v?.flipping) {
        kawaStageBySlot[key] = skewerVisibleStage;
        kawaInstance.setStage(skewerVisibleStage);
        kawaInstance.setTare(v?.tarePrepared ? 1 : 0);
        kawaInstance.flipPivot.scale.x = v?.orientationFaceDown === 'back' ? -1 : 1;
      }
      kawaInstance.flipPivot.rotation.y = 0;
    }
    const showSpecial = specialArt?.grill(key, director.activeScreenId() === 'SCR-SVC-GRILL',
      v, skewerVisibleStage, grillReducedMotion.matches || presentationSettings.reducedMotion);
    // public pgSlot은 visual과 raycast를 한 mesh가 맡으므로 visible=false로 숨기면 입력도 끊긴다.
    // mesh/raycast는 유지하고 color write만 막는다. 승인 평면이 셰이더를 소유한 뒤에는
    // mesh가 raycast 전용이라 항상 막아둔다.
    if (mesh.material) {
      mesh.material.colorWrite = !(showApprovedSprite || showMomoSprite || showKawaSprite || showSpecial);
      mesh.material.side = THREE.DoubleSide;
    }
    for (const instance of [rawInstance, momoInstance, kawaInstance]) {
      applyGrillFlipPose(instance, v, grillReducedMotion.matches || presentationSettings.reducedMotion);
    }
  }
}



// ── 화면 전환 ────────────────────────────────────────────────
function buildQuickNav() {
  const nav = el('quickNav');
  for (const s of ACTIVE_SCREENS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = s.name;
    b.dataset.screen = s.id;
    b.dataset.testid = `quicknav-${s.id}`;
    if (s.id === 'SCR-SVC-GRILL') {
      const status = document.createElement('span');
      status.id = 'grillNavStatus';
      const columns = SLOT_KEYS.length === 4 ? 2 : Math.min(3, SLOT_KEYS.length);
      status.style.setProperty('--grill-columns', columns);
      status.append(...grillStatusEls.map(ui => ui.navStatus));
      b.setAttribute('aria-label', s.name);
      b.setAttribute('aria-describedby', status.id);
      b.appendChild(status);
    }
    b.addEventListener('click', () => director.request(s.id, performance.now()));
    nav.appendChild(b);
  }
}
buildQuickNav();
el('navLeft').addEventListener('click', () => director.left(performance.now()));
el('navRight').addEventListener('click', () => director.right(performance.now()));
window.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || runtimeIsSuspended() || document.body.classList.contains('show-stage-result')) return;
  if (e.repeat || e.target?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
  if (director.activeScreenId() === 'SCR-SVC-GRILL' && /^[1-6]$/.test(e.key)) {
    e.preventDefault();
    clickGrillSlot(Number(e.key) - 1, performance.now());
    return;
  }
  if (e.key === 'ArrowLeft') director.left(performance.now());
  else if (e.key === 'ArrowRight') director.right(performance.now());
});

async function finalizeBusinessDay() {
  if (!businessPort || finalizing) return null;
  finalizing = true;
  settlementSaveError = false;
  render();
  let result;
  try {
    result = await businessPort.finalize();
  } catch {
    result = { ok: false, error: { message: '정산 결과를 저장하지 못했습니다.' } };
  }
  finalizing = false;
  settlementSaveError = !result.ok;
  persistFirstOrderRuntime();
  render();
  return result;
}

function revealAllSettlementSteps() {
  const count = businessView()?.settlement?.steps?.length ?? 0;
  for (let i = 0; i < count && !businessView().settlement.ready; i += 1) {
    if (!dispatchBusiness(D1_UI_INTENT.REVEAL_SETTLEMENT_STEP).ok) break;
  }
}

async function handlePostBusinessAction() {
  const view = businessView();
  if (view?.phase === 'charcoal-down') {
    const result = dispatchBusiness(D1_UI_INTENT.LOWER_CHARCOAL, {
      disposedPreparedItems: dock.count() + cook.pendingFinishes().length,
      learnedSkewers: [...cook.learnedMenuIds()].filter(id => !knownSkewers.has(id)),
    });
    if (result.ok) {
      dock.clear();
      cook.clearPendingFinishes();
      revealAllSettlementSteps();
      shopClosing.start(visualNowMs());
      await finalizeBusinessDay();
    }
    render();
    return;
  }
  if (view?.phase !== 'settlement') return;
  if (!view.settlement.ready) {
    revealAllSettlementSteps();
  }
  await finalizeBusinessDay();
}
el('postBusinessAction').addEventListener('click', handlePostBusinessAction);

async function bootBusinessDay() {
  try {
    if (invalidOpening) throw new Error('손질한 수량과 영업 기록이 다릅니다. 시작 화면에서 저장을 복구해 주세요.');
    const consumed = await loadBusinessDay({
      dayId: ACTIVE_DAY_ID, seed: daySeed, randomizationVersion: customerRandomizationVersion,
      streetVisitor: streetReport(dayState)?.visitor,
      serviceNumber, specialId: opening?.specialId,
    });
    if (!consumed.ok) {
      businessBootError = consumed.error;
      businessRenderDue = true;
      render();
      return;
    }
    if (hasMenu('cabbage-salad')) {
      const instantDefinition = consumed.definition.stationProcesses?.instant
        ?.items?.['cabbage-salad'];
      instantStation = createInstantServiceStation({
        holdMs: instantDefinition?.prepareHoldMs,
      });
    }
    if (hasMenu('highball')) {
      const highballDefinition = consumed.definition.stationProcesses?.drink
        ?.workSurfaces?.highball;
      highballStation = createHighballStation({
        config: highballDefinition,
        snapshot: restoredFirstOrderRuntime?.highball,
      });
    }
    if (hasMenu('kawa')) {
      const kawaThresholds = consumed.definition.stationProcesses?.grill
        ?.items?.kawa?.faceThresholdsSec;
      cook.setMenuThresholds('kawa', kawaThresholds);
    }
    // 구형 조리대 저장만으로는 새 방문에 완성품을 연결할 수 없다.
    if (restoredFirstOrderRuntime?.business && restoredFirstOrderRuntime.dock
      && !dock.restore(restoredFirstOrderRuntime.dock).ok) {
      throw new Error('완성한 메뉴를 불러오지 못했습니다. 원래 저장 파일은 그대로입니다.');
    }
    const resetDevelopment = resetFirstOrderRuntime;
    businessSession = await createD1BusinessDayBrowserSession({
      definition: consumed.definition,
      browserStorage: window.localStorage,
      resetDevelopment,
      developmentStartDay,
      businessSnapshot: restoredFirstOrderRuntime?.business,
      preparedDock: dock,
    });
    if (!businessSession.ok) {
      businessBootError = businessSession.error;
    } else {
      businessPort = businessSession.port;
      reportedRiskCount = businessView()?.limits.riskProcessCount ?? 0;
      guestStoryUi.restore();
      if (runtimeIsSuspended()) dispatchBusiness(D1_UI_INTENT.PAUSE);
      else lastBusinessFrameAt = performance.now();
      persistFirstOrderRuntime();
    }
  } catch (error) {
    businessBootError = error;
  }
  businessRenderDue = true;
  render();
  if (businessView()?.phase === 'settlement') {
    revealAllSettlementSteps();
    await finalizeBusinessDay();
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) persistFirstOrderRuntime();
  setRuntimeSuspended('document-hidden', document.hidden);
});
window.addEventListener('blur', () => setRuntimeSuspended('window-blur', true));
window.addEventListener('focus', () => setRuntimeSuspended('window-blur', false));
canvas.addEventListener('webglcontextlost', () => setRuntimeSuspended('webgl-context', true));
canvas.addEventListener('webglcontextrestored', () => setRuntimeSuspended('webgl-context', false));

// ── 루프 ─────────────────────────────────────────────────────
let lastActive = director.activeScreenId();
let lastWaiting = -1;
let businessDeltaMs = 0;
function loop(now) {
  animationFrameId = null;
  if (runtimeIsSuspended()) return;
  const discarded = cook.tickBurn(now);
  if (discarded.length) {
    discarded.forEach(index => showGrillFeedback(index, '양쪽이 타서 버렸어요', 'burnt', now));
    persistFirstOrderRuntime();
    showHint('양쪽이 다 탄 꼬치를 버렸어요');
    syncRiskCount(now);
    render();
  }
  director.tick(now);
  const active = director.activeScreenId();
  if (active !== lastActive) {
    cancelInstantPreparation();
    releaseHighballPour(now);
    if (activeDrinkLeverDrag) releasePointers();
    // 화면마다 따로 그린 평면 아트를 이전 화면 카메라에서 비틀어 보이지 않는다.
    // 목적지 구도로 즉시 맞춘 뒤 짧은 밝기 전환만 적용한다(UI-004).
    R.goToScreen(active, now, 0);
    stationRevealAnimation?.cancel();
    if (stationRevealMs) stationRevealAnimation = canvas.animate([{ opacity:.72 }, { opacity:1 }], { duration:stationRevealMs, easing:'ease-out' });
    lastActive = active;
    render();
  }
  if (cook.waitingCount() !== lastWaiting) { lastWaiting = cook.waitingCount(); render(); }
  updateBusinessClock(now);
  const grillViews = cook.slotViews(now);
  updateGrillVisual(now, grillViews);
  grillSmoke.update(now, grillViews, {
    visible: active === 'SCR-SVC-GRILL',
  });
  const visualNow = visualNowMs(now);
  if (shopClosing.tick(visualNow)) renderBusiness();
  R.setCleanupOverlayFrame(Math.floor(visualNow / 180));
  updateGrillStatus(now, grillViews);
  pour.tick(now);
  if (activeDrinkLeverDrag && pour.state().overflow) releasePointers();
  const highballTick = highballStation.tick(now);
  if (highballTick.overflowed) {
    persistFirstOrderRuntime();
    showHint(highballTick.state.canAcceptOverflow ? '넘친 하이볼을 내면 손님이 떠나요' : '한 가지만 따르다 넘쳤어요 · 버리고 다시 만드세요');
  }
  const instantTick = instantStation.tick(now);
  if (instantTick.completed) {
    dock.add({
      menuId: 'cabbage-salad',
      menu: '양배추 사라다',
      quality: null,
      qualityMode: 'none',
      good: null,
      zone: 'food',
    });
    instantMessage.textContent = '사라다 한 접시를 서빙대에 올렸어요';
    persistFirstOrderRuntime();
    showHint('양배추 사라다 한 접시 완성');
  }
  updateDrinkAudio(pour.state());
  beerLiquid?.setTime(visualNow / 1000);
  beerCoreVfx?.setTime(visualNow / 1000);
  updateDrinkPanel(active, now);
  updateInstantPanel(active);
  updateLabels();
  customers.tick(active);
  positionServeTargets();
  updateTsukiokaArt(visualNow);
  if (businessRenderDue) render();
  updateCustomerMotion(visualNow);
  R.renderFrame(now);
  scheduleLoop();
}
R.goToScreen(INITIAL_SCREEN, 0, 0);
render();
setRuntimeSuspended('entry-loading', true);
void bootBusinessDay();
async function presentBusinessDay() {
  try {
    await waitForPresentation(() => {
      if (businessBootError) throw businessBootError;
      if ([rawNegimaRuntime, momoRuntime, kawaRuntime].some(runtime => runtime.status === 'failed')) throw new Error('조리 화면을 불러오지 못했습니다. 저장한 내용은 그대로입니다.');
      if (R.textureErrors()) throw new Error('가게 그림을 불러오지 못했습니다. 연결을 확인하고 다시 시도해 주세요.');
      // 마감까지 끝난 날을 다시 열면 port 없이 결과 화면만 복원한다. port를 기다리면
      // 영원히 오지 않아 진입이 오류로 끝나고 결과·이어하기 버튼이 가려진다.
      const sessionReady = Boolean(businessPort) || businessSession?.completed === true;
      return sessionReady && ![rawNegimaRuntime, momoRuntime, kawaRuntime].some(runtime => runtime.status === 'loading') && R.texturesReady();
    }, { timeoutMs:20000 });
    render();
    await waitForPresentation(() => {
      if (R.textureErrors()) throw new Error('가게 그림을 불러오지 못했습니다. 다시 시도해 주세요.');
      return R.texturesReady();
    });
    R.renderStillFrame(performance.now());
    await new Promise(resolve => requestAnimationFrame(resolve));
    gameplayPresented = true;
    finishPageEntry();
    setRuntimeSuspended('entry-loading', false);
    presentNightIncident();
    persistFirstOrderRuntime();
  } catch (error) { failPageEntry(error); }
}
void presentBusinessDay();

// ── 개발·테스트 훅 ───────────────────────────────────────────
R.texturesReady = R.texturesReady ?? (() => true);
R.textureErrors = R.textureErrors ?? (() => 0);
function legacyFirstOrder() {
  const order = businessView()?.orders.find((item) => item.orderId === 'D1-ORDER-001');
  return {
    생맥주: {
      need: order?.lines.find((line) => line.menuId === 'beer')?.quantity ?? 1,
      done: order?.lines.find((line) => line.menuId === 'beer')?.served ?? 0,
    },
    네기마: {
      need: order?.lines.find((line) => line.menuId === 'negima')?.quantity ?? 2,
      done: order?.lines.find((line) => line.menuId === 'negima')?.served ?? 0,
    },
  };
}
function legacyCustomerPhase() {
  const view = businessView();
  const order = view?.orders.find((item) => item.orderId === 'D1-ORDER-001');
  const seat = view?.seats.find((item) => item.customerId === 'REGULAR_TSUKIOKA');
  if (!order || order.status === 'unaccepted') return 'entering';
  if (order.status === 'completed' && !seat) return 'complete';
  if (order.status === 'completed') return 'reacting';
  return 'ordered';
}
Object.assign(d1GameDebug, {
  lifecycle: () => gameplayPresented ? 'ready' : document.body.dataset.entryState === 'error' ? 'error' : 'booting',
  activeScreen: () => director.activeScreenId(),
  isTransitioning: () => director.isTransitioning(),
  controlsLocked: () => director.controlsLocked(),
  requestScreen: (id) => director.request(id, performance.now()),
  businessReady: () => gameplayPresented || businessBootError !== null,
  businessSession: () => ({
    ok: businessSession?.ok ?? false,
    completed: businessSession?.completed ?? false,
    resumed: businessSession?.resumed ?? false,
    startedFromS0: businessSession?.startedFromS0 ?? false,
    error: businessBootError,
  }),
  businessView: () => businessView(),
  pendingGuestArt: () => [...storyGuestArt.pendingAssetIds],
  customerRenderSnapshot: () => (businessView()?.seats ?? []).map(seat => {
    const actor = R.seatActorMesh[seat.seatId];
    const bubble = document.querySelector(`[data-testid="bubble-${seat.seatId}"]`);
    const anchor = R.seatBubbleWorld[seat.seatId];
    const size = actor?.geometry.parameters;
    const left = actor && R.projectToScreen(actor.localToWorld(new THREE.Vector3(-size.width / 2, 0, 0)));
    const right = actor && R.projectToScreen(actor.localToWorld(new THREE.Vector3(size.width / 2, 0, 0)));
    return { seatId: seat.seatId, customerId: seat.customerId, phase: seat.phase,
      visible: actor?.visible ?? false, textureUrl: actor?.material.map?.image?.src ?? null,
      frame: actor?.userData.frameKey ?? null,
      anchor: anchor ? R.projectToScreen(anchor) : null,
      planeWidth: left && right ? right.x - left.x : null,
      bubbleText: bubble?.textContent ?? '',
    };
  }),
  businessAdvance: (deltaMs) => {
    const result = advanceBusinessRuntime(deltaMs, { showDepartureCutscene: false });
    businessRenderDue = true;
    render();
    return result;
  },
  businessAdvanceWithCutscene: (deltaMs) => {
    const result = advanceBusinessRuntime(deltaMs, { showDepartureCutscene: true });
    render();
    return result;
  },
  departureCutscene: () => ({
    ...guestStoryUi.snapshot(),
    seen: guestStoryUi.seen('departure'),
  }),
  runtimeSuspension: () => ({
    paused: runtimeIsSuspended(),
    reasons: [...runtimeSuspensionReasons].sort(),
    frameScheduled: animationFrameId !== null,
    cookPaused: cook.isPaused(),
    drinkPaused: pour.state().paused,
    smokePaused: grillSmoke.snapshot().paused,
    renderPaused: R.isPaused?.() === true,
  }),
  rendererStats: () => R.performanceStats(),
  setRuntimeSuspended: (reason, suspended) => setRuntimeSuspended(reason, suspended),
  dismissDepartureCutscene: () => guestStoryUi.finish(),
  businessAdvanceTo: (elapsedMs) => {
    const current = businessView()?.clock.elapsedMs ?? 0;
    const result = advanceBusinessRuntime(Math.max(0, elapsedMs - current), { showDepartureCutscene: false });
    businessRenderDue = true;
    render();
    return result;
  },
  businessDispatch: (intent) => {
    const result = businessPort?.dispatch(intent, { simulation: true }) ?? { ok: false };
    businessRenderDue = true;
    render();
    return result;
  },
  businessClickSeat: (seatId) => { activateSeat(seatId); render(); },
  businessBeginCleanup: (seatId) => {
    const started = beginCleanupHold(seatId);
    return { ok: started, applied: started };
  },
  businessPostAction: () => handlePostBusinessAction(),
  businessFinalize: () => businessPort?.finalize(),
  campaignState: () => businessSession?.bridge?.getState?.() ?? null,
  custPhase: () => legacyCustomerPhase(),
  order: () => legacyFirstOrder(),
  customerArt: () => legacyFirstOrder().생맥주.done > 0 ? 'partial-beer' : 'waiting',
  tsukiokaVisual: () => {
    const seat = businessView()?.seats.find((item) => item.customerId === 'REGULAR_TSUKIOKA');
    const art = tsukiokaArtFor(seat, visualNowMs());
    const plate = seat ? R.seatBaseMesh[seat.seatId] : null;
    const beer = seat ? R.seatBeerMesh[seat.seatId] : null;
    return {
      seatId: seat?.seatId ?? null,
      artId: art?.id ?? null,
      frameRole: art?.frameRole ?? null,
      plateVisible: plate?.visible === true,
      plateTextureUrl: plate?.material?.map?.image?.currentSrc ?? plate?.material?.map?.image?.src ?? null,
      beerVisible: beer?.visible === true,
    };
  },
  texturesReady: () => R.texturesReady(),
  rawNegimaRuntime: () => ({
    status: rawNegimaRuntime.status,
    exactLoadReady: rawNegimaRuntime.status === 'ready',
    diagnostics: rawNegimaRuntime.diagnostics,
    error: rawNegimaRuntime.error ? String(rawNegimaRuntime.error.message ?? rawNegimaRuntime.error) : null,
    readiness: {
      placeholderCount: rawNegimaReadiness.placeholderCount,
      unboundApprovedIds: rawNegimaReadiness.unboundApprovedIds,
      contractValid: rawNegimaReadiness.contractAudit.valid,
    },
    slots: SLOT_KEYS.map((key) => ({
      key,
      approvedRawVisible: rawNegimaInstances[key]?.holder.visible === true,
      // 판정 단계와 실제 표시 중인 텍스처를 별도로 노출해 불일치를 검증한다.
      approvedStage: rawNegimaStageBySlot[key]
        ?? grillNegimaStage(cook.slotViews(performance.now())[slotIndexOf(key)]),
      visibleSpriteStage: rawNegimaInstances[key]?.stage?.() ?? null,
      shaderCookingActive: false,
      visualFlipRadians: rawNegimaInstances[key]?.flipPivot?.rotation?.y ?? null,
      visualMirrorX: rawNegimaInstances[key]?.flipPivot?.scale?.x ?? null,
      visualDoneness: null,
      proceduralFallbackVisible: (
        R.objectMesh[key]?.visible === true
        && R.objectMesh[key]?.material?.colorWrite !== false
      ),
      shaderColorVisible: (
        R.objectMesh[key]?.visible === true
        && R.objectMesh[key]?.material?.colorWrite !== false
      ),
      shaderUsesApprovedRaw: false,
      // 기존 진단 소비자 호환. 본편은 정적인 상태 텍스처만 소비한다.
      shaderOnApprovedPlane: false,
      interactionVisible: (
        R.interactionMesh[key]?.visible
        ?? R.objectMesh[key]?.visible
        ?? false
      ),
    })),
  }),
  momoRuntime: () => ({
    status: momoRuntime.status,
    error: momoRuntime.error ? String(momoRuntime.error.message ?? momoRuntime.error) : null,
    slots: SLOT_KEYS.map((key) => ({
      key,
      visible: momoInstances.grill[key]?.holder.visible === true,
      stage: momoInstances.grill[key]?.stage?.() ?? null,
      approvedStage: momoStageBySlot[key]
        ?? grillNegimaStage(cook.slotViews(performance.now())[slotIndexOf(key)]),
      visualMirrorX: momoInstances.grill[key]?.flipPivot?.scale?.x ?? null,
    })),
  }),
  kawaRuntime: () => ({
    status: kawaRuntime.status,
    error: kawaRuntime.error ? String(kawaRuntime.error.message ?? kawaRuntime.error) : null,
    slots: SLOT_KEYS.map((key) => ({
      key,
      visible: kawaInstances.grill[key]?.holder.visible === true,
      stage: kawaInstances.grill[key]?.stage?.() ?? null,
      approvedStage: kawaStageBySlot[key]
        ?? grillNegimaStage(cook.slotViews(performance.now())[slotIndexOf(key)]),
      visualMirrorX: kawaInstances.grill[key]?.flipPivot?.scale?.x ?? null,
    })),
  }),
  assemblyArtRuntime: () => ({
    status: rawNegimaRuntime.status,
    selectedMenuId: cook.selectedMenuId(),
    build: {
      visible: assemblyNegimaInstances.build?.holder.visible === true,
      ingredientCount: assemblyNegimaInstances.build?.ingredientCount?.() ?? 0,
      ingredientRenderOrders: assemblyNegimaInstances.build?.ingredientRenderOrders?.() ?? [],
      geometry: assemblyInstanceGeometry(assemblyNegimaInstances.build),
    },
    tray: assemblyNegimaInstances.tray.map((instance) => ({
      visible: instance.holder.visible === true,
      ingredientCount: instance.ingredientCount(),
      geometry: assemblyInstanceGeometry(instance),
    })),
    momo: {
      status: momoRuntime.status,
      build: {
        visible: momoInstances.build?.holder.visible === true,
        ingredientCount: momoInstances.build?.ingredientCount?.() ?? 0,
        geometry: assemblyInstanceGeometry(momoInstances.build),
      },
      tray: momoInstances.tray.map((instance) => ({
        visible: instance.holder.visible === true,
        ingredientCount: instance.ingredientCount(),
        geometry: assemblyInstanceGeometry(instance),
      })),
    },
    kawa: {
      status: kawaRuntime.status,
      build: {
        visible: kawaInstances.build?.holder.visible === true,
        ingredientCount: kawaInstances.build?.ingredientCount?.() ?? 0,
        geometry: assemblyInstanceGeometry(kawaInstances.build),
      },
      tray: kawaInstances.tray.map((instance) => ({
        visible: instance.holder.visible === true,
        ingredientCount: instance.ingredientCount(),
        geometry: assemblyInstanceGeometry(instance),
      })),
    },
    waitingCount: cook.waitingCount(),
    waitingItems: cook.waitingItems(),
  }),
  dockItems: () => dock.items(),
  dockSelectedId: () => dock.selectedId(),
  dockAdd: (item) => { const id = dock.add(item); render(); return id; },
  dockSelect: (id) => { dock.select(id); render(); },
  cookSelectRecipe: (menuId) => { const result = cook.selectRecipe(menuId); render(); return result; },
  cookClickIngredient: (ingredientId) => { const result = cook.clickIngredient(ingredientId); render(); return result; },
  cookSelectAssemblySeasoning: (seasoning) => { const result = cook.selectAssemblySeasoning(seasoning); render(); return result; },
  cookBrushAssemblyTare: (coverage = 1) => { const result = cook.brushAssemblyTare(coverage); render(); return result; },
  cookAssemblyProgress: () => cook.assemblyProgress(),
  cookPrepState: () => cook.prepState(),
  assemblyTareTargetBounds,
  cookFillAssembly: (menuId, seasoning = 'salt') => {
    const result = cook.debugFillAssembly(menuId, seasoning);
    render();
    return result;
  },
  cookAssemblyIndex: () => cook.assemblyIndex(),
  cookWaiting: () => cook.waitingCount(),
  cookSlots: () => cook.slotViews(performance.now()),
  grillSmoke: () => grillSmoke.snapshot(),
  grillCraft: () => ({ embers: grillEmbers.snapshot(), feedback: grillFeedback.map(({ node }) => ({ visible: !node.hidden && !grillFeedbackLayer.hidden, text: node.textContent })), source: rawNegimaRuntime.diagnostics?.stageSource }),
  grillStatusSnapshot: () => grillStatusEls.map(({ card }) => ({
    hidden: card.hidden,
    contactFace: card.dataset.contactFace,
    flipping: card.dataset.flipping,
    nextAction: card.dataset.nextAction,
    frontElapsedSec: card.dataset.frontElapsedSec,
    backElapsedSec: card.dataset.backElapsedSec,
    text: card.textContent.replace(/\s+/g, ' ').trim(),
    ariaLabel: card.getAttribute('aria-label'),
    rect: card.getBoundingClientRect().toJSON(),
  })),
  serveTargetSnapshot: () => [...serveTargetButtons.entries()].map(([seatId, { button }]) => ({
    seatId,
    disabled: button.disabled,
    eligible: button.dataset.eligible,
    remainingMenuIds: button.dataset.remainingMenuIds,
    text: button.textContent.replace(/\s+/g, ' ').trim(),
    ariaLabel: button.getAttribute('aria-label'),
  })),
  audioState: () => gameAudio()?.state() ?? null,
  cookPlace: (menuId = null, seasoning = 'salt') => {
    const now = performance.now();
    const result = cook.placeToGrill(now, menuId, seasoning);
    syncRiskCount(now);
    render();
    return result;
  },
  cookClickSlot: (i) => clickGrillSlot(i, performance.now()),
  cookElapse: (sec) => {
    cook.debugElapse(sec);
    const now = performance.now();
    const views = cook.slotViews(now);
    updateGrillVisual(now, views);
    updateGrillStatus(now, views);
    render();
    return views;
  },
  cookTransferAssembly: () => {
    const result = cook.transferAssembly();
    if (result.ok) persistFirstOrderRuntime();
    render();
    return result;
  },
  cookWaitingProducts: () => cook.waitingProducts(),
  grillContract: () => ({
    contractId: activeGrillLayout.contractId,
    slots: computeGrillSlots(activeGrillLayout),
    initialPlacementSlots: activeGrillLayout.initialPlacementSlots,
    finishedTray: D1_GRILL_FINISHED_TRAY,
  }),
  grillWaitingControl: () => ({
    hidden: grillInventory.hidden,
    disabled: grillWaitingActions.negima.salt.disabled,
    waitingCount: grillWaitingNegima.dataset.waitingCount,
    hasEmptySlot: grillWaitingNegima.dataset.hasEmptySlot,
    ariaLabel: grillWaitingActions.negima.salt.getAttribute('aria-label'),
    saltWaitingCount: grillWaitingActions.negima.salt.dataset.waitingCount,
    tare: {
      hidden: grillWaitingActions.negima.tare.hidden,
      disabled: grillWaitingActions.negima.tare.disabled,
      ariaLabel: grillWaitingActions.negima.tare.getAttribute('aria-label'),
      waitingCount: grillWaitingActions.negima.tare.dataset.waitingCount,
    },
    rect: grillWaitingNegima.getBoundingClientRect().toJSON(),
    momo: {
      hidden: grillWaitingMomo.hidden,
      disabled: grillWaitingActions.momo.salt.disabled,
      waitingCount: grillWaitingMomo.dataset.waitingCount,
      hasEmptySlot: grillWaitingMomo.dataset.hasEmptySlot,
      ariaLabel: grillWaitingActions.momo.salt.getAttribute('aria-label'),
      saltWaitingCount: grillWaitingActions.momo.salt.dataset.waitingCount,
      tare: {
        hidden: grillWaitingActions.momo.tare.hidden,
        disabled: grillWaitingActions.momo.tare.disabled,
        ariaLabel: grillWaitingActions.momo.tare.getAttribute('aria-label'),
        waitingCount: grillWaitingActions.momo.tare.dataset.waitingCount,
      },
      rect: grillWaitingMomo.getBoundingClientRect().toJSON(),
    },
  }),
  grillFinishedInventory: () => ({
    hidden: grillInventory.hidden,
    total: dock.items().filter((item) => unlocks.skewerMenuIds.includes(item.menuId)).length,
    groups: [...grillFinishedQualityList.querySelectorAll('[data-quality]')].map((card) => ({
      menu: card.dataset.menu,
      quality: card.dataset.quality,
      text: card.textContent.replace(/\s+/g, ' ').trim(),
      rect: card.getBoundingClientRect().toJSON(),
    })),
  }),
  clickCustomer: () => {
    const seat = businessView()?.seats.find((item) => item.customerId === 'REGULAR_TSUKIOKA');
    if (seat) activateSeat(seat.seatId);
    render();
  },
  pourExact: (beerSec, foamSec) => { pour.reset(); pour.press('beer', 0); pour.release(beerSec * 1000); pour.press('foam', beerSec * 1000); pour.release((beerSec + foamSec) * 1000); return pour.state(); },
  drinkState: () => pour.state(),
  beerLiquidState: () => beerLiquid?.snapshot() ?? null,
  beerCoreVfxState: () => beerCoreVfx?.snapshot() ?? null,
  drinkFinish: () => finishDrink(),
  screenPosOf: (key) => {
    const m = R.interactionMesh[key] ?? R.objectMesh[key];
    if (!m || !m.visible) return null;
    const v = m.position.clone().project(R.camera);
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + (v.x * 0.5 + 0.5) * rect.width, y: rect.top + (-v.y * 0.5 + 0.5) * rect.height };
  },
  renderer: R,
});
