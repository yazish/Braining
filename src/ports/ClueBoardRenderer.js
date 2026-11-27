/**
 * Port (Dependency Inversion):
 * Abstracts the visual Detective Clue Board so DOM cards, SVG canvas,
 * or Rough.js corkboards can be swapped independently of GameEngine.
 */
export class ClueBoardRenderer {
  /** @param {import('../domain/types.js').LateralPuzzle} _puzzle */
  renderCase(_puzzle) {
    throw new Error('ClueBoardRenderer.renderCase() must be implemented.');
  }

  /** @param {string} _text */
  pinConfirmedFact(_text) {
    throw new Error('ClueBoardRenderer.pinConfirmedFact() must be implemented.');
  }

  /** @param {string} _clueText */
  pinOfficialClue(_clueText) {
    throw new Error('ClueBoardRenderer.pinOfficialClue() must be implemented.');
  }

  /** @param {string} _ruledOutText */
  addRuledOut(_ruledOutText) {
    throw new Error('ClueBoardRenderer.addRuledOut() must be implemented.');
  }
}
