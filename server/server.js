const express = require('express');
const cors = require('cors');
const { callClaudeJson } = require('./claude');
const P = require('./prompts');

const app = express();
const PORT = Number(process.env.PORT || 8787);

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));

function wrap(fn) {
  return async (req, res) => {
    try {
      const data = await fn(req);
      res.json({ ok: true, data });
    } catch (err) {
      console.error('[bridge]', err.stack || err.message);
      res.status(500).json({ ok: false, error: err.message });
    }
  };
}

app.post('/api/listening/generate', wrap(async () => callClaudeJson(P.listeningPrompt())));
app.post('/api/reading/generate',   wrap(async () => callClaudeJson(P.readingPrompt())));
app.post('/api/writing/generate',   wrap(async () => callClaudeJson(P.writingPrompt())));
app.post('/api/speaking/generate',  wrap(async () => callClaudeJson(P.speakingPrompt())));

app.post('/api/writing/evaluate', wrap(async (req) => {
  const { exam, answers } = req.body || {};
  if (!exam || !answers) throw new Error('exam and answers required');
  return callClaudeJson(P.evaluateWritingPrompt({ exam, answers }));
}));

app.post('/api/speaking/evaluate', wrap(async (req) => {
  const { exam, answers } = req.body || {};
  if (!exam || !answers) throw new Error('exam and answers required');
  return callClaudeJson(P.evaluateSpeakingPrompt({ exam, answers }));
}));

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[bridge] listening on http://127.0.0.1:${PORT}`);
});
