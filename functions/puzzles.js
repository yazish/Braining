const CASE_ID = '[a-z0-9][a-z0-9-]{0,99}';
const CASE_PATH = new RegExp(`^/api/puzzles/(${CASE_ID})(?:/(clue|question|theory))?$`);
const INPUT_LIMITS = { question: 280, theory: 1200 };
const QUIZ_NAMES = { 'wally-i': 'WALLY Test I', 'wally-ii': 'WALLY Test II' };

function titleFor(id, puzzle) {
  if (typeof puzzle.title === 'string' && puzzle.title.trim()) return puzzle.title;
  const quizTitle = QUIZ_NAMES[puzzle.quizId];
  if (quizTitle && Number.isInteger(puzzle.number)) return `${quizTitle} · Question ${puzzle.number}`;
  return id;
}

function hasClue(puzzle) {
  return typeof puzzle.clue === 'string' && Boolean(puzzle.clue.trim());
}

/** Accesses private Firestore documents through the Admin SDK. */
export function createPuzzleStore(database) {
  const puzzles = database.collection('puzzles');
  return {
    async list() {
      const { docs } = await puzzles.select('title', 'quizId', 'number')
        .orderBy('__name__').get();
      return docs.map((doc) => ({ id: doc.id, title: titleFor(doc.id, doc.data()) }));
    },

    async get(id) {
      const snapshot = await puzzles.doc(id).get();
      return snapshot.exists ? snapshot.data() : null;
    },
  };
}

export function createPuzzleHandler({ store, verifyApp, judge }) {
  return async (request, response) => {
    response.set('Cache-Control', 'no-store');
    const { path, method } = request;
    try {
      if (path === '/api/puzzles' && method === 'GET') {
        return response.json(await store.list());
      }

      const match = CASE_PATH.exec(path);
      if (!match) return response.status(404).json({ error: 'Puzzle endpoint not found.' });

      const [, id, action] = match;
      const isJudgment = action === 'question' || action === 'theory';
      const allowedMethod = isJudgment ? 'POST' : 'GET';
      if (method !== allowedMethod) {
        return response.set('Allow', allowedMethod).status(405).json({ error: 'Method not allowed.' });
      }

      let playerText;
      if (isJudgment) {
        playerText = typeof request.body?.text === 'string' ? request.body.text.trim() : '';
        if (!playerText || playerText.length > INPUT_LIMITS[action]) {
          return response.status(400).json({ error: 'Enter a valid question or theory.' });
        }
        if (!await verifyApp(request.get('X-Firebase-AppCheck'))) {
          return response.status(401).json({ error: 'App Check could not verify this browser.' });
        }
      }

      const puzzle = await store.get(id);
      if (!puzzle || typeof puzzle.puzzle !== 'string' || !puzzle.puzzle.trim()) {
        return response.status(404).json({ error: 'Puzzle not found.' });
      }

      if (!action) {
        return response.json({ id, title: titleFor(id, puzzle), scenario: puzzle.puzzle, hasClue: hasClue(puzzle) });
      }
      if (action === 'clue') {
        if (!hasClue(puzzle)) return response.status(404).json({ error: 'This puzzle has no clue.' });
        return response.json({ text: puzzle.clue, hasNext: false });
      }
      if (typeof puzzle.answer !== 'string' || !puzzle.answer.trim()) {
        return response.status(503).json({ error: 'Judging is unavailable for this puzzle.' });
      }

      const result = await judge({ kind: action, puzzle, playerText });
      if (action === 'question') return response.json({ verdict: result, source: 'IN_CLOUD' });
      return response.json(result
        ? { isSolved: true, solution: puzzle.answer, source: 'IN_CLOUD' }
        : { isSolved: false, source: 'IN_CLOUD' });
    } catch {
      return response.status(503).json({ error: 'The puzzle service could not respond. Try again.' });
    }
  };
}
