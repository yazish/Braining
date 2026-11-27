/**
 * Port (Dependency Inversion):
 * Abstracts puzzle storage so JsonPuzzleRepository can be swapped for
 * FirestorePuzzleRepository without changing GameEngine or AppController.
 */
export class PuzzleRepository {
  /** @returns {Promise<import('../domain/types.js').CatalogEntry[]>} */
  async listCatalog() {
    throw new Error('PuzzleRepository.listCatalog() must be implemented.');
  }

  /**
   * @param {string} _puzzleId
   * @returns {Promise<import('../domain/types.js').LateralPuzzle>}
   */
  async getPuzzle(_puzzleId) {
    throw new Error('PuzzleRepository.getPuzzle() must be implemented.');
  }
}
