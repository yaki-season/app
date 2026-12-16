import { dayOrdinalDay } from '../content/dayOrdinal.js';
import { effectText, nightRecords } from '../domain/businessDay/nightIncidents.js';
import { streetReport } from '../domain/businessDay/streetSeasons.js';
import { STITCHES_PAIR, coupleStage } from '../domain/businessDay/relationshipGroups.js';
import { STORY_GUESTS } from '../domain/businessDay/storyGuests.js';
import { guestRelationships, familiarity, pairHistory } from '../scenario/guestRelationships.js';
import { portraitBadge, relationshipIllustration } from './guestPortraits.js';

function node(tag, cls, text = '') {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  return el;
}
const givenName = key => key === 'aki' ? '아키' : STORY_GUESTS[key].name.split(' ').at(-1);

export const seasonCaption = report => `${report.year}년 차 · ${report.season} ${report.day}일째`;

function nightDecision({ choices, choice, exchange, members, passResult }) {
  const decision = node('section', 'alley-decision');
  const selected = choices[choice];
  decision.append(node('small', '', '아키의 선택'), node('b', '', selected?.label ?? '지켜만 본다'));
  if (selected) {
    const { effect, result } = selected;
    let outcome = effectText(effect, givenName(members[0]));
    if (effect === 'trade' || effect === 'gift') {
      if (!exchange) outcome = '주문을 마치지 못해 정산 금액은 그대로예요';
      else if (effect === 'trade') outcome = '한 품목 맞교환 −' + exchange + ' · 다음 영업에 한 판 더 손질 가능';
      else outcome = '한 품목 대접 −' + exchange + ' · 명성 +2';
    }
    decision.append(node('p', '', result), node('small', '', outcome));
  } else if (passResult) decision.append(node('p', '', passResult));
  return decision;
}

// 진행과 무관하게 열 수 있는 수첩. 마감일에 새로 생긴 장면부터 펼친다.
export function relationshipButton(campaign, business = null, serialId = null) {
  const pairs = pairHistory(campaign, business);
  const records = nightRecords(campaign);
  if (!pairs.length && !records.length) return null;
  const stories = guestRelationships(campaign);
  const report = streetReport(campaign);
  // 같은 사건을 단편과 연재 양쪽에 적지 않는다. 마감한 장만 실제 선택 순서대로 묶는다.
  const episodes = records.map(({ number, scene, choice, exchange }) => ({ ...scene, serviceNumber: number, choice, exchange }));
  const serials = (report?.serials ?? []).map(serial => ({
    id: serial.id, title: serial.title, serial, episodes: episodes.filter(chapter => chapter.serialId === serial.id),
  })).filter(story => story.episodes.length);
  const news = {
    id: 'news', title: '골목 소식',
    episodes: episodes.filter(chapter => !serials.some(story => story.id === chapter.serialId)),
  };
  const last = campaign.economy.settlements.at(-1);
  const number = campaign.campaign.serviceNumber ?? Number((business?.dayId ?? last?.dayId)?.slice(1));
  const together = pairs.filter(p => p.last === number);
  const current = story => story.episodes.at(-1).serviceNumber === number;
  stories.sort((a, b) => Number(current(b)) - Number(current(a)));
  const count = stories.filter(current).length + serials.filter(current).length;
  const sections = [...serials, ...stories];
  if (news.episodes.length) sections.unshift(news);
  const label = count ? '새로 ' + count + '편' : pairs.length ? '만남 수첩' : sections[0].title;
  const open = node('button', 'alley-open', '골목 이야기 · ' + label);
  open.type = 'button';
  open.setAttribute('aria-haspopup', 'dialog');
  open.addEventListener('click', () => {
    const dialog = node('dialog', 'alley-book');
    dialog.setAttribute('aria-label', '골목 이야기');
    const head = node('header', 'alley-top');
    const close = node('button', '', '덮기');
    close.onclick = () => dialog.close();
    head.append(node('h2', '', '골목 이야기'), close);
    const list = node('nav', 'alley-index');
    list.setAttribute('aria-label', '이야기 목록');
    const sheet = node('div', 'alley-sheet');
    const article = node('article', 'alley-page');
    const prev = node('button', '', '이전 장');
    const next = node('button', '', '다음 장');
    const counter = node('span', '');
    const footer = node('footer', 'alley-controls');
    footer.append(prev, counter, next);
    sheet.append(article, footer);
    dialog.append(head, list, sheet);
    function showPairs() {
      for (const item of list.children) item.setAttribute('aria-pressed', String(item === notebook));
      article.setAttribute('aria-label', '만남 수첩');
      article.scrollTop = 0;
      const title = node('div', 'alley-heading');
      const names = node('div', '');
      names.append(node('small', '', '아키의 수첩  /  ' + dayOrdinalDay('d' + number)),
        node('h3', '', together.length ? '오늘 마주친 손님들' : '그동안 맺은 인연'));
      title.append(names);
      if (report) names.append(node('p', 'alley-season', seasonCaption(report) + ' · ' + report.atmosphere));
      article.replaceChildren(title, node('p', 'alley-aside', business
        ? '같은 저녁에 몇 번을 마주쳐도 한 번으로 쳐요. 가게 문을 닫으면 새 이야기를 읽을 수 있어요.'
        : '오늘 가게에 같이 있던 두 사람. 다음에 만나면 누가 먼저 인사할까?'));
      const rows = node('div', 'pair-list');
      const bond = { dating: '연인', married: '부부' }[coupleStage(campaign)];
      for (const pair of pairs) {
        const row = node('div', 'pair-row');
        row.dataset.pair = pair.id;
        const faces = node('div', 'pair-faces');
        for (const key of pair.members) {
          const badge = portraitBadge(key);
          if (badge) faces.append(badge);
        }
        if (faces.childElementCount) row.append(faces);
        const detail = node('div', 'pair-names');
        const when = (pair.last === number ? '오늘' : dayOrdinalDay('d' + pair.last));
        const label = pair.id === STITCHES_PAIR && bond ? bond : familiarity(pair.count);
        detail.append(node('b', '', pair.members.map(givenName).join(' · ')),
          node('small', '', label + '  /  ' + when));
        const amount = node('strong', '', pair.count + '번');
        amount.setAttribute('aria-label', '함께 보낸 저녁 ' + pair.count + '번');
        row.append(detail, amount);
        rows.append(row);
      }
      article.append(rows);
      prev.disabled = true;
      counter.textContent = '오늘 ' + together.length + '쌍 · 지금까지 ' + pairs.length + '쌍';
      next.disabled = !sections.length;
      next.textContent = stories.length ? '이야기' : '최근 소식';
      next.onclick = () => stories.length ? show(stories[0], 0) : show(sections[0], sections[0].episodes.length - 1);
      next.hidden = prev.hidden = !sections.length;
    }
    function show(story, index) {
      next.hidden = prev.hidden = false;
      next.textContent = '다음 장';
      const chapter = story.episodes[index];
      const incident = story === news || story.serial;
      const members = incident ? chapter.members : story.members;
      for (const item of list.children) item.setAttribute('aria-pressed', String(item.dataset.story === story.id));
      list.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const heading = node('div', 'alley-heading');
      const names = node('div', '');
      const detail = incident ? members.map(givenName).join(' · ') : chapter.meeting + '번째 만남';
      if (chapter.kicker) names.append(node('b', 'alley-kicker', chapter.kicker));
      names.append(node('small', '', [chapter.when, dayOrdinalDay('d' + chapter.serviceNumber), detail].filter(Boolean).join(' · ')), node('h3', '', chapter.title));
      heading.append(names);
      for (const key of members) {
        const face = portraitBadge(key);
        if (face) heading.append(face);
      }
      article.replaceChildren(heading);
      const art = chapter.art && relationshipIllustration(chapter.art);
      if (art) {
        const image = node('img', 'alley-picture');
        image.src = art;
        image.alt = '결혼식을 마치고 반달 흠집이 있는 카운터에 돌아온 아카네와 하야토';
        article.append(image);
      }
      for (const [key, line] of chapter.lines) {
        const row = node('p', key ? 'alley-line' : 'alley-aside');
        if (key) row.append(node('b', '', givenName(key)));
        row.append(node('span', '', line));
        article.append(row);
      }
      if (incident) article.append(nightDecision(chapter));
      if (story.serial && index === story.episodes.length - 1
        && ![chapter.title, chapter.choices[chapter.choice]?.result ?? chapter.passResult].includes(story.serial.status)) {
        const { lead, status } = story.serial;
        const update = node('p', 'alley-update');
        update.append(node('b', '', (story.serial.chapter === 5 ? '결말' : '근황') + ' · ' + givenName(lead)), status);
        article.append(update);
      }
      article.scrollTop = 0;
      article.setAttribute('aria-label', chapter.title);
      prev.disabled = index === 0;
      next.disabled = index === story.episodes.length - 1;
      counter.textContent = (index + 1) + ' / ' + story.episodes.length;
      prev.onclick = () => show(story, index - 1);
      next.onclick = () => show(story, index + 1);
      if (!dialog.contains(document.activeElement) || document.activeElement.disabled) article.focus();
    }
    const notebook = node('button', '', '만남 수첩');
    notebook.append(node('small', '', '오늘 마주친 ' + together.length + '쌍'));
    notebook.onclick = showPairs;
    if (pairs.length) list.append(notebook);
    for (const story of sections) {
      const item = node('button', '', story.title);
      item.dataset.story = story.id;
      const subtitle = story.serial
        ? givenName(story.serial.lead) + ' · ' + (story.serial.chapter === 5 ? '결말' : story.serial.chapter + '장까지')
        : story === news ? '지난 저녁 ' + news.episodes.length + '건' : story.members.map(givenName).join(' · ');
      item.append(node('small', '', subtitle));
      if (current(story)) item.dataset.new = 'true';
      item.onclick = () => show(story, story === news || story.serial || current(story) ? story.episodes.length - 1 : 0);
      list.append(item);
    }
    article.tabIndex = 0;
    // 브라우저가 초점을 복원한 뒤 늦게 오는 close 이벤트가 다음 Tab 이동을 되돌리지 않게 한다.
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (document.activeElement === document.body) open.focus();
    });
    (open.closest('#postBusinessPanel, #guestJournal') ?? document.body).append(dialog);
    dialog.showModal();
    const first = serials.find(s => s.id === serialId) ?? stories.find(current) ?? sections.find(current)
      ?? (!pairs.length ? sections[0] : null);
    if (first) show(first, first.episodes.length - 1);
    else showPairs();
  });
  return open;
}
