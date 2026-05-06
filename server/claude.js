const { spawn } = require('child_process');

const CLAUDE_BIN = process.env.CLAUDE_BIN || 'claude';
const CALL_TIMEOUT_MS = Number(process.env.CLAUDE_TIMEOUT_MS || 180_000);

function runClaude(prompt) {
  return new Promise((resolve, reject) => {
    const args = ['--print', '--output-format', 'json'];
    const child = spawn(CLAUDE_BIN, args, { stdio: ['pipe', 'pipe', 'pipe'] });

    let stdout = '';
    let stderr = '';
    let killed = false;

    const timer = setTimeout(() => {
      killed = true;
      child.kill('SIGKILL');
    }, CALL_TIMEOUT_MS);

    child.stdout.on('data', (b) => { stdout += b.toString('utf8'); });
    child.stderr.on('data', (b) => { stderr += b.toString('utf8'); });

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(new Error(`claude spawn failed: ${err.message}`));
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (killed) return reject(new Error(`claude timed out after ${CALL_TIMEOUT_MS}ms`));
      if (code !== 0) return reject(new Error(`claude exited ${code}: ${stderr.slice(0, 500)}`));
      resolve(stdout);
    });

    child.stdin.write(prompt);
    child.stdin.end();
  });
}

function extractJsonObject(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('no JSON object found in claude output');
  }
  const slice = text.slice(start, end + 1);
  return JSON.parse(slice);
}

async function callClaudeJson(prompt) {
  const raw = await runClaude(prompt);

  // claude --output-format json returns an envelope: { type, result, ... }
  let envelope;
  try {
    envelope = JSON.parse(raw);
  } catch (e) {
    throw new Error(`failed to parse claude envelope: ${e.message}; raw head: ${raw.slice(0, 200)}`);
  }

  const result = typeof envelope.result === 'string' ? envelope.result : '';
  if (!result) {
    throw new Error(`claude envelope had no result string: ${JSON.stringify(envelope).slice(0, 300)}`);
  }

  try {
    return extractJsonObject(result);
  } catch (e) {
    throw new Error(`failed to parse model JSON: ${e.message}; result head: ${result.slice(0, 300)}`);
  }
}

module.exports = { callClaudeJson };
