import assert from 'node:assert/strict';
import test from 'node:test';
import { GameModel } from '../src/model/GameModel.js';
import { LocalSolvedHistory } from '../src/adapters/LocalSolvedHistory.js';

const firstPuzzle = {
  id: 'first',
  title: 'First case',
  scenario: 'A sealed box.',
  clues: ['First clue', 'Second clue'],
  hiddenSolution: 'The official answer.',
};
const secondPuzzle = { ...firstPuzzle, id: 'second', title: 'Second case' };
const catalog = [firstPuzzle, secondPuzzle].map(({ id, title }) => ({ id, title }));
const solved = { isSolved: true, feedback: 'Case cracked!', source: 'IN_CLOUD' };

function createModel({ judge = {}, repository = {}, solvedHistory } = {}) {
  return new GameModel({
    repository: {
      listCatalog: async () => catalog,
      getPuzzle: async (id) => [firstPuzzle, secondPuzzle].find((puzzle) => puzzle.id === id),
      ...repository,
    },
    judge: {
      answerQuestion: async () => ({ verdict: 'YES', pinFact: 'Confirmed fact', source: 'ON_DEVICE' }),
      judgeSolution: async () => solved,
      ...judge,
    },
    solvedHistory,
  });
}

test('shows free clues in order and keeps the final clue available', async () => {
  const model = createModel();
  await model.init();
  assert.equal(model.getState().activeCase.solution, null);
  assert.deepEqual(model.nextClue(), { text: 'First clue', hasNext: true });
  assert.deepEqual(model.nextClue(), { text: 'Second clue', hasNext: false });
  assert.deepEqual(model.nextClue(), { text: 'Second clue', hasNext: false });
  await model.submitTheory('Correct theory');
  assert.equal(model.getState().activeCase.solved, true);
});

test('saves successful solves, opens the first unsolved case, and revisits official answers', async () => {
  const values = new Map();
  const browser = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  };
  const model = createModel({ solvedHistory: new LocalSolvedHistory(browser) });
  await model.init();
  await model.submitTheory('The box was empty.');
  await model.submitTheory('Same theory.');
  assert.deepEqual(model.getState().solvedIds, ['first']);

  const reloaded = createModel({ solvedHistory: new LocalSolvedHistory(browser) });
  await reloaded.init();
  assert.equal(reloaded.getState().activeCase.id, 'second');
  await reloaded.selectPuzzle('first');
  assert.equal(reloaded.getState().activeCase.solved, true);
  assert.equal(reloaded.getState().activeCase.solution, firstPuzzle.hiddenSolution);
});

test('wrong theories stay playable and do not save a solve', async () => {
  const model = createModel({
    judge: { judgeSolution: async () => ({ isSolved: false, source: 'IN_CLOUD' }) },
    solvedHistory: { load: () => [], save: () => assert.fail('Wrong theories should not be saved.') },
  });
  await model.init();
  await model.submitTheory('Someone opened it.');
  assert.deepEqual(model.getState().activeCase.theory, { isSolved: false });
  assert.equal(model.getState().activeCase.solution, null);
  assert.deepEqual(model.getState().solvedIds, []);
  await model.askQuestion('Can I keep playing?');
  assert.equal(model.getState().activeCase.questions.length, 1);
});

test('keeps question history across case switches and publishes only verdicts', async () => {
  const model = createModel();
  await model.init();
  await model.askQuestion('Was it sealed?');
  await model.selectPuzzle('second');
  assert.deepEqual(model.getState().activeCase.questions, []);
  await model.selectPuzzle('first');
  assert.deepEqual(model.getState().activeCase.questions, [{ question: 'Was it sealed?', verdict: 'YES' }]);
  assert.equal(model.getState().inferenceSource, 'ON_DEVICE');
});

test('ignores a late theory after switching away and keeps a newer request pending', async () => {
  const oldResponse = Promise.withResolvers();
  const newResponse = Promise.withResolvers();
  const model = createModel({
    judge: { judgeSolution: (_, theory) => theory === 'old' ? oldResponse.promise : newResponse.promise },
  });
  await model.init();
  const oldJudgment = model.submitTheory('old');
  await model.selectPuzzle('second');
  await model.selectPuzzle('first');
  const newJudgment = model.submitTheory('new');

  oldResponse.resolve(solved);
  await oldJudgment;
  assert.equal(model.getState().pendingKind, 'theory');
  assert.deepEqual(model.getState().solvedIds, []);
  newResponse.resolve(solved);
  await newJudgment;
  assert.equal(model.getState().pendingKind, null);
  assert.deepEqual(model.getState().solvedIds, ['first']);
  assert.equal(model.getState().inferenceSource, 'IN_CLOUD');
});

test('ignores stale case loads and allows retries after judge errors', async () => {
  const delayedCase = Promise.withResolvers();
  let attempt = 0;
  const model = createModel({
    repository: { getPuzzle: async (id) => id === 'first' ? firstPuzzle : delayedCase.promise },
    judge: {
      async answerQuestion() {
        attempt += 1;
        if (attempt === 1) throw new Error('Judge unavailable');
        return { verdict: 'YES', pinFact: null, source: 'ON_DEVICE' };
      },
    },
  });
  await model.init();
  const delayedSelection = model.selectPuzzle('second');
  await model.selectPuzzle('first');
  delayedCase.reject(new Error('Case unavailable'));
  await delayedSelection;
  assert.equal(model.getState().activeCase.id, 'first');
  assert.equal(model.getState().error, null);

  await model.askQuestion('First attempt?');
  assert.equal(model.getState().error, 'judgment');
  assert.equal(model.getState().pendingKind, null);
  await model.askQuestion('Retry?');
  assert.equal(model.getState().error, null);
  assert.equal(model.getState().activeCase.questions.length, 1);
});

test('publishes detached snapshots and supports unsubscribe', async () => {
  const model = createModel();
  const snapshots = [];
  const unsubscribe = model.subscribe((snapshot) => snapshots.push(snapshot));
  await model.init();
  const current = snapshots.at(-1);
  current.activeCase.title = 'Changed externally';
  current.catalog[0].title = 'Changed externally';
  assert.equal(model.getState().activeCase.title, 'First case');
  assert.equal(model.getState().catalog[0].title, 'First case');
  unsubscribe();
  await model.askQuestion('Is there a new snapshot?');
  assert.equal(snapshots.at(-1), current);
});
