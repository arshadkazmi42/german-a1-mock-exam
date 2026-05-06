// Lesen module — 25 minute strict countdown.

(function (global) {
  const DURATION_MS = 25 * 60 * 1000;

  async function render(root, state) {
    root.innerHTML = `
      <div class="section-head">
        <div>
          <div class="crumb"><a href="#/">Start</a> &rsaquo; Lesen</div>
          <h2>Lesen</h2>
        </div>
        <div id="timer-pill" class="timer">25:00</div>
      </div>
      <div id="rd-body" class="card"><span class="spinner"></span> Pruefung wird generiert...</div>
    `;

    let exam;
    try { exam = await Api.generateReading(); }
    catch (e) { root.querySelector('#rd-body').innerHTML = `<div class="error">${Util.escapeHtml(e.message)}</div>`; return; }
    if (!validate(exam)) { root.querySelector('#rd-body').innerHTML = `<div class="error">Ungueltige Pruefungsdaten.</div>`; return; }

    const body = root.querySelector('#rd-body');
    const startedAt = Date.now();
    const answers = {
      teil1: Array(exam.teil1.items.length).fill(null),
      teil2: Array(exam.teil2.items.length).fill(null),
      teil3: Array(exam.teil3.items.length).fill(null),
    };

    body.innerHTML = `
      <p class="muted">Bearbeiten Sie alle 15 Aufgaben innerhalb von 25 Minuten. Die Zeit kann nicht pausiert werden.</p>
      ${renderTeil1(exam.teil1)}
      ${renderTeil2(exam.teil2)}
      ${renderTeil3(exam.teil3)}
      <div class="row"><button class="btn" id="finish">Pruefung abgeben</button></div>
    `;

    bindAnswers(body, exam, answers);

    const tEl = root.querySelector('#timer-pill');
    const timer = Timer.start(DURATION_MS, (ms) => {
      tEl.textContent = Timer.format(ms);
      if (ms < 60_000) tEl.classList.add('danger');
      else if (ms < 5 * 60_000) tEl.classList.add('warn');
    }, () => {
      finalize(body, exam, answers, startedAt, state, true);
    });

    body.querySelector('#finish').addEventListener('click', () => {
      timer.cancel();
      finalize(body, exam, answers, startedAt, state, false);
    });
  }

  function renderTeil1(t1) {
    const texts = t1.texts.map((t, i) => `
      <div class="card">
        <h3>Text ${i + 1}: ${Util.escapeHtml(t.title || '')}</h3>
        <p>${Util.escapeHtml(t.body).replace(/\n/g, '<br>')}</p>
      </div>`).join('');
    const items = t1.items.map((it, i) => `
      <div class="item" id="t1-${i}">
        <div class="muted">Aufgabe ${i + 1} — Text ${(it.text_index ?? 0) + 1}</div>
        <div><strong>${Util.escapeHtml(it.statement)}</strong></div>
        <label class="opt"><input type="radio" name="t1-${i}" value="richtig"> Richtig</label>
        <label class="opt"><input type="radio" name="t1-${i}" value="falsch"> Falsch</label>
      </div>`).join('');
    return `<h3>Teil 1 — Kurztexte</h3>${texts}<div class="card">${items}</div>`;
  }

  function renderTeil2(t2) {
    const items = t2.items.map((it, i) => {
      const opts = it.options.map((o) => `
        <label class="opt">
          <input type="radio" name="t2-${i}" value="${o.key}">
          <span><strong>${o.key.toUpperCase()})</strong> ${Util.escapeHtml(o.label).replace(/\n/g, '<br>')}</span>
        </label>`).join('');
      return `<div class="item" id="t2-${i}">
        <div class="muted">Aufgabe ${i + 1}</div>
        <div><strong>${Util.escapeHtml(it.task)}</strong></div>
        ${opts}
      </div>`;
    }).join('');
    return `<h3>Teil 2 — Anzeigen</h3><div class="card">${items}</div>`;
  }

  function renderTeil3(t3) {
    const items = t3.items.map((it, i) => `
      <div class="item" id="t3-${i}">
        <div class="muted">Aufgabe ${i + 1} — ${Util.escapeHtml(it.context || '')}</div>
        <div style="white-space: pre-wrap; padding: 8px 10px; background: var(--panel-2); border: 1px dashed var(--border); border-radius: 6px;">${Util.escapeHtml(it.notice)}</div>
        <div style="margin-top: 8px;"><strong>${Util.escapeHtml(it.statement)}</strong></div>
        <label class="opt"><input type="radio" name="t3-${i}" value="richtig"> Richtig</label>
        <label class="opt"><input type="radio" name="t3-${i}" value="falsch"> Falsch</label>
      </div>`).join('');
    return `<h3>Teil 3 — Schilder &amp; Notizen</h3><div class="card">${items}</div>`;
  }

  function bindAnswers(body, exam, answers) {
    const wire = (prefix, arr) => {
      arr.forEach((_, i) => {
        body.querySelectorAll(`input[name="${prefix}-${i}"]`).forEach((inp) => {
          inp.addEventListener('change', () => { answers[prefix.replace('t', 'teil')][i] = inp.value; });
        });
      });
    };
    wire('t1', exam.teil1.items);
    wire('t2', exam.teil2.items);
    wire('t3', exam.teil3.items);
  }

  function score(exam, answers) {
    let s = 0;
    const breakdown = { teil1: [], teil2: [], teil3: [] };
    exam.teil1.items.forEach((it, i) => {
      const ok = (answers.teil1[i] || '').toLowerCase() === String(it.answer).toLowerCase();
      if (ok) s++; breakdown.teil1.push({ given: answers.teil1[i], correct: it.answer, ok });
    });
    exam.teil2.items.forEach((it, i) => {
      const ok = (answers.teil2[i] || '').toLowerCase() === String(it.answer).toLowerCase();
      if (ok) s++; breakdown.teil2.push({ given: answers.teil2[i], correct: it.answer, ok });
    });
    exam.teil3.items.forEach((it, i) => {
      const ok = (answers.teil3[i] || '').toLowerCase() === String(it.answer).toLowerCase();
      if (ok) s++; breakdown.teil3.push({ given: answers.teil3[i], correct: it.answer, ok });
    });
    return { score: s, max: 15, breakdown };
  }

  function validate(e) {
    return e && e.teil1 && Array.isArray(e.teil1.items) && e.teil1.items.length === 5
      && e.teil2 && Array.isArray(e.teil2.items) && e.teil2.items.length === 5
      && e.teil3 && Array.isArray(e.teil3.items) && e.teil3.items.length === 5;
  }

  async function finalize(body, exam, answers, startedAt, state, timeUp) {
    body.querySelector('#finish').disabled = true;
    const result = score(exam, answers);
    const finishedAt = Date.now();
    const sectionRecord = {
      kind: 'reading', exam, answers, result, timeUp,
      startedAt, finishedAt, durationMs: finishedAt - startedAt,
    };

    if (state.run) {
      state.run.sections.reading = sectionRecord;
      ListeningSection.advanceFullRun
        ? await ListeningSection.advanceFullRun(state)
        : (location.hash = '#/');
    } else {
      const id = await Storage.saveExam({
        kind: 'reading', startedAt, finishedAt,
        sections: { reading: sectionRecord },
        totals: { score: result.score, max: result.max },
      });
      location.hash = '#/results/' + id;
    }
  }

  global.ReadingSection = { render };
})(window);
