const STORAGE_KEY = 'lateral-braining:solved:v1';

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

  save(puzzleId) {
    try {
      const ids = new Set(this.load());
      ids.add(puzzleId);
      this.window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
    } catch {
      // The model still keeps the solve for the current session.
    }
  }
}
