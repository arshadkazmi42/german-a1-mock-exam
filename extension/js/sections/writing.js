// Schreiben module — 20 minute strict countdown. Grading via local Claude.

(function (global) {
  const DURATION_MS = 20 * 60 * 1000;

  async function render(root, state) {
    root.innerHTML = `
      <div class="section-head">
        <div>
          <div class="crumb"><a href="#/">Start</a> &rsaquo; Schreiben</div>
          <h2>Schreiben</h2>
        </div>
        <div id="timer-pill" class="timer">20:00</div>
      </div>
      <div id="wr-body" class="card"><span class="spinner"></span> Pruefung wird generiert...</div>
    `;

    let exam;
    try { exam = await Api.generateWriting(); }
    catch (e) { root.querySelector('#wr-body').innerHTML = `<div class="error">${Util.escapeHtml(e.message)}</div>`; return; }
    if (!validate(exam)) { root.querySelector('#wr-body').innerHTML = `<div class="error">Ungueltige Pruefungsdaten.</div>`; return; }

    const body = root.querySelector('#wr-body');
    const startedAt = Date.now();
    const answers = { teil1: {}, teil2: '' };

    body.innerHTML = `
      <p class="muted">Sie haben 20 Minuten Zeit fuer beide Aufgaben.</p>

      <h3>Teil 1 — Formular</h3>
      <p><strong>Situation:</strong> ${Util.escapeHtml(exam.teil1.context)}</p>
      <p><strong>Person:</strong> ${Util.escapeHtml(exam.teil1.persona)}</p>
      <div class="card">
        <h4>${Util.escapeHtml(exam.teil1.form_title)}</h4>
        <div id="form-fields" class="kv">
          ${exam.teil1.fields.map((f, i) => `
            <div class="k">${Util.escapeHtml(f.label)}</div>
            <div>${f.blank
              ? `<input type="text" data-field="${i}" placeholder="..." autocomplete="off" spellcheck="false">`
              : `<span class="muted">${Util.escapeHtml(f.given || '')}</span>`}</div>
          `).join('')}
        </div>
      </div>

      <h3>Teil 2 — Mitteilung</h3>
      <p>${Util.escapeHtml(exam.teil2.situation)}</p>
      <p><strong>Empfaenger:</strong> ${Util.escapeHtml(exam.teil2.recipient)}</p>
      <p>Schreiben Sie etwa <strong>${exam.teil2.min_words}</strong> Woerter zu allen drei Punkten:</p>
      <ul>${exam.teil2.points.map((p) => `<li>${Util.escapeHtml(p)}</li>`).join('')}</ul>
      <textarea id="msg" placeholder="Ihre Mitteilung..." spellcheck="false" autocomplete="off"></textarea>
      <div class="muted" id="word-count">0 Woerter</div>

      <div class="row" style="margin-top: 12px;">
        <button class="btn" id="finish">Pruefung abgeben</button>
      </div>
    `;

    body.querySelectorAll('input[data-field]').forEach((inp) => {
      inp.addEventListener('input', () => { answers.teil1[inp.dataset.field] = inp.value; });
    });
    const ta = body.querySelector('#msg');
    const wc = body.querySelector('#word-count');
    ta.addEventListener('input', () => {
      answers.teil2 = ta.value;
      wc.textContent = countWords(ta.value) + ' Woerter';
    });

    const tEl = root.querySelector('#timer-pill');
    const timer = Timer.start(DURATION_MS, (ms) => {
      tEl.textContent = Timer.format(ms);
      if (ms < 60_000) tEl.classList.add('danger');
      else if (ms < 5 * 60_000) tEl.classList.add('warn');
    }, () => finalize(root, body, exam, answers, startedAt, state, true));

    body.querySelector('#finish').addEventListener('click', () => {
      timer.cancel();
      finalize(root, body, exam, answers, startedAt, state, false);
    });
  }

  function countWords(s) {
    return (s.trim().match(/\S+/g) || []).length;
  }

  function validate(e) {
    return e && e.teil1 && Array.isArray(e.teil1.fields) && e.teil1.fields.length >= 5
      && e.teil2 && Array.isArray(e.teil2.points) && e.teil2.points.length === 3;
  }

  async function finalize(root, body, exam, answers, startedAt, state, timeUp) {
    body.querySelector('#finish').disabled = true;
    body.insertAdjacentHTML('beforeend', `<div class="muted" id="grading"><span class="spinner"></span> Auswertung laeuft (Claude)...</div>`);

    let result;
    try {
      result = await Api.evaluateWriting(exam, answers);
    } catch (e) {
      body.querySelector('#grading').innerHTML = `<span class="error">Auswertung fehlgeschlagen: ${Util.escapeHtml(e.message)}</span>`;
      result = { teil1: { max: 5, score: 0 }, teil2: { max: 5, score: 0 }, total: { max: 10, score: 0 }, error: e.message };
    }

    const finishedAt = Date.now();
    const sectionRecord = {
      kind: 'writing', exam, answers, result, timeUp,
      startedAt, finishedAt, durationMs: finishedAt - startedAt,
    };

    if (state.run) {
      state.run.sections.writing = sectionRecord;
      const score = (result.total && result.total.score) || 0;
      const max = (result.total && result.total.max) || 10;
      state.run.sections.writing.result = { ...result, score, max };
      ListeningSection.advanceFullRun
        ? await ListeningSection.advanceFullRun(state)
        : (location.hash = '#/');
    } else {
      const score = (result.total && result.total.score) || 0;
      const max = (result.total && result.total.max) || 10;
      sectionRecord.result = { ...result, score, max };
      const id = await Storage.saveExam({
        kind: 'writing', startedAt, finishedAt,
        sections: { writing: sectionRecord },
        totals: { score, max },
      });
      location.hash = '#/results/' + id;
    }
  }

  global.WritingSection = { render };
})(window);
