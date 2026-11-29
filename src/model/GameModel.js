/** Owns investigations and solved status independently of the UI. */
export class GameModel {
  #catalog = [];
  #investigations = new Map();
  #solvedIds = new Set();
  #activeCase = null;
  #selection = 0;
  #pending = null;
  #inferenceSource = null;
  #error = null;
  #listeners = new Set();

  constructor({ repository, judge, solvedHistory, random = Math.random }) {
    this.repository = repository;
    this.judge = judge;
    this.solvedHistory = solvedHistory;
    this.random = random;
  }

  /** @returns {import('../domain/types.js').GameState} A detached snapshot. */
  getState() {
    const current = this.#activeCase;
    let activeCase = null;
    if (current) {
      const { id, title, scenario, clues, hasClue } = current.puzzle;
      const solved = this.#solvedIds.has(id);
      activeCase = {
        id, title, scenario, solved,
        questions: current.questions,
        theory: current.theory,
        hasClue: hasClue ?? Boolean(clues?.length),
        solution: solved ? current.solution : null,
      };
    }

    return structuredClone({
      catalog: this.#catalog,
      solvedIds: [...this.#solvedIds],
      activeCase,
      pendingKind: this.#pending?.kind ?? null,
      inferenceSource: this.#inferenceSource,
      error: this.#error,
    });
  }

  subscribe(listener) {
    this.#listeners.add(listener);
    listener(this.getState());
    return () => this.#listeners.delete(listener);
  }

  async init() {
    try {
      this.#catalog = [...await this.repository.listCatalog()];
    } catch {
      this.#error = 'catalog-load';
      this.#publish();
      return;
    }
    this.#solvedIds = new Set(this.solvedHistory?.load());
    const startingCase = this.#shuffleCatalog();
    this.#error = null;
    this.#publish();
    if (startingCase) await this.selectPuzzle(startingCase.id);
  }

  #shuffleCatalog() {
    const catalog = this.#catalog;
    for (let index = catalog.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(this.random() * (index + 1));
      [catalog[index], catalog[swapIndex]] = [catalog[swapIndex], catalog[index]];
    }

    const unsolved = catalog.filter(({ id }) => !this.#solvedIds.has(id));
    const [first, alternate] = unsolved.length ? unsolved : catalog;
    if (!alternate || first.id !== this.solvedHistory?.getLastOpenedCase?.()) return first;

    const firstIndex = catalog.indexOf(first);
    const alternateIndex = catalog.indexOf(alternate);
    [catalog[firstIndex], catalog[alternateIndex]] = [alternate, first];
    return alternate;
  }

  async selectPuzzle(puzzleId) {
    const selection = ++this.#selection;
    if (this.#activeCase?.puzzle.id === puzzleId) return;

    let investigation = this.#investigations.get(puzzleId);
    if (!investigation) {
      let puzzle;
      try {
        puzzle = await this.repository.getPuzzle(puzzleId);
      } catch {
        if (selection === this.#selection) {
          this.#error = 'case-load';
          this.#publish();
        }
        return;
      }
      if (selection !== this.#selection) return;
      const solution = this.#solvedIds.has(puzzleId)
        ? this.solvedHistory?.getSolution?.(puzzleId) ?? puzzle.hiddenSolution ?? null
        : null;
      investigation = { puzzle, clueIndex: 0, revealedClue: null, questions: [], theory: null, solution };
      this.#investigations.set(puzzleId, investigation);
    }

    this.#activeCase = investigation;
    this.solvedHistory?.rememberOpenedCase?.(puzzleId);
    this.#pending = null;
    this.#error = null;
    this.#publish();
  }

  async askQuestion(input) {
    const question = input.trim();
    if (!question) return;
    const evaluate = (puzzle, clue) => this.judge.answerQuestion(puzzle, question, clue);
    await this.#judgeTurn('question', evaluate, (investigation, result) => {
      investigation.questions.push({ question, verdict: result.verdict });
    });
  }

  nextClue() {
    const investigation = this.#activeCase;
    if (!investigation || this.#solvedIds.has(investigation.puzzle.id)) return null;
    if (investigation.puzzle.hasClue) return this.#loadClue(investigation);
    const { clues = [] } = investigation.puzzle;
    if (clues.length === 0) return null;

    const index = investigation.clueIndex;
    investigation.clueIndex = Math.min(index + 1, clues.length - 1);
    investigation.revealedClue = clues[index];
    return { text: investigation.revealedClue, hasNext: index < clues.length - 1 };
  }

  async #loadClue(investigation) {
    const puzzleId = investigation.puzzle.id;
    const selection = this.#selection;
    try {
      const clue = await this.repository.getClue(puzzleId);
      if (selection !== this.#selection || this.#solvedIds.has(puzzleId)) return null;
      investigation.revealedClue = clue.text;
      if (this.#error === 'clue-load') {
        this.#error = null;
        this.#publish();
      }
      return clue;
    } catch {
      if (selection === this.#selection && !this.#solvedIds.has(puzzleId)) {
        this.#error = 'clue-load';
        this.#publish();
      }
      return null;
    }
  }

  async submitTheory(input) {
    const theory = input.trim();
    if (!theory) return;
    await this.#judgeTurn('theory', (puzzle) => this.judge.judgeSolution(puzzle, theory), (investigation, result) => {
      investigation.theory = { isSolved: result.isSolved };
      if (result.isSolved) {
        const { id, hiddenSolution } = investigation.puzzle;
        investigation.solution = result.solution ?? hiddenSolution ?? null;
        this.#solvedIds.add(id);
        this.solvedHistory?.save(id, investigation.solution);
      }
    });
  }

  async #judgeTurn(kind, evaluate, apply) {
    const investigation = this.#activeCase;
    if (!investigation || this.#pending || this.#solvedIds.has(investigation.puzzle.id)) return;

    const request = { kind };
    this.#pending = request;
    this.#error = null;
    this.#publish();

    let result;
    try {
      result = await evaluate(investigation.puzzle, investigation.revealedClue);
    } catch (error) {
      if (this.#pending === request) {
        this.#error = error?.code === 'app-check' ? 'app-check' : 'judgment';
      }
    }

    if (this.#pending !== request) return;
    this.#pending = null;
    if (result) {
      this.#inferenceSource = result.source;
      apply(investigation, result);
    }
    this.#publish();
  }

  #publish() {
    for (const listener of this.#listeners) listener(this.getState());
  }
}
