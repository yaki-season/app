import { ingredientName } from '../config/skewerCatalog.js';
import { pixelSkewers, specialFlavor, specialFor, trayImage } from '../config/specials.js';
import { binImage, pixelBins } from '../config/ingredientBins.js';
import { OBJECTS } from '../config/screenLayout.js';
import './assemblyControls.css';

// 기본 조립대와 같은 1920×1080 좌표. 각 통의 [뒤 왼쪽, 뒤 오른쪽, 앞 왼쪽, 앞 오른쪽].
const sticks = OBJECTS.binTorikawa.bin.target;
const middle = OBJECTS.binChicken.bin.target;
const right = OBJECTS.binLeek.bin.target;
const binPositions = {
  1: [[middle[0], right[1], middle[2], right[3]]],
  2: [middle, right],
  5: Array.from({ length: 5 }, (_, i) => [100 + i * 128, 218 + i * 128, 18 + i * 142, 152 + i * 142]),
};
const vegetables = new Set(['pepper', 'leek', 'onion', 'eggplant', 'okra', 'tomato']);
const vw = px => px / 1920 * 100 + 'vw';

function placeBin(node, art, [backLeft, backRight, left, right]) {
  const width = right - left;
  const offset = backLeft - left;
  const depth = 675 - 370;
  const ratio = width / (backRight - backLeft);
  node.style.left = vw(left);
  node.style.width = vw(backRight - left);
  node.style.setProperty('--rim', vw(width));
  node.style.setProperty('--offset', vw(offset));
  node.style.setProperty('--face', 'url("' + art.src + '")');
  // 앞 모서리를 원점으로 두고 뒷변만 좁혀 옮긴다. 앞벽은 원본 아래 13%를 수직으로 붙인다.
  const shear = -offset * ratio / depth;
  art.style.transform = 'perspective(' + vw(depth / (ratio - 1)) + ') '
    + 'matrix3d(1,0,0,0,' + shear + ',' + ratio + ',1,0,0,0,1,0,0,0,0,1)';
}

function arrangeCounter(tray, narrow) {
  const buttons = [...tray.querySelectorAll('button')];
  const slots = binPositions[buttons.length];
  if (!narrow) {
    const decoration = document.createElement('div');
    const art = new Image();
    art.src = binImage('sticks');
    art.alt = '';
    art.draggable = false;
    placeBin(decoration, art, sticks);
    decoration.append(art);
    tray.prepend(decoration);
  }
  // 이웃한 같은 부위의 표시는 하나로 묶는다. 닭과 채소 꼬치는 가운데 닭을 사이에 둔다.
  let zone;
  let start;
  buttons.forEach((button, i) => {
    const kind = vegetables.has(button.dataset.ingredient) ? 'vegetable' : 'meat';
    button.dataset.zone = kind;
    placeBin(button, button.querySelector('img'), slots[i]);
    if (zone?.dataset.zone !== kind) {
      zone = document.createElement('small');
      zone.dataset.zone = kind;
      zone.textContent = kind === 'meat' ? '고기' : '채소';
      start = slots[i][2] + 12;
      zone.style.left = vw(start);
      tray.append(zone);
    }
    zone.style.width = vw(slots[i][3] - 12 - start);
  });
}

// 한 번 누르면 즉시 한 조각. 이미 옮겨 본 메뉴의 같은 재료만 길게 눌러 이어 꽂는다.
export function createIngredientPress(cook, enabled, add) {
  let timer;
  function stop() {
    clearTimeout(timer);
    timer = undefined;
  }
  function press(ingredient, hold = true) {
    stop();
    if (!enabled()) return;
    const menuId = cook.selectedMenuId();
    const recipe = cook.currentRecipe();
    const learned = hold && cook.learnedMenuIds().has(menuId);
    function pierce(delay) {
      if (!add(ingredient) || !learned) return;
      const next = cook.assemblyIndex();
      if (next === 0 || recipe[next] !== ingredient) return;
      timer = setTimeout(() => {
        if (enabled() && cook.selectedMenuId() === menuId && cook.assemblyIndex() === next) pierce(160);
      }, delay);
    }
    pierce(400);
  }
  return { press, stop };
}

export function createAssemblyControls({ cook, enabled, add, undo, showHint, todaySpecial }) {
  const input = createIngredientPress(cook, enabled, add);
  const bins = document.createElement('section');
  bins.className = 'special-bins';
  bins.classList.toggle('on-counter', pixelBins);
  bins.hidden = true;
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'assembly-undo';
  remove.dataset.testid = 'assembly-undo';
  remove.textContent = '한 조각 빼기';
  remove.hidden = true;
  remove.addEventListener('click', () => {
    input.stop();
    if (enabled()) undo();
  });
  document.body.append(bins, remove);

  let heldKeyTarget = null;
  function bind(button, ingredient) {
    button.type = 'button';
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary) return;
      heldKeyTarget = null;
      button.setPointerCapture(event.pointerId);
      input.press(ingredient);
    });
    button.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) {
        heldKeyTarget = button;
        input.press(ingredient);
      }
    });
    function releaseKey() {
      if (heldKeyTarget !== button) return;
      heldKeyTarget = null;
      input.stop();
    }
    button.addEventListener('keyup', releaseKey);
    button.addEventListener('blur', releaseKey);
    // 포인터와 키 입력은 누를 때 처리했다. 보조기기의 독립적인 클릭은 한 번만 받는다.
    button.addEventListener('click', event => {
      if (event.detail === 0) input.press(ingredient, false);
    });
  }

  let currentMenu;
  let loadedMenu;
  function setBins(special) {
    if (!special || loadedMenu === special.id) return;
    loadedMenu = special.id;
    bins.replaceChildren();
    const summary = [special.name, specialFlavor(special)].join(' · ');
    bins.setAttribute('aria-label', (pixelBins ? summary : special.name) + ' 재료');
    if (!pixelBins) {
      const heading = document.createElement('strong');
      heading.textContent = summary;
      bins.append(heading);
    }
    const tray = document.createElement('div');
    const cuts = [...new Set(special.recipe)];
    const orient = special.action === 'orient';
    const narrow = special.recipe.length === 5 && cuts.length === 5;
    if (pixelBins) {
      tray.className = 'counter-bins';
      tray.classList.toggle('is-narrow', narrow);
    } else {
      tray.className = 'special-cuts';
      tray.classList.toggle('is-pixel', pixelSkewers);
      tray.style.setProperty('--columns', orient ? 2 : cuts.length);
    }
    for (const ingredient of cuts) {
      const button = document.createElement('button');
      button.dataset.testid = 'assembly-cut-' + ingredient;
      button.dataset.ingredient = ingredient;
      const art = new Image();
      art.src = pixelBins ? binImage(ingredient, narrow) : trayImage(ingredient, narrow);
      art.alt = '';
      art.draggable = false;
      const label = document.createElement('span');
      label.textContent = ({
        shape: '반죽을 둥글게 빚어 꽂기',
        orient: '통날개 · 두꺼운 쪽부터',
        wrap: '시소로 말아 꽂기',
      })[special.action] ?? ingredientName(ingredient);
      if (pixelBins) {
        button.title = summary + ' · ' + label.textContent;
        if (orient) {
          button.setAttribute('aria-label', label.textContent);
          label.textContent = '두꺼운 쪽부터';
        }
      }
      button.append(art, label);
      bind(button, ingredient);
      tray.append(button);
      if (orient) {
        const reversed = document.createElement('button');
        reversed.type = 'button';
        const reverseArt = art.cloneNode();
        if (pixelBins) reverseArt.src = binImage('wingReverse');
        else reverseArt.style.transform = 'scaleX(-1)';
        const reverseLabel = document.createElement('span');
        reverseLabel.textContent = '통날개 · 끝부터';
        if (pixelBins) {
          reversed.title = summary + ' · ' + reverseLabel.textContent;
          reversed.setAttribute('aria-label', reverseLabel.textContent);
          reverseLabel.textContent = '날개 끝부터';
        }
        reversed.append(reverseArt, reverseLabel);
        reversed.addEventListener('click', () => {
          if (enabled()) showHint('날개 끝이 흔들려요. 두꺼운 쪽부터 꽂아 주세요');
        });
        tray.append(reversed);
      }
    }
    if (pixelBins) arrangeCounter(tray, narrow);
    bins.append(tray);
  }

  // 오늘 쓰는 통만 영업 시작 때 준비해 기본 꼬치로 돌아가도 다시 불러오지 않는다.
  if (pixelBins) setBins(todaySpecial);

  function render(visible, { menuId, index, complete, prepTrayId }) {
    const special = specialFor(menuId);
    if (!visible || currentMenu !== menuId) input.stop();
    if (currentMenu !== menuId) {
      currentMenu = menuId;
      setBins(special);
    }
    remove.hidden = !visible || index === 0 || prepTrayId != null;
    bins.hidden = !visible || !special;
    if (bins.hidden) return;
    const learning = !cook.learnedMenuIds().has(menuId);
    for (const button of bins.querySelectorAll('button')) {
      button.disabled = complete;
      const next = !complete && learning && special.recipe[index] === button.dataset.ingredient;
      button.toggleAttribute('data-next', next);
      if (next) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    }
  }
  return { ...input, render, bind };
}
