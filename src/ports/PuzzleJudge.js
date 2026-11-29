/**
 * Port (Dependency Inversion):
 * Evaluates freeform Yes/No/Irrelevant questions and final puzzle explanations.
 * Swappable between LocalHybridJudge (offline) and FirebaseHybridJudge (#BuildHybridAI).
 */
export class PuzzleJudge {
  /**
   * @param {import('../domain/types.js').LateralPuzzle} _puzzle
   * @param {string} _question
   * @param {string | null} [_revealedClue]
   * @returns {Promise<import('../domain/types.js').QuestionVerdict>}
   */
  async answerQuestion(_puzzle, _question, _revealedClue) {
    throw new Error('PuzzleJudge.answerQuestion() must be implemented.');
  }

  /**
   * @param {import('../domain/types.js').LateralPuzzle} _puzzle
   * @param {string} _theory
   * @returns {Promise<import('../domain/types.js').SolutionVerdict>}
   */
  async judgeSolution(_puzzle, _theory) {
    throw new Error('PuzzleJudge.judgeSolution() must be implemented.');
  }
}
