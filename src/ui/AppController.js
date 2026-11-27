import { DIFFICULTY_LABELS } from '../domain/types.js';

/**
 * Thin DOM Controller (Single Responsibility):
 * Connects UI elements to GameEngine and renders engine events.
 */
export class AppController {
  /**
   * @param {Object} deps
   * @param {import('../engine/GameEngine.js').GameEngine} deps.engine
   */
  constructor({ engine }) {
    this.engine = engine;
    this.activeFilter = 'all';
    this.catalog = [];
    this.activePuzzleId = null;
    this.solvedIds = new Set();
    this.cluesRemaining = 0;
    this.caseClosed = true;
    this.pendingKind = null;

    this.el = {
      totalScore: document.getElementById('total-score'),
      inferenceBadge: document.getElementById('inference-badge'),
      judgeStatus: document.getElementById('judge-status'),
      filterBtns: document.querySelectorAll('[data-filter]'),
      catalogList: document.getElementById('catalog-list'),
      caseDifficulty: document.getElementById('case-difficulty'),
      casePotential: document.getElementById('case-potential'),
      clueBtn: document.getElementById('clue-btn'),
      starterChips: document.getElementById('starter-chips'),
      questionForm: document.getElementById('question-form'),
      questionInput: document.getElementById('question-input'),
      askBtn: document.getElementById('ask-btn'),
      qaLog: document.getElementById('qa-log'),
      solutionForm: document.getElementById('solution-form'),
      solutionInput: document.getElementById('solution-input'),
      submitTheoryBtn: document.getElementById('submit-theory-btn'),
      solutionFeedback: document.getElementById('solution-feedback'),
      revealBtn: document.getElementById('reveal-btn'),
    };
  }

  init() {
    this.#bindEvents();
    this.#updateControls();
  }

  showLoadError(message) {
    this.el.judgeStatus.textContent = message;
  }

  handleEngineEvent(event) {
    switch (event.type) {
      case 'CATALOG_LOADED':
        this.catalog = event.catalog;
        this.solvedIds = event.solvedIds;
        this.#renderCatalog();
        break;

      case 'CASE_LOADED': {
        const { puzzle, potentialPoints, cluesRemaining, alreadySolved, questions, revealed, theory } = event;
        this.activePuzzleId = puzzle.id;
        this.cluesRemaining = cluesRemaining;
        this.caseClosed = alreadySolved || revealed;
        this.pendingKind = null;
        this.#renderCatalog();

        this.el.caseDifficulty.textContent =
          `${DIFFICULTY_LABELS[puzzle.difficulty]} · ${puzzle.points} pts`;
        this.el.casePotential.textContent = `Worth ${potentialPoints} pts`;

        this.#renderStarterChips(puzzle.starterQuestions || []);
        this.el.qaLog.innerHTML = '';
        for (const entry of questions) this.#renderAnswer(entry);
        this.el.questionInput.value = '';
        this.el.solutionInput.value = '';
        this.el.solutionFeedback.classList.add('hidden');
        this.el.judgeStatus.textContent = '';
        if (revealed) this.#renderReveal(puzzle.hiddenSolution);
        else if (theory) this.#renderTheory(theory);
        this.#updateControls();
        break;
      }

      case 'QUESTION_ANSWERED': {
        this.#updateInferenceBadge(event.result.source);
        this.#renderAnswer(event);
        if (this.el.questionInput.value.trim() === event.question) this.el.questionInput.value = '';
        break;
      }

      case 'CLUE_UNLOCKED':
        this.el.casePotential.textContent = `Worth ${event.potentialPoints} pts`;
        this.cluesRemaining = event.cluesRemaining;
        this.#updateControls();
        break;

      case 'THEORY_JUDGED': {
        this.#updateInferenceBadge(event.result.source);
        this.solvedIds = event.solvedIds;
        this.el.totalScore.textContent = `${event.totalScore} pts`;

        this.#renderTheory(event);
        if (event.result.isSolved) {
          this.caseClosed = true;
          this.#renderCatalog();
        }
        break;
      }

      case 'SOLUTION_REVEALED':
        this.caseClosed = true;
        this.#renderReveal(event.solution);
        this.#updateControls();
        break;

      case 'JUDGMENT_STATUS':
        this.pendingKind = event.kind;
        if (event.kind === 'question') this.el.judgeStatus.textContent = 'Checking your question…';
        else if (event.kind === 'theory') this.el.judgeStatus.textContent = 'Checking your theory…';
        else if (this.el.judgeStatus.textContent.startsWith('Checking your')) this.el.judgeStatus.textContent = '';
        this.#updateControls();
        break;

      case 'JUDGMENT_FAILED':
        this.el.judgeStatus.textContent = 'The judge could not respond. Try again.';
        break;
    }
  }

  #bindEvents() {
    this.el.filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.el.filterBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.activeFilter = btn.dataset.filter;
        this.#renderCatalog();
      });
    });

    this.el.clueBtn.addEventListener('click', () => this.engine.unlockClue());
    this.el.revealBtn.addEventListener('click', () => this.engine.revealSolution());

    this.el.questionForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.engine.askQuestion(this.el.questionInput.value);
    });

    this.el.solutionForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.engine.submitTheory(this.el.solutionInput.value);
    });
  }

  #renderCatalog() {
    this.el.catalogList.innerHTML = '';
    const items = this.catalog.filter(
      (item) => this.activeFilter === 'all' || item.difficulty === this.activeFilter
    );

    for (const item of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'catalog-item';
      if (item.id === this.activePuzzleId) btn.classList.add('active');
      if (this.solvedIds.has(item.id)) btn.classList.add('solved');

      const check = this.solvedIds.has(item.id) ? '✓ ' : '';
      btn.innerHTML = `<span>${check}${this.#escape(item.title)}</span><span class="pts-tag">${item.points} pt</span>`;
      btn.addEventListener('click', () => {
        this.engine.selectPuzzle(item.id).catch(() => this.showLoadError('That case could not load. Try again.'));
      });
      this.el.catalogList.appendChild(btn);
    }
  }

  #renderStarterChips(questions) {
    this.el.starterChips.innerHTML = '';
    for (const q of questions) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'starter-chip';
      chip.textContent = q;
      chip.addEventListener('click', () => this.engine.askQuestion(q));
      this.el.starterChips.appendChild(chip);
    }
  }

  #renderAnswer({ question, result }) {
    const row = document.createElement('div');
    row.className = 'qa-row';
    const verdictClass = `verdict-${result.verdict.toLowerCase()}`;
    row.innerHTML = `
      <span>${this.#escape(question)}</span>
      <span class="verdict-pill ${verdictClass}">${result.verdict}</span>
    `;
    this.el.qaLog.prepend(row);
  }

  #renderTheory({ result, earnedPoints }) {
    this.el.solutionFeedback.classList.remove('hidden', 'solved', 'retry');
    this.el.solutionFeedback.classList.add(result.isSolved ? 'solved' : 'retry');
    const points = earnedPoints > 0 ? ` (+${earnedPoints} pts)` : '';
    this.el.solutionFeedback.textContent = `${result.feedback}${points}`;
    if (result.isSolved) this.el.casePotential.textContent = 'Solved ✓';
  }

  #renderReveal(solution) {
    this.el.casePotential.textContent = 'Revealed · 0 pts';
    this.el.solutionFeedback.classList.remove('hidden', 'solved');
    this.el.solutionFeedback.classList.add('retry');
    this.el.solutionFeedback.textContent = `Official Answer (0 pts): ${solution}`;
  }

  #updateControls() {
    const disabled = this.caseClosed || Boolean(this.pendingKind);
    this.el.askBtn.disabled = disabled;
    this.el.submitTheoryBtn.disabled = disabled;
    this.el.revealBtn.disabled = disabled;
    this.el.questionInput.readOnly = this.caseClosed;
    this.el.solutionInput.readOnly = this.caseClosed;
    for (const chip of this.el.starterChips.children) chip.disabled = disabled;

    this.el.clueBtn.disabled = disabled || this.cluesRemaining === 0;
    this.el.clueBtn.textContent = this.cluesRemaining === 0
      ? '💡 No Clues Left'
      : `💡 Buy Clue (-1 pt · ${this.cluesRemaining} left)`;
  }

  #updateInferenceBadge(source) {
    this.el.inferenceBadge.textContent = source;
    this.el.inferenceBadge.classList.toggle('badge-cloud', source === 'IN_CLOUD');
    this.el.inferenceBadge.classList.toggle('badge-local', source === 'ON_DEVICE');
  }

  #escape(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
}
