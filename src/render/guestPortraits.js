// 한 장당 3×2석. 등장 순서와 무관하게 수첩·좌석·접객 대화에서 같은 얼굴을 고른다.
import { storyGuestForCustomer } from '../domain/businessDay/storyGuests.js';
import { resolveApprovedRuntimeAsset, runtimeAssetUrl } from '../assets/runtimeAssetResolver.js';

const atlases = {
  'regulars-a': ['tsukioka', 'ren', 'mio', 'sae', 'hayato', 'genji'],
  'regulars-b': ['akane', 'naoko', 'shun', 'daichi', 'toru', 'chiyo'],
  'regulars-c': ['fumi', 'katsu', 'kei', 'rin', 'sota', 'nagi'],
  extras: ['extra1', 'extra2', 'extra3', 'extra4', 'extra5', 'extra6'],
};
const frames = new Map();
let weddingUrl = null;
const reviewing = import.meta.env?.DEV && import.meta.env.MODE === 'guest-review';

export function relationshipIllustration(art) {
  return art === 'wedding' ? weddingUrl : null;
}

export function loadGuestPortraits(assetIndex) {
  frames.clear();
  weddingUrl = reviewing ? runtimeAssetUrl('/guest-review/wedding.png')
    : resolveApprovedRuntimeAsset(assetIndex, 'IL-GUEST-WEDDING')?.url;
  for (const [sheet, keys] of Object.entries(atlases)) {
    const registered = resolveApprovedRuntimeAsset(assetIndex, 'CH-GUEST-' + sheet.toUpperCase());
    const path = reviewing
      ? '/guest-review/' + sheet + '.png' : registered?.url;
    if (!path) continue;
    keys.forEach((key, i) => frames.set(key, {
      key, url: runtimeAssetUrl(path), col: i % 3, row: Math.floor(i / 3),
    }));
  }
  return [...new Set(Array.from(frames.values(), frame => frame.url))];
}

export function customerPortrait(id) {
  const extra = /^D[3-6]-EXTRA-([1-6])$/.exec(id);
  return frames.get(extra ? 'extra' + extra[1] : storyGuestForCustomer(id)?.key);
}

export function portraitBadge(key) {
  const frame = frames.get(key);
  if (!frame) return null;
  const badge = document.createElement('span');
  badge.setAttribute('aria-hidden', 'true');
  badge.className = 'guest-portrait';
  badge.style.backgroundImage = 'url("' + frame.url + '")';
  badge.style.backgroundSize = '300% 200%';
  badge.style.backgroundPosition = (frame.col * 50) + '% ' + (frame.row * 100) + '%';
  return badge;
}
