import { FLAVORS } from '../data/flavors.js';
import { audio } from '../audio.js';

/**
 * Interactive Hanging Chrome Rail ("The Rack"):
 * - Physics pendulum swing when cursor brushes past bags
 * - Tap/click any bag to spin 360° on its hook
 * - Drag rail horizontally OR scrub the tactile ruler wheel at bottom
 */
export function initRack({ onTasteFlavor }) {
  const stage = document.getElementById('rack-stage');
  const track = document.getElementById('rack-track');
  const counterEl = document.getElementById('rack-counter');
  const wireBg = document.getElementById('rack-wire-bg');
  const ruler = document.getElementById('rack-ruler');
  const ticksEl = document.getElementById('ruler-ticks');
  const needle = document.getElementById('ruler-needle');

  const ITEM_W = 265;
  const total = FLAVORS.length;
  let scrollX = 2 * ITEM_W; // Start centered on 03 Barbecue like screenshot 6
  let targetX = scrollX;
  let velocity = 0;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartScroll = 0;
  let lastDragX = 0;
  let cutouts = {};

  // Build tick ruler (major ticks for each flavor, 4 minors between)
  const tickCount = (total - 1) * 5 + 1;
  for (let i = 0; i < tickCount; i++) {
    const tick = document.createElement('span');
    tick.className = 'ruler-tick';
    if (i % 5 === 0) {
      tick.classList.add('is-major');
      tick.dataset.num = String(i / 5 + 1).padStart(2, '0');
    }
    ticksEl.appendChild(tick);
  }

  // Spring states for each hanging bag
  const items = FLAVORS.map((flavor, idx) => {
    const el = document.createElement('div');
    el.className = 'rack-item';
    el.innerHTML = `
      <div class="rack-pendulum">
        <div class="rack-hook" aria-hidden="true">
          <span class="hook-clip"></span>
          <span class="hook-jaw"></span>
        </div>
        <div class="rack-tag" aria-hidden="true">
          <strong>${flavor.index}</strong>
          <span class="rack-tag-bar" style="background:${flavor.color}"></span>
        </div>
        <div class="rack-bag-holder">
          <div class="rack-bag-spin">
            <img data-flavor-img="${flavor.id}" src="" alt="${flavor.name}" />
          </div>
        </div>
      </div>
      <div class="rack-meta">
        <span class="rack-item-idx">${flavor.index} / 0${total}</span>
        <h3 class="rack-item-name">${flavor.name}</h3>
        <button type="button" class="rack-taste-btn">TASTE IT &rarr;</button>
      </div>
    `;

    const pendulum = el.querySelector('.rack-pendulum');
    const spinner = el.querySelector('.rack-bag-spin');
    const tasteBtn = el.querySelector('.rack-taste-btn');

    let spinDeg = 0;
    let pointerDownX = 0;
    pendulum.addEventListener('pointerdown', (e) => {
      pointerDownX = e.clientX;
    });
    pendulum.addEventListener('click', (e) => {
      if (Math.abs(e.clientX - pointerDownX) > 8) return;
      spinDeg += 360;
      spinner.style.transform = `rotateY(${spinDeg}deg)`;
      state.angVel += (Math.random() > 0.5 ? 1 : -1) * 1.4;
      audio.playClink(0.9 + idx * 0.05);
    });

    tasteBtn.addEventListener('click', () => {
      audio.playPop(1.05);
      onTasteFlavor?.(idx);
    });

    track.appendChild(el);
    const state = { el, pendulum, angle: 0, angVel: 0, idx };
    return state;
  });

  function maxScroll() {
    return (total - 1) * ITEM_W;
  }

  function clampTarget() {
    targetX = Math.max(0, Math.min(maxScroll(), targetX));
  }

  // Rail drag interaction
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    isDragging = true;
    stage.classList.add('is-dragging');
    dragStartX = e.clientX;
    lastDragX = e.clientX;
    dragStartScroll = targetX;
    velocity = 0;
    stage.setPointerCapture?.(e.pointerId);
  });

  stage.addEventListener('pointermove', (e) => {
    // Cursor collision physics against hanging bags!
    if (!isDragging && e.pointerType === 'mouse') {
      const mx = e.clientX;
      items.forEach((it) => {
        const r = it.pendulum.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        if (Math.abs(mx - cx) < 62 && e.clientY > r.top + 30 && e.clientY < r.bottom) {
          const push = Math.sign(e.movementX || mx - cx) * 0.55;
          if (Math.abs(it.angVel) < 2.2) {
            it.angVel -= push;
          }
        }
      });
    }

    if (!isDragging) return;
    const dx = e.clientX - dragStartX;
    const step = e.clientX - lastDragX;
    lastDragX = e.clientX;
    targetX = dragStartScroll - dx * 1.15;
    velocity = -step * 0.9;
    clampTarget();

    // Dragging the rail gently sways every hanging bag via inertia!
    items.forEach((it) => {
      it.angVel += step * 0.015;
    });
  });

  const endDrag = () => {
    if (!isDragging) return;
    isDragging = false;
    stage.classList.remove('is-dragging');
    targetX += velocity * 10;
    clampTarget();
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  // Horizontal wheel over rack stage
  stage.addEventListener(
    'wheel',
    (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
        e.preventDefault();
        const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        targetX += d * 1.1;
        clampTarget();
      }
    },
    { passive: false }
  );

  // Bottom ruler scrubber drag
  let rulerDrag = false;
  const scrubFromClientX = (clientX) => {
    const r = ruler.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    targetX = frac * maxScroll();
    ruler.setAttribute('aria-valuenow', String(Math.round(frac * (total - 1)) + 1));
  };

  ruler.addEventListener('pointerdown', (e) => {
    rulerDrag = true;
    ruler.setPointerCapture?.(e.pointerId);
    scrubFromClientX(e.clientX);
    audio.playTick(1.0);
  });
  ruler.addEventListener('pointermove', (e) => {
    if (rulerDrag) scrubFromClientX(e.clientX);
  });
  ruler.addEventListener('pointerup', () => (rulerDrag = false));
  ruler.addEventListener('pointercancel', () => (rulerDrag = false));

  ruler.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') {
      targetX = Math.min(maxScroll(), targetX + ITEM_W);
      audio.playTick(1.08);
    } else if (e.key === 'ArrowLeft') {
      targetX = Math.max(0, targetX - ITEM_W);
      audio.playTick(0.92);
    }
  });

  // Physics loop for smooth rail centering + damped pendulum hooks
  let lastIdx = -1;
  let lastT = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    const prevX = scrollX;
    scrollX += (targetX - scrollX) * Math.min(1, dt * 8.5);
    const railVel = (scrollX - prevX) / Math.max(dt, 0.001);

    const centerOffset = stage.clientWidth * 0.5 - ITEM_W * 0.5;
    track.style.transform = `translate3d(${(centerOffset - scrollX).toFixed(1)}px, 0, 0)`;

    const activeIdx = Math.round(Math.max(0, Math.min(total - 1, scrollX / ITEM_W)));
    const frac = maxScroll() > 0 ? scrollX / maxScroll() : 0;
    needle.style.left = `${(frac * 100).toFixed(2)}%`;

    if (activeIdx !== lastIdx) {
      lastIdx = activeIdx;
      const num = String(activeIdx + 1).padStart(2, '0');
      counterEl.textContent = `${num} / 0${total}`;
      const prevN = String(Math.max(1, activeIdx)).padStart(2, '0');
      const nextN = String(Math.min(total, activeIdx + 2)).padStart(2, '0');
      wireBg.innerHTML = `${prevN} &nbsp; ${num} &nbsp; ${nextN}`;
      ruler.setAttribute('aria-valuenow', String(activeIdx + 1));
    }

    items.forEach((it) => {
      it.el.classList.toggle('is-center', it.idx === activeIdx);
      // Spring pendulum ODE
      it.angVel += (-railVel * 0.0014 - it.angle * 32) * dt;
      it.angVel *= Math.exp(-3.6 * dt);
      it.angle += it.angVel * dt * 14;
      it.angle = Math.max(-22, Math.min(22, it.angle));
      it.pendulum.style.transform = `rotate(${it.angle.toFixed(2)}deg)`;
    });
  }
  requestAnimationFrame(animate);

  return {
    setCutouts(map) {
      cutouts = map;
      track.querySelectorAll('[data-flavor-img]').forEach((img) => {
        const id = img.getAttribute('data-flavor-img');
        if (map[id]) img.src = map[id];
      });
    },
    focusIndex(idx) {
      targetX = Math.max(0, Math.min(maxScroll(), idx * ITEM_W));
    },
  };
}
