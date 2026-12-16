// D1 전체 영업 화면의 첫 주문·시작 2칸 조리·실제 입력 회귀. 전체 4주문 종단은
// d1-business-day.spec.js가 별도로 검증한다.
import { test, expect } from '@playwright/test';
import { routeD1ReleaseDefinition } from './d1-release-definition.js';
import { pourPerfectBeer } from './helpers/beerPour.js';

const D = (page, fn, ...a) => page.evaluate(({ f, args }) => window.__d1GameDebug[f](...args), { f: fn, args: a });
const active = (page) => D(page, 'activeScreen');

async function boot(page) {
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    // AUD-002 카탈로그는 미납 파일을 정상 무음 대체로 취급한다. 그 외 404·JS 오류는 계속 차단한다.
    if (message.location().url.includes('/assets/audio/')) return;
    errs.push(message.text());
  });
  await routeD1ReleaseDefinition(page);
  await page.goto('/src/d1-game.html');
  await expect(page.getByTestId('scene-canvas')).toBeVisible();
  await expect.poll(() => D(page, 'texturesReady')).toBe(true);
  await expect.poll(() => D(page, 'businessReady')).toBe(true);
  return errs;
}
async function goScreen(page, id) {
  await D(page, 'requestScreen', id);
  await expect.poll(() => active(page)).toBe(id);
  await expect.poll(() => D(page, 'isTransitioning')).toBe(false);
}
async function clickObj(page, key) {
  const pos = await D(page, 'screenPosOf', key);
  if (!pos) throw new Error(`보이지 않는 대상: ${key}`);
  await page.mouse.click(pos.x, pos.y);
}
async function clickCustomerActor(page, seatId) {
  const pos = await page.evaluate((id) => {
    const mesh = window.__d1GameDebug.renderer.seatActorMesh[id];
    const point = mesh.position.clone().project(window.__d1GameDebug.renderer.camera);
    const rect = document.querySelector('[data-testid="scene-canvas"]').getBoundingClientRect();
    return {
      x: rect.left + (point.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-point.y * 0.5 + 0.5) * rect.height,
    };
  }, seatId);
  await page.mouse.click(pos.x, pos.y);
}

async function pourBeerWithLever(page) {
  await pourPerfectBeer(page, await D(page, 'screenPosOf', 'drinkLeverDrag'));
}

test('6석 프로덕션 renderer와 승인 손님 배경이 조리 스테이션과 공존한다', async ({ page }) => {
  await boot(page);
  expect(await D(page, 'texturesReady')).toBe(true);
  expect(await page.evaluate(() => window.__d1GameDebug.renderer.textureErrors())).toBe(0);
  expect((await D(page, 'businessView')).seats).toHaveLength(6);
  const layers = await page.evaluate(() => Object.fromEntries(
    ['custBg', 'custSeating', 'custTsukioka', 'custCounter'].map((key) => {
      const mesh = window.__d1GameDebug.renderer.artMesh[key];
      const image = mesh.material.map?.source?.data;
      return [key, {
        url: image?.currentSrc || image?.src || '',
        renderOrder: mesh.renderOrder,
        scale: mesh.scale.toArray(),
      }];
    }),
  ));
  expect(layers.custBg.url).toContain('/public/assets/core/customer/bg-interior-base-r3-b1.png');
  expect(layers.custSeating.url).toContain('/public/assets/core/customer/bg-seating-6-r2-b1.png');
  expect(layers.custTsukioka.url).toContain('/public/assets/core/customer/d1-tsukioka-waiting-r3-b1.png');
  expect(layers.custCounter.url).toContain('/public/assets/core/customer/service-table-straight-r5-b1.png');
  expect(Object.values(layers).map((layer) => layer.renderOrder)).toEqual([0, 10, 20, 50]);
  expect(layers.custBg.scale).toEqual([1, 1, 1]);
  expect(layers.custSeating.scale).toEqual([1, 1, 1]);
  expect(layers.custTsukioka.scale).toEqual([1, 1, 1]);
  expect(layers.custCounter.scale).toEqual([1, 0.78, 1]);
});

test('스테이션을 좌·우/퀵/키보드로 전환한다', async ({ page }) => {
  await boot(page);
  await expect(page.getByTestId('svc-station')).toHaveText('손님');
  await page.getByTestId('quicknav-SCR-SVC-GRILL').click();
  await expect.poll(() => active(page)).toBe('SCR-SVC-GRILL');
  await expect(page.getByTestId('svc-station')).toHaveText('그릴');
  await page.getByTestId('nav-left').click();
  await expect.poll(() => active(page)).toBe('SCR-SVC-ASSEMBLY');
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => active(page)).toBe('SCR-SVC-GRILL');
});

test('츠키오카 접수→시작 2칸에서 두 꼬치를 독립적으로 조리·회수한다', async ({ page }) => {
  // 접수→조립→굽기→따르기→서빙을 실제 입력과 벽시계로 한 번에 도는 종단 경로라
  // 기본 45초로는 느린 CPU 렌더 환경에서 구조적으로 모자란다(로컬 SwiftShader 약 53초).
  test.slow();
  const errs = await boot(page);

  // 4~6초 주문 고민 뒤 츠키오카 좌석 hit target으로 접수한다.
  await goScreen(page, 'SCR-SVC-CUSTOMERS');
  await D(page, 'businessAdvance', 6000);
  const tsukiokaSeat = (await D(page, 'businessView')).seats
    .find((seat) => seat.customerId === 'REGULAR_TSUKIOKA').seatId;
  await expect.poll(() => D(page, 'audioState').then((audio) => ({
    loops: audio?.loops.filter((id) => id.startsWith('AMB-CROWD-')) ?? [],
    pending: audio?.pendingLoops.filter((id) => id.startsWith('AMB-CROWD-')) ?? [],
  }))).toEqual({ loops: [], pending: [] });
  const customerHit = await page.evaluate((seatId) => {
    const renderer = window.__d1GameDebug.renderer;
    const actor = renderer.seatActorMesh[seatId];
    const target = renderer.objectMesh[`seatServe:${seatId}`];
    return {
      actor: actor.position.clone().project(renderer.camera).toArray(),
      target: target.position.clone().project(renderer.camera).toArray(),
      opacity: target.material.opacity,
      colorWrite: target.material.colorWrite,
    };
  }, tsukiokaSeat);
  expect(Math.abs(customerHit.actor[0] - customerHit.target[0])).toBeLessThan(0.01);
  expect(Math.abs(customerHit.actor[1] - customerHit.target[1])).toBeLessThan(0.11);
  expect(customerHit).toMatchObject({ opacity: 0, colorWrite: false });
  await clickCustomerActor(page, tsukiokaSeat);
  await expect.poll(() => D(page, 'custPhase')).toBe('ordered');
  await expect(page.locator('#departureCutscene')).toHaveAttribute('data-beat', 'arrival');
  await page.locator('#guestSceneSkip').click();

  // 조립: 첫 주문 네기마 2개를 실제 화면 클릭으로 조립하고, 완성 꼬치를 명시적으로 옮긴다.
  await goScreen(page, 'SCR-SVC-ASSEMBLY');
  await expect(page.getByTestId('assembly-recipe-picker')).toBeHidden();
  await expect(page.getByTestId('label-binTorikawa')).toBeHidden();
  expect(await D(page, 'screenPosOf', 'binTorikawa')).toBeNull();
  const viewport = page.viewportSize();
  const chicken = { label: page.getByTestId('label-binChicken'), name: '닭다리살', x: .20 };
  const leek = { label: page.getByTestId('label-binLeek'), name: '대파', x: .32 };
  await expect(chicken.label).toBeVisible();
  await expect(leek.label).toBeVisible();
  // 장식 꼬치통, 고기와 채소 사이의 틈, 순서가 틀린 대파.
  await page.mouse.click(viewport.width * .08, viewport.height * .5);
  await page.mouse.click(viewport.width * (chicken.x + leek.x) / 2, viewport.height * .635);
  await page.mouse.click(viewport.width * leek.x, viewport.height * .5);
  expect(await D(page, 'cookAssemblyIndex')).toBe(0);
  for (let batch = 0; batch < 2; batch += 1) {
    for (const [step, { label, name, x }] of [chicken, leek, chicken, leek, chicken].entries()) {
      // 첫 꼬치는 재료 그림을, 두 번째는 실제로 표시된 이름표 중앙을 누른다.
      if (batch === 0) {
        await expect(page.locator('#labelLayer [data-next="true"]')).toHaveText([name]);
        await page.mouse.click(viewport.width * x, viewport.height * .5);
      } else {
        const box = await label.boundingBox();
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      }
      await expect.poll(() => D(page, 'cookAssemblyIndex')).toBe(step + 1);
      await page.waitForTimeout(350);
    }
    expect(await D(page, 'cookWaiting')).toBe(batch);
    await clickObj(page, 'jigSkewer');
    await expect.poll(() => D(page, 'cookWaiting')).toBe(batch + 1);
    await page.waitForTimeout(300);
  }
  await expect.poll(() => D(page, 'cookWaiting')).toBe(2);

  // 첫 꼬치는 놓는 즉시 굽기 시작하고, 두 번째 꼬치는 나중에 놓인 시각부터 별도로 시작한다.
  await goScreen(page, 'SCR-SVC-GRILL');
  // 재고 카드 자체는 버튼이 아니다. 카드 안의 양념 버튼이 그릴에 올린다.
  const waitingNegima = page.getByTestId('grill-waiting-negima').locator('#grillWaitingNegimaSalt');
  await expect(waitingNegima).toBeEnabled();
  await waitingNegima.click();
  await expect.poll(() => D(page, 'cookSlots').then((current) => current[0].status)).toBe('front');
  expect((await D(page, 'cookSlots')).slice(0, 2)).toEqual([
    expect.objectContaining({ status: 'front', contactFace: 'front', backElapsedSec: 0 }),
    expect.objectContaining({ status: 'empty', contactFace: null, frontElapsedSec: 0, backElapsedSec: 0 }),
  ]);
  await page.waitForTimeout(350);
  await waitingNegima.click();
  await expect.poll(() => D(page, 'cookSlots').then((current) => current.every((slot) => slot.status === 'front'))).toBe(true);
  const started = (await D(page, 'cookSlots')).slice(0, 2);
  expect(started.every((slot) => slot.status === 'front' && slot.contactFace === 'front')).toBe(true);
  expect(started[0].frontElapsedSec).toBeGreaterThan(started[1].frontElapsedSec);

  // 시작 두 slot rect/hit target과 finished tray 계약은 FHD/720 두 Playwright project에서 같다.
  const contract = await D(page, 'grillContract');
  expect(contract.slots).toHaveLength(2);
  for (const slot of contract.slots) {
    const hitRect = slot.hitRect ?? slot.rect;
    expect(hitRect.width * viewport.width).toBeGreaterThanOrEqual(44);
    expect(hitRect.height * viewport.height).toBeGreaterThanOrEqual(44);
  }
  expect(contract.finishedTray).toMatchObject({
    componentId: 'grill.finished',
    stableAssetId: 'ST-GRILL-FINISHED-TRAY',
    sourceRevision: 6,
    approvedAssetSha256: '51abf390cbf31d40b50a7d99f08a5d37a2da70df6cf94d405788538bad7d9184',
    runtimeRegistrationAllowed: false,
    sourceMasterId: 'CM-GRILL-STATION-QUEUED-SELECTION',
    sourceMasterRevision: 3,
  });
  const toPixels = (rect) => ({
    x: rect.x * viewport.width,
    y: rect.y * viewport.height,
    width: rect.width * viewport.width,
    height: rect.height * viewport.height,
  });
  const trayVisual = toPixels(contract.finishedTray.visualRect);
  const scale = viewport.width / 1920;
  expect(trayVisual.x).toBeCloseTo(1534 * scale, 6);
  expect(trayVisual.y).toBeCloseTo(123 * scale, 6);
  expect(trayVisual.width).toBeCloseTo(266 * scale, 6);
  expect(trayVisual.height).toBeCloseTo(354 * scale, 6);
  expect(contract.finishedTray.hitRect).toEqual(contract.finishedTray.visualRect);
  expect(contract.finishedTray.anchor.x * viewport.width).toBeCloseTo(1643 * scale, 6);
  expect(contract.finishedTray.anchor.y * viewport.height).toBeCloseTo(301 * scale, 6);
  // 각 꼬치를 따로 뒤집고 회수해도 다른 슬롯 상태가 바뀌지 않는다.
  await D(page, 'cookElapse', 8);
  const frontQuaternion = await page.evaluate(() => (
    window.__d1GameDebug.renderer.objectMesh.pgSlot0.quaternion.toArray()
  ));
  await clickObj(page, 'pgSlot0');
  await expect(page.getByTestId('grill-feedback-0')).toContainText('앞면');
  await expect.poll(() => D(page, 'cookSlots').then((slots) => slots.map(({ status }) => status)))
    .toEqual(['back', 'front']);
  // 뒤집기 300ms 후 cookSlots 조회로 뒷면이 확정돼도 메시 회전은 렌더 프레임에서 갱신된다.
  const checkFrom = await page.evaluate(() => performance.now() + 350);
  await page.waitForFunction(({ frontQuaternion, checkFrom }) => {
    if (performance.now() < checkFrom) return false;
    const backQuaternion = window.__d1GameDebug.renderer.objectMesh.pgSlot0.quaternion.toArray();
    const quaternionDot = Math.abs(frontQuaternion.reduce(
      (sum, component, index) => sum + component * backQuaternion[index],
      0,
    ));
    return quaternionDot < 0.05;
  }, { frontQuaternion, checkFrom }, { polling: 'raf', timeout: 1500 });
  await clickObj(page, 'pgSlot1');
  await expect.poll(() => D(page, 'cookSlots').then((slots) => slots.map(({ status }) => status)))
    .toEqual(['back', 'back']);
  await D(page, 'cookElapse', 8);
  await expect.poll(async () => {
    const actions = (await D(page, 'cookSlots')).map(({ nextAction }) => nextAction);
    if (actions.some((action) => action !== 'retrieve')) await D(page, 'cookElapse', 1);
    return D(page, 'cookSlots').then((slots) => slots.map(({ nextAction }) => nextAction));
  }).toEqual(['retrieve', 'retrieve']);
  await expect(page.getByTestId('grill-nav-slot-0')).toContainText('회수');
  await clickObj(page, 'pgSlot0');
  await expect(page.getByTestId('grill-nav-slot-0')).toContainText('빈칸');
  await expect.poll(() => D(page, 'cookSlots').then((slots) => slots.map(({ status }) => status)))
    .toEqual(['empty', 'back']);
  await expect.poll(() => D(page, 'dockItems').then((d) => d.filter((x) => x.menu === '네기마').length)).toBe(1);
  await clickObj(page, 'pgSlot1');
  await expect.poll(() => D(page, 'cookSlots').then((slots) => slots.map(({ status }) => status)))
    .toEqual(['empty', 'empty']);
  await expect.poll(() => D(page, 'audioState').then((audio) => ({
    loops: audio?.loops.filter((id) => ['AMB-CHARCOAL-BED', 'SFX-GRILL-COOK-LOOP'].includes(id)) ?? [],
    pending: audio?.pendingLoops.filter((id) => ['AMB-CHARCOAL-BED', 'SFX-GRILL-COOK-LOOP'].includes(id)) ?? [],
    crackles: audio?.activeOneShots.filter((id) => id.startsWith('SFX-GRILL-CRACKLE-')) ?? [],
  }))).toEqual({ loops: [], pending: [], crackles: [] });
  await expect.poll(() => D(page, 'dockItems').then((d) => d.filter((x) => x.menu === '네기마').length)).toBe(2);
  await expect(page.getByTestId('grill-finished-quality-list')).toContainText('2');

  // 생맥주는 실제 잔 놓기·레버 드래그·완성 버튼 입력으로 선반에 적재한다.
  await goScreen(page, 'SCR-SVC-DRINK');
  await clickObj(page, 'glassRack');
  await pourBeerWithLever(page);
  await page.getByTestId('drink-finish').click();
  await expect.poll(() => D(page, 'dockItems').then((d) => d.filter((x) => x.menu === '생맥주').length)).toBe(1);

  // 주문서로 돌아갈 때는 손님만 찾는다. 접수된 안내를 다시 눌러도 음식이 나가면 안 된다.
  const ticket = page.getByTestId('order-hud').getByRole('button', { name: /츠키오카/ });
  await expect(ticket).toContainText('준비 2');
  await ticket.click();
  await expect(page.getByTestId(`serve-target-${tsukiokaSeat}`)).toBeFocused();
  await expect.poll(() => D(page, 'isTransitioning')).toBe(false);
  await page.locator('.dock-card').filter({ hasText: '생맥주' }).first().click();
  await page.getByTestId(`bubble-${tsukiokaSeat}`).click();
  expect(await D(page, 'dockItems')).toHaveLength(3);
  for (let i = 0; i < 2; i += 1) {
    const negimaCard = page.locator('.dock-card').filter({ hasText: '네기마' }).first();
    await negimaCard.click();
    const serveTarget = page.getByTestId(`serve-target-${tsukiokaSeat}`);
    await serveTarget.click();
    if (await page.getByTestId('serve-quantity').isVisible()) await page.getByTestId('serve-one').click();
  }
  await expect.poll(() => D(page, 'order').then((o) => o['네기마'].done)).toBe(2);

  // 일반 영업과 같은 자유 제공을 유지하므로 남은 생맥주도 같은 실제 조작으로 제공한다.
  const beerCard = page.locator('.dock-card').filter({ hasText: '생맥주' }).first();
  await beerCard.click();
  await page.getByTestId(`serve-target-${tsukiokaSeat}`).click();
  await expect(page.getByTestId('serve-quantity')).toBeHidden();
  await expect.poll(() => D(page, 'order').then((o) => o['생맥주'].done)).toBe(1);

  // 첫 주문은 완료됐지만 전체 D1은 계속된다.
  await expect.poll(() => D(page, 'businessView').then((view) => (
    view.orders.find((order) => order.orderId === 'D1-ORDER-001').status
  ))).toBe('completed');
  await expect(page.getByTestId('result-overlay')).toBeHidden();
  expect(errs).toEqual([]);
});
