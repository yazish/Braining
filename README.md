# Let's Start Braining

A lateral-thinking puzzle game with a flashcard for each case.

## Firestore-backed play

Firebase Hosting serves the app and routes `/api/puzzles` to the `puzzleApi` Cloud Function. The function reads the `puzzles` collection in the default Firestore database. The catalog includes rated puzzles and WALLY questions.

- Each page load shuffles the catalog and opens an unsolved case when one is available. Next and Previous use that order until the next reload.
- **Ask** tries Gemini Nano on supported Chrome devices. A question grounded in the visible scenario or a revealed clue can return `YES` or `NO` with an `ON_DEVICE` badge.
- When Nano is unavailable or needs facts from the hidden solution, the app sends the case ID and question to the server. Cloud Gemini uses the full case to return `YES`, `NO`, or `IRRELEVANT`, with an `IN_CLOUD` badge.
- **Ask for a clue** loads the published clue. The button is hidden for WALLY questions.
- **Crack the case** compares the theory with the official explanation, including paraphrases. A correct theory unlocks the official answer. Solves and revealed answers are saved in this browser, and question history lasts for the current tab.
- Theory grading always runs in the cloud. If judging fails, the player can retry.

## Run locally with Firebase emulators

Run from the repository root with Node.js 22, Java, and the Firebase CLI.

```bash
npm ci --prefix functions
node scripts/stage-hosting.mjs
npx -y firebase-tools@latest emulators:start --project demo-lateral-braining --only firestore,functions,hosting
```

In another terminal, run `node scripts/seed-emulator.mjs`. It loads the research JSON from the parent directory. You can pass the path to a different local dataset as the first argument.

Open **http://127.0.0.1:5080/**. To enable Gemini in the emulator, save `GEMINI_API_KEY=<your Gemini Developer API key>` in the ignored `functions/.secret.local` file and restart the emulator. The emulator uses local Firestore and skips App Check verification.

## Deploy the Firestore-backed app

Cloud Functions deployment requires the [Blaze plan](https://firebase.google.com/docs/functions/get-started). Create a Gemini Developer API key and store it in Firebase Secret Manager using the CLI prompt. In Firebase App Check, register the deployed web app and domain with reCAPTCHA Enterprise. Copy `src/firebase-config.example.js` to `src/firebase-config.local.js` and fill in the Firebase web app values and public `appCheckSiteKey`.

```bash
npm ci --prefix functions
npx -y firebase-tools@latest functions:secrets:set GEMINI_API_KEY --project braining-b839f
npx -y firebase-tools@latest deploy --only functions:puzzleApi,hosting --project braining-b839f
```

The Hosting predeploy hook stages the canonical frontend files in `public/`. Firestore blocks direct browser access, and the deployed function verifies App Check before judging. [Firebase App Check for custom backends](https://firebase.google.com/docs/app-check/custom-resource-backend)

## Run tests

```bash
node --test test/*.test.mjs
```
