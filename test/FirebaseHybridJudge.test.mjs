import assert from 'node:assert/strict';
import test from 'node:test';
import { FirebaseHybridJudge } from '../src/adapters/FirebaseHybridJudge.js';

const puzzle = { scenario: 'A sealed box.', hiddenSolution: 'The box was empty.' };

function createModel(inferenceSource, data) {
  return {
    async initializeDeviceModel() {},
    async generateContent() {
      return { response: { inferenceSource, text: () => JSON.stringify(data) } };
    },
  };
}

test('uses Gemini verdicts when the SDK reports lowercase inference sources', async () => {
  const judge = new FirebaseHybridJudge({
    questions: createModel('on_device', { verdict: 'YES', pinFact: 'The box was sealed.' }),
    theories: createModel('in_cloud', { isSolved: true }),
  }, {
    answerQuestion() { assert.fail('An on-device Gemini verdict should be accepted.'); },
    judgeSolution() { assert.fail('A cloud Gemini verdict should be accepted.'); },
  });

  assert.deepEqual(await judge.answerQuestion(puzzle, 'Was it sealed?'), {
    verdict: 'YES',
    pinFact: 'The box was sealed.',
    source: 'ON_DEVICE',
  });
  assert.deepEqual(await judge.judgeSolution(puzzle, 'Nothing was inside.'), {
    isSolved: true,
    feedback: 'Case cracked! The box was empty.',
    source: 'IN_CLOUD',
  });
});
