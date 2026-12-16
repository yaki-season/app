import { portraitBadge } from './guestPortraits.js';
import { learnedSpecials, pixelSkewers, specialFor, specialImage, specialFlavor } from '../config/specials.js';
import { skewerChoices } from '../config/skewerCatalog.js';
import { dayOrdinalDay } from '../content/dayOrdinal.js';
import { extraPrep } from '../domain/businessDay/nightIncidents.js';
import { streetReport } from '../domain/businessDay/streetSeasons.js';
import { STORY_GUESTS } from '../domain/businessDay/storyGuests.js';
import { prepRules } from '../domain/businessDay/prepRules.js';
import { RELATIONSHIP_GROUPS, coupleStage } from '../domain/businessDay/relationshipGroups.js';
import { visitHistory } from '../domain/businessDay/evening.js';
import { GUEST_TASTES, tasteHistory } from '../domain/businessDay/guestTaste.js';
import { runtimeAssetUrl } from '../assets/runtimeAssetResolver.js';
import { gameAudio } from '../audio/gameAudio.js';
import { relationshipButton, seasonCaption } from './relationshipBook.js';

function make(tag, cls, label) {
  const el = document.createElement(tag);
  el.className = cls;
  if (label != null) el.textContent = label;
  return el;
}

function notebook(state, day, draft) {
  const book = make('section', 'prep-book');
  const history = visitHistory(state);
  const tastes = tasteHistory(state);
  const report = streetReport(state);
  const heading = make('h2', '', history.length ? '오늘은 누가 올까?' : '아키의 수첩');
  book.append(heading);
  if (report) {
    book.dataset.season = report.seasonId;
    heading.append(make('span', 'prep-season', seasonCaption(report)));
    book.append(make('p', 'prep-air', report.atmosphere));
    if (report.visitor) {
      const promised = make('p', 'prep-visitor');
      promised.append(make('b', '', STORY_GUESTS[report.visitor].name), report.appointment.hint);
      book.append(promised);
    }
  }
  const latest = report?.serials[0];
  function recentNews(story) {
    const news = make('div', 'prep-recent');
    const description = make('p', '');
    description.append(make('b', '', story.title), story.status);
    news.append(description);
    const read = relationshipButton(state, null, story.id);
    if (read) {
      read.textContent = '다시 읽기';
      read.setAttribute('aria-label', story.title + ' 다시 읽기');
      news.append(read);
    }
    return news;
  }
  if (!history.length) {
    if (latest) book.append(recentNews(latest));
    book.append(make('p', 'prep-first', day === 1
      ? '아버지는 문 열기 전에 꼭 파부터 썰어 두셨지. 첫 꼬치는 직접 꽂고 두 번째부터 미리 손질한 걸 써 보자.'
      : '손님이 오시면 여기 이름을 적어 두자.'));
    return book;
  }
  book.append(make('p', 'prep-instruction', '오늘 올 것 같은 손님 한 분을 골라 보세요.'));
  const list = make('div', 'prep-people');
  const detail = make(latest ? 'div' : 'p', 'prep-detail');
  const recent = latest && recentNews(latest);
  const stage = coupleStage(state);
  const comesTogether = key => stage && RELATIONSHIP_GROUPS.stitches.includes(key);
  function paintStory() {
    const person = history.find(row => row.guest.key === draft.expected)?.guest;
    const ownStory = person && report?.serials.find(item => item.lead === person.key);
    if (ownStory) {
      detail.replaceChildren(recentNews(ownStory));
      return;
    }
    if (!person && recent) {
      detail.replaceChildren(recent);
      return;
    }
    if (comesTogether(person?.key)) {
      detail.textContent = stage === 'married'
        ? '아카네 씨 부부가 오시면 오늘도 그쪽에 앉혀 드려야지. 반달 흠집 옆 두 자리.'
        : '아카네 씨랑 하야토 씨, 오늘도 같이 오려나. 나란히 두 자리를 내드리면 좋겠다.';
      return;
    }
    detail.textContent = person ? person.profile : '지난번에 뭘 드셨더라?';
  }
  function paintNote() {
    paintStory();
    const taste = GUEST_TASTES[draft.expected];
    if (!taste) return;
    const past = tastes.get(draft.expected);
    const memory = past ? ' · ' + past.count + '번 맞춤' : '';
    detail.append(make('strong', 'prep-taste', '취향 · ' + taste.hint + memory));
  }
  for (const { guest, dayId: last, lastMeal, count } of history) {
    const note = make('button', 'prep-person');
    note.dataset.guest = guest.key;
    note.setAttribute('aria-pressed', String(draft.expected === guest.key));
    const name = make('span', 'prep-name', guest.name);
    const origin = guest.origin === 'father' ? '아버지의 단골' : '아키와 맺은 인연';
    const partner = guest.key === 'akane' ? '하야토' : '아카네';
    name.append(make('small', '', comesTogether(guest.key) ? origin + ' · ' + partner + '와 함께' : origin));
    const status = report?.serials.find(item => item.lead === guest.key)?.title;
    const memory = make('span', 'prep-memory',
      (Number(last.slice(1)) === day - 1 ? '어제' : dayOrdinalDay(last)) + ' · ' + (lastMeal || status || guest.role));
    const badge = portraitBadge(guest.key);
    if (badge) note.append(badge);
    note.append(name, memory);
    note.addEventListener('click', () => {
      draft.expected = draft.expected === guest.key ? null : guest.key;
      for (const row of list.children) row.setAttribute('aria-pressed', String(row.dataset.guest === draft.expected));
      paintNote();
    });
    note.title = count + '번 방문 · ' + guest.profile;
    list.append(note);
  }
  paintNote();
  book.append(list, detail);
  return book;
}

export function prepBoard(dayId, state, draft) {
  const bonus = extraPrep(state);
  const { menuIds, capacity } = prepRules(dayId, bonus);
  const board = make('section', 'evening-prep');
  const day = state.campaign.serviceNumber ?? Number(dayId.slice(1));
  const specials = dayId === 'd6' ? learnedSpecials(day) : [];
  if (specials.length && !draft.specialId) {
    // 새로 배운 날은 신메뉴부터, 그 뒤에는 지난 메뉴를 순환하며 제안한다.
    const newest = specials.at(-1);
    draft.specialId = day === newest.day ? newest.id : specials[(day - newest.day - 1) % specials.length].id;
  }
  const counter = make('section', 'prep-counter');
  const top = make('div', 'prep-top');
  const time = make('strong', 'prep-time');
  time.setAttribute('aria-live', 'polite');
  top.append(make('h2', '', '문 열기 전'), time);
  const line = make('p', 'prep-line');
  const total = make('b', '');
  line.append(make('span', '', bonus ? '어제 도와주신 덕에 오늘은 한 판 더 손질할 수 있어요' : '한 판에 꼬치 한 개분 · 손질 5분'), total);
  const bar = make('div', 'prep-bar');
  for (let i = 0; i < capacity; i++) bar.append(make('i', ''));
  counter.append(top, line, bar);
  const controls = [];
  const foot = make('p', 'prep-foot');
  function update() {
    const used = Object.values(draft.trays).reduce((n, x) => n + x, 0);
    time.textContent = '17:' + (30 - 5 * (capacity - used));
    total.textContent = used + ' / ' + capacity + '판';
    Array.from(bar.children).forEach((node, i) => node.classList.toggle('filled', i < used));
    for (const { id, minus, plus, value } of controls) {
      value.textContent = draft.trays[id] ?? 0;
      minus.disabled = !draft.trays[id];
      plus.disabled = used >= capacity || (id === draft.specialId && (draft.trays[id] || day === specialFor(id).day));
    }
  }
  for (const choice of skewerChoices(menuIds)) {
    const id = choice.menuId;
    const row = make('div', 'prep-dish');
    const picture = make('div', 'prep-sample');
    const img = make('img', '');
    img.src = runtimeAssetUrl(choice.image);
    img.alt = '';
    picture.append(img);
    const label = make('div', '');
    label.append(make('b', '', choice.name), make('small', '', choice.combination));
    const value = make('b', 'prep-quantity');
    const minus = make('button', '', '−');
    const plus = make('button', '', '＋');
    for (const [button, sign] of [[minus, -1], [plus, 1]]) {
      button.setAttribute('aria-label', choice.name + (sign === 1 ? ' 한 판 추가' : ' 한 판 빼기'));
      button.addEventListener('click', () => {
        draft.trays[id] = (draft.trays[id] ?? 0) + sign;
        update();
        if (button.disabled) (button === plus ? minus : plus).focus();
      });
    }
    controls.push({ id, minus, plus, value });
    row.append(picture, label, minus, value, plus);
    counter.append(row);
  }
  if (specials.length) {
    const row = make('div', 'prep-dish special-dish');
    row.classList.toggle('is-pixel', pixelSkewers);
    const sample = make('div','prep-sample');
    const image = make('img', '');
    image.alt = '';
    sample.append(image);
    const label = make('div','');
    const select = make('select', 'special-choice');
    select.setAttribute('aria-label', '오늘의 특선');
    select.dataset.testid = 'special-choice';
    for (const item of specials.toReversed()) select.add(new Option(item.name, item.id));
    select.value = draft.specialId;
    const hint = make('small','');
    label.append(select, hint);
    const entry = { id: draft.specialId, minus: make('button','','−'), plus: make('button','','＋'), value: make('b','prep-quantity') };
    controls.push(entry);
    function pick() {
      const item = specialFor(select.value);
      const returned = (draft.trays[draft.specialId] ?? 0) > 0 && draft.specialId !== item.id;
      if (draft.specialId !== item.id) delete draft.trays[draft.specialId];
      entry.id = draft.specialId = item.id;
      image.src = specialImage(item.id);
      hint.textContent = '특선 · ' + specialFlavor(item) + (item.finish ? ' + ' + item.finish : '') + ' · ' + item.price + 'G';
      entry.minus.setAttribute('aria-label', item.name + ' 한 판 빼기');
      entry.plus.setAttribute('aria-label', item.name + ' 한 판 추가');
      const info = day === item.day ? '오늘 처음 파는 꼬치예요. 직접 꽂아 보세요.' : '오늘의 특선은 한 판까지 손질할 수 있어요.';
      foot.textContent = (returned ? '이전 특선 한 판을 돌려놨어요. ' : '') + info;
      update();
    }
    select.onchange = pick;
    for (const [button, count] of [[entry.minus, 0], [entry.plus, 1]]) {
      button.onclick = () => {
        draft.trays[entry.id] = count;
        update();
        (count ? entry.minus : entry.plus).focus();
      };
    }
    row.append(sample, label, entry.minus, entry.value, entry.plus);
    counter.append(row);
    counter.classList.add('with-special');
    foot.setAttribute('role', 'status');
    pick();
  }
  update();
  const learned = day === 2 ? '모모' : day === 5 ? '토리카와' : null;
  if (!specials.length) foot.textContent = learned
    ? '오늘 배우는 ' + learned + '는 내일부터 손질할 수 있어요.'
    : '주문을 받으면 한 판을 통째로 끼울 수 있어요. 양념은 그때 고르세요.';
  counter.append(foot);
  board.append(notebook(state, day, draft), counter);
  return board;
}

// 저장 성공 뒤에만 알린다. 페이지가 바뀌기 전이므로 아직 영업 시계·손님·그릴은 없다.
export async function announceOpening() {
  const sign = make('dialog', 'opening-sign');
  sign.style.setProperty('--shop', 'url("' + runtimeAssetUrl('/assets/core/s0/prologue/bg-exterior-s0-gate-open-r1-b1.png') + '")');
  const board = make('div', '');
  board.append(make('strong', '', '영업 시작'), make('span', '', '17:30'));
  sign.append(board);
  sign.setAttribute('aria-label', '17시 30분 영업 시작');
  sign.addEventListener('cancel', event => event.preventDefault());
  document.body.append(sign);
  sign.showModal();
  try { gameAudio()?.openingBell(); } catch { /* 소리 없이 팻말만 표시한다. */ }
  await new Promise(resolve => {
    let elapsed = 0;
    let previous = performance.now();
    const reset = () => { previous = performance.now(); };
    document.addEventListener('visibilitychange', reset);
    const tick = now => {
      if (!document.hidden && previous) elapsed += Math.max(now - previous, 0);
      previous = now;
      if (elapsed < 1850) return requestAnimationFrame(tick);
      document.removeEventListener('visibilitychange', reset);
      resolve();
    };
    requestAnimationFrame(tick);
  });
}
