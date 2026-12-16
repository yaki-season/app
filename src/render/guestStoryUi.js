import { relationshipButton } from './relationshipBook.js';
import { buildGuestScene, guestJournalEntries } from '../scenario/guestStories.js';
import { dayOrdinalDay } from '../content/dayOrdinal.js';
import { portraitBadge } from './guestPortraits.js';
import { STORY_GUESTS, storyGuestForCustomer } from '../domain/businessDay/storyGuests.js';
import { guestSceneId, guestSceneIdentity, guestVisit, normalizeGuestStoryProgress } from '../domain/businessDay/guestMemory.js';
import { GUEST_TASTES, matchedTaste, orderTaste, tasteHistory } from '../domain/businessDay/guestTaste.js';

// 진행 상태는 영업 snapshot이 소유한다. DOM에는 원고와 현재 줄만 투영한다.
export function createGuestStoryUi({ dayId, expectedGuest, getBusiness, getCampaign, saveProgress, pause, onDialogue, canPresent = () => true }) {
  const el = id => document.getElementById(id);
  const panel = el('departureCutscene');
  const journal = el('guestJournal');
  let scene = null;
  let previousFocus = null;
  const getFlags = () => getCampaign()?.story?.flagIds ?? [];
  const progress = () => normalizeGuestStoryProgress(getBusiness()?.guestStory, dayId);
  const sceneFor = sceneId => {
    const identity = guestSceneIdentity(sceneId);
    return identity ? buildGuestScene({ ...identity, business: getBusiness(), flagIds: getFlags(), campaign: getCampaign() }) : null;
  };

  function paint() {
    if (!scene) return;
    const index = Math.min(progress().active?.lineIndex ?? 0, scene.lines.length - 1);
    const line = scene.lines[index];
    panel.dataset.sceneId = scene.sceneId;
    panel.dataset.beat = scene.beat;
    const guest = STORY_GUESTS[scene.key];
    const bond = guest.origin === 'father' ? '아버지의 단골' : '아키와 맺은 인연';
    const welcome = scene.key === expectedGuest && scene.beat === 'arrival' ? '기다리던 손님' : bond;
    const visit = guestVisit(getBusiness(), scene.key);
    const taste = scene.beat === 'arrival' && index === scene.lines.length - 1
      ? orderTaste(scene.key, visit) : null;
    const match = scene.beat === 'departure' && !index && matchedTaste(scene.key, visit);
    const memo = taste ? '취향 · ' + taste.hint : match ? '취향에 맞게 대접했어요' : '';
    el('guestSceneTitle').textContent = [welcome, scene.title, memo].filter(Boolean).join(' · ');
    const dialogue = panel.querySelector('.departure-cutscene__dialogue');
    if (dialogue.dataset.guestKey !== scene.key) {
      dialogue.querySelector('.guest-portrait')?.remove();
      const portrait = portraitBadge(scene.key);
      if (portrait) dialogue.append(portrait);
      dialogue.dataset.guestKey = scene.key;
    }
    dialogue.classList.toggle('aki-speaking', line.speakerName === '아사노 아키');
    el('departureCutsceneSpeaker').textContent = line.speakerName;
    el('departureCutsceneLine').textContent = line.text;
    el('guestSceneProgress').textContent = `${index + 1} / ${scene.lines.length} · 이야기 중에는 영업이 멈춥니다`;
    el('departureCutsceneContinue').textContent = index === scene.lines.length - 1 ? '영업으로' : '다음';
  }

  function showNext() {
    const state = progress();
    let active = state.active;
    const pending = [...state.pendingIds];
    while (active || pending.length) {
      active ??= { sceneId: pending.shift(), lineIndex: 0 };
      const candidate = sceneFor(active.sceneId);
      if (!candidate) { active = null; continue; }
      scene = candidate;
      saveProgress({ ...state, active: { ...active, lineIndex: Math.min(active.lineIndex, scene.lines.length - 1) }, pendingIds: pending });
      panel.hidden = false;
      document.body.dataset.departureCutscene = 'true';
      paint();
      onDialogue(true, scene);
      pause('story-cutscene', true);
      el('departureCutsceneContinue').focus();
      return true;
    }
    saveProgress({ ...state, active: null, pendingIds: [] });
    return false;
  }

  function openMany(beat, customerIds) {
    const state = progress();
    const ids = customerIds.map(id => storyGuestForCustomer(id)?.key).filter(Boolean)
      .map(key => guestSceneId(dayId, beat, key));
    const added = [...new Set(ids)].filter(id => !state.completedIds.includes(id)
      && state.active?.sceneId !== id && !state.pendingIds.includes(id) && sceneFor(id));
    if (!added.length) return false;
    if (!scene) previousFocus = document.activeElement;
    saveProgress({ ...state, pendingIds: [...state.pendingIds, ...added] });
    presentPending();
    return true;
  }

  function presentPending() {
    if (scene || !journal.hidden || !canPresent() || !progress().pendingIds.length) return false;
    return showNext();
  }

  function open(beat, { customerId = 'REGULAR_TSUKIOKA' } = {}) {
    return openMany(beat, [customerId]);
  }

  function finish() {
    if (!scene) return false;
    const state = progress();
    saveProgress({ ...state, completedIds: [...state.completedIds, scene.sceneId], active: null });
    scene = null;
    if (showNext()) return true;
    panel.hidden = true;
    delete document.body.dataset.departureCutscene;
    pause('story-cutscene', false);
    onDialogue(false, null);
    const target = previousFocus?.isConnected && previousFocus.getClientRects().length
      ? previousFocus : el('businessPhase');
    target?.focus();
    return true;
  }

  function advance() {
    if (!scene) return;
    const state = progress();
    const lineIndex = (state.active?.lineIndex ?? 0) + 1;
    if (lineIndex >= scene.lines.length) { finish(); return; }
    saveProgress({ ...state, active: { sceneId: scene.sceneId, lineIndex } });
    paint();
  }

  function closeJournal() {
    if (journal.hidden) return false;
    journal.hidden = true;
    el('guestJournalToggle').setAttribute('aria-expanded', 'false');
    pause('guest-journal', false);
    el('guestJournalToggle').focus();
    return true;
  }

  el('guestJournalToggle').addEventListener('click', () => {
    if (scene) return;
    const container = el('guestJournalEntries');
    const campaign = getCampaign();
    const business = getBusiness();
    const stories = relationshipButton(campaign, business);
    container.replaceChildren(...(stories ? [stories] : []));
    const entries = guestJournalEntries({ flagIds: getFlags(), business, campaign });
    if (!entries.length) {
      const empty = document.createElement('p');
      empty.textContent = '아직 수첩에 적어 둔 이야기가 없어요.';
      container.appendChild(empty);
    }
    const introduced = new Set();
    const tastes = tasteHistory(campaign);
    for (const entry of entries) {
      const article = document.createElement('article');
      article.dataset.dayId = entry.dayId;
      article.dataset.guestKey = entry.key;
      const title = document.createElement('h3');
      title.textContent = [entry.name, dayOrdinalDay(entry.dayId), entry.title].join(' · ');
      const guest = STORY_GUESTS[entry.key];
      if (guest && !introduced.has(entry.key)) {
        introduced.add(entry.key);
        const profile = document.createElement('section');
        profile.className = 'guest-profile';
        const badge = portraitBadge(entry.key);
        if (badge) profile.append(badge);
        const bond = guest.origin === 'father' ? '아버지의 단골' : '아키와 맺은 인연';
        for (const [tag, text] of [['b', guest.name + ' · ' + guest.role], ['small', bond],
          ['p', guest.profile], ['p', guest.habit], ['small', '좋아하는 것 · ' + guest.favorite]]) {
          const line = document.createElement(tag);
          line.textContent = text;
          profile.append(line);
        }
        const visit = guestVisit(business, entry.key);
        const past = tastes.get(entry.key);
        const today = orderTaste(entry.key, visit);
        // 주문 전에는 오늘의 음식과 관련된 단서를 만들지 않는다.
        if (today || past || !visit.customer) {
          const line = document.createElement('p');
          line.className = 'guest-taste';
          const mark = document.createElement('b');
          mark.textContent = matchedTaste(entry.key, visit) ? '오늘 취향 적중'
            : today ? '오늘의 취향' : '단골 취향';
          line.append(mark, GUEST_TASTES[entry.key].hint);
          if (past) {
            const log = document.createElement('small');
            log.textContent = '지난 영업에서 ' + past.count + '번 맞춤 · 최근 ' + dayOrdinalDay(past.last);
            line.append(log);
          }
          profile.append(line);
        }
        container.append(profile);
      }
      const note = document.createElement('p'); note.textContent = entry.note;
      const served = document.createElement('p'); served.className = 'guest-journal__served';
      served.textContent = `내어 드린 것 · ${entry.served}`;
      article.append(title, note, served); container.appendChild(article);
    }
    journal.hidden = false;
    journal.querySelector('.guest-journal__page').scrollTop = 0;
    el('guestJournalToggle').setAttribute('aria-expanded', 'true');
    pause('guest-journal', true);
    el('guestJournalClose').focus();
  });
  el('guestJournalClose').addEventListener('click', closeJournal);
  el('departureCutsceneContinue').addEventListener('click', advance);
  el('guestSceneSkip').addEventListener('click', finish);
  // 키를 누르고 있는 동안 생성되는 click을 차단한다. 최초 Enter/Space는 기본 버튼 동작을 쓴다.
  panel.addEventListener('keydown', event => {
    if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
  });

  return {
    open, openMany, finish, closeJournal, presentPending,
    hasDeferred: () => !scene && progress().pendingIds.length > 0,
    seen: (beat, key = 'tsukioka') => progress().completedIds.includes(guestSceneId(dayId, beat, key)),
    snapshot: () => ({ ...progress(), active: Boolean(scene), sceneId: scene?.sceneId ?? null, customerId: scene?.customerId ?? null }),
    restore() {
      const active = progress().active;
      if (active || progress().pendingIds.length) { previousFocus = document.activeElement; showNext(); }
    },
  };
}
