export function initPreloader() {
  const el = document.getElementById('preloader');
  const storm = document.getElementById('preloader-storm');
  const seasoning = document.getElementById('preloader-seasoning');
  const bar = document.getElementById('preloader-bar');
  const pct = document.getElementById('preloader-pct');
  const status = document.getElementById('preloader-status');

  // Populate ambient chip storm silhouettes
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 18; i++) {
    const chip = document.createElement('span');
    chip.className = 'preloader-mini-chip';
    const w = 26 + Math.random() * 42;
    chip.style.width = `${w}px`;
    chip.style.height = `${w * 0.68}px`;
    chip.style.left = `${Math.random() * 100}%`;
    chip.style.top = `${Math.random() * 100}%`;
    chip.style.setProperty('--dur', `${2.8 + Math.random() * 2.8}s`);
    chip.style.setProperty('--dx', `${(Math.random() - 0.5) * 90}px`);
    chip.style.setProperty('--dy', `${(Math.random() - 0.5) * 90}px`);
    chip.style.setProperty('--r0', `${Math.random() * 360}deg`);
    chip.style.setProperty('--r1', `${Math.random() * 360 + 60}deg`);
    frag.appendChild(chip);
  }
  storm.appendChild(frag);

  let current = 0;
  let speckCount = 0;

  function dropSeasoning(targetPct) {
    const desired = Math.floor(targetPct / 4);
    while (speckCount < desired && speckCount < 28) {
      speckCount += 1;
      const speck = document.createElement('span');
      speck.className = 'spice-speck';
      const colors = ['#E62817', '#FF6B1A', '#FFF4D4', '#C91818', '#FFD036'];
      speck.style.background = colors[speckCount % colors.length];
      speck.style.left = '50%';
      speck.style.top = '50%';
      speck.style.setProperty('--sx', `${(Math.random() - 0.5) * 60}px`);
      speck.style.setProperty('--ex', `${(Math.random() - 0.5) * 120}px`);
      speck.style.setProperty('--ey', `${(Math.random() - 0.5) * 62}px`);
      speck.style.setProperty('--sdur', `${0.45 + Math.random() * 0.35}s`);
      seasoning.appendChild(speck);
    }
  }

  return {
    setProgress(value, label) {
      current = Math.max(current, Math.min(100, value));
      bar.style.width = `${current}%`;
      pct.textContent = `${String(Math.round(current)).padStart(2, '0')}%`;
      if (label) status.textContent = label;
      dropSeasoning(current);
    },
    finish() {
      return new Promise((resolve) => {
        bar.style.width = '100%';
        pct.textContent = '100%';
        status.textContent = 'Freshly seasoned!';
        dropSeasoning(100);
        setTimeout(() => {
          el.classList.add('is-burst');
          setTimeout(() => {
            el.classList.add('is-done');
            resolve();
          }, 340);
        }, 260);
      });
    },
  };
}
