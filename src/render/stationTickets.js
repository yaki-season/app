import { storyGuestForCustomer } from '../domain/businessDay/storyGuests.js';
import { orderWaitLabel, requestLabel } from './customerAdapter.js';
import { buildOrderTickets } from './orderTickets.js';
import { qualityLabel } from './qualityLabel.js';

function ticketText(ticket, positions, request) {
  const seats = [...ticket.seats].sort((a, b) => positions.indexOf(a.seatId) - positions.indexOf(b.seatId));
  const first = seats[0];
  const seatNumber = seat => positions.indexOf(seat.seatId) + 1;
  const singleName = storyGuestForCustomer(first.customerId)?.name ?? `${seatNumber(first)}번 손님`;
  const heading = seats.length === 1 ? singleName
    : `${seats.map(seatNumber).join('·')}번 ${ticket.shared ? '함께' : '일행'}`;
  const separate = !ticket.shared && seats.length > 1;
  const lines = ticket.lines.map(line => {
    const side = !separate ? '' : line.orderId === first.orderId ? '왼쪽 ' : '오른쪽 ';
    const grade = line.selected ? `선택 ${qualityLabel(line.selectedQuality)}` : '';
    const failed = line.qualities.find(item => item.quality === 'Fail')?.count ?? 0;
    const ready = [
      line.ready > failed ? `준비 ${line.ready - failed}` : '',
      failed ? `실패 ${failed}` : '',
      grade,
    ].filter(Boolean).join(' · ');
    return { line, failed, label: `${side}${line.menuLabel} ×${line.remaining}`, ready };
  });
  if (separate) lines.sort((a, b) => Number(b.line.orderId === first.orderId) - Number(a.line.orderId === first.orderId));
  const time = orderWaitLabel(seats, ticket.shared, ticket.urgent);
  const prompt = ticket.status === 'thinking' ? '고르는 중' : '주문 받기';
  return { heading, time, lines, prompt, wish: requestLabel(first, request) };
}

function writeTicket(button, { heading, lines, prompt, wish }, icons) {
  const title = document.createElement('strong');
  title.append(heading, document.createElement('span'));
  button.replaceChildren(title);
  if (wish) {
    const request = document.createElement('span');
    request.className = 'order-request';
    request.textContent = wish;
    button.append(request);
  }
  if (!lines.length) button.append(prompt);
  const body = document.createElement('span');
  body.className = 'ticket-items';
  let column;
  let previousOrder;
  for (const { line, failed, label, ready } of lines) {
    if (!column || previousOrder !== line.orderId || column.childElementCount === 3) {
      column = document.createElement('span');
      body.append(column);
      previousOrder = line.orderId;
    }
    const row = document.createElement('span');
    row.className = 'ticket-line';
    row.dataset.testid = `order-${line.orderId}-${line.menuId}`;
    if (icons[line.menuId]) {
      const icon = document.createElement('img');
      icon.src = icons[line.menuId];
      icon.alt = '';
      row.append(icon);
    }
    row.append(label);
    if (ready) {
      const status = document.createElement('b');
      status.textContent = ready;
      status.toggleAttribute('data-failed', failed > 0);
      row.append(status);
    }
    column.append(row);
  }
  if (lines.length) button.append(body);
  const details = lines.map(({ label, ready }) => `${label} ${ready}`).join(', ') || prompt;
  return [`${heading}에게 이동`, wish, details].filter(Boolean).join(', ');
}

// 버튼을 매 프레임 교체하면 마우스를 뗄 때 클릭과 키보드 포커스가 사라진다.
export function createStationTickets(container, icons, onVisit) {
  const cards = new Map();
  return (view, items, selectedId, positions) => {
    const tickets = buildOrderTickets(view, items, selectedId);
    container.hidden = !tickets.length;
    for (const [id, card] of cards) {
      if (tickets.some(ticket => ticket.id === id)) continue;
      card.button.remove();
      cards.delete(id);
    }
    tickets.forEach((ticket, index) => {
      if (!cards.has(ticket.id)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'order-ticket';
        button.dataset.ticketId = ticket.id;
        const card = { button, ticket };
        button.addEventListener('click', () => onVisit(card.ticket));
        cards.set(ticket.id, card);
      }
      const card = cards.get(ticket.id);
      const { button } = card;
      card.ticket = ticket;
      const text = ticketText(ticket, positions, view.returnRequest);
      const key = JSON.stringify([ticket.status, text.heading, text.wish, text.lines]);
      if (card.key !== key) {
        card.key = key;
        button.dataset.status = ticket.status;
        card.label = writeTicket(button, text, icons);
        card.time = null;
      }
      if (card.time !== text.time) {
        card.time = text.time;
        button.dataset.urgent = String(ticket.urgent);
        button.querySelector('strong span').textContent = text.time;
        button.setAttribute('aria-label', [card.label, text.time].filter(Boolean).join(', '));
      }
      const at = container.children[index];
      if (at !== button) container.insertBefore(button, at ?? null);
      button.style.setProperty('--time-left', `${100 * ticket.waitRatio}%`);
    });
  };
}
