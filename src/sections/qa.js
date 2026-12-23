import { QA_ITEMS } from '../data/flavors.js';
import { audio } from '../audio.js';

export function initQA() {
  const list = document.getElementById('qa-list');
  list.innerHTML = '';

  QA_ITEMS.forEach((item, idx) => {
    const wrap = document.createElement('div');
    wrap.className = idx === 0 ? 'qa-item is-open' : 'qa-item';
    const panelId = `qa-panel-${idx}`;
    wrap.innerHTML = `
      <button type="button" class="qa-trigger" aria-expanded="${idx === 0 ? 'true' : 'false'}" aria-controls="${panelId}">
        <span>${item.q}</span>
        <span class="qa-icon" aria-hidden="true">+</span>
      </button>
      <div class="qa-panel" id="${panelId}" role="region">
        <div class="qa-panel-inner">
          <p>${item.a}</p>
        </div>
      </div>
    `;
    const btn = wrap.querySelector('.qa-trigger');
    btn.addEventListener('click', () => {
      const willOpen = !wrap.classList.contains('is-open');
      list.querySelectorAll('.qa-item').forEach((el) => {
        el.classList.remove('is-open');
        el.querySelector('.qa-trigger').setAttribute('aria-expanded', 'false');
      });
      if (willOpen) {
        wrap.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
        audio.playTick(1.08);
      } else {
        audio.playTick(0.86);
      }
    });
    list.appendChild(wrap);
  });
}
