# Let's Start Braining

A lateral-thinking puzzle game with a flashcard for each case.

## Run locally

```bash
cd /Users/yazish/Documents/hackathon/lateral-braining
python3 -m http.server 8081 --bind 127.0.0.1
```

Open **http://127.0.0.1:8081/** in desktop Chrome.

## Firebase hybrid judging

The app uses Firebase AI Logic in `braining-b839f`. Questions prefer the on-device model, and theory grading prefers the cloud. The HUD shows the source of the latest verdict (`ON_DEVICE`, `IN_CLOUD`, or `LOCAL_RULES`). The included rules judge keeps the cases playable when inference is unavailable.

1. Copy `src/firebase-config.example.js` to `src/firebase-config.local.js` and fill in the web app values from Firebase **Project settings → Your apps**. Git ignores the local file. A checkout without it uses the built-in rules judge.
2. Enable the Gemini Developer API in the project's Firebase AI Logic console.
3. On localhost, ask a question and open the browser console. Register the generated App Check debug token for the **Let's Start Braining** web app under Firebase **App Check → Apps → Manage debug tokens**, then reload. Keep this token private.
4. For a deployed domain, register the app with reCAPTCHA Enterprise in App Check and supply `src/firebase-config.local.js` to the deployment with the public `appCheckSiteKey` filled in. The deployed browser can read the public web app values. Enforce App Check for Firebase AI Logic to protect requests.

[Firebase hybrid web setup](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started) · [App Check debug provider](https://firebase.google.com/docs/app-check/web/debug-provider)

## How it works

1. Select **Start braining** to open the first unsolved puzzle. Use the arrows to browse cases.
2. Ask a yes/no question, request a free clue, or submit your theory.
3. Open **Solved puzzles** to revisit completed cases and see their official answers. Solves are saved in this browser's local storage. Question history is kept for the current tab session.

## Scaling to 20–500+ Puzzles Without Code Changes
- Add new entries to `data/catalog.json` and `data/puzzles.json` (or swap `JsonPuzzleRepository` in `src/main.js` for a Firestore adapter implementing `PuzzleRepository`).
