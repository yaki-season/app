import { MENU_LABEL } from '../config/skewerCatalog.js';

const seasoningName = seasoning => seasoning === 'tare' ? '타레' : '소금';
const choiceKey = item => `${item.orderId}/${item.menuId}/${item.seasoning}`;

export function createPrepTrayControl(panel, { use, cancel, transfer, guestLabel }) {
  const stock = panel.querySelector('#prepStock');
  const note = panel.querySelector('#prepNote');
  const order = panel.querySelector('#prepOrder');
  const useButton = panel.querySelector('#prepUse');
  const cancelButton = panel.querySelector('#prepCancel');
  const transferButton = panel.querySelector('#prepTransfer');
  let choices = [];
  let active = null;
  let lastRender = '';
  let lockedUntil = 0;

  // 같은 위치에서 쓰기 직후 취소나 이동이 연달아 일어나지 않도록 한다.
  function act(action) {
    if (panel.hidden || performance.now() < lockedUntil) return;
    if (action()) lockedUntil = performance.now() + 250;
  }
  panel.addEventListener('keydown', event => {
    if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
  });
  useButton.addEventListener('click', () => {
    const target = choices.length === 1 ? choices[0] : choices.find(item => choiceKey(item) === order.value);
    if (target) act(() => use(target));
  });
  cancelButton.addEventListener('click', () => active && act(() => cancel(active.id)));
  transferButton.addEventListener('click', () => active && act(transfer));

  return (options, assembly) => {
    panel.hidden = !options || !(options.active || Object.values(options.remaining).some(Boolean));
    if (panel.hidden) return;
    const { remaining, reason } = options;
    active = options.active;
    choices = options.choices;
    // 영업 시계가 갱신되어도 열려 있는 주문 선택과 키보드 초점은 그대로 둔다.
    const key = JSON.stringify([options, assembly.tarePrepared, assembly.menuId]);
    if (key === lastRender) return;
    lastRender = key;
    const selecting = !reason && choices.length > 1;
    const needsBrush = active?.seasoning === 'tare' && !assembly.tarePrepared;
    order.hidden = !selecting;
    note.hidden = selecting;
    useButton.hidden = !!active;
    useButton.disabled = !!reason;
    transferButton.hidden = !active;
    transferButton.disabled = needsBrush;
    cancelButton.hidden = !active;
    if (active) {
      stock.textContent = `${seasoningName(active.seasoning)} ${MENU_LABEL[active.menuId]} · 한 판 사용 중`;
      note.textContent = needsBrush ? '타레를 직접 칠해 주세요' : '쟁반에 옮기면 취소할 수 없어요';
      return;
    }

    stock.textContent = '손질한 판  ·  ' + Object.entries(remaining).filter(([, count]) => count)
      .map(([id, count]) => `${MENU_LABEL[id]} ${count}판`).join(' · ');
    const label = item => `${guestLabel(item)} · ${seasoningName(item.seasoning)} ${MENU_LABEL[item.menuId]} ${item.needed}개 필요`;
    if (selecting) {
      const before = order.value;
      order.replaceChildren(...choices.map(choice => new Option(label(choice), choiceKey(choice))));
      if (choices.some(choice => choiceKey(choice) === before)) order.value = before;
    } else {
      note.textContent = ({
        'assembly-in-progress': '지금 꽂는 꼬치부터 마쳐 주세요',
        'learn-first': '첫 네기마는 직접 꽂아 주세요',
        'no-tray': '손질해 둔 꼬치를 선택해 주세요',
        'no-demand': `지금은 ${MENU_LABEL[assembly.menuId]} 주문이 더 없어요`,
      })[reason] ?? label(choices[0]);
    }
  };
}
