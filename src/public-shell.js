import {
  CampaignSaveRepository,
  DiagnosticsRepository,
  PERSISTENCE_ERROR_CODE,
  SettingsRepository,
  createSaveFilePort,
  validateCampaignState,
} from './campaign-runtime.js';
import {
  S0_D3_CONTENT_VERSION,
  createS0D3CampaignDefinition,
  createS0D3StoragePort,
  normalizeLegacyCampaignState,
} from './scenario/s0-d3-campaign.js';
import {
  DEFAULT_PUBLIC_SETTINGS,
  buildSafeDiagnostic,
  isCampaignCompleteSave,
  saveSummary,
  serializeSafeDiagnostic,
  validatePublicSettings,
} from './public-shell/publicShellContract.js';
import {
  downloadTextFile,
  readTextFile,
} from './public-shell/browserFiles.js';
import { createPublicShellDialogs } from './public-shell/publicShellDialogs.js';
import { createImagePreloader } from './presentation/imageReadiness.js';
import {
  indexApprovedRuntimeAssets,
  resolveApprovedRuntimeAsset,
  runtimeAssetUrl,
} from './assets/runtimeAssetResolver.js';

// UI-003 SCR-SYS-START의 start.scene은 "가게 외관 또는 간결한 브랜드 배경"이고 프롤로그 외관
// 재사용을 허용한다. 전용 브랜드 아트(BR-LOGO-*)는 아직 미제작이라 승인된 S0 폐점 외관을 쓴다.
// 파일명이 아니라 manifest stable ID로 연결한다.
const START_SCENE_ASSET_ID = 'BG-EXTERIOR-S0-CLOSED';

const SCREEN = Object.freeze({
  START: 'SCR-SYS-START',
  RECOVERY: 'SCR-SYS-RECOVERY',
});

const screen = document.querySelector('#shell-screen');
const shell = document.querySelector('#public-shell');
const fileInput = document.querySelector('#save-file-input');

let storagePort;
let savePort;
let settingsRepository;
let diagnosticsRepository;
let loadResult;
let settings = { ...DEFAULT_PUBLIC_SETTINGS };
let currentScreenId = SCREEN.START;
let lastDiagnostic = buildSafeDiagnostic();
let lastOperation = 'booting';
let shellDialogs;

function element(tag, {
  className,
  text,
  attributes = {},
} = {}) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== null && value !== undefined) node.setAttribute(name, String(value));
  }
  return node;
}

function actionButton(label, handler, {
  primary = false,
  disabled = false,
  id,
} = {}) {
  const button = element('button', {
    className: primary ? 'primary' : '',
    text: label,
    attributes: { type: 'button', id },
  });
  button.disabled = disabled;
  button.addEventListener('click', async () => {
    try {
      // 대화상자가 호출 버튼을 기억한 뒤 비활성화한다(키보드 초점 복귀).
      const operation = handler();
      button.disabled = true;
      await operation;
    } catch (error) {
      await showRecovery(error, { preserveMessage: '저장한 내용과 설정은 그대로입니다.' });
    } finally {
      if (button.isConnected) button.disabled = disabled;
    }
  });
  return button;
}

function setScreen(id) {
  currentScreenId = id;
  document.body.dataset.screenId = id;
  screen.dataset.screenId = id;
  screen.replaceChildren();
}

function applySettings() {
  document.body.dataset.largeHitArea = String(settings.largeHitArea);
  document.body.dataset.highContrast = String(settings.highContrast);
  document.body.dataset.reducedMotion = String(settings.reducedMotion);
}

function operationStatus(className, title, text) {
  const card = element('div', { className: `status-card ${className}` });
  card.append(
    element('strong', { text: title }),
    element('p', { text }),
  );
  return card;
}

function currentSaveState() {
  if (loadResult?.ok) return 'available';
  if (loadResult?.error?.code === PERSISTENCE_ERROR_CODE.SAVE_MISSING) return 'missing';
  return 'invalid';
}

async function recordDiagnostic(error) {
  lastDiagnostic = buildSafeDiagnostic({
    error,
    screenId: currentScreenId,
    saveState: currentSaveState(),
    viewport: { width: window.innerWidth, height: window.innerHeight },
  });
  await diagnosticsRepository?.record(error);
  return lastDiagnostic;
}

function diagnosticText() {
  lastDiagnostic = buildSafeDiagnostic({
    error: loadResult?.ok ? null : loadResult?.error,
    screenId: currentScreenId,
    saveState: currentSaveState(),
    viewport: { width: window.innerWidth, height: window.innerHeight },
  });
  return serializeSafeDiagnostic(lastDiagnostic);
}

function navigateToScenario({ forceNew = false } = {}) {
  const target = new URL('./s0-d3.html', window.location.href);
  if (forceNew) target.searchParams.set('new', '1');
  window.location.assign(target);
}

function requestNewGame() {
  if (currentSaveState() === 'missing') {
    navigateToScenario({ forceNew: true });
    return;
  }
  shellDialogs.open({
    overlayId: 'OVR-CONFIRM',
    kicker: '새 게임 확인',
    title: '처음부터 다시 시작할까요?',
    content: [
      element('p', { text: '프롤로그부터 다시 시작합니다. 첫 영업을 시작하면 지금까지의 진행 상황을 새 게임으로 덮어씁니다.' }),
      element('p', { className: 'warning', text: '지금까지의 기록은 백업으로 남습니다. 따로 보관하려면 취소하고 저장 관리에서 파일을 내려받으세요.' }),
    ],
    actions: [
      actionButton('취소', shellDialogs.close),
      actionButton('새 게임 시작', () => navigateToScenario({ forceNew: true }), { primary: true }),
    ],
  });
}

async function downloadSave() {
  const exported = await savePort.exportFile();
  if (!exported.ok) {
    await recordDiagnostic(exported.error);
    await showRecovery(exported.error, { preserveMessage: '지금까지 저장한 내용은 그대로입니다.' });
    return;
  }
  downloadTextFile(exported.value);
  lastOperation = 'save-exported';
  renderStart(operationStatus('success', '저장 파일 내보내기 완료', '현재 저장 내용만 검사해 JSON 파일로 내보냈습니다.'));
}

function importButton() {
  return actionButton('저장 파일 불러오기', () => fileInput.click());
}

function summaryDefinition(summary) {
  const list = element('dl', { className: 'summary-list' });
  const checkpointLabel = {
    'day-start': '영업 시작 전',
    settlement: '영업 정산 후',
    prologue: '이야기 시작',
  }[summary.checkpointType] ?? '최근 저장';
  for (const [term, value] of [
    ['진행 위치', summary.dayLabel],
    ['저장 지점', checkpointLabel],
    ['마지막으로 마친 영업', summary.completedDayId ?? '없음'],
    ['저장 시각', Number.isNaN(Date.parse(summary.writtenAt)) ? '확인할 수 없음' : new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(summary.writtenAt))],
  ]) {
    list.append(element('dt', { text: term }), element('dd', { text: value }));
  }
  return list;
}

function renderStart(extraStatus = null) {
  setScreen(SCREEN.START);
  const valid = Boolean(loadResult?.ok);
  const campaignComplete = isCampaignCompleteSave(loadResult);
  const missing = loadResult?.error?.code === PERSISTENCE_ERROR_CODE.SAVE_MISSING;
  const summary = saveSummary(loadResult);
  const intro = element('div', { className: 'title-intro' });
  intro.append(
    element('p', { className: 'eyebrow', text: '골목 끝 야키토리 가게' }),
    element('h1', { text: 'YAKI SEASON' }),
    element('p', {
      className: 'lead',
      text: '꼬치 두 개에 맥주 한 잔. 오늘도 그 자리에 앉으실 거죠?',
    }),
  );
  if (extraStatus) intro.append(extraStatus);
  else if (valid) {
    intro.append(element('p', { className: 'save-resume-note', text: campaignComplete
      ? (summary.dayLabel === 'D6 완료' ? '여섯 번의 저녁을 마쳤습니다' : summary.dayLabel + ' 마감') + ' · 다음 영업을 준비할 수 있어요'
      : `${summary.dayLabel} · 저장한 곳에서 이어서 시작합니다` }));
  } else if (!missing) {
    intro.append(operationStatus('error', '저장 복구가 필요합니다', loadResult?.error?.message ?? '저장한 내용을 읽지 못했습니다.'));
  }

  const menu = element('nav', {
    className: 'menu',
    attributes: { 'aria-label': '시작 메뉴' },
  });
  menu.append(
    actionButton(campaignComplete ? '영업 이어가기' : '이어하기', () => navigateToScenario(), {
      disabled: !valid,
      primary: valid,
      id: 'continue-button',
    }),
    actionButton('새 게임', requestNewGame, { primary: !valid, id: 'new-game-button' }),
  );
  if (!valid) menu.querySelector('#continue-button').hidden = true;
  if (!valid && !missing) {
    menu.append(actionButton('저장 복구', () => showRecovery(loadResult.error), {
      primary: true,
      id: 'recovery-button',
    }));
  }
  const utilities = element('nav', { className: 'title-utilities', attributes: { 'aria-label': '도움과 저장' } });
  utilities.append(
    actionButton('설정', () => shellDialogs.openSettings('start')),
    actionButton('플레이방법', shellDialogs.openHelp),
  );
  const saves = element('details', { className: 'save-management' });
  saves.append(element('summary', { text: '저장 관리' }));
  const savePanel = element('div', { className: 'save-management-panel' });
  if (summary) savePanel.append(summaryDefinition(summary));
  else savePanel.append(element('p', { text: '다른 기기의 저장 파일을 가져올 수 있습니다.' }));
  savePanel.append(actionButton('저장 파일 다운로드', downloadSave, { disabled: !valid, id: 'export-save-button' }), importButton());
  saves.append(savePanel); utilities.append(saves);
  const grid = element('div', { className: 'screen-grid' });
  intro.append(menu);
  grid.append(intro);
  screen.append(grid, utilities);
}

async function restoreBackup(slot) {
  const restored = await savePort.restoreBackup(slot);
  if (!restored.ok) {
    await recordDiagnostic(restored.error);
    await showRecovery(restored.error, { preserveMessage: '손상된 저장 파일은 덮어쓰지 않았습니다.' });
    return;
  }
  lastOperation = `backup-restored:${slot}`;
  await refreshLoadResult();
  renderStart(operationStatus('success', '백업 복구 완료', '백업에서 진행 상황을 복원했습니다. 손상된 원본은 복구용으로 따로 보관했습니다.'));
}

async function showRecovery(error, {
  preserveMessage = '지금까지 저장한 내용과 설정은 그대로입니다.',
} = {}) {
  setScreen(SCREEN.RECOVERY);
  await recordDiagnostic(error);
  const article = element('article');
  article.append(
    element('p', { className: 'eyebrow', text: '저장 복구' }),
    element('h1', { text: '안전하게 복구하기' }),
    element('p', { className: 'error', text: error?.message ?? '저장 작업을 완료하지 못했습니다.' }),
    element('p', { className: 'notice', text: preserveMessage }),
  );
  const candidates = error?.details?.recoveryCandidates ?? [];
  if (candidates.length > 0) {
    article.append(element('h2', { text: '검증된 백업' }));
    for (const candidate of candidates) {
      const card = element('div', { className: 'summary-card' });
      card.append(
        element('strong', { text: candidate.slot }),
        element('p', { text: `${candidate.checkpointType} · ${candidate.completedDayId ?? '시작 전'}` }),
        actionButton(`${candidate.slot} 복원`, () => restoreBackup(candidate.slot), { primary: candidate.slot === 'backup-1' }),
      );
      article.append(card);
    }
  }
  const actions = element('nav', { className: 'menu', attributes: { 'aria-label': '복구 방법' } });
  actions.append(
    actionButton('다시 확인', async () => {
      await refreshLoadResult();
      if (loadResult.ok || loadResult.error.code === PERSISTENCE_ERROR_CODE.SAVE_MISSING) renderStart();
      else showRecovery(loadResult.error);
    }),
    importButton(),
    actionButton('진단 정보', shellDialogs.openDiagnostics),
    actionButton('새 게임', requestNewGame),
    actionButton('시작 화면으로', () => renderStart()),
  );
  const grid = element('div', { className: 'screen-grid' });
  grid.append(article, actions);
  screen.append(grid);
  screen.focus({ preventScroll: true });
}

function renderImportReview(validation, text) {
  setScreen(SCREEN.RECOVERY);
  const summary = validation.value.summary;
  const article = element('article');
  article.append(
    element('p', { className: 'eyebrow', text: '저장 파일 검증' }),
    element('h1', { text: '이 파일을 불러올까요?' }),
    element('p', { className: 'read-only-mark', text: '검증 완료 · 아직 교체하지 않음' }),
    summaryDefinition({
      dayLabel: summary.completedDayId?.toUpperCase() ?? '시작 전',
      checkpointType: summary.checkpointType,
      completedDayId: summary.completedDayId,
      writtenAt: summary.writtenAt,
    }),
  );
  const actions = element('nav', { className: 'menu', attributes: { 'aria-label': '저장 교체 확인' } });
  actions.append(
    actionButton('취소', () => renderStart()),
    actionButton('검증된 저장으로 교체', async () => {
      const imported = await savePort.importFile(text);
      if (!imported.ok) {
        await showRecovery(imported.error, { preserveMessage: '기존 저장 파일은 그대로입니다.' });
        return;
      }
      lastOperation = 'save-imported-with-backup';
      await refreshLoadResult();
      renderStart(operationStatus('success', '저장 교체 완료', '기존 기록은 backup-1에 보관했습니다. 이제 불러온 파일로 이어서 플레이할 수 있습니다.'));
    }, { primary: true, id: 'confirm-import-button' }),
  );
  const grid = element('div', { className: 'screen-grid' });
  grid.append(article, actions);
  screen.append(grid);
  screen.focus({ preventScroll: true });
}

async function handleSelectedFile(file) {
  let text;
  try {
    text = await readTextFile(file);
  } catch (error) {
    error.code = 'FILE_READ_REJECTED';
    await showRecovery(error, { preserveMessage: '기존 저장 파일은 그대로입니다.' });
    return;
  }
  const validation = await savePort.validateImportFile(text);
  if (!validation.ok) {
    lastOperation = `save-import-rejected:${validation.error.code}`;
    await showRecovery(validation.error, { preserveMessage: '이 파일은 현재 버전과 호환되지 않습니다. 기존 저장과 백업은 그대로입니다.' });
    return;
  }
  lastOperation = 'save-import-validated';
  renderImportReview(validation, text);
}

async function refreshLoadResult() {
  loadResult = await savePort.loadForContinue();
  return loadResult;
}

// 시작 화면 배경을 승인 manifest에서 해석해 CSS 변수로 넘긴다. 셸 부팅을 막으면 안 되므로
// 실패는 조용히 삼킨다 — 변수가 없으면 CSS가 기본 그라데이션을 그대로 쓴다.
async function applyStartSceneBackground(fetchImpl = globalThis.fetch) {
  try {
    // /src/ 아래에서 열리면 /public/assets/… 로 해석된다(정션에 의존하지 않는다).
    const response = await fetchImpl(runtimeAssetUrl('/assets/manifest.json'), { signal:AbortSignal.timeout(15000) });
    if (!response.ok) return null;
    const asset = resolveApprovedRuntimeAsset(
      indexApprovedRuntimeAssets(await response.json()),
      START_SCENE_ASSET_ID,
    );
    if (!asset) return null;
    await createImagePreloader().load(asset.url);
    document.body.style.setProperty('--start-scene', `url("${asset.url}")`);
    document.body.dataset.startSceneAssetId = asset.id;
    document.body.dataset.startSceneReady = 'true';
    return asset;
  } catch {
    return null;
  }
}

export async function bootPublicShell() {
  void applyStartSceneBackground();
  const definition = createS0D3CampaignDefinition();
  storagePort = createS0D3StoragePort(window.localStorage);
  const repository = new CampaignSaveRepository({
    storage: storagePort,
    normalizePayload: normalizeLegacyCampaignState,
    validatePayload: (payload) => validateCampaignState(payload, definition),
    acceptsContentVersion: (version) => version === S0_D3_CONTENT_VERSION,
  });
  savePort = createSaveFilePort(repository);
  settingsRepository = new SettingsRepository({
    storage: storagePort,
    validate: validatePublicSettings,
  });
  diagnosticsRepository = new DiagnosticsRepository({ storage: storagePort });
  shellDialogs = createPublicShellDialogs({
    element,
    actionButton,
    settingsRepository,
    getSettings: () => settings,
    setSettings: (next) => {
      settings = { ...next };
      applySettings();
    },
    getDiagnosticText: diagnosticText,
    onOperation: (operation) => {
      lastOperation = operation;
    },
  });

  const loadedSettings = await settingsRepository.load(DEFAULT_PUBLIC_SETTINGS);
  if (loadedSettings.ok) settings = { ...loadedSettings.value };
  else {
    settings = { ...DEFAULT_PUBLIC_SETTINGS };
    await recordDiagnostic(loadedSettings.error);
  }
  applySettings();
  await refreshLoadResult();

  fileInput.addEventListener('change', async () => {
    const [file] = fileInput.files;
    fileInput.value = '';
    if (file) await handleSelectedFile(file);
  });
  renderStart();
  shell.setAttribute('aria-busy', 'false');
  lastOperation = 'ready';
  window.__publicShellDebug = Object.freeze({
    getState: () => ({
      screenId: currentScreenId,
      overlayId: document.body.dataset.overlayId ?? null,
      saveState: currentSaveState(),
      lastOperation,
      settings: { ...settings },
    }),
    refresh: async () => {
      await refreshLoadResult();
      renderStart();
    },
  });
}
