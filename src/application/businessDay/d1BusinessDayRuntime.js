import {
  beginIncident, chooseNightScene, decideIncident, heardNews, pendingNightScene, settleNight, validNightIncident,
} from '../../domain/businessDay/nightIncidents.js';
import { EARLY_CAMPAIGN_RECIPES } from '../../config/recipe.js';
import { closingMemory, recordVisits } from '../../domain/businessDay/evening.js';
import { CAMPAIGN_PHASE, businessRunId } from '../../domain/campaign/campaign.js';
import { tsukiokaRequest, tsukiokaRequestFlag } from '../../domain/businessDay/tsukiokaRequest.js';
import { buildGuestMemoryFlags, normalizeGuestStoryProgress } from '../../domain/businessDay/guestMemory.js';
import {
  D1_DAY_PHASE,
  advanceD1BusinessDay,
  buildBusinessDayCampaignReward,
  createD1BusinessDayState,
  dispatchD1Command,
  markD1BusinessDayComplete,
  validateD1BusinessDayState,
} from '../../domain/businessDay/d1BusinessDay.js';

// 선반의 제조 순서를 기준으로 선택품과 동일한 묶음 전체를 먼저 검증한다.
function selectedBatch(dock, ids) {
  if (!dock || !Array.isArray(ids) || !ids.length || ids[0] !== dock.selectedId()) return null;
  const items = dock.items();
  const selected = items.find((item) => item.id === ids[0]);
  if (!selected || selected.bothFacesBurnt) return null;
  const rest = items.filter((item) => item.id !== selected.id && !item.bothFacesBurnt
    && item.menuId === selected.menuId && item.seasoning === selected.seasoning
    && item.quality === selected.quality);
  if (ids.slice(1).some((id, index) => id !== rest[index]?.id)) return null;
  return selected;
}

export class D1BusinessDayRuntime {
  constructor({ definition, campaignRuntime, state = null, preparedDock = null }) {
    if (!definition) throw new TypeError('D1 영업일 definition이 필요합니다.');
    if (!campaignRuntime) throw new TypeError('campaignRuntime이 필요합니다.');
    this.definition = definition;
    this.campaignRuntime = campaignRuntime;
    this.preparedDock = preparedDock;
    this.state = state;
    this.lastError = null;
    this.finalResult = null;
  }

  getState() {
    return this.state === null ? null : structuredClone(this.state);
  }

  getStatus() {
    return {
      ready: this.state !== null && this.lastError === null,
      error: this.lastError,
      canFinalize: this.state?.phase === D1_DAY_PHASE.SETTLEMENT
        && this.state?.settlement.ready === true,
    };
  }

  async start({ runId, seed } = {}) {
    const campaign = this.campaignRuntime.getState();
    if (!campaign) throw new TypeError('캠페인을 먼저 생성하거나 불러와야 합니다.');
    if (
      campaign.campaign.nodeId !== this.definition.id
      || campaign.campaign.phase !== CAMPAIGN_PHASE.PRE_OPEN
    ) {
      throw new TypeError('D1 영업 전 캠페인 상태에서만 D1 영업을 시작할 수 있습니다.');
    }
    const checkpoint = await this.campaignRuntime.startDay();
    if (!checkpoint.ok) {
      this.lastError = checkpoint.error;
      return checkpoint;
    }
    this.state = createD1BusinessDayState({
      definition: this.definition,
      runId: campaign.campaign.serviceNumber ? businessRunId(campaign) : runId ?? businessRunId(campaign),
      seed: seed ?? campaign.meta.seed,
    });
    this.lastError = null;
    return { ok: true, value: this.getState(), checkpoint: checkpoint.save };
  }

  validateSnapshot(snapshot, runId = this.state?.runId) {
    // 영업 시작 체크포인트와 같은 회차만 재개한다. 오래된 완료 snapshot은 보상을 재실행하지 않는다.
    if (!snapshot || snapshot.runId !== runId
      || snapshot.dayId !== this.definition.id || snapshot.phase === D1_DAY_PHASE.COMPLETE) {
      return { ok: false, reason: 'snapshot-session-mismatch' };
    }
    let validation;
    try {
      validation = validateD1BusinessDayState(snapshot, this.definition);
      if (!validNightIncident(snapshot) || !snapshot.clock || !Number.isFinite(snapshot.clock.elapsedMs)
        || snapshot.clock.elapsedMs < 0 || !Array.isArray(snapshot.waves)
        || (snapshot.clock.activeMs != null && (!Number.isFinite(snapshot.clock.activeMs)
          || snapshot.clock.activeMs < snapshot.clock.elapsedMs))
        || (snapshot.serviceSequence != null && (!Number.isSafeInteger(snapshot.serviceSequence)
          || snapshot.serviceSequence < 0))
        || snapshot.waves.length !== this.definition.waves.length
        || snapshot.waves.some((wave, i) => wave.id !== this.definition.waves[i].id)
        || !snapshot.customers || !snapshot.orders || !snapshot.metrics || !snapshot.settlement
        || snapshot.settlement.completionId !== `${runId}:complete`
        || (snapshot.settlement.summary?.completionId != null
          && snapshot.settlement.summary.completionId !== snapshot.settlement.completionId)
        || !Array.isArray(snapshot.ledger) || !Array.isArray(snapshot.handledEventIds)
        || snapshot.seats.some((seat, i) => seat.id !== this.definition.seatIds[i]
          || (seat.customerId && !snapshot.customers[seat.customerId]))) {
        return { ok: false, reason: 'invalid-snapshot' };
      }
    } catch {
      return { ok: false, reason: 'invalid-snapshot' };
    }
    if (!validation.valid) return { ok: false, reason: 'invalid-snapshot', errors: validation.errors };
    return { ok: true };
  }

  restore(snapshot) {
    const validation = this.validateSnapshot(snapshot);
    if (!validation.ok) return validation;
    this.state = structuredClone(snapshot);
    this.state.encounters ??= [];
    if (this.state.settlement.summary) this.state.settlement.summary.encounters ??= [];
    this.state.guestStory = normalizeGuestStoryProgress(this.state.guestStory, this.definition.id);
    if (!Array.isArray(this.state.guestServings)) this.state.guestServings = [];
    // 구버전은 이미 수령한 메뉴를 보존하되 제품 ID·시각을 추정해 채우지 않는다.
    this.state.serviceSequence ??= this.state.guestServings.length;
    this.state.clock.activeMs ??= this.state.clock.elapsedMs;
    this.state.clock.paused = false;
    return { ok: true, value: this.getState() };
  }

  advance(deltaMs) {
    if (!this.state) throw new TypeError('D1 영업을 먼저 시작해야 합니다.');
    this.state = advanceD1BusinessDay(this.state, this.definition, deltaMs);
    return { ok: true, value: this.getState() };
  }

  // 새 손님이 앉거나 새 쌍이 생겼을 때만 장부를 다시 읽는다.
  nightScene() {
    const state = this.state;
    if (!state || state.phase !== D1_DAY_PHASE.OPEN) return null;
    if (state.nightIncident) return pendingNightScene(state);
    const change = state.metrics.visitedCustomers + state.encounters.length;
    if (this.checkedSeating === change) return null;
    this.checkedSeating = change;
    const scene = chooseNightScene(this.campaignRuntime.getState(), state);
    if (scene) beginIncident(state, scene);
    return scene;
  }

  decideNight(choice, save) {
    const before = this.getState();
    if (!decideIncident(this.state, choice)) return false;
    // 저장할 수 없을 때에도 지켜만 보고 영업으로 돌아갈 수 있다.
    if (save?.() === false && choice !== -1) {
      this.state = before;
      return false;
    }
    return true;
  }

  closeNight() {
    const incident = this.state?.nightIncident;
    if (incident?.choice != null) incident.closed = true;
  }

  setGuestStoryProgress(progress) {
    if (!this.state) return;
    this.state.guestStory = normalizeGuestStoryProgress(progress, this.definition.id);
  }

  dispatch(command, { simulation = false } = {}) {
    if (!this.state) throw new TypeError('D1 영업을 먼저 시작해야 합니다.');
    const useDock = command.type === 'serve-item'
      && (Object.hasOwn(command, 'productIds') || (this.preparedDock && !simulation));
    if (useDock && !this.state.handledEventIds.includes(command.eventId)) {
      const item = selectedBatch(this.preparedDock, command.productIds);
      if (!item) return this.productUnavailable();
      command = { ...command, menuId: item.menuId, seasoning: item.seasoning, quality: item.quality };
    }
    const result = dispatchD1Command(this.state, this.definition, command);
    // 도메인이 반환한 사본은 같은 ID의 선반 차감이 성공한 뒤에만 현재 상태가 된다.
    const ids = result.appliedProductIds;
    if (ids?.length && this.preparedDock.consumeIds(ids).length !== ids.length) {
      return this.productUnavailable();
    }
    const summary = result.state.settlement?.summary;
    if (summary && !this.state.settlement?.summary) {
      if (command.type === 'lower-charcoal' && Array.isArray(command.learnedSkewers)) {
        const learned = [...new Set(command.learnedSkewers)].filter(id => typeof id === 'string'
          && Object.hasOwn(EARLY_CAMPAIGN_RECIPES, id) && Object.hasOwn(this.definition.economy.menuPrices, id));
        if (learned.length) summary.learnedSkewers = learned;
      }
      summary.visits = recordVisits(result.state);
      const campaign = this.campaignRuntime.getState();
      const expected = campaign?.openingPlan?.expected;
      if (expected) summary.expectedGuest = expected;
      summary.eveningNote = closingMemory(summary.visits, expected);
      settleNight(result.state, summary);
      if (campaign?.campaign?.serviceNumber) {
        const heard = heardNews(campaign, result.state);
        if (heard.length) summary.heardNews = heard;
      }
    }
    this.state = result.state;
    return structuredClone(result);
  }

  productUnavailable() {
    return { state: this.getState(), applied: false, duplicate: false, reason: 'product-unavailable' };
  }

  async finalize() {
    if (!this.state) throw new TypeError('D1 영업을 먼저 시작해야 합니다.');
    if (this.finalResult) return { ...this.finalResult, duplicate: true };
    if (this.state.phase !== D1_DAY_PHASE.SETTLEMENT || !this.state.settlement.ready) {
      return { ok: false, reason: 'settlement-not-ready' };
    }
    const validation = validateD1BusinessDayState(this.state, this.definition);
    if (!validation.valid) {
      return { ok: false, reason: 'invalid-d1-state', errors: validation.errors };
    }

    const campaignState = this.campaignRuntime.getState();
    if (campaignState.campaign.phase === CAMPAIGN_PHASE.BUSINESS) {
      this.campaignRuntime.closeDayForSettlement();
    }
    const summary = this.state.settlement.summary;
    const reward = buildBusinessDayCampaignReward(summary, this.definition);
    // D6 이름의 플래그는 최초 여섯째 날에만 남긴다. 이후의 만남과 주문은 회차별 장부에 쌓인다.
    const flags = campaignState.campaign.serviceNumber ? [] : buildGuestMemoryFlags(this.state);
    const request = tsukiokaRequest(this.state, campaignState.story?.flagIds);
    const resultFlag = tsukiokaRequestFlag(request);
    if (resultFlag) flags.push(resultFlag);
    reward.storyFlagIds = [...new Set([...reward.storyFlagIds, ...flags])];
    const result = await this.campaignRuntime.completeDay({
      dayId: this.definition.id,
      completionId: this.state.settlement.completionId,
      reward,
      summary,
    });
    if (!result.ok) {
      this.lastError = result.error;
      return result;
    }
    this.state = markD1BusinessDayComplete(this.state);
    this.lastError = null;
    this.finalResult = {
      ok: true,
      value: this.getState(),
      campaign: result.value,
      settlement: summary,
      save: result.save,
      duplicate: result.duplicate,
    };
    return this.finalResult;
  }
}
