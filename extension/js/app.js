// Hash-based router and shared run state.

(function (global) {
  const root = document.getElementById('app');
  const bridgeEl = document.getElementById('bridge-status');

  const state = {
    run: null, // current full-exam run, if any: { sections: [...], totals: {...} }
  };

  const routes = {
    '':           () => HomeSection.render(root, state),
    'home':       () => HomeSection.render(root, state),
    'listening':  () => ListeningSection.render(root, state),
    'reading':    () => ReadingSection.render(root, state),
    'writing':    () => WritingSection.render(root, state),
    'speaking':   () => SpeakingSection.render(root, state),
    'results':    (id) => ResultsSection.render(root, state, id),
  };

  function navigate() {
    const hash = (location.hash || '#/').replace(/^#\/?/, '');
    const [name, arg] = hash.split('/');
    const fn = routes[name] || routes[''];
    Speech.cancelSpeech();
    root.innerHTML = '';
    Promise.resolve(fn(arg)).catch((e) => {
      root.innerHTML = `<div class="card error">Fehler: ${escapeHtml(e.message)}</div>`;
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  async function pollBridge() {
    const ok = await Api.health();
    bridgeEl.textContent = ok ? 'Bridge: ok' : 'Bridge: nicht erreichbar (npm start im server/ Ordner)';
    bridgeEl.classList.toggle('ok', ok);
    bridgeEl.classList.toggle('bad', !ok);
  }

  global.Util = { escapeHtml };

  window.addEventListener('hashchange', navigate);
  document.addEventListener('DOMContentLoaded', () => {
    navigate();
    pollBridge();
    setInterval(pollBridge, 10_000);
  });
})(window);
