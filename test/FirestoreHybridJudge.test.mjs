import assert from 'node:assert/strict';
import test from 'node:test';
import { FirestoreHybridJudge } from '../src/adapters/FirestoreHybridJudge.js';

const puzzle = {
  id: 'locked-box',
  scenario: 'A locked box was retrieved from a lake.',
  hiddenSolution: 'The box contained a secret balloon.',
};
const fallback = { verdict: 'IRRELEVANT', source: 'IN_CLOUD' };

function setup({
  available = 'available',
  output = { verdict: 'YES', evidence: 'A locked box was retrieved from a lake.' },
  source = 'on_device',
  fail = false,
  initializeDeviceModel = async () => {},
} = {}) {
  const prompts = [];
  const cloudCalls = [];
  const judge = new FirestoreHybridJudge({
    availability: async () => available,
    deviceModel: Promise.resolve({
      initializeDeviceModel,
      async generateContent(prompt) {
        prompts.push(prompt);
        if (fail) throw new Error('Nano unavailable');
        return { response: { inferenceSource: source, text: () => JSON.stringify(output) } };
      },
    }),
    cloud: {
      async answerQuestion(...args) {
        cloudCalls.push(args);
        return fallback;
      },
      async judgeSolution(...args) {
        cloudCalls.push(args);
        return { isSolved: true, source: 'IN_CLOUD' };
      },
    },
  });
  return { judge, prompts, cloudCalls };
}

test('uses Nano with visible evidence and sends no official answer to its prompt', async () => {
  const { judge, prompts, cloudCalls } = setup();
  assert.deepEqual(await judge.answerQuestion(puzzle, 'Was it retrieved from a lake?'), {
    verdict: 'YES', source: 'ON_DEVICE',
  });
  assert.equal(prompts.length, 1);
  assert(prompts[0].includes(puzzle.scenario));
  assert(!prompts[0].includes(puzzle.hiddenSolution));
  assert.deepEqual(cloudCalls, []);
});

test('accepts a grounded Nano verdict from a revealed clue', async () => {
  const clue = 'The box was made of wood.';
  const { judge, prompts, cloudCalls } = setup({ output: { verdict: 'NO', evidence: clue } });
  assert.deepEqual(await judge.answerQuestion(puzzle, 'Was it steel?', clue), {
    verdict: 'NO', source: 'ON_DEVICE',
  });
  assert(prompts[0].includes(clue));
  assert.deepEqual(cloudCalls, []);
});

test('uses cloud judging when Nano cannot answer or cannot cite visible evidence', async () => {
  for (const options of [
    { available: 'unavailable' },
    { fail: true },
    { output: { verdict: 'DEFER', evidence: '' } },
    { output: { verdict: 'YES', evidence: puzzle.hiddenSolution } },
    { source: 'in_cloud' },
  ]) {
    const { judge, cloudCalls } = setup(options);
    const question = 'Did the box contain a balloon?';
    assert.deepEqual(await judge.answerQuestion(puzzle, question), fallback);
    assert.deepEqual(cloudCalls, [[puzzle, question]]);
  }
});

test('falls back without waiting for a download and keeps theory grading on the server', async () => {
  let initializationStarted = false;
  const { judge, prompts, cloudCalls } = setup({
    available: 'downloading',
    initializeDeviceModel: () => {
      initializationStarted = true;
      return new Promise(() => {});
    },
  });
  assert.deepEqual(await judge.answerQuestion(puzzle, 'Was it empty?'), fallback);
  assert.equal(initializationStarted, true);
  assert.deepEqual(await judge.judgeSolution(puzzle, 'My theory'), { isSolved: true, source: 'IN_CLOUD' });
  assert.deepEqual(prompts, []);
  assert.deepEqual(cloudCalls, [[puzzle, 'Was it empty?'], [puzzle, 'My theory']]);
});
