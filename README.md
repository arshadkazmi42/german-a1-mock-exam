# Goethe-Zertifikat A1 (Start Deutsch 1) — Mock Exam Chrome Extension

AI-driven mock exam that follows the **Goethe-Zertifikat A1: Start Deutsch 1** pattern exactly. Every run generates a fresh exam — no question bank, no repeats. The browser extension talks to a small local Node bridge that shells out to your already-installed `claude` CLI for content generation and grading. No third-party APIs, no signups, no API keys.

## Exam structure (matches the official Goethe A1 spec)

| Modul | Aufgaben | Items | Time |
|---|---|---|---|
| Hören | Teil 1 (Dialoge, MC), Teil 2 (Ansagen, R/F), Teil 3 (Mitteilungen, MC) | 6 + 4 + 5 | ~20 min, audio-paced |
| Lesen | Teil 1 (Kurztexte, R/F), Teil 2 (Anzeigen, MC), Teil 3 (Schilder/Notizen, R/F) | 5 + 5 + 5 | 25 min |
| Schreiben | Teil 1 (Formular, 5 Lücken), Teil 2 (Mitteilung ~30 Wörter, 3 Punkte) | 5 + 1 | 20 min |
| Sprechen | Teil 1 (Sich vorstellen), Teil 2 (Frage stellen — Karte), Teil 3 (Bitte formulieren — Karte) | — | ~15 min |

Strict mode: no answer hints during the exam, no retries on individual items, timers cannot be paused, audio in Teil 2 of Hören plays once, audio in Teil 1 and 3 plays twice — exactly like the real exam.

## Architecture

```
Chrome extension (new tab SPA)  ──HTTP──▶  Node bridge (localhost:8787)  ──spawn──▶  claude --print --output-format json
       │                                                                                       │
       ├── Web Speech API: TTS (de-DE) for Hören, STT (de-DE) for Sprechen                     │
       └── IndexedDB: exam reports + analytics                          ◀──── strict JSON ─────┘
```

## Setup

### 1. Start the bridge server

```bash
cd server
npm install
npm start
```

The server listens on `http://localhost:8787`. It expects `claude` to be on your `PATH`.

### 2. Load the extension

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select the `extension/` directory.
4. Click the extension's icon in the toolbar — the exam home page opens in a new tab.

### 3. Take an exam

From the home page choose a single section or **Komplette Prüfung** (full mock). All scores are stored locally in the browser's IndexedDB; nothing leaves your machine except prompts to your local `claude` CLI.

## Notes

- **Listening audio** is generated via the browser's `SpeechSynthesis` API with a German voice. Install a `de-DE` voice in your OS for best quality (Chrome on Linux uses system voices via speech-dispatcher; on macOS/Windows the OS ships German voices).
- **Speaking** uses `webkitSpeechRecognition` (Chrome only). Grant the page microphone permission when prompted.
- **Privacy**: exam content and your answers stay on your machine. The Node bridge has no telemetry.

## Layout

```
.
├── extension/         Chrome extension (manifest v3, new-tab SPA)
└── server/            Node bridge to local claude CLI
```
