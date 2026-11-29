const STATUS_MESSAGES = {
  question: 'Checking your question…',
  theory: 'Checking your theory…',
  'catalog-load': 'The puzzles could not be loaded. Reload to try again.',
  'case-load': 'This puzzle could not be loaded. Try again.',
  'clue-load': 'The clue could not be loaded. Try again.',
  'app-check': 'This browser could not be verified. Reload to try again.',
  judgment: 'The judge could not respond. Try again.',
};

export class GameView {
  #previous = null;

  constructor(document) {
    this.document = document;
    this.window = document.defaultView;
  }

  bindActions(actions) {
    this.actions = actions;
    this.window.addEventListener('hashchange', () => this.#showScreen());
    this.#showScreen(false);
    this.#element('previous-case').addEventListener('click', () => actions.moveCase(-1));
    this.#element('next-case').addEventListener('click', () => actions.moveCase(1));
    this.#bindForm('question-form', 'question-input', actions.askQuestion);
    this.#bindForm('theory-form', 'theory-input', actions.submitTheory);
    this.#element('request-clue').addEventListener('click', () => this.#showClue());
    this.#element('next-clue').addEventListener('click', () => this.#showClue());
  }

  openPuzzles() {
    this.window.location.hash = 'puzzles';
  }

  #showScreen(focus = true) {
    const hash = this.window.location.hash;
    const screen = hash === '#puzzles' ? 'puzzles' : hash === '#history' ? 'history' : 'home';
    for (const id of ['home', 'puzzles', 'history']) this.#element(id).hidden = id !== screen;
    if (focus) this.#element(screen).querySelector(screen === 'home' ? '.start' : 'h1').focus();
  }

  #bindForm(formId, inputId, submit) {
    this.#element(formId).addEventListener('submit', (event) => {
      event.preventDefault();
      submit(this.#element(inputId).value);
    });
  }

  async #showClue() {
    const dialog = this.#element('clue-dialog');
    const request = this.#element('request-clue');
    const next = this.#element('next-clue');
    if (request.disabled) return;
    const focusWasOnNext = this.document.activeElement === next;
    request.disabled = next.disabled = true;
    try {
      const clue = await this.actions.getClue();
      if (!clue) return;
      this.#element('clue-text').textContent = clue.text;
      if (!clue.hasNext && focusWasOnNext) dialog.querySelector('form button').focus();
      next.hidden = !clue.hasNext;
      if (!dialog.open) dialog.showModal();
    } finally {
      request.disabled = next.disabled = false;
    }
  }

  /** @param {import('../domain/types.js').GameState} state */
  render(state) {
    const previous = this.#previous;
    const activeCase = state.activeCase;
    const previousCase = previous?.activeCase;
    const changed = activeCase?.id !== previousCase?.id;

    if (state.catalog.length !== previous?.catalog.length || state.solvedIds.length !== previous?.solvedIds.length) {
      this.#renderHistory(state.catalog, state.solvedIds);
    }
    if (changed) this.#renderCase(activeCase, state.catalog);
    if (activeCase) {
      this.#renderQuestions(activeCase.questions, changed ? 0 : previousCase.questions.length);
      const theoryFinished = previous?.pendingKind === 'theory' && !state.pendingKind && !state.error;
      if (changed || theoryFinished || activeCase.solved !== previousCase.solved) this.#renderTheory(activeCase);
    }

    const disabled = !activeCase || activeCase.solved || Boolean(state.pendingKind);
    this.#element('ask').disabled = disabled;
    this.#element('submit-theory').disabled = disabled;
    this.#element('request-clue').hidden = !activeCase?.hasClue;
    this.#element('status').textContent = STATUS_MESSAGES[state.pendingKind ?? state.error] ?? '';
    const badge = this.#element('inference-badge');
    badge.hidden = !state.inferenceSource;
    badge.textContent = state.inferenceSource ?? '';
    this.#previous = state;
  }

  #renderCase(activeCase, catalog) {
    const index = catalog.findIndex(({ id }) => id === activeCase.id);
    this.#element('case-title').textContent = activeCase.title;
    this.#element('case-scenario').textContent = activeCase.scenario;
    this.#element('case-position').textContent = `Puzzle ${index + 1} of ${catalog.length}`;
    this.#element('previous-case').disabled = index <= 0;
    this.#element('next-case').disabled = index >= catalog.length - 1;
    this.#element('question-input').value = '';
    this.#element('theory-input').value = '';
    this.#element('question-log').replaceChildren();
    this.#element('clue-dialog').close();
  }

  #renderQuestions(questions, previousCount) {
    const log = this.#element('question-log');
    log.hidden = questions.length === 0;
    for (const { question, verdict } of questions.slice(previousCount)) {
      const row = this.document.createElement('li');
      const label = this.document.createElement('span');
      label.textContent = question;
      const answer = this.document.createElement('strong');
      answer.className = 'verdict';
      answer.dataset.verdict = verdict.toLowerCase();
      answer.textContent = verdict;
      row.append(label, answer);
      log.prepend(row);
      const input = this.#element('question-input');
      if (input.value.trim() === question) input.value = '';
    }
  }

  #renderTheory(activeCase) {
    this.#element('investigation').hidden = activeCase.solved;
    const result = this.#element('theory-result');
    result.hidden = !activeCase.solved && !activeCase.theory;
    result.dataset.verdict = activeCase.solved ? 'yes' : 'no';
    result.textContent = activeCase.solved ? 'Yes, you cracked the case.' : 'No, that’s not correct.';
    this.#element('solution').hidden = activeCase.solution == null;
    this.#element('solution-text').textContent = activeCase.solution ?? '';
  }

  #renderHistory(catalog, solvedIds) {
    const titles = new Map(catalog.map(({ id, title }) => [id, title]));
    const entries = solvedIds.toReversed().filter((id) => titles.has(id));
    const list = this.#element('history-list');
    this.#element('history-empty').hidden = entries.length > 0;
    list.replaceChildren();
    for (const id of entries) {
      const row = this.document.createElement('li');
      const button = this.document.createElement('button');
      button.type = 'button';
      const label = this.document.createElement('span');
      label.textContent = titles.get(id);
      const arrow = this.document.createElement('span');
      arrow.textContent = '↗';
      arrow.setAttribute('aria-hidden', 'true');
      button.append(label, arrow);
      button.addEventListener('click', () => this.actions.openSolvedCase(id));
      row.append(button);
      list.append(row);
    }
  }

  #element(id) {
    return this.document.getElementById(id);
  }
}
