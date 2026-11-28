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

  constructor({ repository, judge, solvedHistory }) {
    this.repository = repository;
    this.judge = judge;
    this.solvedHistory = solvedHistory;
  }

  /** @returns {import('../domain/types.js').GameState} A detached snapshot. */
  getState() {
    const current = this.#activeCase;
    let activeCase = null;
    if (current) {
      const { id, title, scenario, clues, hiddenSolution } = current.puzzle;
      const solved = this.#solvedIds.has(id);
      activeCase = {
        id, title, scenario, solved,
        questions: current.questions,
        theory: current.theory,
        hasClue: clues.length > 0,
        solution: solved ? hiddenSolution : null,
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
      this.#catalog = await this.repository.listCatalog();
    } catch {
      this.#error = 'catalog-load';
      this.#publish();
      return;
    }
    this.#solvedIds = new Set(this.solvedHistory?.load());
    this.#error = null;
    this.#publish();
    const firstCase = this.#catalog.find(({ id }) => !this.#solvedIds.has(id)) ?? this.#catalog[0];
    if (firstCase) await this.selectPuzzle(firstCase.id);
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
      investigation = { puzzle, clueIndex: 0, questions: [], theory: null };
      this.#investigations.set(puzzleId, investigation);
    }

    this.#activeCase = investigation;
    this.#pending = null;
    this.#error = null;
    this.#publish();
  }

  async askQuestion(input) {
    const question = input.trim();
    if (!question) return;
    await this.#judgeTurn('question', (puzzle) => this.judge.answerQuestion(puzzle, question), (investigation, result) => {
      investigation.questions.push({ question, verdict: result.verdict });
    });
  }

  nextClue() {
    const investigation = this.#activeCase;
    if (!investigation || this.#solvedIds.has(investigation.puzzle.id)) return null;
    const { clues } = investigation.puzzle;
    if (clues.length === 0) return null;

    const index = investigation.clueIndex;
    investigation.clueIndex = Math.min(index + 1, clues.length - 1);
    return { text: clues[index], hasNext: index < clues.length - 1 };
  }

  async submitTheory(input) {
    const theory = input.trim();
    if (!theory) return;
    await this.#judgeTurn('theory', (puzzle) => this.judge.judgeSolution(puzzle, theory), (investigation, result) => {
      investigation.theory = { isSolved: result.isSolved };
      if (result.isSolved) {
        const { id } = investigation.puzzle;
        this.#solvedIds.add(id);
        this.solvedHistory?.save(id);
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
      result = await evaluate(investigation.puzzle);
    } catch {
      if (this.#pending === request) this.#error = 'judgment';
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
