import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/pacifico/400.css';
import './styles/main.css';

import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import {
  FLAVORS,
  DEFAULT_FLAVOR_INDEX,
  STORY_CHAPTERS,
  BUNDLE_PRICE,
  BUNDLE_SAVINGS,
} from './data/flavors.js';
import { audio } from './audio.js';
import { CrunchExperience } from './scene/scene.js';
import { initPreloader } from './sections/preloader.js';
import { initShop } from './sections/shop.js';
import { initRack } from './sections/rack.js';
import { initQA } from './sections/qa.js';

gsap.registerPlugin(ScrollTrigger);

// -------------------- STATE --------------------
let activeFlavorIdx = DEFAULT_FLAVOR_INDEX;
let autoplay = true;
let autoplayTimer = 0;
let currentChapter = 0;
let cutouts = {};
const basket = []; // array of bundles (each bundle is array of 3 flavorIds)
let toastTimer = 0;

// -------------------- DOM REFS --------------------
const header = document.getElementById('site-header');
const navIndicator = document.getElementById('nav-indicator');
const navLinks = [...document.querySelectorAll('.nav-link')];
const heroSection = document.getElementById('flavors');
const heroTitle = document.getElementById('hero-title');
const heroOutlineNum = document.getElementById('hero-outline-num');
const heroHit = document.getElementById('hero-stage-hit');
const heroPrev = document.getElementById('hero-prev');
const heroNext = document.getElementById('hero-next');
const autoplayBtn = document.getElementById('autoplay-toggle');
const autoplayIcon = document.getElementById('autoplay-icon');
const autoplayLabel = document.getElementById('autoplay-label');
const audioToggle = document.getElementById('audio-toggle');
const audioLabel = document.getElementById('audio-label');

// Inspect HUD
const inspectHud = document.getElementById('inspect-hud');
const inspectClose = document.getElementById('inspect-close');
const inspectMeta = document.getElementById('inspect-meta');
const inspectName = document.getElementById('inspect-name');
const inspectDesc = document.getElementById('inspect-desc');
const inspectMeters = document.getElementById('inspect-meters');
const inspectAddBtn = document.getElementById('inspect-add-box');
const inspectFlipBtn = document.getElementById('inspect-flip');

// Story
const storySection = document.getElementById('inside');
const storyBackdropNum = document.getElementById('story-backdrop-num');
const storyBackdropWord = document.getElementById('story-backdrop-word');
const chapterBadge = document.getElementById('chapter-badge');
const chapterFill = document.getElementById('chapter-fill');
const chapterKicker = document.getElementById('chapter-kicker');
const chapterTitle = document.getElementById('chapter-title');
const chapterBody = document.getElementById('chapter-body');
const storyLeaders = document.getElementById('story-leaders');
const storyHotspots = document.getElementById('story-hotspots');
const stepNodes = [...document.querySelectorAll('.step-node')];
const stormSection = document.getElementById('storm');
const stormWord = document.getElementById('storm-word');

// Basket & Modal
const basketBackdrop = document.getElementById('basket-backdrop');
const basketDrawer = document.getElementById('basket-drawer');
const basketClose = document.getElementById('basket-close');
const basketItemsEl = document.getElementById('basket-items');
const basketSavingsRow = document.getElementById('basket-savings-row');
const basketSavingsEl = document.getElementById('basket-savings');
const basketTotalEl = document.getElementById('basket-total');
const basketCheckoutBtn = document.getElementById('basket-checkout');
const basketNote = document.getElementById('basket-note');

const dibsOpenBtn = document.getElementById('first-dibs-open');
const dibsBackdrop = document.getElementById('dibs-backdrop');
const dibsClose = document.getElementById('dibs-close');
const dibsForm = document.getElementById('dibs-form');
const dibsEmail = document.getElementById('dibs-email');
const dibsFeedback = document.getElementById('dibs-feedback');

const joinForm = document.getElementById('join-form');
const joinEmail = document.getElementById('join-email');
const joinFeedback = document.getElementById('join-feedback');
const toastEl = document.getElementById('toast');

// -------------------- UTILITIES --------------------
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2600);
}

function moveNavIndicator(sectionId) {
  const active = navLinks.find((a) => a.dataset.section === sectionId) || navLinks[0];
  navLinks.forEach((a) => a.classList.toggle('is-active', a === active));
  if (!active || !navIndicator) return;
  const x = active.offsetLeft - 5;
  navIndicator.style.width = `${active.offsetWidth}px`;
  navIndicator.style.transform = `translateX(${x}px)`;

  const isLight = sectionId === 'shop' || sectionId === 'range' || sectionId === 'qa';
  header.classList.toggle('is-light-bg', isLight);
}

function applyFlavorTheme(idx, animateText = true) {
  const flavor = FLAVORS[idx];
  const root = document.documentElement;
  root.style.setProperty('--flavor', flavor.color);
  root.style.setProperty('--flavor-deep', flavor.colorDeep);
  root.style.setProperty('--flavor-glow', flavor.colorGlow);
  root.style.setProperty('--flavor-ink', flavor.ink);
  root.style.setProperty('--accent-cta', idx === 0 ? '#14120d' : flavor.colorGlow);
  document.body.dataset.activeFlavor = flavor.id;

  heroOutlineNum.textContent = flavor.index;

  // Render hero title lines
  heroTitle.innerHTML = flavor.titleLines
    .map((line) => `<span class="title-line"><span>${line}</span></span>`)
    .join('');

  if (animateText) {
    gsap.fromTo(
      heroTitle.querySelectorAll('.title-line > span'),
      { yPercent: 105, opacity: 0 },
      { yPercent: 0, opacity: 1, duration: 0.58, stagger: 0.06, ease: 'power3.out' }
    );
  }
}

// -------------------- INIT MODULES --------------------
const preloader = initPreloader();
initQA();

const shop = initShop({
  onTrayChange(_count, justFilled) {
    if (justFilled) {
      showToast('3-pack full! Scroll to Build-a-Box to add it.');
    }
  },
  onAddBundleToBasket(bundleIds) {
    basket.push(bundleIds);
    updateBasketUI();
    openBasket();
    showToast('3-pack added to your concept basket!');
  },
});

const rack = initRack({
  onTasteFlavor(idx) {
    selectFlavor(idx, true);
    scrollToTarget('#flavors');
  },
});

// Initialize single fixed WebGL canvas
const experience = new CrunchExperience(document.getElementById('webgl-canvas'), {
  onCutoutsReady(map) {
    cutouts = map;
    shop.setCutouts(map);
    rack.setCutouts(map);
  },
  onHotspotsUpdate(data) {
    renderHotspots(data);
  },
});

// Create Lenis smooth scroll (paused during preloader)
const lenis = new Lenis({
  duration: 1.05,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  smoothWheel: true,
});
lenis.stop();
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);

function scrollToTarget(selector) {
  lenis.scrollTo(selector, { duration: 1.05 });
}

// -------------------- FLAVOR SELECTION & AUTOPLAY --------------------
function selectFlavor(index, fromUser = false) {
  const total = FLAVORS.length;
  const next = ((index % total) + total) % total;
  if (next === activeFlavorIdx && fromUser) return;
  activeFlavorIdx = next;
  applyFlavorTheme(next, true);
  experience.setFlavor(next);
  if (fromUser) {
    audio.playWhoosh();
    restartAutoplayTimer();
  }
}

function restartAutoplayTimer() {
  clearInterval(autoplayTimer);
  if (!autoplay) return;
  autoplayTimer = setInterval(() => {
    if (!experience.isInspecting && experience.mode === 'hero' && !document.hidden) {
      selectFlavor(activeFlavorIdx + 1, false);
    }
  }, 4600);
}

autoplayBtn.addEventListener('click', () => {
  autoplay = !autoplay;
  autoplayBtn.setAttribute('aria-pressed', String(autoplay));
  autoplayLabel.textContent = autoplay ? 'AUTOPLAY' : 'PAUSED';
  autoplayIcon.innerHTML = autoplay
    ? '<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><rect x="2" y="1.5" width="2.8" height="9" rx="0.8"/><rect x="7.2" y="1.5" width="2.8" height="9" rx="0.8"/></svg>'
    : '<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><polygon points="3,1.5 10,6 3,10.5"/></svg>';
  audio.playTick(autoplay ? 1.15 : 0.85);
  restartAutoplayTimer();
});

heroPrev.addEventListener('click', () => selectFlavor(activeFlavorIdx - 1, true));
heroNext.addEventListener('click', () => selectFlavor(activeFlavorIdx + 1, true));

// -------------------- HERO DRAG / CLICK / INSPECT --------------------
let heroDragging = false;
let heroStartX = 0;
let heroStartY = 0;
let heroMoved = false;

heroHit.addEventListener('pointerdown', (e) => {
  heroDragging = true;
  heroMoved = false;
  heroStartX = e.clientX;
  heroStartY = e.clientY;
  heroHit.classList.add('is-dragging');
  heroHit.setPointerCapture?.(e.pointerId);
});

heroHit.addEventListener('pointermove', (e) => {
  experience.setPointer(e.clientX, e.clientY);
  if (!heroDragging) return;
  const dx = e.clientX - heroStartX;
  const dy = e.clientY - heroStartY;
  if (Math.hypot(dx, dy) > 6) heroMoved = true;

  if (experience.isInspecting) {
    experience.addInspectDelta(e.movementX || 0, e.movementY || 0);
  } else {
    experience.setDragOffset(-dx / 240);
  }
});

const endHeroDrag = (e) => {
  if (!heroDragging) return;
  heroDragging = false;
  heroHit.classList.remove('is-dragging');

  const dx = e.clientX - heroStartX;
  experience.setDragOffset(0);

  if (experience.isInspecting) return;

  if (heroMoved && Math.abs(dx) > 58) {
    selectFlavor(activeFlavorIdx + (dx < 0 ? 1 : -1), true);
  } else if (!heroMoved) {
    // Raycast click on 3D bags!
    const picked = experience.pickBag(e.clientX, e.clientY);
    if (picked === activeFlavorIdx) {
      openInspect(picked);
    } else if (picked >= 0) {
      selectFlavor(picked, true);
    }
  }
};
heroHit.addEventListener('pointerup', endHeroDrag);
heroHit.addEventListener('pointercancel', endHeroDrag);

function openInspect(idx) {
  const flavor = FLAVORS[idx];
  inspectMeta.textContent = `${flavor.index} / 0${FLAVORS.length} · ${flavor.netWt}`;
  inspectName.textContent = flavor.name.toUpperCase();
  inspectDesc.textContent = flavor.desc;
  inspectMeters.innerHTML = flavor.meters
    .map(
      (m) => `
      <div class="meter-row">
        <span>${m.label.toUpperCase()}</span>
        <div class="meter-track"><div class="meter-fill" style="width:${m.value}%"></div></div>
        <span>${m.value}</span>
      </div>`
    )
    .join('');

  inspectHud.hidden = false;
  document.body.classList.add('is-inspecting');
  experience.setInspecting(true);
  lenis.stop();
  audio.playPop(1.1);
}

function closeInspect() {
  inspectHud.hidden = true;
  document.body.classList.remove('is-inspecting');
  experience.setInspecting(false);
  lenis.start();
  audio.playTick(0.85);
}

inspectClose.addEventListener('click', closeInspect);
inspectFlipBtn.addEventListener('click', () => {
  experience.flipInspectBag();
  audio.playWhoosh();
});
inspectAddBtn.addEventListener('click', () => {
  const flavor = FLAVORS[activeFlavorIdx];
  shop.addFlavor(flavor.id);
  closeInspect();
  showToast(`Dropped ${flavor.name} into your 3-pack!`);
});

// -------------------- STORY CHAPTERS & HOTSPOTS --------------------
function updateChapterUI(chIdx) {
  const ch = STORY_CHAPTERS[chIdx];
  if (!ch) return;
  storyBackdropNum.textContent = ch.index;
  storyBackdropWord.textContent = ch.backdropWord;
  chapterBadge.textContent = ch.index;
  chapterKicker.textContent = ch.kicker;
  chapterTitle.innerHTML = ch.titleLines.map((l) => `<span class="title-line"><span>${l}</span></span>`).join('');
  chapterBody.textContent = ch.body;

  gsap.fromTo(
    chapterTitle.querySelectorAll('.title-line > span'),
    { yPercent: 95, opacity: 0 },
    { yPercent: 0, opacity: 1, duration: 0.45, stagger: 0.05, ease: 'power3.out' }
  );

  stepNodes.forEach((btn, i) => {
    const active = i === chIdx;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
}

stepNodes.forEach((btn) => {
  btn.addEventListener('click', () => {
    const chIdx = Number(btn.dataset.chapter);
    const top = storySection.offsetTop;
    const maxScroll = Math.max(1, storySection.offsetHeight - window.innerHeight);
    const targetY = top + maxScroll * ((chIdx + 0.15) / 4);
    lenis.scrollTo(targetY, { duration: 0.85 });
    audio.playTick(1.0 + chIdx * 0.08);
  });
});

function renderHotspots(data) {
  if (!data) {
    storyLeaders.innerHTML = '';
    storyHotspots.innerHTML = '';
    return;
  }
  const lines = [];
  const html = [];
  data.points.forEach((pt) => {
    const elbowX = pt.align === 'left' ? pt.lx + 96 : pt.lx - 96;
    lines.push(
      `<polyline points="${pt.x.toFixed(1)},${pt.y.toFixed(1)} ${elbowX.toFixed(1)},${pt.ly.toFixed(1)} ${pt.lx.toFixed(1)},${pt.ly.toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.62)" stroke-width="1.25" />`
    );
    html.push(`<span class="hotspot-dot" style="left:${pt.x.toFixed(1)}px;top:${pt.y.toFixed(1)}px"></span>`);
    html.push(
      `<div class="hotspot-card" style="left:${pt.lx.toFixed(1)}px;top:${pt.ly.toFixed(1)}px"><strong>${pt.title}</strong><span>${pt.sub}</span></div>`
    );
  });
  storyLeaders.innerHTML = lines.join('');
  storyHotspots.innerHTML = html.join('');
}

// -------------------- SCROLL CHOREOGRAPHY --------------------
function setupScrollTriggers() {
  // Unified scroll state reader driving the single WebGL canvas
  ScrollTrigger.create({
    trigger: heroSection,
    start: 'top top',
    end: 'bottom top',
    onEnter: () => experience.setScrollState({ mode: 'hero', canvasOpacity: 1 }),
    onEnterBack: () => experience.setScrollState({ mode: 'hero', canvasOpacity: 1 }),
  });

  ScrollTrigger.create({
    trigger: storySection,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self) {
      const p = self.progress;
      experience.setScrollState({
        mode: 'story',
        storyProgress: p,
        canvasOpacity: 1,
      });
      chapterFill.style.width = `${Math.max(12, p * 100).toFixed(1)}%`;
      const ch = Math.min(3, Math.floor(p * 4));
      if (ch !== currentChapter) {
        currentChapter = ch;
        updateChapterUI(ch);
      }
    },
    onLeaveBack() {
      storyLeaders.innerHTML = '';
      storyHotspots.innerHTML = '';
      experience.setScrollState({ mode: 'hero', canvasOpacity: 1 });
    },
  });

  ScrollTrigger.create({
    trigger: stormSection,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate(self) {
      const p = self.progress;
      const fade = p < 0.72 ? 1 : Math.max(0, 1 - (p - 0.72) / 0.28);
      experience.setScrollState({
        mode: 'storm',
        stormProgress: p,
        canvasOpacity: fade,
      });
      stormWord.style.transform = `translateX(${((0.5 - p) * 260).toFixed(1)}px) scale(${(1 + p * 0.14).toFixed(3)})`;
    },
    onLeave() {
      experience.setScrollState({ mode: 'hidden', canvasOpacity: 0 });
    },
    onEnterBack() {
      experience.setScrollState({ mode: 'storm', canvasOpacity: 1 });
    },
  });

  // Track nav pill highlight across sections
  const sectionIds = ['flavors', 'inside', 'shop', 'range', 'qa', 'join'];
  sectionIds.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    ScrollTrigger.create({
      trigger: el,
      start: 'top 42%',
      end: 'bottom 42%',
      onEnter: () => moveNavIndicator(id),
      onEnterBack: () => moveNavIndicator(id),
    });
  });

  // Subtle wall card entrance (starts from legible subtle lift, never stuck hidden)
  gsap.fromTo(
    '.wall-card',
    { y: 18, opacity: 0.92 },
    {
      y: 0,
      opacity: 1,
      duration: 0.5,
      stagger: 0.04,
      ease: 'power3.out',
      clearProps: 'transform',
      scrollTrigger: {
        trigger: '.wall-grid',
        start: 'top 86%',
        once: true,
      },
    }
  );
}

// Smooth nav link jumps
navLinks.forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    const target = link.getAttribute('href');
    if (experience.isInspecting) closeInspect();
    scrollToTarget(target);
    audio.playTick(1.0);
  });
});

document.querySelectorAll('.footer-links a, .brand-lockup').forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    scrollToTarget(link.getAttribute('href'));
  });
});

// -------------------- AUDIO TOGGLE --------------------
audioToggle.addEventListener('click', () => {
  const on = audio.toggle();
  audioToggle.setAttribute('aria-pressed', String(on));
  audioLabel.textContent = on ? 'ON' : 'OFF';
});

// -------------------- BASKET DRAWER --------------------
function updateBasketUI() {
  const count = basket.length;

  if (count === 0) {
    basketItemsEl.innerHTML = `<p class="basket-empty">Your concept basket is empty.<br/>Pick any 3 flavors in Build-a-Box to save $${BUNDLE_SAVINGS.toFixed(2)} per pack.</p>`;
    basketSavingsRow.hidden = true;
    basketTotalEl.textContent = '$0.00';
    basketCheckoutBtn.disabled = true;
    return;
  }

  basketItemsEl.innerHTML = basket
    .map((bundle, bi) => {
      const names = bundle.map((id) => FLAVORS.find((f) => f.id === id)?.name || id).join(', ');
      const thumbs = bundle
        .map((id) => `<img src="${cutouts[id] || ''}" alt="" />`)
        .join('');
      return `
        <div class="basket-row">
          <div class="basket-thumbs">${thumbs}</div>
          <div class="basket-row-info">
            <strong>Custom 3-Pack #${bi + 1}</strong>
            <small>${names}</small>
          </div>
          <div class="basket-row-right">
            <span class="basket-row-price">$${BUNDLE_PRICE.toFixed(2)}</span>
            <button type="button" class="basket-remove" data-remove="${bi}">Remove</button>
          </div>
        </div>
      `;
    })
    .join('');

  basketItemsEl.querySelectorAll('[data-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      basket.splice(Number(btn.dataset.remove), 1);
      audio.playTick(0.75);
      updateBasketUI();
    });
  });

  const savings = count * BUNDLE_SAVINGS;
  const total = count * BUNDLE_PRICE;
  basketSavingsRow.hidden = false;
  basketSavingsEl.textContent = `-$${savings.toFixed(2)}`;
  basketTotalEl.textContent = `$${total.toFixed(2)}`;
  basketCheckoutBtn.disabled = false;
  basketNote.textContent = 'Concept store only — nothing is charged.';
}

function openBasket() {
  basketBackdrop.hidden = false;
  basketDrawer.hidden = false;
  document.body.classList.add('is-locked');
  lenis.stop();
}

function closeBasket() {
  basketBackdrop.hidden = true;
  basketDrawer.hidden = true;
  document.body.classList.remove('is-locked');
  lenis.start();
}

basketClose.addEventListener('click', closeBasket);
basketBackdrop.addEventListener('click', closeBasket);

basketCheckoutBtn.addEventListener('click', () => {
  if (!basket.length) return;
  audio.playSuccess();
  basket.length = 0;
  updateBasketUI();
  basketNote.textContent = 'Order simulated! Thanks for testing Crunch Lab.';
  showToast('Concept order confirmed — crisp crunch incoming!');
});

// -------------------- FIRST DIBS MODAL & JOIN FORM --------------------
function openDibs() {
  dibsBackdrop.hidden = false;
  document.body.classList.add('is-locked');
  lenis.stop();
  dibsFeedback.textContent = '';
  setTimeout(() => dibsEmail.focus(), 60);
  audio.playPop(1.05);
}

function closeDibs() {
  dibsBackdrop.hidden = true;
  document.body.classList.remove('is-locked');
  lenis.start();
}

dibsOpenBtn.addEventListener('click', openDibs);
dibsClose.addEventListener('click', closeDibs);
dibsBackdrop.addEventListener('click', (e) => {
  if (e.target === dibsBackdrop) closeDibs();
});

function handleEmailSubmit(input, feedback, successMsg) {
  const val = input.value.trim();
  if (!val || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
    feedback.style.color = '#d9382e';
    feedback.textContent = 'Enter a valid email address first.';
    audio.playTick(0.65);
    return;
  }
  feedback.style.color = '#1a9a43';
  feedback.textContent = successMsg;
  input.value = '';
  audio.playSuccess();
  showToast('You are on the First Dibs drop list!');
}

dibsForm.addEventListener('submit', (e) => {
  e.preventDefault();
  handleEmailSubmit(dibsEmail, dibsFeedback, 'Reserved! Watch your inbox for small-batch drops.');
});

joinForm.addEventListener('submit', (e) => {
  e.preventDefault();
  handleEmailSubmit(joinEmail, joinFeedback, 'Locked in — we will ping you when the next batch lands.');
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!basketDrawer.hidden) closeBasket();
    else if (!dibsBackdrop.hidden) closeDibs();
    else if (experience.isInspecting) closeInspect();
  } else if (e.key === 'ArrowRight' && window.scrollY < window.innerHeight * 0.6 && !experience.isInspecting) {
    selectFlavor(activeFlavorIdx + 1, true);
  } else if (e.key === 'ArrowLeft' && window.scrollY < window.innerHeight * 0.6 && !experience.isInspecting) {
    selectFlavor(activeFlavorIdx - 1, true);
  }
});

// Resize listener (ignores minor mobile URL-bar height shifts)
let lastWidth = window.innerWidth;
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  experience.resize();
  if (Math.abs(w - lastWidth) > 2) {
    lastWidth = w;
    ScrollTrigger.refresh();
  }
  const activeNav = navLinks.find((a) => a.classList.contains('is-active'));
  if (activeNav) moveNavIndicator(activeNav.dataset.section);
});

// -------------------- BOOT SEQUENCE --------------------
async function boot() {
  applyFlavorTheme(activeFlavorIdx, false);
  updateChapterUI(0);
  updateBasketUI();
  moveNavIndicator('flavors');

  // Ensure webfonts settle cleanly before drawing 2D->3D pack canvases
  await document.fonts?.ready?.catch(() => {});

  // Load 3D packs, capture transparent cutouts, start WebGL render loop
  await experience.loadAssets((pct, msg) => preloader.setProgress(pct, msg));

  // Burst reveal & unlock smooth scrolling
  await preloader.finish();
  lenis.start();
  setupScrollTriggers();

  // Crisp hero intro timeline
  gsap.fromTo(
    heroTitle.querySelectorAll('.title-line > span'),
    { yPercent: 110, opacity: 0 },
    { yPercent: 0, opacity: 1, duration: 0.72, stagger: 0.08, ease: 'power3.out' }
  );
  restartAutoplayTimer();
}

boot();
