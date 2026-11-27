import { PuzzleJudge } from '../ports/PuzzleJudge.js';

const NEGATION_WORDS = [
  'not',
  'no',
  'never',
  'without',
  'none',
  'didnt',
  'doesnt',
  'dont',
  'cant',
  'cannot',
  'wasnt',
  'werent',
  'isnt',
  'arent',
];

/**
 * Local zero-latency on-device judge for immediate offline playtesting.
 * Matches freeform questions against structured factRules (with negation handling)
 * and judges final theories.
 */
export class LocalHybridJudge extends PuzzleJudge {
  async answerQuestion(puzzle, question) {
    const q = this.#normalize(question);
    const hasNegation = this.#containsNegation(q);

    for (const rule of puzzle.factRules || []) {
      const matchedKw = rule.keywords.find((kw) => q.includes(this.#normalize(kw)));
      if (matchedKw) {
        const kwHasNegation = this.#containsNegation(this.#normalize(matchedKw));
        let verdict = rule.verdict;

        // Flip YES <-> NO when the player phrases a positive rule negatively
        // (e.g., "she did not have any hair" vs. "does she have hair?")
        if (hasNegation && !kwHasNegation && (verdict === 'YES' || verdict === 'NO')) {
          verdict = verdict === 'YES' ? 'NO' : 'YES';
        }

        return {
          verdict,
          pinFact: rule.pinFact,
          source: 'LOCAL_RULES',
        };
      }
    }

    return {
      verdict: 'IRRELEVANT',
      pinFact: null,
      source: 'LOCAL_RULES',
    };
  }

  async judgeSolution(puzzle, theory) {
    const text = this.#normalize(theory);
    const matched = (puzzle.solutionKeywords || []).some((keyword) => {
      const phrase = this.#normalize(keyword);
      const position = text.indexOf(phrase);
      if (position < 0) return false;
      const precedingWords = text.slice(0, position).trim().split(' ').slice(-3).join(' ');
      return !this.#containsNegation(precedingWords);
    });

    if (matched) {
      return {
        isSolved: true,
        feedback: `Case cracked! ${puzzle.hiddenSolution}`,
        source: 'LOCAL_RULES',
      };
    }

    return {
      isSolved: false,
      feedback: 'Not quite the core twist yet — ask a couple more Yes/No questions or unlock a clue!',
      source: 'LOCAL_RULES',
    };
  }

  #containsNegation(normalized) {
    const words = normalized.split(' ');
    return NEGATION_WORDS.some((neg) => words.includes(neg));
  }

  #normalize(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/['’]/g, '')
      .replace(/[^a-z0-9\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
}
