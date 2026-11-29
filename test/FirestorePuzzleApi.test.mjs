import assert from 'node:assert/strict';
import test from 'node:test';
import { judgeWithGemini } from '../functions/gemini-judge.js';
import { createPuzzleHandler } from '../functions/puzzles.js';

const puzzle = {
  title: 'The locked box',
  puzzle: 'A locked box was retrieved from the lake.',
  clue: 'The box was lighter than expected.',
  answer: 'The box contained an empty helium balloon.',
};

async function call(handler, path, { method = 'GET', text, token = 'test-token' } = {}) {
  const request = { path, method, body: { text }, get: () => token };
  const result = { status: 200 };
  const response = {
    set() { return this; },
    status(status) { result.status = status; return this; },
    json(body) { result.body = body; },
  };
  await handler(request, response);
  return result;
}

test('Firestore puzzle routes reveal the clue on request and the solution only for a correct theory', async () => {
  const id = 'example';
  const base = `/api/puzzles/${id}`;
  const handler = createPuzzleHandler({
    store: {
      list: async () => [{ id, title: puzzle.title }],
      get: async () => puzzle,
    },
    verifyApp: async (token) => token === 'test-token',
    judge: async (input) => {
      assert.equal(input.puzzle.answer, puzzle.answer);
      assert.equal(input.puzzle.clue, puzzle.clue);
      if (input.kind === 'question') return 'IRRELEVANT';
      return input.playerText === 'It contained a buoyant balloon.';
    },
  });
  const request = (path, text, token) => call(handler, path, { method: 'POST', text, token });
  assert.deepEqual((await call(handler, '/api/puzzles')).body, [{ id, title: puzzle.title }]);
  assert.deepEqual((await call(handler, base)).body, {
    id, title: puzzle.title, scenario: puzzle.puzzle, hasClue: true,
  });
  assert.deepEqual((await call(handler, `${base}/clue`)).body, { text: puzzle.clue, hasNext: false });
  assert.equal((await request(`${base}/question`, 'Does it snow in June?', 'bad')).status, 401);
  assert.equal((await request(`${base}/question`, '   ')).status, 400);
  assert.deepEqual((await request(`${base}/question`, 'Does it snow in June?')).body, {
    verdict: 'IRRELEVANT', source: 'IN_CLOUD',
  });
  assert.deepEqual((await request(`${base}/theory`, 'A rock was in the box.')).body, {
    isSolved: false, source: 'IN_CLOUD',
  });
  assert.deepEqual((await request(`${base}/theory`, 'It contained a buoyant balloon.')).body, {
    isSolved: true, solution: puzzle.answer, source: 'IN_CLOUD',
  });
});

test('Gemini judge grounds both tasks in Firestore facts and rejects unexpected model output', async () => {
  async function run(kind, output) {
    return judgeWithGemini({
      apiKey: 'test-key',
      kind,
      puzzle,
      playerText: 'Could it be empty?',
      fetchImpl: async (url, options) => {
        assert.match(url, /gemini-3\.5-flash-lite:generateContent$/);
        assert.equal(options.headers['x-goog-api-key'], 'test-key');
        const { contents, generationConfig } = JSON.parse(options.body);
        assert.deepEqual(JSON.parse(contents[0].parts[0].text), {
          puzzle: puzzle.puzzle,
          clue: puzzle.clue,
          officialAnswer: puzzle.answer,
          playerText: 'Could it be empty?',
        });
        assert.deepEqual(generationConfig.responseJsonSchema.required,
          [kind === 'question' ? 'verdict' : 'isSolved']);
        return { ok: true, json: async () => ({
          candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(output) }] } }],
        }) };
      },
    });
  }
  assert.equal(await run('question', { verdict: 'NO' }), 'NO');
  assert.equal(await run('theory', { isSolved: false }), false);
  await assert.rejects(run('question', { verdict: 'MAYBE' }), /invalid judgment/);
  await assert.rejects(run('theory', { isSolved: 'true' }), /invalid judgment/);
});
