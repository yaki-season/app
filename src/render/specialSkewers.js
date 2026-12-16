import * as THREE from 'three';
import { pixelSkewers, specialImage } from '../config/specials.js';
import { D1_ASSEMBLY_BUILD_SLOT, D1_ASSEMBLY_TRAY_SLOTS } from '../config/d1AssemblyLayout.js';
import { D1_GRILL_FOOD_FOOTPRINT } from '../config/d1GrillLayout.js';
import { ASSEMBLY_TARE_ZONE_COUNT } from './cookStations.js';
import { applyGrillFlipPose } from './grillCraft.js';

// 세로 원화의 아래쪽 손잡이부터 잰 재료 구간이다. 붓 입력과 그림 마스크에 함께 쓴다.
export const GLAZE = Object.freeze({ start: .24, span: .56 });

function brushLayer(build, texture) {
  const pixels = new Uint8Array(ASSEMBLY_TARE_ZONE_COUNT * 4);
  const mask = new THREE.DataTexture(pixels, 1, ASSEMBLY_TARE_ZONE_COUNT);
  mask.repeat.y = 1 / GLAZE.span;
  mask.offset.y = -GLAZE.start / GLAZE.span;
  const overlay = build.mesh.clone();
  overlay.material = build.material.clone();
  overlay.material.map = texture;
  overlay.material.alphaMap = mask;
  overlay.visible = false;
  overlay.renderOrder++;
  overlay.raycast = () => {};
  build.flipPivot.add(overlay);
  let previous = '';
  return zones => {
    const key = zones.join(',');
    if (previous === key) return;
    previous = key;
    overlay.visible = zones.length > 0;
    pixels.fill(0);
    for (const i of zones) pixels.fill(255, i * 4, i * 4 + 4);
    mask.needsUpdate = true;
  };
}

// 조립 도마·쟁반·그릴의 기준점은 기존 모델과 동일하다. 버튼과 피킹은 기존 슬롯이 담당한다.
export function createSpecialSkewers(renderer, item, slots) {
  if (!item) return null;
  const image = (n, stage, tare) => {
    const texture = renderer.cookingTexture(specialImage(item.id, n, stage, tare));
    // 모모·토리카와와 같은 필터를 쓴다. 로딩이 끝나기 전에도 원화 규격은 고정이다.
    if (pixelSkewers && texture.magFilter !== THREE.NearestFilter) {
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestFilter;
      texture.generateMipmaps = false;
    }
    return texture;
  };
  const stick = image(0);
  for (let n = 1; n <= item.recipe.length; n++) image(n);
  for (const stage of ['raw','cooking','proper','over','burnt']) {
    if (item.seasoning !== 'salt') image(undefined, stage, true);
    image(undefined, stage, false);
  }
  // 세로 원화는 기본 꼬치와 같은 배치값을 사용한다. 가로 SVG만 원래 방향을 보정한다.
  const geometry = pixelSkewers ? new THREE.PlaneGeometry(109 / 494, 1) : new THREE.PlaneGeometry(1, .2);
  function mount(key, transform, order) {
    const slot = renderer.objectMesh[key];
    const holder = new THREE.Group();
    holder.name = 'special-' + key;
    holder.position.copy(slot.position);
    holder.quaternion.copy(slot.userData.grillBaseQuaternion ?? slot.quaternion);
    const flipPivot = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ map: stick, transparent: true, alphaTest: pixelSkewers ? .02 : 0,
      side: THREE.DoubleSide, toneMapped: false, depthWrite: false, depthTest: false });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.raycast = () => {};
    mesh.rotation.z = transform.rootRotationRadians.z + (pixelSkewers ? 0 : Math.PI / 2);
    slot.geometry.computeBoundingBox();
    const size = slot.geometry.boundingBox.getSize(new THREE.Vector3());
    if (pixelSkewers) {
      const bounds = new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3());
      holder.scale.setScalar(Math.min(size.x / bounds.x, size.y / bounds.y));
    } else {
      holder.scale.setScalar(mesh.rotation.z ? size.y : size.x);
    }
    flipPivot.add(mesh);
    holder.add(flipPivot);
    holder.visible = false;
    renderer.scene.add(holder);
    return { holder, flipPivot, material, mesh };
  }
  const build = mount(D1_ASSEMBLY_BUILD_SLOT.key, D1_ASSEMBLY_BUILD_SLOT.sourceModelTransform, 300);
  const coat = pixelSkewers && item.seasoning !== 'salt'
    ? brushLayer(build, image(undefined, 'raw', true)) : null;
  const tray = D1_ASSEMBLY_TRAY_SLOTS.map((slot, i) => mount(slot.key, slot.sourceModelTransform, 300 + i));
  const grill = Object.fromEntries(slots.map(key => [key, mount(key, D1_GRILL_FOOD_FOOTPRINT.sourceModelTransform, 300)]));
  return {
    brush: zones => coat?.(zones),
    assembly(visible, progress, products) {
      build.holder.visible = visible && progress.menuId === item.id;
      if (build.holder.visible) build.material.map = image(progress.index, 'raw', progress.tarePrepared);
      coat?.(build.holder.visible && progress.complete && !progress.tarePrepared ? progress.tareZones : []);
      tray.forEach(({ holder, material }, i) => {
        holder.visible = visible && products[i]?.menuId === item.id;
        if (holder.visible) material.map = image(undefined, 'raw', products[i].seasoning === 'tare');
      });
    },
    grill(key, visible, slot, stage, reduced) {
      const sprite = grill[key];
      sprite.holder.visible = visible && slot?.menuId === item.id && slot.status !== 'empty';
      if (!sprite.holder.visible) return false;
      if (!slot.flipping) sprite.material.map = image(undefined, stage === 'overcooked' ? 'over' : stage, slot.tarePrepared);
      applyGrillFlipPose(sprite, slot, reduced);
      return true;
    },
  };
}

// 기존 재고 카드의 버튼과 같은 클릭/키보드 동작을 사용한다.
export function addSpecialCard(item, original) {
  if (!item) return null;
  const card = original.cloneNode(true);
  card.className = 'grill-waiting-card grill-waiting-special';
  card.classList.toggle('is-pixel', pixelSkewers);
  for (const node of [card, ...card.querySelectorAll('[id]')]) node.id = node.id.replace('Kawa', 'Special');
  card.dataset.testid = 'grill-waiting-' + item.id;
  card.setAttribute('aria-describedby', 'grillWaitingSpecialHint');
  card.querySelector('.grill-inventory-card-title strong').textContent = item.name;
  card.querySelector('.grill-seasoning-actions').setAttribute('aria-label', item.name + ' 양념 선택');
  card.querySelector('img').src = pixelSkewers ? specialImage(item.id, undefined, 'icon') : specialImage(item.id);
  original.parentNode.classList.add('with-special');
  original.after(card);
  return card;
}
