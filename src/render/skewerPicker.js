import { pixelSkewers, specialFor } from '../config/specials.js';
import { skewerChoices } from '../config/skewerCatalog.js';

// 영업일이 바뀔 때만 목록을 만든다. 조립 도중에는 버튼과 키보드 초점을 유지한다.
export function createSkewerPicker(board, menuIds, choose, canSelect) {
  const picker = board.querySelector('#assemblyRecipePicker');
  const choices = skewerChoices(menuIds);
  board.classList.toggle('has-special', choices.some(choice => specialFor(choice.menuId)));
  const single = choices.length === 1;
  picker.hidden = choices.length < 2;
  const controls = choices.map(({ menuId, name, combination, image, recipe }) => {
    const item = document.createElement(single ? 'div' : 'button');
    item.className = 'skewer-choice';
    if (specialFor(menuId)) {
      item.classList.add('is-special');
      item.classList.toggle('is-pixel', pixelSkewers);
    }
    item.dataset.menuId = menuId;
    const sample = document.createElement('span');
    sample.className = 'skewer-sample';
    const label = document.createElement('span');
    label.className = 'skewer-label';
    const title = document.createElement('strong');
    title.textContent = name;
    const ingredients = document.createElement('span');
    ingredients.id = `skewer-cut-${menuId}`;
    ingredients.textContent = combination;
    label.append(title, ingredients);
    const marker = document.createElement('span');
    marker.className = 'skewer-mark';
    marker.setAttribute('aria-hidden', 'true');
    item.append(sample, label, marker);

    // 그림이 없어도 고를 수 있도록 품명과 구성은 항상 별도로 표시한다.
    if (image) {
      const art = new Image();
      art.alt = '';
      art.draggable = false;
      art.addEventListener('error', () => art.remove(), { once: true });
      art.src = image;
      sample.append(art);
    }
    if (single) {
      board.prepend(item);
    } else {
      item.type = 'button';
      item.setAttribute('aria-label', name);
      item.setAttribute('aria-describedby', ingredients.id);
      item.addEventListener('click', () => {
        if (item.getAttribute('aria-pressed') !== 'true') choose(menuId);
      });
      picker.append(item);
    }
    return { item, marker, combination, total: recipe.length };
  });

  const note = board.querySelector('.skewer-change-note');
  let lastSelection;
  return (visible, { menuId, index, complete, prepTrayId }, repeatable) => {
    board.hidden = !visible;
    if (!visible) return;
    const selection = `${menuId}:${index}:${complete}:${prepTrayId}:${repeatable}`;
    if (selection === lastSelection) return;
    lastSelection = selection;
    note.textContent = prepTrayId != null ? '손질한 판을 취소하거나 쟁반에 옮기세요'
      : complete ? '꼬치를 옮기거나 한 조각 빼세요'
        : index ? '꽂은 순서가 맞는 꼬치로 바꿀 수 있어요'
          : repeatable ? '같은 재료는 길게 눌러 이어 꽂으세요' : '';
    for (const { item, marker, combination, total } of controls) {
      const selected = item.dataset.menuId === menuId;
      if (!single) {
        item.setAttribute('aria-pressed', String(selected));
        item.disabled = !selected && !canSelect(item.dataset.menuId);
        item.title = item.disabled ? note.textContent : combination;
      }
      marker.hidden = !selected;
      marker.textContent = complete ? '완성' : index ? `${index}/${total}` : single ? '견본' : '선택';
    }
    note.hidden = single || !note.textContent;
  };
}
