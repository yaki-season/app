// 조각의 윤곽과 결을 그대로 두고 익힘 단계와 양념에 따라 색을 바꾼다.
// 비법노트·조립대·불판에서 같은 그림을 쓰며 개별 조각도 재료함에서 쓸 수 있다.
const shapes = {
  chicken: ['#ef9090', 'M-20 -15Q-18 -27 1 -21Q17 -24 21 -11L19 14Q15 24 -5 22Q-22 21 -21 6Z'],
  leek: ['#8ea535', 'M-16 -25H16V19Q1 28 -16 20Z'],
  pepper: ['#5f942c', 'M-6 -28Q12 -33 16 -17Q22 -7 7 18L-9 27Q-14 21 -8 10Q-27 -4 -16 -21Z'],
  cartilage: ['#ffe4b6', 'M-22 -23L0 -14L17 -23L22 -12L8 24L-7 20L-17 6Z'],
  breast: ['#f3b79c', 'M-18 -22Q11 -25 22 -13L20 19L-4 21Q-25 21 -18 -22'],
  gizzard: ['#be5354', 'M-20 -17Q-8 -28 0 -14Q14 -29 22 -11Q24 22 4 24Q-23 22 -20 -17'],
  liver: ['#a0383a', 'M-21 -9Q-21 -30 7 -22Q22 -24 20 -1L14 22Q-4 30 -21 12Z'],
  tender: ['#ffc7af', 'M-21 -16Q-10 -23 12 -22L22 -12L19 19Q-7 25 -19 16Z'],
  heart: ['#b5454c', 'M-16 -21L12 -22Q27 -10 13 11L0 26Q-23 9 -16 -21'],
  mince: ['#da9479', 'M-22 -6Q-22 -24 -9 -23L13 -22Q22 -21 22 -4L21 12Q20 23 10 22H-13Q-22 20 -22 -6'],
  wing: ['#edb385', 'M-22 1Q-25 -25 -14 -19L0 -7Q16 -33 21 -15L15 16Q11 27 -4 20L-12 10L-20 19Z'],
  neck: ['#de8c7f', 'M-22 -15L-9 -22L5 -11L15 -24Q28 -10 15 5L20 20L-3 14L-11 24Q-25 15 -22 -15'],
  tail: ['#f5c195', 'M-21 -8Q0 -36 19 -11L22 13Q8 28 -7 22Q-27 20 -21 -8'],
  shiso: ['#588c39', 'M-18 -19Q0 -27 20 -15L17 19Q-1 27 -20 17Z'],
  onion: ['#f9e5b3', 'M0 -26C33 -13 24 23 0 23C-22 22 -29 -10 0 -26'],
  eggplant: ['#784064', 'M-17 -21Q0 -30 19 -21L20 17Q0 29 -19 18Z'],
  okra: ['#78a033', 'M-12 -20L12 -24L16 -12L4 26L-9 17L-17 -10Z'],
  tomato: ['#f04321', 'M0 -22A22 22 0 1 0 .1 -22Z'],
};

function piece(key, x, scale, i, stage, tare) {
  const [base, d] = shapes[key];
  const veg = ['leek','okra','onion','pepper','tomato','eggplant','shiso'].includes(key);
  const cooked = stage === 'proper' || stage === 'perfect';
  const color = stage === 'burnt' ? '#44211c' : stage === 'over' ? '#9f4921'
    : veg ? base : cooked ? '#e99a46' : stage === 'cooking' ? '#eeaf84' : base;
  const veins = veg ? 'M-8 -15Q-12 3 -6 16M3 -15Q0 -1 5 15M9 -11L10 7'
    : 'M-18 -6Q-5 -13 7 1T18 3M-10 15L-1 10M-3 -18L9 -10';
  const specks = Array.from({length: key === 'mince' ? 58 : 13}, (_,n) =>
    `<circle cx="${(n*13+i*5)%36-18}" cy="${(n*47+i*7)%38-19}" r="${.55+n%3*.51}" fill="${n%3?'#4c1707':'#fff3be'}" opacity="${cooked ? .46 : .2}"/>`).join('');
  const top = key === 'shiso' ? '<ellipse cy="-16" rx="17" ry="8" fill="#f5b694"/><ellipse cy="-16" rx="11" ry="4" fill="#b85c52"/>'
    : key === 'leek' || key === 'eggplant' ? '<ellipse cy="-20" rx="16" ry="6" fill="#ecd088"/><ellipse cy="-20" ry="4" rx="10" fill="#bca34a"/>'
    : key === 'pepper' || key === 'tomato' ? '<path fill="#405b13" d="M-15 -20L-3 -24L4 -31L4 -23L15 -22L4 -17L1 -11L-5 -18Z"/>' : '';
  return `<g transform="translate(${x} 36) scale(${scale} 1) rotate(${(i%3-1)*5})">
    <path d="${d}" fill="${color}" stroke="#542417" stroke-width="2.5"/>
    <path d="${d}" fill="url(#shine)"/>
    <path d="${veins}" stroke="#fff3b6" fill="none" stroke-width="1.8" opacity=".42"/>
    ${specks}${top}
    ${tare ? `<path d="${d}" fill="#8c3000" opacity=".4"/>` : ''}
    ${cooked || stage==='over' ? '<path d="M-14 0L-7 -6M7 14L15 7M8 -14L14 -17" fill="none" stroke="#541904" stroke-width="4" stroke-linecap="round"/>' : ''}
    <path d="M-12 -11Q-9 -17 -4 -15" fill="none" stroke="white" opacity=".68" stroke-width="3.5" stroke-linecap="round"/></g>`;
}

function asImage(width, body) {
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width*2}" height="144" viewBox="0 0 ${width} 72">
    <radialGradient id="shine" cx=".34" cy=".26" r=".79"><stop stop-color="#fff9e6" stop-opacity=".5"/><stop offset=".54" stop-color="#f78648" stop-opacity="0"/><stop offset=".93" stop-color="#341305" stop-opacity=".6"/><stop offset="1" stop-color="#fdc274" stop-opacity=".7"/></radialGradient>${body}</svg>`);
}
// 여러 작은 재료는 겹쳐 담고 모양을 잡을 반죽과 통날개만 한 점씩 보인다.
export function trayImage(key) {
  if (['wing','mince'].includes(key)) return ingredientImage(key);
  const rows = [-3, 12, 27];
  const pile = rows.map((y,r) => [0, 33, 66].map((x,c) => {
    const n = 3*r+c;
    const turn = [8,-11,13,-8,16,-9,2,-13,9][n];
    return `<g transform="translate(${x+8} ${y}) rotate(${turn} 14 24) scale(.68)">${piece(key,20,1,n,'raw',false)}</g>`;
  }).join('')).join('');
  return asImage(110,pile);
}

export function ingredientImage(key) {
  return Object.hasOwn(shapes,key) ? asImage(68,piece(key,34,1.15,1,'raw',false)) : '';
}
export function drawSkewer(recipe, count, stage, tare, plate = false, finish = null) {
  const stick='<path fill="#ba713a" stroke="#57270b" stroke-width="1.5" d="M2 32H338L358 36L338 40H2Z"/><path stroke="#ffcc83" stroke-width="2" d="M4 34H335"/>';
  const step=228/recipe.length;
  const skewer = stick+recipe.slice(0,count).map((key,i)=>
    piece(key,180+step*(i-(recipe.length-1)/2),Math.min(4,step/43),i,stage,tare)).join('');
  if (!plate) return asImage(360, skewer);
  const topping = finish === '와사비' || finish === '유자후추' ? '#b4c940' : finish === '명란' ? '#ff8962' : finish === '흑후추' ? '#211407' : '#e45218';
  const garnish = !finish ? '' : recipe.map((_, i) =>
    `<g transform="translate(${180+step*(i-(recipe.length-1)/2)} 29)">
      <ellipse rx="10" ry="4" fill="${topping}"/><circle cx="6" cy="4" r="3" fill="${topping}"/>
      <circle cx="-7" cy="-1" r="2" fill="#fff0a5"/></g>`).join('');
  return asImage(120, `<rect x="21" y="33" width="73" height="18" rx="10" fill="#140e0a" opacity=".7"/>
    <rect x="19" y="31" width="74" height="17" rx="10" fill="#362d24" stroke="#a5825b" stroke-width=".9"/>
    <rect x="21" y="32.5" width="70" height="14" rx="8" fill="#443f36" stroke="#181310" stroke-width=".7"/>
    <g transform="translate(20 32) scale(.2) rotate(-3 180 36)">${skewer}${garnish}</g>`);
}
