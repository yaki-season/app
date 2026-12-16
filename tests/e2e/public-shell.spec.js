import { expect, test } from '@playwright/test';
import {
  CampaignRuntime,
  CampaignSaveRepository,
  MemoryStorageAdapter,
  SAVE_STORAGE_KEYS,
  sealSaveEnvelope,
  serializeSaveEnvelope,
  validateCampaignState,
} from '../../src/campaign-runtime.js';
import {
  S0_D3_CONTENT_VERSION,
  S0_D3_STORAGE_PREFIX,
  createS0D3CampaignDefinition,
} from '../../src/scenario/s0-d3-campaign.js';

async function makeSave({
  campaignId = 'public-shell-test',
  completedDays = 0,
  balance = 0,
} = {}) {
  const storage = new MemoryStorageAdapter();
  const definition = createS0D3CampaignDefinition();
  let minute = 0;
  const repository = new CampaignSaveRepository({
    storage,
    clock: () => new Date(Date.UTC(2026, 6, 30, 0, minute++)),
    validatePayload: (payload) => validateCampaignState(payload, definition),
    acceptsContentVersion: (version) => version === S0_D3_CONTENT_VERSION,
  });
  const runtime = new CampaignRuntime({ definition, saveRepository: repository });
  runtime.startNewCampaign({
    campaignId,
    contentVersion: S0_D3_CONTENT_VERSION,
    seed: 7,
  });
  runtime.finishPrologue();
  await runtime.startDay();
  for (let day = 1; day <= completedDays; day += 1) {
    runtime.closeDayForSettlement();
    await runtime.completeDay({
      dayId: `d${day}`,
      completionId: `${campaignId}:d${day}`,
      reward: { balance: day === completedDays ? balance : 0 },
    });
    if (day < completedDays) await runtime.startDay();
  }
  return storage.get(SAVE_STORAGE_KEYS.ACTIVE);
}

async function installStorage(page, entries) {
  await page.addInitScript(({ prefix, values }) => {
    localStorage.clear();
    for (const [key, value] of Object.entries(values)) {
      if (value !== null) localStorage.setItem(`${prefix}${key}`, value);
    }
  }, { prefix: S0_D3_STORAGE_PREFIX, values: entries });
}

async function openShell(page) {
  await page.goto('/src/public-shell.html');
  await expect(page.locator('body')).toHaveAttribute('data-screen-id', 'SCR-SYS-START');
}

async function openSaveManagement(page) {
  const section = page.locator('.save-management');
  if (await section.count() && !(await section.getAttribute('open') !== null)) await section.locator('summary').click();
}

test('사이트 루트는 테스트 장면 대신 공개 시작 화면을 열고 새 게임으로 이어진다', async ({ page }) => {
  await installStorage(page, {});
  await page.goto('/');

  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('body')).toHaveAttribute('data-screen-id', 'SCR-SYS-START');
  await page.getByRole('button', { name: '새 게임', exact: true }).click();
  await expect(page).toHaveURL(/\/s0-d3\.html\?new=1$/);
  await expect(page.locator('body')).toHaveAttribute('data-screen-id', 'SCR-STORY-PROLOGUE');
});

test('FHD/720 title은 주 행동을 분리하고 설정·플레이방법·저장 관리를 제공한다', async ({ page }) => {
  await installStorage(page, {});
  await openShell(page);

  await expect(page.locator('#continue-button')).toBeHidden();
  await expect(page.getByRole('button', { name: '일시정지', exact:true })).toHaveCount(0);
  await page.getByRole('button', { name: '설정', exact: true }).click();
  await expect(page.locator('dialog')).toHaveAttribute('data-overlay-id', 'OVR-SETTINGS');
  await expect(page.locator('dialog')).not.toContainText('오디오 볼륨');
  await page.getByLabel('큰 입력 영역').check();
  await page.getByRole('button', { name: '설정 저장' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-large-hit-area', 'true');

  await page.getByRole('button', { name: '플레이방법', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('dialog')).toHaveAttribute('data-overlay-id', 'OVR-HELP');
  // 플레이 방법에서 접수부터 마감까지 필요한 조리법과 품질 기준을 확인한다.
  await expect(page.locator('dialog')).toContainText('주문부터 자리 정리까지');
  await expect(page.locator('dialog .howto-step').first()).toContainText('주문 받기');
  await expect(page.locator('dialog .howto-card-title')).toHaveText(['조립', '그릴', '드링크', '사이드 메뉴']);
  await expect(page.locator('dialog .howto-grade')).toHaveText(['Perfect', 'Good', 'OK', 'Fail']);
  // 수치는 조리 정본을 그대로 읽는다. 화면에 다시 적어 두지 않는다.
  await expect(page.locator('dialog')).toContainText('한 면당 8초~16초');
  // 기존 화면 조작 안내도 이 화면에 남아 있어야 한다.
  await expect(page.locator('dialog')).toContainText('Tab과 Shift+Tab');
  await page.keyboard.press('Escape');

  await expect(page.getByRole('button', { name: '플레이방법', exact:true })).toBeFocused();
  await openSaveManagement(page);
  await expect(page.getByRole('button', { name: '저장 파일 불러오기' })).toBeVisible();

  const layout = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
    buttons: [...document.querySelectorAll('button')]
      .filter((node) => node.getClientRects().length > 0)
      .every((node) => node.getBoundingClientRect().height >= 44),
  }));
  expect(layout.width).toBeLessThanOrEqual(layout.viewport);
  expect(layout.buttons).toBe(true);
});

test('검증된 저장을 다운로드하고 호환 파일 교체 전 기존 active를 backup-1로 보존한다', async ({ page }) => {
  const existing = await makeSave({ campaignId: 'existing', completedDays: 0 });
  const imported = await makeSave({ campaignId: 'imported', completedDays: 1, balance: 77 });
  await installStorage(page, { [SAVE_STORAGE_KEYS.ACTIVE]: existing });
  await openShell(page);

  const downloadPromise = page.waitForEvent('download');
  await openSaveManagement(page);
  await page.getByRole('button', { name: '저장 파일 다운로드' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain('yaki-season-existing');

  await openSaveManagement(page);
  await page.getByRole('button', { name: '저장 파일 불러오기' }).click();
  await page.locator('#save-file-input').setInputFiles({
    name: 'compatible-save.json',
    mimeType: 'application/json',
    buffer: Buffer.from(imported),
  });
  await expect(page.getByText('검증 완료 · 아직 교체하지 않음')).toBeVisible();
  expect(await page.evaluate(
    ({ prefix, key }) => localStorage.getItem(`${prefix}${key}`),
    { prefix: S0_D3_STORAGE_PREFIX, key: SAVE_STORAGE_KEYS.ACTIVE },
  )).toBe(existing);

  await page.getByRole('button', { name: '검증된 저장으로 교체' }).click();
  await expect(page.getByText('저장 교체 완료')).toBeVisible();
  const stored = await page.evaluate(({ prefix, active, backup }) => ({
    active: localStorage.getItem(`${prefix}${active}`),
    backup: localStorage.getItem(`${prefix}${backup}`),
  }), {
    prefix: S0_D3_STORAGE_PREFIX,
    active: SAVE_STORAGE_KEYS.ACTIVE,
    backup: SAVE_STORAGE_KEYS.BACKUP_1,
  });
  expect(stored.active).toBe(imported);
  expect(stored.backup).toBe(existing);
});

test('이어하기는 공개 S0~D4 화면에서 정상 체크포인트를 재개한다', async ({ page }) => {
  const existing = await makeSave({ campaignId: 'continue-reader' });
  await installStorage(page, { [SAVE_STORAGE_KEYS.ACTIVE]: existing });
  await openShell(page);

  await page.getByRole('button', { name: '이어하기' }).click();
  await expect(page).toHaveURL(/\/src\/s0-d3\.html$/);
  await expect(page.locator('body')).toHaveAttribute('data-screen-id', 'SCR-STORY-BEAT');
  expect(await page.evaluate(
    ({ prefix, key }) => localStorage.getItem(`${prefix}${key}`),
    { prefix: S0_D3_STORAGE_PREFIX, key: SAVE_STORAGE_KEYS.ACTIVE },
  )).toBe(existing);
});

test('기존 저장의 새 게임은 확인 뒤 force-new로 열고 첫 체크포인트 전에는 원본을 보존한다', async ({ page }) => {
  const existing = await makeSave({ campaignId: 'new-game-backup-source' });
  await installStorage(page, { [SAVE_STORAGE_KEYS.ACTIVE]: existing });
  await openShell(page);

  await page.getByRole('button', { name: '새 게임', exact: true }).click();
  await expect(page.locator('dialog')).toHaveAttribute('data-overlay-id', 'OVR-CONFIRM');
  await page.getByRole('button', { name: '새 게임 시작' }).click();
  await expect(page).toHaveURL(/\/src\/s0-d3\.html\?new=1$/);
  await expect(page.locator('body')).toHaveAttribute('data-screen-id', 'SCR-STORY-PROLOGUE');
  await expect(page.locator('body')).toHaveAttribute('data-state-id', 'S0-STATE-KEY');
  expect(await page.evaluate(
    ({ prefix, key }) => localStorage.getItem(`${prefix}${key}`),
    { prefix: S0_D3_STORAGE_PREFIX, key: SAVE_STORAGE_KEYS.ACTIVE },
  )).toBe(existing);
});

test('비호환 저장 파일을 거부하고 기존 저장·백업을 변경하지 않는다', async ({ page }) => {
  const existing = await makeSave({ campaignId: 'preserved' });
  const parsed = JSON.parse(existing);
  const future = serializeSaveEnvelope(sealSaveEnvelope({
    ...parsed,
    saveSchemaVersion: 99,
  }));
  const originalBackup = '{"preserved-backup":true}';
  await installStorage(page, {
    [SAVE_STORAGE_KEYS.ACTIVE]: existing,
    [SAVE_STORAGE_KEYS.BACKUP_1]: originalBackup,
  });
  await openShell(page);

  await openSaveManagement(page);
  await page.getByRole('button', { name: '저장 파일 불러오기' }).click();
  await page.locator('#save-file-input').setInputFiles({
    name: 'future-save.json',
    mimeType: 'application/json',
    buffer: Buffer.from(future),
  });
  await expect(page.locator('body')).toHaveAttribute('data-screen-id', 'SCR-SYS-RECOVERY');
  await expect(page.getByText('이 파일은 현재 버전과 호환되지 않습니다. 기존 저장과 백업은 그대로입니다.')).toBeVisible();
  const stored = await page.evaluate(({ prefix, active, backup }) => ({
    active: localStorage.getItem(`${prefix}${active}`),
    backup: localStorage.getItem(`${prefix}${backup}`),
  }), {
    prefix: S0_D3_STORAGE_PREFIX,
    active: SAVE_STORAGE_KEYS.ACTIVE,
    backup: SAVE_STORAGE_KEYS.BACKUP_1,
  });
  expect(stored).toEqual({ active: existing, backup: originalBackup });
});

test('손상 active에서 검증된 백업을 복원하고 원본을 복구 영역에 보존한다', async ({ page }) => {
  const backup = await makeSave({ campaignId: 'backup-source' });
  const broken = '{"broken-active"';
  await installStorage(page, {
    [SAVE_STORAGE_KEYS.ACTIVE]: broken,
    [SAVE_STORAGE_KEYS.BACKUP_1]: backup,
  });
  await openShell(page);

  await page.getByRole('button', { name: '저장 복구' }).click();
  await page.getByRole('button', { name: 'backup-1 복원' }).click();
  await expect(page.getByText('백업 복구 완료')).toBeVisible();
  const stored = await page.evaluate(({ prefix, active, recovery }) => ({
    active: localStorage.getItem(`${prefix}${active}`),
    recovery: localStorage.getItem(`${prefix}${recovery}`),
  }), {
    prefix: S0_D3_STORAGE_PREFIX,
    active: SAVE_STORAGE_KEYS.ACTIVE,
    recovery: SAVE_STORAGE_KEYS.RECOVERY_SOURCE,
  });
  expect(stored.active).toBe(backup);
  expect(stored.recovery).toBe(broken);
});

test('D6 완료 뒤 메인 화면은 완료 저장을 유지하고 새 게임 진입을 제공한다', async ({ page }) => {
  const d5Save = await makeSave({ campaignId: 'd5-complete-reader', completedDays: 6, balance: 42 });
  await installStorage(page, { [SAVE_STORAGE_KEYS.ACTIVE]: d5Save });
  await openShell(page);

  const before = await page.evaluate(() => JSON.stringify(localStorage));
  await expect(page.getByRole('button', { name: '영업 이어가기' })).toBeVisible();
  await expect(page.getByText('여섯 번의 저녁을 마쳤습니다', { exact:false })).toBeVisible();
  await expect(page.getByText('PUBLIC WEB SHELL')).toHaveCount(0);
  await expect(page.locator('body')).toHaveAttribute('data-screen-id', 'SCR-SYS-START');
  const after = await page.evaluate(() => JSON.stringify(localStorage));
  expect(after).toBe(before);
  await page.getByRole('button', { name: '영업 이어가기' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-scene-id', 'SCN-D6-EPILOGUE');
  await expect(page.getByRole('button', { name: '시작 화면으로' })).toBeVisible();
  await page.getByRole('button', { name: '시작 화면으로' }).click();
  await expect(page.getByRole('button', { name: '영업 이어가기' })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(before);
});

test('구 D5 종착 저장은 원본을 보존한 채 D6 이야기로 이어진다', async ({ page }) => {
  const parsed = JSON.parse(await makeSave({ completedDays: 5, balance: 42 }));
  Object.assign(parsed.payload.campaign, {
    nodeId: 'd5-complete', nodeKind: 'preview', dayId: null, phase: 'preview',
    unlockedNodeIds: [...parsed.payload.campaign.unlockedNodeIds.filter(id => id !== 'd6'), 'd5-complete'],
  });
  const legacy = serializeSaveEnvelope(sealSaveEnvelope(parsed));
  await installStorage(page, { [SAVE_STORAGE_KEYS.ACTIVE]: legacy });
  await openShell(page);
  await expect(page.getByRole('button', { name: '이어하기', exact: true })).toBeVisible();
  expect(await page.evaluate(key => localStorage.getItem(key), S0_D3_STORAGE_PREFIX + SAVE_STORAGE_KEYS.ACTIVE)).toBe(legacy);
  await page.getByRole('button', { name: '이어하기', exact: true }).click();
  await expect(page.locator('body')).toHaveAttribute('data-scene-id', 'SCN-D6-PREOPEN');
});

test('진단 다운로드에는 로컬 경로·저장 payload·원본 콘텐츠가 없다', async ({ page }) => {
  await installStorage(page, { [SAVE_STORAGE_KEYS.ACTIVE]: '{"broken"' });
  await openShell(page);
  await page.getByRole('button', { name: '저장 복구' }).click();
  await page.getByRole('button', { name: '진단 정보' }).click();
  await expect(page.getByText('개인정보, 브라우저 경로, 저장 내용')).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: '파일 다운로드', exact: true }).click();
  const download = await downloadPromise;
  const path = await download.path();
  const text = await import('node:fs/promises').then(({ readFile }) => readFile(path, 'utf8'));
  expect(text).not.toContain('/Users/');
  expect(text).not.toContain('payload');
  expect(text).not.toContain('broken');
  expect(JSON.parse(text)).toMatchObject({
    format: 'yaki-season-diagnostic-v1',
    remoteCollection: false,
  });
});
