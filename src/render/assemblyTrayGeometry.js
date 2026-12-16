import * as THREE from 'three';

const BACK = 370;
const FRONT = 675;

// 풀프레임 조립대와 별도의 투명 입력면에 같은 용기 윤곽을 적용한다.
// 빌보드의 중심과 회전은 그대로 두고 화면 픽셀을 평면 내부 좌표로 변환한다.
export function mapAssemblyBins(geometry, bins, hitRect = null) {
  const rect = hitRect ?? { x: 0, y: 0, width: 1, height: 1 };
  const { width, height } = geometry.parameters;
  const positions = [];
  const uvs = [];
  const indices = [];
  function quad(top, bottom, source, target = source) {
    const base = positions.length / 3;
    for (let i = 0; i < 4; i++) {
      const y = (i < 2 ? top : bottom) / 1080;
      positions.push(
        ((target[i] / 1920 - rect.x) / rect.width - 0.5) * width,
        (0.5 - (y - rect.y) / rect.height) * height,
        0,
      );
      uvs.push(source[i] / 1920, 1 - y);
    }
    indices.push(base, base + 2, base + 1, base + 2, base + 3, base + 1);
  }

  if (!hitRect) {
    // 도마와 대기 쟁반 및 전체 화면 투영 기준은 원본과 같다.
    quad(0, 1080, [734, 1920, 734, 1920]);
    quad(0, BACK, [0, 734, 0, 734]);
    quad(750, 1080, [0, 734, 0, 734]);
  }
  // 원근을 따라 넓어진 용기 앞면은 아래로 더 벌어지지 않는다.
  const front = ([, , left, right]) => [left, right, left, right];
  for (const { source, target } of bins) {
    quad(BACK, FRONT, source, target);
    quad(FRONT, 750, front(source), front(target));
  }

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.deleteAttribute('normal');
  geometry.computeVertexNormals();
}

// 작업대에서 기존 통만 빼고 같은 평면에 새 통을 얹는다. 입력은 기존 사선 핫스팟이 맡는다.
export function createAssemblyBins(renderer, bins) {
  const bench = renderer.artMesh.workbench;
  mapAssemblyBins(bench.geometry, []);
  const { width, height } = bench.geometry.parameters;
  const group = new THREE.Group();
  bench.add(group);
  // 통 그림의 아래 13%는 앞벽이다. 윗면만 원근을 주고 앞벽은 수직으로 내린다.
  const rows = [[BACK, 1], [FRONT, .13], [FRONT + 47, 0]];
  for (const [{ target }, url] of bins) {
    const geometry = new THREE.PlaneGeometry(width, height, 1, 2);
    const { position, uv } = geometry.attributes;
    const xs = [...target, target[2], target[3]];
    for (const [i, x] of xs.entries()) {
      const [y, v] = rows[Math.floor(i / 2)];
      position.setXY(i, (x / 1920 - .5) * width, (.5 - y / 1080) * height);
      uv.setY(i, v);
    }
    const map = renderer.cookingTexture(url);
    map.minFilter = map.magFilter = THREE.NearestFilter;
    map.generateMipmaps = false;
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      map, transparent: true, depthTest: false, depthWrite: false,
    }));
    mesh.renderOrder = bench.renderOrder + 1;
    group.add(mesh);
  }
  return group;
}
