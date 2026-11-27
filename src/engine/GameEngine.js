/** Manages investigations and scoring without depending on the DOM. */
export class GameEngine {
  constructor({ repository, judge, board, onEvent }) {
    this.repository = repository;
    this.judge = judge;
    this.board = board;
    this.onEvent = onEvent;

    this.investigations = new Map();
    this.investigation = null;
    this.latestSelection = 0;
    this.pendingJudgment = null;
    this.totalScore = 0;
    this.solvedIds = new Set();
  }

  async init() {
    const catalog = await this.repository.listCatalog();
    this.onEvent({ type: 'CATALOG_LOADED', catalog, solvedIds: this.solvedIds });
    if (catalog.length > 0) await this.selectPuzzle(catalog[0].id);
  }

  async selectPuzzle(puzzleId) {
    const selection = ++this.latestSelection;
    if (this.investigation?.puzzle.id === puzzleId) return;

    let investigation = this.investigations.get(puzzleId);
    if (!investigation) {
      const puzzle = await this.repository.getPuzzle(puzzleId);
      if (selection !== this.latestSelection) return;
      investigation = { puzzle, cluesUsed: 0, questions: [], revealed: false, theory: null };
      this.investigations.set(puzzleId, investigation);
    }

    this.investigation = investigation;
    this.pendingJudgment = null;
    const { puzzle, cluesUsed, questions, revealed, theory } = investigation;
    this.board.renderCase(puzzle);
    for (const { result } of questions) this.#recordEvidence(result);
    for (const clue of puzzle.clues.slice(0, cluesUsed)) this.board.pinOfficialClue(clue);

    this.onEvent({
      type: 'CASE_LOADED',
      puzzle,
      potentialPoints: this.getPotentialPoints(),
      cluesRemaining: puzzle.clues.length - cluesUsed,
      alreadySolved: this.solvedIds.has(puzzle.id),
      questions,
      revealed,
      theory,
    });
  }

  getPotentialPoints() {
    if (!this.investigation || this.investigation.revealed) return 0;
    return Math.max(0, this.investigation.puzzle.points - this.investigation.cluesUsed);
  }

  async askQuestion(input) {
    const question = input.trim();
    if (!question) return;

    await this.#judgeTurn('question', async (investigation) => {
      const result = await this.judge.answerQuestion(investigation.puzzle, question);
      return () => {
        investigation.questions.push({ question, result });
        this.#recordEvidence(result);
        this.onEvent({ type: 'QUESTION_ANSWERED', question, result });
      };
    });
  }

  unlockClue() {
    const investigation = this.investigation;
    if (!this.#canPlay() || investigation.cluesUsed >= investigation.puzzle.clues.length) return;

    const clueText = investigation.puzzle.clues[investigation.cluesUsed];
    investigation.cluesUsed += 1;
    this.board.pinOfficialClue(clueText);
    this.onEvent({
      type: 'CLUE_UNLOCKED',
      potentialPoints: this.getPotentialPoints(),
      cluesRemaining: investigation.puzzle.clues.length - investigation.cluesUsed,
    });
  }

  async submitTheory(input) {
    const theory = input.trim();
    if (!theory) return;

    await this.#judgeTurn('theory', async (investigation) => {
      const result = await this.judge.judgeSolution(investigation.puzzle, theory);
      return () => {
        let earnedPoints = 0;
        if (result.isSolved) {
          earnedPoints = this.getPotentialPoints();
          this.totalScore += earnedPoints;
          this.solvedIds.add(investigation.puzzle.id);
        }
        investigation.theory = { result, earnedPoints };
        this.onEvent({
          type: 'THEORY_JUDGED',
          result,
          earnedPoints,
          totalScore: this.totalScore,
          solvedIds: this.solvedIds,
        });
      };
    });
  }

  revealSolution() {
    if (!this.#canPlay()) return;
    this.investigation.revealed = true;
    this.onEvent({ type: 'SOLUTION_REVEALED', solution: this.investigation.puzzle.hiddenSolution });
  }

  #canPlay() {
    return this.investigation && !this.pendingJudgment && !this.investigation.revealed
      && !this.solvedIds.has(this.investigation.puzzle.id);
  }

  async #judgeTurn(kind, evaluate) {
    if (!this.#canPlay()) return;

    const request = {};
    this.pendingJudgment = request;
    this.onEvent({ type: 'JUDGMENT_STATUS', kind });
    try {
      const applyResult = await evaluate(this.investigation);
      if (this.pendingJudgment === request) applyResult();
    } catch {
      if (this.pendingJudgment === request) this.onEvent({ type: 'JUDGMENT_FAILED' });
    } finally {
      if (this.pendingJudgment === request) {
        this.pendingJudgment = null;
        this.onEvent({ type: 'JUDGMENT_STATUS', kind: null });
      }
    }
  }

  #recordEvidence({ verdict, pinFact }) {
    if (!pinFact) return;
    if (verdict === 'YES') this.board.pinConfirmedFact(pinFact);
    if (verdict === 'NO') this.board.addRuledOut(pinFact);
  }
}
