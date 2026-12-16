export function finishPageEntry() {
  document.body.dataset.entryState = 'ready';
  document.querySelector('#entry-status').hidden = true;
}

export function failPageEntry(error) {
  document.body.dataset.entryState = 'error';
  const entry = document.querySelector('#entry-status');
  entry.hidden = false;
  entry.querySelector('h1').textContent = '잠시 문 앞에서 기다려 주세요';
  entry.querySelector('p').textContent = error?.message ?? '화면을 불러오지 못했습니다. 저장한 내용은 그대로입니다.';
  entry.querySelector('.entry-recovery').hidden = false;
}
