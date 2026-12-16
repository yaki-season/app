import { specialFor, specialImage } from '../config/specials.js';
// 공용 준비 목록 (svc.preparedDock, UI-003 §332).
//
// 완성품을 담는 공유 선반. 조리(단일 job)와 서빙(선반→좌석)을 분리한다 — 여러 개를 미리 구워 쌓아뒀다
// 낼 수 있다. 특정 주문 ID를 표시하지 않고 메뉴·품질별 일반 카드로 보여준다(§332).
// 실물 ID는 완성 시 한 번 배정하고 목록은 항상 완성 순서를 유지한다 (GPL-004 §51~54).

// 조리 결과 → 품질. gameState.clickOrderMat과 같은 규칙(GPL-001 §13): 한 면이라도 과다면 low.
export function qualityFromCook(frontResult, backResult) {
  return frontResult === 'over' || backResult === 'over' ? 'low' : 'good';
}

import { qualityLabel } from './qualityLabel.js';

const LEGACY_MENU_ID = Object.freeze({
  '생맥주': 'beer',
  '네기마': 'negima',
  '소금 네기마': 'negima',
  '타레 네기마': 'negima',
  '모모': 'momo',
  '소금 모모': 'momo',
  '타레 모모': 'momo',
  '토리카와': 'kawa',
  '소금 토리카와': 'kawa',
  '타레 토리카와': 'kawa',
  '양배추 사라다': 'cabbage-salad',
  '사라다': 'cabbage-salad',
  '하이볼': 'highball',
});

function normalizePreparedItem(item) {
  const menuId = item?.menuId ?? LEGACY_MENU_ID[item?.menu] ?? null;
  const skewer = ['negima', 'momo', 'kawa'].includes(menuId) || !!specialFor(menuId);
  const seasoning = skewer && (item.seasoning == null || item.seasoning === 'none')
    ? (item.menu?.startsWith('타레 ') ? 'tare' : 'salt')
    : item.seasoning ?? null;
  const quality = menuId === 'cabbage-salad' ? null : item?.quality ?? item?.label ?? null;
  const qualityMode = quality == null ? 'none' : 'graded';
  return {
    ...item,
    menuId,
    seasoning,
    menu: item?.menu ?? menuId ?? '준비 메뉴',
    quality,
    label: quality ?? '',
    qualityMode,
    good: qualityMode === 'none' ? null : item.good ?? ['Perfect', 'Good'].includes(quality),
    zone: preparedItemZone({ ...item, menuId }),
  };
}

export function preparedItemZone(item) {
  if (item?.zone === 'drink' || item?.zone === 'food') return item.zone;
  if (['beer', 'highball'].includes(item?.menuId)) return 'drink';
  return /맥주|술|사케|하이볼/.test(item?.menu ?? '') ? 'drink' : 'food';
}

export function createPreparedDock({ container, allowItem = () => true, autoSelect = false, specialIcons = {} }) {
  let items = [];
  let selectedId = null;
  let seq = 0;

  function render() {
    if (!container) return;
    const focusedCard = container.contains(document.activeElement) ? document.activeElement?.dataset.testid : null;
    const scrollByZone = Object.fromEntries([...container.querySelectorAll('[data-prepared-zone]')]
      .filter(node => node.classList.contains('dock-zone'))
      .map(node => [node.dataset.preparedZone, node.querySelector('.dock-zone-items').scrollLeft]));
    container.innerHTML = '';

    const zones = Object.fromEntries([
      ['food', '요리 서빙대'],
      ['drink', '음료 픽업대'],
    ].map(([zoneId, label]) => {
      const zone = document.createElement('section');
      zone.className = `dock-zone dock-zone--${zoneId}`;
      zone.dataset.preparedZone = zoneId;
      zone.dataset.testid = `dock-zone-${zoneId}`;
      zone.setAttribute('aria-label', label);
      zone.innerHTML = `<strong class="dock-zone-label">${label}</strong><div class="dock-zone-items"></div><span class="dock-zone-empty">비어 있음</span>`;
      container.appendChild(zone);
      return [zoneId, zone];
    }));

    for (const it of items) {
      const zoneId = preparedItemZone(it);
      const zone = zones[zoneId];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `dock-card${it.id === selectedId ? ' selected' : ''}`;
      card.dataset.testid = `dock-item-${it.id}`;
      card.dataset.productId = it.id;
      card.dataset.quality = it.quality ?? '';
      card.dataset.good = it.good == null ? '' : it.good ? '1' : '0';
      card.dataset.preparedZone = zoneId;
      card.dataset.menuId = it.menuId ?? '';
      card.dataset.seasoning = it.seasoning ?? 'none';
      card.setAttribute('aria-pressed', String(it.id === selectedId));
      const art = document.createElement('span');
      art.className = `dock-item-art dock-item-art--${zoneId}`;
      art.setAttribute('aria-hidden', 'true');
      const special = specialFor(it.menuId);
      if (special) {
        const icon = specialIcons[special.id];
        const image = icon ?? specialImage(special.id, undefined, 'proper', it.seasoning === 'tare');
        art.style.backgroundImage = 'url("' + image + '")';
        if (!icon) art.classList.add('special-dock-art');
      }
      const menu = document.createElement('span');
      menu.className = 'dock-menu';
      const prefix = special?.base ? '' : it.seasoning === 'salt' ? '소금 ' : it.seasoning === 'tare' ? '타레 ' : '';
      menu.textContent = it.menu.startsWith(prefix) ? it.menu : prefix + it.menu;
      card.append(art, menu);
      if (it.qualityMode !== 'none') {
        const quality = document.createElement('span');
        quality.className = `dock-quality ${it.good ? 'q-good' : 'q-low'}`;
        quality.textContent = qualityLabel(it.label);
        card.append(quality);
      }
      card.addEventListener('click', () => select(it.id === selectedId ? null : it.id));
      zone.querySelector('.dock-zone-items').appendChild(card);
    }
    for (const zone of Object.values(zones)) {
      zone.querySelector('.dock-zone-items').scrollLeft = scrollByZone[zone.dataset.preparedZone] ?? 0;
      const count = zone.querySelectorAll('.dock-card').length;
      zone.classList.toggle('is-empty', !count);
      if (count) zone.querySelector('.dock-zone-label').textContent += ` · ${count}개 준비됨`;
    }
    container.hidden = items.length === 0;
    if (focusedCard) {
      [...container.querySelectorAll('.dock-card')]
        .find(card => card.dataset.testid === focusedCard)?.focus({ preventScroll: true });
    }
  }

  // item: { menuId, menu, quality, qualityMode, good, zone }.
  // menu/label만 가진 v1 호출과 저장 데이터도 normalizePreparedItem에서 이행한다.
  function add(item) {
    if (item.bothFacesBurnt || item.servable === false) return null;
    const it = normalizePreparedItem({ ...item, id: `p${++seq}` });
    items.push(it);
    if (autoSelect && !selectedId) selectedId = it.id;
    render();
    return it.id;
  }

  function select(id) {
    if (id !== null && !items.some((item) => item.id === id)) return false;
    selectedId = id;
    // 드래그 중인 버튼과 키보드 초점을 유지한다.
    for (const card of container?.querySelectorAll('.dock-card') ?? []) {
      const selected = card.dataset.productId === id;
      card.classList.toggle('selected', selected);
      card.setAttribute('aria-pressed', String(selected));
    }
    return true;
  }

  function selected() {
    const item = items.find((item) => item.id === selectedId);
    return item ? { ...item } : null;
  }

  function selectedBatchIds(limit) {
    const first = selected();
    if (!first || limit < 1) return [];
    const others = items.filter((item) => item.id !== first.id
      && item.menuId === first.menuId && item.seasoning === first.seasoning
      && item.qualityMode === first.qualityMode && item.quality === first.quality);
    return [first, ...others].slice(0, limit).map((item) => item.id);
  }

  // 포트가 실제로 처리한 ID만 차감한다. 중복·누락이면 부분 차감하지 않는다.
  function consumeIds(ids) {
    if (!Array.isArray(ids) || !ids.length) return [];
    const requested = new Set(ids);
    if (requested.size !== ids.length) return [];
    const removed = ids.map((id) => items.find((item) => item.id === id));
    if (removed.some((item) => !item)) return [];
    items = items.filter((item) => !requested.has(item.id));
    if (requested.has(selectedId)) selectedId = autoSelect ? items[0]?.id ?? null : null;
    render();
    return removed;
  }

  function consumeSelected() {
    return consumeIds([selectedId])[0] ?? null;
  }

  function clear() {
    items = [];
    selectedId = null;
    render();
  }
  function restore(saved) {
    if (saved?.stateVersion !== 1 || !Array.isArray(saved.items)) return { ok: false, reason: 'invalid-snapshot' };
    const ids = new Set();
    let restoredSeq = Number.isSafeInteger(saved.seq) ? Math.max(0, saved.seq) : 0;
    for (const item of saved.items) {
      if (typeof item?.id !== 'string' || !item.id.trim() || ids.has(item.id)) {
        return { ok: false, reason: 'invalid-product-id' };
      }
      ids.add(item.id);
      if (/^p[0-9]+$/.test(item.id)) {
        const value = Number(item.id.slice(1));
        if (!Number.isSafeInteger(value)) return { ok: false, reason: 'invalid-product-id' };
        restoredSeq = Math.max(restoredSeq, value);
      }
    }
    items = saved.items.map(normalizePreparedItem)
      .filter((item) => !item.bothFacesBurnt && item.servable !== false && allowItem(item));
    seq = Math.max(seq, restoredSeq);
    selectedId = items.some((item) => item.id === saved.selectedId) ? saved.selectedId : null;
    render();
    return { ok: true };
  }

  return {
    add,
    select,
    selected,
    consumeSelected,
    consumeId: (id) => consumeIds([id])[0] ?? null,
    selectedBatchIds,
    consumeIds,
    clear,
    snapshot: () => ({ stateVersion: 1, items: items.map((item) => ({ ...item })), selectedId, seq }),
    restore,
    items: () => items.map((i) => ({ ...i })),
    selectedId: () => selectedId,
    count: () => items.length,
    hasGood: () => items.some((i) => i.good),
  };
}
