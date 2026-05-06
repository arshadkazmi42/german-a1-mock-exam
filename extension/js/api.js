(function (global) {
  const BASE = 'http://127.0.0.1:8787';

  async function call(path, body) {
    const res = await fetch(BASE + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : '{}',
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`bridge ${res.status}: ${text.slice(0, 200)}`);
    }
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'bridge error');
    return json.data;
  }

  async function health() {
    try {
      const res = await fetch(BASE + '/api/health');
      const json = await res.json();
      return !!json.ok;
    } catch (_e) {
      return false;
    }
  }

  global.Api = {
    health,
    generateListening: () => call('/api/listening/generate'),
    generateReading:   () => call('/api/reading/generate'),
    generateWriting:   () => call('/api/writing/generate'),
    generateSpeaking:  () => call('/api/speaking/generate'),
    evaluateWriting:   (exam, answers) => call('/api/writing/evaluate', { exam, answers }),
    evaluateSpeaking:  (exam, answers) => call('/api/speaking/evaluate', { exam, answers }),
  };
})(window);
