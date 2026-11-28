/**
 * Pure domain types for the Lateral Thinking Clue Board game.
 *
 * @typedef {'easy' | 'medium' | 'hard'} Difficulty
 * @typedef {'YES' | 'NO' | 'IRRELEVANT'} Verdict
 *
 * @typedef {Object} CatalogEntry
 * @property {string} id
 * @property {string} title
 * @property {Difficulty} difficulty
 * @property {number} points - 2 (easy), 3 (medium), or 4 (hard)
 * @property {string} icon
 * @property {'published' | 'draft'} status
 *
 * @typedef {Object} FactRule
 * @property {string[]} keywords
 * @property {Verdict} verdict
 * @property {string} pinFact
 *
 * @typedef {Object} LateralPuzzle
 * @property {string} id
 * @property {string} title
 * @property {Difficulty} difficulty
 * @property {number} points
 * @property {string} icon
 * @property {string} scenario
 * @property {string[]} starterQuestions
 * @property {string[]} clues
 * @property {string} hiddenSolution
 * @property {string[]} solutionKeywords
 * @property {FactRule[]} factRules
 *
 * @typedef {Object} QuestionVerdict
 * @property {Verdict} verdict
 * @property {string | null} pinFact - Short confirmed fact to pin on the Clue Board
 * @property {'ON_DEVICE' | 'IN_CLOUD' | 'LOCAL_RULES'} source
 *
 * @typedef {Object} SolutionVerdict
 * @property {boolean} isSolved
 * @property {string} feedback
 * @property {'ON_DEVICE' | 'IN_CLOUD' | 'LOCAL_RULES'} source
 *
 * @typedef {Object} GameState
 * @property {CatalogEntry[]} catalog
 * @property {string[]} solvedIds
 * @property {CaseState | null} activeCase
 * @property {'question' | 'theory' | null} pendingKind
 * @property {QuestionVerdict['source'] | null} inferenceSource
 * @property {'catalog-load' | 'case-load' | 'judgment' | null} error
 *
 * @typedef {Pick<LateralPuzzle, 'id' | 'title' | 'scenario'> & {
 *   questions: { question: string, verdict: Verdict }[],
 *   solved: boolean,
 *   hasClue: boolean,
 *   solution: string | null,
 *   theory: { isSolved: boolean } | null
 * }} CaseState
 */
