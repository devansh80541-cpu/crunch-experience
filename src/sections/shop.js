import { FLAVORS, UNIT_PRICE, BUNDLE_SIZE, BUNDLE_PRICE } from '../data/flavors.js';
import { audio } from '../audio.js';

export function initShop({ onTrayChange, onAddBundleToBasket }) {
  const wallGrid = document.getElementById('wall-grid');
  const selectorGrid = document.getElementById('box-selector-grid');
  const trayEl = document.getElementById('box-tray');
  const boxRings = document.getElementById('box-bg-rings');
  const checkoutBtn = document.getElementById('box-add-basket');
  const ctaLabel = document.getElementById('box-cta-label');
  const priceWas = document.getElementById('box-price-was');
  const priceNow = document.getElementById('box-price-now');

  const tray = []; // array of flavor IDs, max 3
  let cutouts = {};
  let wallCards = [];
  let selCards = [];

  function renderWall() {
    wallGrid.innerHTML = '';
    wallCards = FLAVORS.map((flavor) => {
      const card = document.createElement('article');
      card.className = 'wall-card';
      card.style.setProperty('--card-bg', flavor.cardBg);
      card.style.setProperty('--card-ink', flavor.ink);
      card.style.setProperty('--peek-x', `${flavor.ingredientPeek.x}%`);
      card.style.setProperty('--peek-y', `${flavor.ingredientPeek.y}%`);
      card.style.setProperty('--peek-r', `${flavor.ingredientPeek.rot}deg`);
      if (flavor.ink !== '#FFFFFF') card.dataset.darkInk = 'true';

      card.innerHTML = `
        <h3 class="wall-card-title">${flavor.name.replace('&', '&amp;')}</h3>
        <div class="wall-bag-stage">
          <img class="wall-ingredient-peek" src="${flavor.ingredientImg}" alt="" loading="lazy" />
          <img class="wall-bag-img" data-flavor-img="${flavor.id}" src="${cutouts[flavor.id] || ''}" alt="${flavor.name} 3D bag" />
        </div>
        <button type="button" class="wall-add-btn" aria-label="Add ${flavor.name} to your 3-pack">+</button>
      `;

      // Subtle 3D tilt tracking on desktop pointer
      card.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        const rx = (0.5 - py) * 9;
        const ry = (px - 0.5) * 10;
        card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px)`;
        card.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
        card.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
      });

      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });

      // Poke the bag wobble physics
      const bagImg = card.querySelector('.wall-bag-img');
      bagImg.addEventListener('click', (e) => {
        e.stopPropagation();
        bagImg.classList.remove('is-poked');
        void bagImg.offsetWidth;
        bagImg.classList.add('is-poked');
        audio.playCrunch();
      });

      // Add to 3-pack tray
      const addBtn = card.querySelector('.wall-add-btn');
      addBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        addToTray(flavor.id, true);
      });

      wallGrid.appendChild(card);
      return card;
    });
  }

  function renderSelectors() {
    selectorGrid.innerHTML = '';
    selCards = FLAVORS.map((flavor) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sel-card';
      btn.dataset.flavorId = flavor.id;
      btn.draggable = true;
      btn.style.setProperty('--sel-bg', flavor.cardBg);
      btn.setAttribute('aria-label', `Add ${flavor.name} to 3-pack`);

      btn.innerHTML = `
        <span class="sel-label">${flavor.name.replace('&', '&amp;')}</span>
        <span class="sel-tile">
          <img data-flavor-img="${flavor.id}" src="${cutouts[flavor.id] || ''}" alt="" />
          <span class="sel-badge">+</span>
        </span>
      `;

      btn.addEventListener('click', () => addToTray(flavor.id, false));
      btn.addEventListener('dragstart', (e) => {
        e.dataTransfer?.setData('text/plain', flavor.id);
        audio.playTick(1.1);
      });

      selectorGrid.appendChild(btn);
      return btn;
    });
  }

  // Native drop target for dragging bags into the tray
  trayEl.addEventListener('dragover', (e) => {
    e.preventDefault();
    trayEl.classList.add('is-drag-over');
  });
  trayEl.addEventListener('dragleave', () => trayEl.classList.remove('is-drag-over'));
  trayEl.addEventListener('drop', (e) => {
    e.preventDefault();
    trayEl.classList.remove('is-drag-over');
    const id = e.dataTransfer?.getData('text/plain');
    if (id) addToTray(id, false);
  });

  function updateTrayUI() {
    // Update selector badges & active outlines
    selCards.forEach((btn) => {
      const id = btn.dataset.flavorId;
      const count = tray.filter((x) => x === id).length;
      btn.classList.toggle('is-selected', count > 0);
      btn.querySelector('.sel-badge').textContent = count > 0 ? String(count) : '+';
    });

    // Update 3 tray slots
    const slots = trayEl.querySelectorAll('.tray-slot');
    slots.forEach((slot, idx) => {
      const id = tray[idx];
      if (!id) {
        slot.innerHTML = `<div class="tray-empty"><span>0${idx + 1}</span><small>Drop flavor</small></div>`;
        return;
      }
      const flavor = FLAVORS.find((f) => f.id === id);
      slot.innerHTML = `
        <div class="tray-bag-wrap">
          <img data-flavor-img="${flavor.id}" src="${cutouts[flavor.id] || ''}" alt="${flavor.name}" />
          <button type="button" class="tray-remove" aria-label="Remove ${flavor.name} from slot ${idx + 1}">&times;</button>
        </div>
      `;
      slot.querySelector('.tray-remove').addEventListener('click', () => {
        tray.splice(idx, 1);
        audio.playTick(0.75);
        updateTrayUI();
      });
    });

    // Dynamic ambient ring tint from latest chosen flavor
    if (tray.length > 0) {
      const last = FLAVORS.find((f) => f.id === tray[tray.length - 1]);
      boxRings.style.background = `repeating-radial-gradient(circle at center, ${last.color}36 0px, ${last.color}36 52px, ${last.colorDeep}2e 52px, ${last.colorDeep}2e 104px)`;
    } else {
      boxRings.style.background = '';
    }

    // Checkout button state
    const remaining = BUNDLE_SIZE - tray.length;
    priceWas.textContent = `$${(UNIT_PRICE * BUNDLE_SIZE).toFixed(2)}`;
    priceNow.textContent = `$${BUNDLE_PRICE.toFixed(2)}`;

    if (remaining <= 0) {
      checkoutBtn.disabled = false;
      ctaLabel.textContent = 'ADD TO BASKET';
    } else {
      checkoutBtn.disabled = true;
      ctaLabel.textContent = `PICK ${remaining} MORE`;
    }

    onTrayChange?.(tray.length);
  }

  function addToTray(flavorId, fromWall = false) {
    if (tray.length >= BUNDLE_SIZE) {
      // Replace oldest slot gently so adding never feels dead-ended
      tray.shift();
    }
    tray.push(flavorId);
    audio.playPop(0.95 + tray.length * 0.1);
    updateTrayUI();

    if (fromWall && tray.length === BUNDLE_SIZE) {
      // Gentle cue toward Build-a-Box
      onTrayChange?.(tray.length, true);
    }
  }

  checkoutBtn.addEventListener('click', () => {
    if (tray.length < BUNDLE_SIZE) return;
    const bundle = [...tray];
    tray.length = 0;
    audio.playSuccess();
    updateTrayUI();
    onAddBundleToBasket?.(bundle);
  });

  renderWall();
  renderSelectors();
  updateTrayUI();

  return {
    setCutouts(map) {
      cutouts = map;
      document.querySelectorAll('[data-flavor-img]').forEach((img) => {
        const id = img.getAttribute('data-flavor-img');
        if (map[id]) img.src = map[id];
      });
    },
    addFlavor(flavorId) {
      addToTray(flavorId, false);
    },
    getTrayCount() {
      return tray.length;
    },
  };
}
