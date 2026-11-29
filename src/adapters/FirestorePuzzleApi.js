import { isLocalHost, loadFirebaseAppCheck } from './FirebaseAppCheck.js';

export class FirestorePuzzleApi {
  #base = './api/puzzles';

  listCatalog() {
    return this.#request(this.#base);
  }

  getPuzzle(id) {
    return this.#request(this.#caseUrl(id));
  }

  getClue(id) {
    return this.#request(`${this.#caseUrl(id)}/clue`);
  }

  answerQuestion(puzzle, question) {
    return this.#judge(puzzle.id, 'question', question);
  }

  judgeSolution(puzzle, theory) {
    return this.#judge(puzzle.id, 'theory', theory);
  }

  #caseUrl(id) {
    return `${this.#base}/${encodeURIComponent(id)}`;
  }

  async #judge(id, kind, text) {
    const headers = { 'Content-Type': 'application/json' };
    if (!isLocalHost()) {
      try {
        const appCheck = await loadFirebaseAppCheck();
        headers['X-Firebase-AppCheck'] = await appCheck.getToken();
      } catch {
        throw new PuzzleApiError('app-check');
      }
    }
    return this.#request(`${this.#caseUrl(id)}/${kind}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ text }),
    });
  }

  async #request(url, options) {
    const response = await fetch(url, { ...options, signal: AbortSignal.timeout(20_000) });
    if (response.status === 401) throw new PuzzleApiError('app-check');
    if (!response.ok || !response.headers.get('Content-Type')?.includes('application/json')) {
      throw new PuzzleApiError('puzzle-service');
    }
    return response.json();
  }
}

class PuzzleApiError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}
