import { PuzzleRepository } from '../ports/PuzzleRepository.js';

/**
 * Concrete repository backed by static JSON files with in-memory caching.
 * Scales seamlessly: adding new puzzles to data/catalog.json & data/puzzles.json
 * (or swapping this adapter for Firestore) requires zero code changes.
 */
export class JsonPuzzleRepository extends PuzzleRepository {
  /**
   * @param {string} catalogUrl
   * @param {string} puzzlesUrl
   */
  constructor(catalogUrl = './data/catalog.json', puzzlesUrl = './data/puzzles.json') {
    super();
    this.catalogUrl = catalogUrl;
    this.puzzlesUrl = puzzlesUrl;
    /** @type {import('../domain/types.js').CatalogEntry[] | null} */
    this.catalogCache = null;
    /** @type {Record<string, import('../domain/types.js').LateralPuzzle> | null} */
    this.puzzleStoreCache = null;
  }

  async listCatalog() {
    if (!this.catalogCache) {
      const res = await fetch(this.catalogUrl);
      if (!res.ok) throw new Error(`Failed to load catalog (${res.status})`);
      const entries = await res.json();
      this.catalogCache = entries.filter((item) => item.status === 'published');
    }
    return this.catalogCache;
  }

  async getPuzzle(puzzleId) {
    if (!this.puzzleStoreCache) {
      const res = await fetch(this.puzzlesUrl);
      if (!res.ok) throw new Error(`Failed to load puzzles (${res.status})`);
      const payload = await res.json();
      this.puzzleStoreCache = payload.puzzles || {};
    }
    const puzzle = this.puzzleStoreCache[puzzleId];
    if (!puzzle) {
      throw new Error(`Puzzle not found: ${puzzleId}`);
    }
    return puzzle;
  }
}
