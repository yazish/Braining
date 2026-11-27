import { ClueBoardRenderer } from '../ports/ClueBoardRenderer.js';

const CASE_ICONS = {
  rain: `<svg viewBox="0 0 36 36" width="28" height="28"><path d="M10 19a6 6 0 0 1 11.4-2.5A4.5 4.5 0 1 1 25 24H11a5 5 0 0 1-1-9.9" fill="#93c5fd" stroke="#1e3a8a" stroke-width="2"/><path d="M13 27l-1.5 4M19 27l-1.5 4M25 27l-1.5 4" stroke="#2563eb" stroke-width="2" stroke-linecap="round"/></svg>`,
  box: `<svg viewBox="0 0 36 36" width="28" height="28"><rect x="6" y="10" width="24" height="19" rx="3" fill="#fde68a" stroke="#92400e" stroke-width="2"/><path d="M6 15h24M18 10v19" stroke="#92400e" stroke-width="2"/></svg>`,
  clock: `<svg viewBox="0 0 36 36" width="28" height="28"><circle cx="18" cy="19" r="11" fill="#e0e7ff" stroke="#3730a3" stroke-width="2"/><path d="M18 13v6l4 2M10 8l3 2M26 8l-3 2" stroke="#3730a3" stroke-width="2" stroke-linecap="round"/></svg>`,
  camera: `<svg viewBox="0 0 36 36" width="28" height="28"><rect x="5" y="11" width="26" height="18" rx="4" fill="#e2e8f0" stroke="#1e293b" stroke-width="2"/><circle cx="18" cy="20" r="5" fill="#1e293b"/><path d="M12 11l2-3h8l2 3" fill="#cbd5e1" stroke="#1e293b" stroke-width="2"/></svg>`,
  plane: `<svg viewBox="0 0 36 36" width="28" height="28"><path d="M5 19l26-8-9 10 2 9-5-6-6 3 2-6-10-2z" fill="#bae6fd" stroke="#0369a1" stroke-width="2" stroke-linejoin="round"/></svg>`,
  bottle: `<svg viewBox="0 0 36 36" width="28" height="28"><path d="M15 6h6v5l5 7v11a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V18l5-7V6z" fill="#dcfce7" stroke="#166534" stroke-width="2"/><rect x="15" y="4" width="6" height="4" rx="1" fill="#d97706"/></svg>`,
};

/**
 * Concrete visual Detective Clue Board renderer.
 * Automatically pins confirmed YES facts and unlocked clues as cards,
 * and collects NO verdicts in a compact Ruled-Out tray.
 */
export class CorkboardRenderer extends ClueBoardRenderer {
  constructor() {
    super();
    this.el = {
      icon: document.getElementById('case-icon'),
      title: document.getElementById('case-title'),
      scenario: document.getElementById('case-scenario'),
      grid: document.getElementById('clue-board-grid'),
      count: document.getElementById('board-count'),
      ruledOutTray: document.getElementById('ruled-out-tray'),
      ruledOutChips: document.getElementById('ruled-out-chips'),
    };
    this.pinnedSet = new Set();
    this.ruledOutSet = new Set();
  }

  renderCase(puzzle) {
    this.pinnedSet.clear();
    this.ruledOutSet.clear();

    this.el.icon.innerHTML = CASE_ICONS[puzzle.icon] || CASE_ICONS.box;
    this.el.title.textContent = puzzle.title;
    this.el.scenario.textContent = puzzle.scenario;

    this.el.grid.innerHTML = `
      <div class="empty-board-hint">
        Ask a <strong>Yes/No question</strong> on the right to start pinning confirmed facts here.
      </div>
    `;
    this.el.ruledOutChips.innerHTML = '';
    this.el.ruledOutTray.classList.add('hidden');
    this.#updateCount();
  }

  pinConfirmedFact(text) {
    if (!text || this.pinnedSet.has(text)) return;
    this.#clearEmptyHint();
    this.pinnedSet.add(text);

    const card = document.createElement('div');
    card.className = 'sticky-note sticky-yes';
    card.innerHTML = `<span class="sticky-tag">✓ Confirmed (Yes)</span><div>${this.#escape(text)}</div>`;
    this.el.grid.appendChild(card);
    this.#updateCount();
  }

  pinOfficialClue(clueText) {
    if (!clueText || this.pinnedSet.has(clueText)) return;
    this.#clearEmptyHint();
    this.pinnedSet.add(clueText);

    const card = document.createElement('div');
    card.className = 'sticky-note sticky-clue';
    card.innerHTML = `<span class="sticky-tag">💡 Official Clue</span><div>${this.#escape(clueText)}</div>`;
    this.el.grid.appendChild(card);
    this.#updateCount();
  }

  addRuledOut(ruledOutText) {
    if (!ruledOutText || this.ruledOutSet.has(ruledOutText)) return;
    this.ruledOutSet.add(ruledOutText);
    this.el.ruledOutTray.classList.remove('hidden');

    const chip = document.createElement('span');
    chip.className = 'no-chip';
    chip.textContent = ruledOutText;
    this.el.ruledOutChips.appendChild(chip);
  }

  #clearEmptyHint() {
    const hint = this.el.grid.querySelector('.empty-board-hint');
    if (hint) hint.remove();
  }

  #updateCount() {
    const n = this.pinnedSet.size;
    this.el.count.textContent = `${n} pinned ${n === 1 ? 'note' : 'notes'}`;
  }

  #escape(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
}
