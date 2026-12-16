import './grillControls.css';
import { qualityLabel } from './qualityLabel.js';

const MODES = [
  ['low', '약불', '절반 속도로 굽기'],
  ['normal', '기본', '보통 속도로 굽기'],
  ['high', '강불', '1.5배 속도로 굽기'],
  ['warm', '보온', '한 꼬치에 최대 6초, 끝나면 이전 화력으로 돌아갑니다'],
];

export function createGrillControls(card, index, placement, changeHeat) {
  const lane = document.createElement('div');
  lane.className = 'grill-lane';
  lane.style.left = `${placement.center * 100}vw`;
  lane.style.top = `${placement.top * 100}vh`;
  lane.style.width = `${placement.width * 100}vw`;
  const bar = document.createElement('div');
  bar.className = 'grill-heat';
  bar.dataset.testid = `grill-heat-${index}`;
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', `${index + 1}번 화력`);
  const buttons = MODES.map(([heat, name, description]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.title = description;
    button.setAttribute('aria-label', `${index + 1}번 ${name} · ${description}`);
    button.dataset.heat = heat;
    button.addEventListener('click', () => changeHeat(index, heat, description));
    button.addEventListener('keydown', event => {
      if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
    });
    bar.append(button);
    return button;
  });
  lane.hidden = true;
  lane.append(card, bar);
  return {
    lane,
    update(slot, urgent) {
      lane.hidden = slot.status === 'empty';
      if (lane.hidden) return;
      lane.toggleAttribute('data-urgent', urgent);
      lane.toggleAttribute('data-flare', slot.flare);
      for (const button of buttons) {
        const heat = button.dataset.heat;
        const pressed = String(heat === slot.heat);
        if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
        button.disabled = !slot.cooking || (heat === 'warm' && !slot.warmRemainingMs);
      }
    },
  };
}

export function createGrillFinishPanel(list, label, finish, specialIcons = {}) {
  const panel = document.createElement('div');
  panel.className = 'grill-garnish';
  panel.hidden = true;
  list.before(panel);
  let previous = '';
  return items => {
    const key = items.map(item => item.id).join(',');
    if (key === previous) return;
    previous = key;
    panel.hidden = !items.length;
    panel.replaceChildren(...items.map(item => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.testid = 'grill-finish';
      const icon = specialIcons[item.menuId];
      if (icon) {
        const image = document.createElement('img');
        image.alt = '';
        image.src = icon;
        button.append(image);
      }
      button.append(`${label(item.menuId, item.seasoning)} · ${qualityLabel(item.quality.grade)}`);
      const action = document.createElement('strong');
      action.textContent = `${item.finish} 얹기`;
      button.append(action);
      button.addEventListener('click', () => finish(item.id));
      return button;
    }));
  };
}
