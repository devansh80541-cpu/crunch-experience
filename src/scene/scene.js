import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FLAVORS, DEFAULT_FLAVOR_INDEX, STORY_CHAPTERS } from '../data/flavors.js';
import { createPackTextures } from './textures.js';
import { createBagMesh } from './bag.js';
import { createRingsBackground } from './ringsShader.js';
import { createChipField } from './chipfield.js';

function shortestWrap(offset, total) {
  let d = ((offset % total) + total) % total;
  if (d > total / 2) d -= total;
  return d;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export class CrunchExperience {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.activeIndex = DEFAULT_FLAVOR_INDEX;
    this.prevIndex = DEFAULT_FLAVOR_INDEX;
    this.bgTransition = 1;
    this.mode = 'hero'; // 'hero' | 'story' | 'storm' | 'hidden'
    this.storyProgress = 0; // 0..1
    this.stormProgress = 0; // 0..1
    this.canvasOpacity = 1;

    this.isInspecting = false;
    this.inspectRotY = 0;
    this.inspectRotX = 0;
    this.inspectTargetRotY = 0;
    this.inspectTargetRotX = 0;
    this.inspectVelY = 0;

    this.pointerNDC = new THREE.Vector2(0, 0);
    this.smoothPointer = new THREE.Vector2(0, 0);
    this.dragOffset = 0; // smooth carousel fractional offset while dragging

    this.bags = [];
    this.bagStates = [];
    this.cutouts = {};
    this.time = 0;
    this.lastTime = performance.now();
    this.rafId = 0;
    this.ready = false;

    this.initRenderer();
    this.initScene();
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    // Fast zero-download procedural studio environment map for crisp foil highlights!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    pmrem.dispose();
  }

  initScene() {
    // Background scene (fullscreen shader quad)
    this.bgScene = new THREE.Scene();
    this.bgCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const { mesh: ringsMesh, uniforms: ringUniforms } = createRingsBackground(FLAVORS[this.activeIndex]);
    this.bgScene.add(ringsMesh);
    this.ringUniforms = ringUniforms;

    // Main 3D scene
    this.scene = new THREE.Scene();
    this.scene.environment = this.envRT.texture;

    const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    this.camera = new THREE.PerspectiveCamera(34, aspect, 0.1, 80);
    this.camera.position.set(0, 0.15, this.computeCameraZ());

    // Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(0xfffaf0, 0x241610, 0.85);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff8eb, 2.15);
    key.position.set(5, 7, 8);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0xffffff, 1.15);
    rim.position.set(-7, 3, -5);
    this.scene.add(rim);

    this.accentLight = new THREE.PointLight(new THREE.Color(FLAVORS[this.activeIndex].colorGlow), 1.8, 18);
    this.accentLight.position.set(0, -1.8, 4.2);
    this.scene.add(this.accentLight);

    // Group holding all 9 flavor bags
    this.bagsGroup = new THREE.Group();
    this.scene.add(this.bagsGroup);

    // Ambient floating chips + storm field
    const { group: chipGroup, chips } = createChipField(34);
    this.chipGroup = chipGroup;
    this.chips = chips;
    this.scene.add(chipGroup);

    this.raycaster = new THREE.Raycaster();
  }

  computeCameraZ() {
    const w = window.innerWidth;
    if (w < 600) return 12.6;
    if (w < 960) return 11.4;
    return 10.6;
  }

  async loadAssets(onProgress) {
    const total = FLAVORS.length;
    let done = 0;

    // Load all 9 pack textures in parallel
    const packResults = await Promise.all(
      FLAVORS.map(async (flavor, idx) => {
        const textures = await createPackTextures(flavor);
        done += 1;
        onProgress?.(Math.round((done / total) * 90), `Sealing ${flavor.name}…`);
        return { idx, flavor, textures };
      })
    );

    packResults.forEach(({ idx, flavor, textures }) => {
      const bag = createBagMesh(textures.frontTex, textures.backTex, flavor);
      this.bagsGroup.add(bag);
      this.bags[idx] = bag;
      this.bagStates[idx] = {
        x: 0,
        y: 0,
        z: -5,
        rx: 0,
        ry: 0,
        rz: 0,
        scale: 0.7,
      };
    });

    // Snap initial hero arc poses cleanly so no flash on reveal
    this.bags.forEach((_, i) => this.applyHeroTarget(i, 1));

    // Capture crisp transparent PNG cut-outs directly from our real 3D WebGL bags!
    onProgress?.(95, 'Capturing crisp bag renders…');
    await this.captureCutouts();

    onProgress?.(100, 'Ready to crunch!');
    this.ready = true;
    this.callbacks.onCutoutsReady?.(this.cutouts);
    this.startLoop();
  }

  async captureCutouts() {
    const cw = 360;
    const ch = 500;
    const offRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    offRenderer.setPixelRatio(1);
    offRenderer.setSize(cw, ch);
    offRenderer.outputColorSpace = THREE.SRGBColorSpace;
    offRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    offRenderer.toneMappingExposure = 1.08;

    const snapScene = new THREE.Scene();
    snapScene.environment = this.envRT.texture;
    const snapCam = new THREE.PerspectiveCamera(28, cw / ch, 0.1, 30);
    snapCam.position.set(0, 0, 7.6);

    snapScene.add(new THREE.HemisphereLight(0xfffdf8, 0x221a14, 0.95));
    const key = new THREE.DirectionalLight(0xfffaf0, 2.0);
    key.position.set(4, 6, 7);
    snapScene.add(key);
    const rim = new THREE.DirectionalLight(0xffffff, 1.0);
    rim.position.set(-5, 2, -4);
    snapScene.add(rim);

    FLAVORS.forEach((flavor, i) => {
      const srcBag = this.bags[i];
      if (!srcBag) return;
      const clone = srcBag.clone(true);
      clone.position.set(0, 0, 0);
      clone.rotation.set(-0.04, 0.1, 0);
      clone.scale.setScalar(1.0);
      snapScene.add(clone);
      offRenderer.render(snapScene, snapCam);
      this.cutouts[flavor.id] = offRenderer.domElement.toDataURL('image/png');
      snapScene.remove(clone);
    });

    offRenderer.dispose();
  }

  setFlavor(index) {
    const total = FLAVORS.length;
    const next = ((index % total) + total) % total;
    if (next === this.activeIndex) return;

    const prevF = FLAVORS[this.activeIndex];
    const nextF = FLAVORS[next];

    // Commit current visual state as starting palette
    this.ringUniforms.uFromColor.value.set(prevF.color);
    this.ringUniforms.uFromDeep.value.set(prevF.colorDeep);
    this.ringUniforms.uFromGlow.value.set(prevF.colorGlow);
    this.ringUniforms.uToColor.value.set(nextF.color);
    this.ringUniforms.uToDeep.value.set(nextF.colorDeep);
    this.ringUniforms.uToGlow.value.set(nextF.colorGlow);
    this.bgTransition = 0;

    this.prevIndex = this.activeIndex;
    this.activeIndex = next;
    this.accentLight.color.set(nextF.colorGlow);

    // Reset inspect spin softly
    this.inspectTargetRotY = 0;
    this.inspectTargetRotX = 0;
  }

  setInspecting(active) {
    this.isInspecting = active;
    if (active) {
      this.inspectTargetRotY = 0.08;
      this.inspectTargetRotX = -0.02;
    } else {
      this.inspectTargetRotY = 0;
      this.inspectTargetRotX = 0;
    }
  }

  flipInspectBag() {
    this.inspectTargetRotY += Math.PI;
  }

  addInspectDelta(dx, dy) {
    this.inspectTargetRotY += dx * 0.011;
    this.inspectTargetRotX = THREE.MathUtils.clamp(this.inspectTargetRotX + dy * 0.006, -0.55, 0.55);
  }

  setDragOffset(offset) {
    this.dragOffset = offset;
  }

  setPointer(clientX, clientY) {
    this.pointerNDC.x = (clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    this.pointerNDC.y = -(clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
  }

  setScrollState({ mode, storyProgress = 0, stormProgress = 0, canvasOpacity = 1 }) {
    this.mode = mode;
    this.storyProgress = storyProgress;
    this.stormProgress = stormProgress;
    this.canvasOpacity = canvasOpacity;
  }

  pickBag(clientX, clientY) {
    const ndc = new THREE.Vector2(
      (clientX / Math.max(window.innerWidth, 1)) * 2 - 1,
      -(clientY / Math.max(window.innerHeight, 1)) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.bagsGroup.children, true);
    if (!hits.length) return -1;
    let obj = hits[0].object;
    while (obj && obj.userData.flavorId === undefined) obj = obj.parent;
    if (!obj) return -1;
    return FLAVORS.findIndex((f) => f.id === obj.userData.flavorId);
  }

  getHeroPose(offset) {
    const w = window.innerWidth;
    const compact = w < 720;
    const spacingX = compact ? 1.85 : Math.min(2.32, w / 580);
    const absO = Math.abs(offset);
    const sign = offset < 0 ? -1 : 1;

    // Curved fan arc layout matching screenshot 1!
    const x = offset * spacingX - sign * Math.pow(absO, 1.35) * 0.08;
    const y = 0.28 - absO * 0.28 - Math.pow(absO, 2) * 0.06;
    const z = -absO * 1.15 - Math.pow(absO, 2) * 0.14;
    const scale = Math.max(0.55, 1.0 - absO * 0.115);
    const ry = -offset * 0.22;
    const rz = -offset * 0.08;
    const rx = 0.03 * absO;

    return { x, y, z, rx, ry, rz, scale };
  }

  applyHeroTarget(i, damp) {
    const total = FLAVORS.length;
    const offset = shortestWrap(i - this.activeIndex + this.dragOffset, total);
    const st = this.bagStates[i];
    const bag = this.bags[i];
    if (!bag || !st) return;

    const absO = Math.abs(offset);
    const isCenter = i === this.activeIndex;

    let target = this.getHeroPose(offset);

    if (this.isInspecting) {
      if (isCenter) {
        const rightShift = window.innerWidth >= 900 ? 1.3 : 0;
        target = {
          x: rightShift,
          y: 0.12,
          z: 3.1,
          rx: this.inspectTargetRotX,
          ry: this.inspectTargetRotY,
          rz: 0,
          scale: 1.05,
        };
      } else {
        target.z -= 4.2;
        target.scale *= 0.65;
        target.x += Math.sign(offset || 1) * 3.8;
      }
    } else if (isCenter) {
      target.y += Math.sin(this.time * 1.35) * 0.075;
      target.ry += this.smoothPointer.x * 0.22;
      target.rx += -this.smoothPointer.y * 0.12;
      target.rz += Math.sin(this.time * 0.9) * 0.015;
    } else {
      target.y += Math.sin(this.time * 1.1 + i * 0.9) * 0.05;
      target.ry += this.smoothPointer.x * 0.08;
    }

    // Hide far wrapped bags slightly behind plane smoothly
    bag.visible = absO <= 4.35;

    st.x = lerp(st.x, target.x, damp);
    st.y = lerp(st.y, target.y, damp);
    st.z = lerp(st.z, target.z, damp);
    st.rx = lerp(st.rx, target.rx, damp);
    st.ry = lerp(st.ry, target.ry, damp);
    st.rz = lerp(st.rz, target.rz, damp);
    st.scale = lerp(st.scale, target.scale, damp);

    bag.position.set(st.x, st.y, st.z);
    bag.rotation.set(st.rx, st.ry, st.rz);
    bag.scale.setScalar(st.scale);
  }

  applyStoryTarget(i, damp) {
    const bag = this.bags[i];
    const st = this.bagStates[i];
    if (!bag || !st) return;

    const isActive = i === this.activeIndex;
    if (!isActive) {
      // Gently glide other bags off-stage behind
      const targetX = (i < this.activeIndex ? -1 : 1) * 14;
      st.x = lerp(st.x, targetX, damp);
      st.z = lerp(st.z, -8, damp);
      st.scale = lerp(st.scale, 0.4, damp);
      bag.position.set(st.x, st.y, st.z);
      bag.scale.setScalar(st.scale);
      bag.visible = Math.abs(st.x) < 12;
      return;
    }

    bag.visible = true;
    const p = this.storyProgress;
    const desktop = window.innerWidth >= 900;
    const baseX = desktop ? 1.55 : 0.15;
    const baseY = desktop ? 0.1 : 0.85;

    // Choreographed 4-chapter motion matching scroll timeline
    const ry = -0.35 + p * 0.9 + Math.sin(p * Math.PI * 2) * 0.35 + this.smoothPointer.x * 0.18;
    const rz = -0.22 + Math.sin(p * Math.PI * 3) * 0.16;
    const rx = 0.08 + Math.cos(p * Math.PI * 2) * 0.1 - this.smoothPointer.y * 0.08;
    const z = 1.6 + Math.sin(p * Math.PI) * 0.85;
    const scale = desktop ? 1.15 : 0.78;

    st.x = lerp(st.x, baseX, damp);
    st.y = lerp(st.y, baseY + Math.sin(this.time * 1.1) * 0.06, damp);
    st.z = lerp(st.z, z, damp);
    st.rx = lerp(st.rx, rx, damp);
    st.ry = lerp(st.ry, ry, damp);
    st.rz = lerp(st.rz, rz, damp);
    st.scale = lerp(st.scale, scale, damp);

    bag.position.set(st.x, st.y, st.z);
    bag.rotation.set(st.rx, st.ry, st.rz);
    bag.scale.setScalar(st.scale);
  }

  projectHotspots() {
    if (this.mode !== 'story' || window.innerWidth < 900) return null;
    const activeBag = this.bags[this.activeIndex];
    if (!activeBag) return null;
    const chIdx = Math.min(3, Math.floor(this.storyProgress * 4));
    const chapter = STORY_CHAPTERS[chIdx];
    const w = window.innerWidth;
    const h = window.innerHeight;
    activeBag.updateMatrixWorld();

    return {
      chapterIndex: chIdx,
      points: chapter.hotspots.map((hs) => {
        const v = new THREE.Vector3(...hs.anchor);
        v.applyMatrix4(activeBag.matrixWorld);
        v.project(this.camera);
        const sx = (v.x * 0.5 + 0.5) * w;
        const sy = (-v.y * 0.5 + 0.5) * h;
        return {
          ...hs,
          x: sx,
          y: sy,
          lx: THREE.MathUtils.clamp(sx + hs.offset[0], 110, w - 190),
          ly: THREE.MathUtils.clamp(sy + hs.offset[1], 115, h - 90),
        };
      }),
    };
  }

  updateChips(dt) {
    const storm = this.mode === 'storm' ? this.stormProgress : 0;
    const inStory = this.mode === 'story';
    const baseOpacity = this.mode === 'hidden' ? 0 : 1;

    this.chipGroup.visible = baseOpacity > 0.01;
    this.chips.forEach(({ mesh, base }, i) => {
      if (storm > 0.01) {
        // Dramatic sweeping storm crossing viewport!
        const lane = ((base.x + 12 + storm * 28 * (0.7 + base.vx * 0.6)) % 24) - 12;
        mesh.position.x = lane;
        mesh.position.y = base.y + Math.sin(storm * Math.PI * 2 + base.phase) * 1.4;
        mesh.position.z = base.z + storm * 2.8;
        mesh.rotation.x += dt * 2.6 * base.vx;
        mesh.rotation.y += dt * 2.1;
        mesh.scale.setScalar(base.s * (1.0 + storm * 0.55));
      } else if (inStory) {
        // Swirling airy chip ring orbiting the story bag
        const ang = this.time * 0.28 + base.phase + i * 0.45;
        const rad = 2.6 + (i % 5) * 0.95;
        mesh.position.x = lerp(mesh.position.x, Math.cos(ang) * rad + 0.5, 0.05);
        mesh.position.y = lerp(mesh.position.y, Math.sin(ang * 0.7) * 3.1, 0.05);
        mesh.position.z = lerp(mesh.position.z, Math.sin(ang) * 2.4 - 0.5, 0.05);
        mesh.rotation.x += dt * 0.65;
        mesh.rotation.y += dt * 0.85;
        mesh.scale.setScalar(base.s * 0.85);
      } else {
        // Hero: subtle floating background chips around outer frame
        const keepOut = i < 14;
        const tx = base.x * 1.15;
        const ty = base.y + Math.sin(this.time * 0.7 + base.phase) * 0.45;
        const tz = base.z - 2.6;
        mesh.position.x = lerp(mesh.position.x, tx, 0.04);
        mesh.position.y = lerp(mesh.position.y, ty, 0.04);
        mesh.position.z = lerp(mesh.position.z, tz, 0.04);
        mesh.rotation.x += dt * 0.28;
        mesh.rotation.y += dt * 0.35;
        mesh.scale.setScalar(keepOut ? base.s * 0.62 : 0.001);
      }
    });
  }

  resize() {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, 1);
    this.camera.aspect = w / h;
    this.camera.position.z = this.computeCameraZ();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.ringUniforms.uResolution.value.set(w, h);
  }

  startLoop() {
    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.time += dt;

      // Smooth pointer parallax
      this.smoothPointer.x = lerp(this.smoothPointer.x, this.pointerNDC.x, 0.07);
      this.smoothPointer.y = lerp(this.smoothPointer.y, this.pointerNDC.y, 0.07);

      // Update rings transition shader
      this.bgTransition = Math.min(1, this.bgTransition + dt * 1.45);
      const easedT = 1 - Math.pow(1 - this.bgTransition, 3);
      this.ringUniforms.uTime.value = this.time;
      this.ringUniforms.uProgress.value = easedT;
      this.ringUniforms.uOpacity.value = lerp(this.ringUniforms.uOpacity.value, this.canvasOpacity, 0.14);
      const targetStoryBlend = this.mode === 'story' ? 1 : 0;
      this.ringUniforms.uStoryBlend.value = lerp(this.ringUniforms.uStoryBlend.value, targetStoryBlend, 0.09);

      // Hide canvas completely when scrolled deep into Shop/Rack/QA/Join for peak perf
      this.canvas.style.opacity = String(this.canvasOpacity.toFixed(3));
      if (this.canvasOpacity < 0.02) return;

      const damp = 1 - Math.pow(0.001, dt);
      const bagDamp = Math.min(0.24, damp * 0.25);

      if (this.mode === 'hero') {
        this.bags.forEach((_, i) => this.applyHeroTarget(i, bagDamp));
      } else if (this.mode === 'story') {
        this.bags.forEach((_, i) => this.applyStoryTarget(i, bagDamp));
      } else {
        // Storm sweeps bags up & away
        this.bags.forEach((bag, i) => {
          const st = this.bagStates[i];
          if (!bag || !st) return;
          st.y = lerp(st.y, 8, 0.08);
          bag.position.y = st.y;
          bag.visible = st.y < 7.2;
        });
      }

      this.updateChips(dt);

      // Render rings background then 3D bags/chips
      this.renderer.autoClear = false;
      this.renderer.clear();
      this.renderer.render(this.bgScene, this.bgCamera);
      this.renderer.clearDepth();
      this.renderer.render(this.scene, this.camera);

      if (this.mode === 'story') {
        this.callbacks.onHotspotsUpdate?.(this.projectHotspots());
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy() {
    cancelAnimationFrame(this.rafId);
    this.renderer.dispose();
  }
}
