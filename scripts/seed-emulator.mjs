import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const projectId = 'demo-lateral-braining';
const host = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085';
if (!/^(?:127\.0\.0\.1|localhost):[0-9]+$/.test(host)) {
  throw new Error('Use a loopback Firestore emulator to seed puzzles.');
}
process.env.FIRESTORE_EMULATOR_HOST = host;

const require = createRequire(new URL('../functions/package.json', import.meta.url));
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

const source = process.argv[2] ?? new URL('../../braining-book-research-answers.json', import.meta.url);
const dataset = JSON.parse(await readFile(source, 'utf8'));
const database = getFirestore(initializeApp({ projectId }));
const batch = database.batch();
const collection = database.collection('puzzles');

for (const puzzle of dataset.ratedPuzzles) {
  batch.set(collection.doc(puzzle.id), puzzle);
}
for (const quiz of dataset.wallyTests) {
  for (const item of quiz.items) {
    const id = `${quiz.id}-${String(item.number).padStart(2, '0')}`;
    batch.set(collection.doc(id), { ...item, id, quizId: quiz.id });
  }
}
const results = await batch.commit();
console.log(`Seeded ${results.length} puzzles in the local Firestore emulator.`);
