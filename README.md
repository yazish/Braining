# Let's Start Braining — Lateral Thinking Clue Board

A voice-free, scalable **Lateral Thinking Puzzle** app built with **SOLID** architecture and a **Detective Clue Board** UI.

## Run locally

```bash
cd /Users/yazish/Documents/hackathon/lateral-braining
python3 -m http.server 8081 --bind 127.0.0.1
```

Open **http://127.0.0.1:8081/** in desktop Chrome.

## Firebase hybrid judging

The app uses Firebase AI Logic in `braining-b839f`. Questions prefer the on-device model, and theory grading prefers the cloud. The HUD shows the source of the latest verdict (`ON_DEVICE`, `IN_CLOUD`, or `LOCAL_RULES`). The included rules judge keeps the cases playable when inference is unavailable.

1. Enable the Gemini Developer API in the project's Firebase AI Logic console.
2. On localhost, ask a question and open the browser console. Register the generated App Check debug token for the **Let's Start Braining** web app under Firebase **App Check → Apps → Manage debug tokens**, then reload. Keep this token private.
3. For a deployed domain, register the app with reCAPTCHA Enterprise in App Check and set its public `appCheckSiteKey` in `src/firebase-config.js`.

[Firebase hybrid web setup](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started) · [App Check debug provider](https://firebase.google.com/docs/app-check/web/debug-provider)

## How it works
1. **Pick a case** from the top catalog (`Easy = 2 pts`, `Medium = 3 pts`, `Hard = 4 pts`).
2. **Interrogate the case** with Yes/No questions (or tap a starter question). Confirmed `YES` facts pin automatically onto the visual **Evidence & Clue Board**; `NO` answers go into the **Ruled Out** tray.
3. **Buy Clues (`-1 pt`)** if stuck — each clue pins onto the board.
4. **Crack the Case** by typing your explanation of the twist to earn the remaining points.

## Scaling to 20–500+ Puzzles Without Code Changes
- Add new entries to `data/catalog.json` and `data/puzzles.json` (or swap `JsonPuzzleRepository` in `src/main.js` for a Firestore adapter implementing `PuzzleRepository`).
