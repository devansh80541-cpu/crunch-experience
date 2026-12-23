import * as THREE from 'three';
import { getFoilBumpTexture } from './textures.js';

/**
 * Builds a realistic pillow-shaped chip bag surface mesh (front or back half).
 * Pinches flat along top/bottom crimp seals and side seams, puffs in the middle,
 * and adds subtle organic crinkles for crisp foil reflections.
 */
function buildHalfGeometry(width, height, depth, isBack = false) {
  const segX = 40;
  const segY = 56;
  const geom = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geom.attributes.position;
  const sealFrac = 0.072; // matches texture crimp band

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);

    const u = x / (width * 0.5); // -1..1
    const v = y / (height * 0.5); // -1..1
    const absV = Math.abs(v);

    // Slight bag silhouette waist curvature (subtle pinch near seals)
    const silhouette = 1.0 - 0.03 * Math.sin(Math.PI * Math.pow(absV, 2.2));
    const flare = absV > 1 - sealFrac * 2 ? 1.028 : 1.0;
    x *= silhouette * flare;

    let z = 0;
    const edgePinch = Math.pow(Math.max(0, 1 - Math.abs(u)), 0.18);
    if (absV >= 1 - sealFrac * 2) {
      // Flat heat-sealed crimped strip with sharp vertical ridges, welded along outer edges
      const crimp = Math.sin(u * Math.PI * 30) * 0.008 * edgePinch;
      z = ((isBack ? -0.005 : 0.005) + crimp * (isBack ? -1 : 1)) * edgePinch;
    } else {
      // Puffed air-cushion pillow profile welded cleanly at side seams (|u| = 1 -> z = 0)
      const ny = v / (1 - sealFrac * 2); // -1..1 inside body
      const puffY = Math.pow(Math.max(0, 1 - ny * ny), 0.58);
      const puffX = Math.pow(Math.max(0, 1 - u * u), 0.65);

      // Gentle foil crinkles around seams & body
      const crinkle =
        Math.sin(u * 9.5 + ny * 6.2) * 0.006 +
        Math.cos(u * 14.2 - ny * 9.1) * 0.004;

      const bodyZ = depth * puffX * puffY + crinkle * puffX;
      z = (bodyZ + 0.005 * edgePinch) * (isBack ? -1 : 1);

      // Authentic center vertical back fold fin
      if (isBack && Math.abs(u) < 0.045) {
        const fin = Math.pow(1 - Math.abs(u) / 0.045, 2) * 0.045 * puffY;
        z -= fin;
      }
    }

    pos.setXYZ(i, x, y, z);
  }

  if (isBack) {
    // Flip winding and UV horizontally so back reads correctly
    const uv = geom.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, 1 - uv.getX(i));
    }
    const idx = geom.index;
    for (let i = 0; i < idx.count; i += 3) {
      const b = idx.getX(i + 1);
      const c = idx.getX(i + 2);
      idx.setX(i + 1, c);
      idx.setX(i + 2, b);
    }
  }

  geom.computeVertexNormals();
  return geom;
}

const sharedFrontGeom = buildHalfGeometry(2.15, 3.22, 0.36, false);
const sharedBackGeom = buildHalfGeometry(2.15, 3.22, 0.36, true);

export function createBagMesh(frontTex, backTex, flavor) {
  const group = new THREE.Group();
  group.name = `bag-${flavor.id}`;
  group.userData.flavorId = flavor.id;

  const bump = getFoilBumpTexture();

  const frontMat = new THREE.MeshPhysicalMaterial({
    map: frontTex,
    bumpMap: bump,
    bumpScale: 0.022,
    roughness: 0.24,
    metalness: 0.28,
    clearcoat: 0.78,
    clearcoatRoughness: 0.16,
    reflectivity: 0.85,
    envMapIntensity: 1.15,
  });

  const backMat = new THREE.MeshPhysicalMaterial({
    map: backTex,
    bumpMap: bump,
    bumpScale: 0.022,
    roughness: 0.28,
    metalness: 0.26,
    clearcoat: 0.68,
    clearcoatRoughness: 0.2,
    reflectivity: 0.8,
    envMapIntensity: 1.05,
  });

  const front = new THREE.Mesh(sharedFrontGeom, frontMat);
  const back = new THREE.Mesh(sharedBackGeom, backMat);
  front.castShadow = false;
  back.castShadow = false;

  group.add(front, back);
  return group;
}
