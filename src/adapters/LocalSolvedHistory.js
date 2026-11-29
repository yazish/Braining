const STORAGE_KEY = 'lateral-braining:solved:v1';
const SOLUTION_PREFIX = 'lateral-braining:solution:';
const LAST_OPENED_KEY = 'lateral-braining:last-opened';

export class LocalSolvedHistory {
  constructor(window) {
    this.window = window;
  }

  load() {
    try {
      const data = JSON.parse(this.window.localStorage.getItem(STORAGE_KEY));
      return Array.isArray(data) ? data.filter((id) => typeof id === 'string') : [];
    } catch {
      return [];
    }
  }

  getSolution(puzzleId) {
    try {
      return this.window.localStorage.getItem(SOLUTION_PREFIX + puzzleId);
    } catch {
      return null;
    }
  }

  getLastOpenedCase() {
    try {
      return this.window.localStorage.getItem(LAST_OPENED_KEY);
    } catch {
      return null;
    }
  }

  rememberOpenedCase(puzzleId) {
    try {
      this.window.localStorage.setItem(LAST_OPENED_KEY, puzzleId);
    } catch {
      // A fresh shuffle still works if browser storage is unavailable.
    }
  }

  save(puzzleId, solution) {
    try {
      if (typeof solution === 'string') this.window.localStorage.setItem(SOLUTION_PREFIX + puzzleId, solution);
      const ids = new Set(this.load());
      ids.add(puzzleId);
      this.window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
    } catch {
      // The model still keeps the solve for the current session.
    }
  }
}
