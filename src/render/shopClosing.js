import { dayOrdinal } from '../content/dayOrdinal.js';
import { indexApprovedRuntimeAssets, resolveApprovedRuntimeAsset } from '../assets/runtimeAssetResolver.js';

// 마감 연출은 영업 결과를 바꾸지 않는다. 멈춤·복귀가 반영된 게임의 연출 시계만 읽는다.
export function createShopClosing({ dayId, manifest, reducedMotion, playSound, onSkip }) {
  const scene = document.getElementById('closingScene');
  const caption = document.getElementById('closingCaption');
  const skip = document.getElementById('closingSkip');
  let startMs = null;
  let prepared = false;

  function show(beat, text) {
    scene.dataset.beat = beat;
    caption.textContent = text;
    if (beat === 'wash') playSound('SFX-DRINK-GLASS-SET', { gain: .35, maxSec: 1.2 });
    if (beat === 'shut') playSound('AMB-DOOR-CLOSE', { gain: .65, maxSec: 1.8 });
  }

  function finish() {
    startMs = null;
    scene.hidden = true;
    delete scene.dataset.beat;
  }

  skip.addEventListener('click', () => {
    if (startMs === null) return;
    finish();
    onSkip();
  });

  return {
    get playing() { return startMs !== null; },
    // 영업 진입에 마감용 그림을 함께 받지 않는다. 완료한 날에는 장부만 읽는다.
    prepare(ledgerOnly) {
      if (prepared) return;
      prepared = true;
      const assets = indexApprovedRuntimeAssets(manifest);
      const images = ledgerOnly ? [] : [...scene.querySelectorAll('img')];
      images.push(document.getElementById('ledgerArt'));
      for (const image of images) {
        const asset = resolveApprovedRuntimeAsset(assets, image.dataset.assetId);
        if (asset) image.src = asset.url;
      }
    },
    start(now) {
      if (reducedMotion()) return;
      startMs = now;
      scene.hidden = false;
      show('wash', '마지막 접시를 헹군다.');
    },
    // 장부로 넘어간 프레임에만 화면을 다시 그린다.
    tick(now) {
      if (startMs === null) return false;
      const elapsed = now - startMs;
      if (reducedMotion() || elapsed >= 5600) {
        finish();
        return true;
      }
      if (elapsed >= 3500 && scene.dataset.beat !== 'shut') {
        show('shut', dayOrdinal(dayId) + ' 저녁');
      } else if (elapsed >= 1750 && scene.dataset.beat === 'wash') {
        show('clean', '의자를 밀어 넣고 자리를 닦는다.');
      }
      return false;
    },
  };
}
