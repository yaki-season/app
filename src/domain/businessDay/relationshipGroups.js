export const RELATIONSHIP_GROUPS = Object.freeze({
  stitches: Object.freeze(['akane', 'hayato']),
  window: Object.freeze(['ren', 'mio', 'sae']),
  cinema: Object.freeze(['chiyo', 'kei', 'toru']),
  rain: Object.freeze(['rin', 'naoko', 'genji']),
  byline: Object.freeze(['fumi', 'katsu']),
  snail: Object.freeze(['sota', 'nagi', 'tsukioka']),
  alibi: Object.freeze(['daichi', 'shun']),
});

export const STITCHES_PAIR = RELATIONSHIP_GROUPS.stitches.join(':');
export const STITCHES_THRESHOLDS = Object.freeze([1, 2, 4, 7, 10, 14, 18]);
const STITCHES_GAPS = [0, 3, 6, 9, 10, 12, 14];
// 구 장부의 만남 횟수 → 같은 장면의 현재 장 번호. 이미 지나간 두 장을 새로 끼워 넣지 않는다.
const LEGACY_CHAPTERS = new Map([[1, 1], [2, 2], [4, 3], [6, 5], [9, 7]]);

// 첫 여섯 날과 반복 영업을 같은 순번으로 읽고 재저장한 장부는 한 번만 센다.
export function settledEvenings(campaign) {
  const nights = new Map();
  for (const entry of campaign?.economy?.settlements ?? []) {
    const number = entry.serviceNumber ?? Number(entry.dayId?.slice(1));
    if (!Number.isInteger(number) || number < 1 || nights.has(number)) continue;
    nights.set(number, entry.summary);
  }
  return nights;
}

// 장 사이의 만남도 전부 센다. 새 장은 실제로 다시 마주친 저녁의 마감에서만 열린다.
export function coupleProgress(campaign) {
  const chapters = [];
  const expected = new Set();
  let meetings = 0;
  for (const [serviceNumber, summary] of settledEvenings(campaign)) {
    if (!Array.isArray(summary?.encounters) || !summary.encounters.includes(STITCHES_PAIR)) continue;
    meetings++;
    const previous = chapters.at(-1);
    const index = previous?.chapter ?? 0;
    if (index === STITCHES_THRESHOLDS.length) continue;
    if (RELATIONSHIP_GROUPS.stitches.includes(summary.expectedGuest)) expected.add(summary.expectedGuest);
    if (summary.alleyVersion === undefined) {
      const chapter = LEGACY_CHAPTERS.get(meetings);
      if (chapter > index) chapters.push({ chapter, serviceNumber, meeting: meetings });
      continue;
    }
    if (meetings < STITCHES_THRESHOLDS[index]) continue;
    if (previous && serviceNumber - previous.serviceNumber < STITCHES_GAPS[index]) continue;
    chapters.push({ chapter: index + 1, serviceNumber, meeting: meetings });
  }
  return { meetings, chapters, expected };
}

// 구 저장에서는 열린 장의 개수와 마지막 장의 번호가 다를 수 있다.
export function coupleStage(campaign) {
  const chapter = coupleProgress(campaign).chapters.at(-1)?.chapter;
  if (chapter === 7) return 'married';
  return chapter >= 3 ? 'dating' : null;
}
