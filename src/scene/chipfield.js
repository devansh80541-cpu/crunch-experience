import * as THREE from 'three';

/**
 * Generates curved golden hyperbolic-paraboloid potato chip geometry
 * and an ambient / storm field of floating 3D chips.
 */
function buildChipGeometry() {
  const seg = 14;
  const geom = new THREE.PlaneGeometry(0.42, 0.34, seg, seg);
  const pos = geom.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const nx = x / 0.21;
    const ny = y / 0.17;
    const r = Math.sqrt(nx * nx + ny * ny);

    // Organic rounded oval chip shape
    if (r > 0.0001) {
      const ang = Math.atan2(ny, nx);
      const edgeScale = 1 + 0.08 * Math.sin(ang * 3) + 0.05 * Math.cos(ang * 5);
      const clampedR = Math.min(r, 1.0);
      const factor = (clampedR / r) * edgeScale;
      x *= factor * 0.96;
      y *= factor * 0.96;
    }

    // Classic Pringle/Lay's saddle bend + crisp edge curl
    const z = (nx * nx - ny * ny * 0.72) * 0.068 + 0.015 * Math.sin(nx * 4.5) * Math.cos(ny * 4.5);
    pos.setXYZ(i, x, y, z);
  }
  geom.computeVertexNormals();
  return geom;
}

function createChipTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(110, 108, 12, 128, 128, 130);
  g.addColorStop(0, '#FFF1A6');
  g.addColorStop(0.55, '#F2BE3A');
  g.addColorStop(0.88, '#CA8113');
  g.addColorStop(1, '#8C4E07');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle blister speckles
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(255,244,185,0.28)' : 'rgba(130,68,8,0.22)';
    ctx.beginPath();
    ctx.ellipse(
      Math.random() * 256,
      Math.random() * 256,
      3 + Math.random() * 9,
      2 + Math.random() * 6,
      Math.random() * Math.PI,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createChipField(count = 36) {
  const group = new THREE.Group();
  const geom = buildChipGeometry();
  const mat = new THREE.MeshStandardMaterial({
    map: createChipTexture(),
    roughness: 0.62,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const chips = [];
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(geom, mat);
    const base = {
      x: (Math.random() - 0.5) * 14,
      y: (Math.random() - 0.5) * 8.5,
      z: -3.2 + Math.random() * 5.4,
      rx: Math.random() * Math.PI * 2,
      ry: Math.random() * Math.PI * 2,
      rz: Math.random() * Math.PI * 2,
      vx: 0.35 + Math.random() * 0.65,
      vy: (Math.random() - 0.5) * 0.35,
      s: 0.6 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
    };
    mesh.scale.setScalar(base.s);
    mesh.position.set(base.x, base.y, base.z);
    mesh.rotation.set(base.rx, base.ry, base.rz);
    group.add(mesh);
    chips.push({ mesh, base });
  }

  return { group, chips };
}
