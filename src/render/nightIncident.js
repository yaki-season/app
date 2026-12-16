import { effectText } from '../domain/businessDay/nightIncidents.js';
import { STORY_GUESTS } from '../domain/businessDay/storyGuests.js';
import { portraitBadge } from './guestPortraits.js';

function node(tag, cls, text = '') {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  return el;
}

const givenName = key => key === 'aki' ? '아키' : STORY_GUESTS[key].name.split(' ').at(-1);

export function showNightIncident({ scene, choice = null, onChoose, onClose }) {
  const firstGuest = givenName(scene.members[0]);
  const dialog = node('dialog', 'night-incident');
  dialog.dataset.incident = scene.id;
  dialog.setAttribute('aria-labelledby', 'night-title');
  dialog.setAttribute('aria-describedby', 'night-lines');

  const head = node('header', 'night-head');
  const heading = node('div', 'night-heading');
  const title = node('h2', '', scene.title);
  title.id = 'night-title';
  heading.append(node('small', scene.kicker ? 'night-kicker' : '', scene.kicker || '골목의 밤'),
    title, node('span', '', scene.members.map(givenName).join(' · ')));
  head.append(heading);
  for (const key of scene.members) {
    const portrait = portraitBadge(key);
    if (portrait) head.append(portrait);
  }

  const script = node('div', 'night-script');
  script.id = 'night-lines';
  for (const [key, text] of scene.lines) {
    const line = node('p', key ? 'night-speech' : 'night-aside');
    if (key) line.append(node('b', '', givenName(key)));
    line.append(node('span', '', text));
    script.append(line);
  }
  const actions = node('footer', 'night-actions');
  dialog.append(head, script, actions);

  function showResult() {
    const selected = scene.choices[choice];
    const result = node('div', 'night-result');
    result.id = 'night-result';
    result.dataset.testid = 'night-result';
    result.append(node('b', '', selected.label), node('p', '', selected.result), node('small', '', effectText(selected.effect, firstGuest)));
    const resume = node('button', 'night-resume', '영업으로');
    resume.setAttribute('aria-describedby', result.id);
    resume.onclick = () => dialog.close();
    actions.replaceChildren(result, resume);
    if (dialog.open) resume.focus();
  }

  const error = node('p', 'night-error');
  error.setAttribute('role', 'alert');
  function choose(index) {
    if (!dialog.open || choice !== null) return;
    if (onChoose(index) === false) {
      error.textContent = '선택을 기록하지 못했어요. 다시 골라 주세요.';
      return;
    }
    choice = index;
    if (index === -1) dialog.close();
    else showResult();
  }

  if (choice === null) {
    const options = node('div', 'night-options');
    scene.choices.forEach(({ label, effect }, index) => {
      const button = node('button', 'night-choice');
      button.dataset.choice = index;
      button.append(node('b', '', label), node('small', '', effectText(effect, firstGuest)));
      button.onclick = () => choose(index);
      options.append(button);
    });
    const pass = node('button', 'night-pass', '지켜만 본다');
    pass.dataset.choice = '-1';
    const shortcut = node('kbd', '', 'Esc');
    shortcut.setAttribute('aria-hidden', 'true');
    pass.append(shortcut);
    pass.onclick = () => choose(-1);
    actions.append(node('h3', '', scene.branchPoint ? '이야기의 갈림길' : '아키는 어떻게 할까?'), options, error);
    if (scene.serialId) {
      const hint = node('p', 'night-route', scene.branchPoint
        ? '지켜만 보면 손님이 두 번째 방법을 택해요.'
        : scene.chapter === 5 ? '지켜만 봐도 이야기는 마무리돼요.' : '지켜만 봐도 다음 장으로 이어져요.');
      hint.id = 'night-route';
      pass.setAttribute('aria-describedby', hint.id);
      actions.append(hint);
    }
    actions.append(pass);
  } else {
    showResult();
  }

  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.repeat && ['Enter', ' ', 'Escape'].includes(event.key)) event.preventDefault();
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (choice === null) choose(-1);
    else dialog.close();
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    onClose();
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
}
