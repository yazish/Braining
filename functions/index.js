import { initializeApp } from 'firebase-admin/app';
import { getAppCheck } from 'firebase-admin/app-check';
import { getFirestore } from 'firebase-admin/firestore';
import { defineSecret } from 'firebase-functions/params';
import { onRequest } from 'firebase-functions/v2/https';
import { judgeWithGemini } from './gemini-judge.js';
import { createPuzzleHandler, createPuzzleStore } from './puzzles.js';

initializeApp();
const geminiKey = defineSecret('GEMINI_API_KEY');

async function verifyApp(token) {
  // The Functions emulator is only used for local development.
  if (process.env.FUNCTIONS_EMULATOR === 'true') return true;
  if (!token) return false;
  try {
    await getAppCheck().verifyToken(token);
    return true;
  } catch {
    return false;
  }
}

export const puzzleApi = onRequest(
  { region: 'us-central1', maxInstances: 5, timeoutSeconds: 25, secrets: [geminiKey] },
  createPuzzleHandler({
    store: createPuzzleStore(getFirestore()),
    verifyApp,
    judge: (input) => judgeWithGemini({ ...input, apiKey: geminiKey.value() }),
  }),
);
