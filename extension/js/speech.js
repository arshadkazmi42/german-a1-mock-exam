// Web Speech API helpers: TTS (de-DE) for Hoeren, STT (de-DE) for Sprechen.

(function (global) {
  let voicesReady = null;

  function loadVoices() {
    if (voicesReady) return voicesReady;
    voicesReady = new Promise((resolve) => {
      const v = speechSynthesis.getVoices();
      if (v && v.length) return resolve(v);
      const onChange = () => {
        const vv = speechSynthesis.getVoices();
        if (vv && vv.length) {
          speechSynthesis.removeEventListener('voiceschanged', onChange);
          resolve(vv);
        }
      };
      speechSynthesis.addEventListener('voiceschanged', onChange);
      // Fallback timeout — resolve with whatever we have
      setTimeout(() => resolve(speechSynthesis.getVoices() || []), 1500);
    });
    return voicesReady;
  }

  async function pickGermanVoice() {
    const voices = await loadVoices();
    const de = voices.filter((v) => /^de(-|_|$)/i.test(v.lang));
    if (!de.length) return null;
    // Prefer a non-novelty voice; otherwise the first.
    return de.find((v) => /Google|Microsoft|Anna|Petra|Hedda|Stefan|Helena/i.test(v.name)) || de[0];
  }

  async function speak(text, { rate = 0.95, pitch = 1.0 } = {}) {
    if (!('speechSynthesis' in window)) throw new Error('SpeechSynthesis not available');
    return new Promise(async (resolve, reject) => {
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        const v = await pickGermanVoice();
        if (v) u.voice = v;
        u.lang = 'de-DE';
        u.rate = rate;
        u.pitch = pitch;
        u.onend = () => resolve();
        u.onerror = (e) => reject(new Error(e.error || 'tts error'));
        speechSynthesis.speak(u);
      } catch (e) { reject(e); }
    });
  }

  function cancelSpeech() {
    try { speechSynthesis.cancel(); } catch (_e) {}
  }

  function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

  // Speak a multi-turn dialogue with a small pause between turns.
  async function speakDialogue(turns, opts = {}) {
    for (const t of turns) {
      await speak(`${t.speaker === 'A' ? 'Person A.' : 'Person B.'} ${t.text}`, opts);
      await sleep(250);
    }
  }

  // Speech recognition (de-DE). Returns a session object with start/stop/onresult.
  function createRecognizer() {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) throw new Error('SpeechRecognition not available — use Chrome');
    const rec = new Ctor();
    rec.lang = 'de-DE';
    rec.continuous = true;
    rec.interimResults = true;

    let finalText = '';
    let interim = '';
    const handlers = { onText: () => {}, onEnd: () => {} };

    rec.onresult = (event) => {
      interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const chunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += chunk + ' ';
        else interim += chunk;
      }
      handlers.onText({ final: finalText.trim(), interim: interim.trim() });
    };
    rec.onend = () => handlers.onEnd({ final: finalText.trim() });
    rec.onerror = (e) => handlers.onEnd({ final: finalText.trim(), error: e.error });

    return {
      start: () => rec.start(),
      stop: () => { try { rec.stop(); } catch (_e) {} },
      onText: (fn) => { handlers.onText = fn; },
      onEnd:  (fn) => { handlers.onEnd  = fn; },
      reset:  () => { finalText = ''; interim = ''; },
    };
  }

  global.Speech = { speak, speakDialogue, cancelSpeech, createRecognizer, sleep };
})(window);
