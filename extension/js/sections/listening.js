// Hoeren module — audio-paced. Teil 1 & 3 played twice, Teil 2 played once.

(function (global) {
  async function render(root, state) {
    root.innerHTML = `
      <div class="section-head">
        <div>
          <div class="crumb"><a href="#/">Start</a> &rsaquo; Hoeren</div>
          <h2>Hoeren</h2>
        </div>
        <div id="timer-pill" class="timer">--:--</div>
      </div>
      <div id="lst-body" class="card"><span class="spinner"></span> Pruefung wird generiert...</div>
    `;

    let exam;
    try { exam = await Api.generateListening(); }
    catch (e) { root.querySelector('#lst-body').innerHTML = `<div class="error">${Util.escapeHtml(e.message)}</div>`; return; }

    if (!validate(exam)) {
      root.querySelector('#lst-body').innerHTML = `<div class="error">Ungueltige Pruefungsdaten erhalten. Bitte erneut versuchen.</div>`;
      return;
    }

    const startedAt = Date.now();
    const answers = { teil1: Array(6).fill(null), teil2: Array(4).fill(null), teil3: Array(5).fill(null) };
    const body = root.querySelector('#lst-body');

    body.innerHTML = `
      <p>Sie hoeren jetzt 15 kurze Aufnahmen. Bitte beantworten Sie die Fragen waehrend oder direkt nach jeder Aufnahme.
      Klicken Sie auf <em>Aufnahme starten</em>, sobald Sie bereit sind. Die Pruefung kann nicht pausiert werden.</p>
      <div class="row"><button class="btn" id="begin">Aufnahme starten</button></div>
      <div id="stage" class="hidden">
        <div class="audio-stage" id="audio-stage"><div class="pulse"></div><span id="audio-label">Bereit.</span></div>
        <div id="items"></div>
      </div>
      <div id="finish-row" class="row hidden" style="margin-top: 12px;">
        <button class="btn" id="finish">Auswertung anzeigen</button>
      </div>
    `;

    body.querySelector('#begin').addEventListener('click', async () => {
      body.querySelector('#begin').disabled = true;
      body.querySelector('#stage').classList.remove('hidden');

      // Light timer just to display elapsed; section is audio-paced.
      const tEl = root.querySelector('#timer-pill');
      const tStart = Date.now();
      const ticker = setInterval(() => { tEl.textContent = Timer.format(Date.now() - tStart); }, 500);

      try {
        await runTeil1(body, exam.teil1, answers.teil1);
        await runTeil2(body, exam.teil2, answers.teil2);
        await runTeil3(body, exam.teil3, answers.teil3);
      } catch (e) {
        appendBlock(body, `<div class="error">Audio-Fehler: ${Util.escapeHtml(e.message)}</div>`);
      } finally {
        clearInterval(ticker);
      }
      body.querySelector('#finish-row').classList.remove('hidden');
    });

    body.querySelector('#finish').addEventListener('click', async () => {
      const result = score(exam, answers);
      const finishedAt = Date.now();
      const sectionRecord = {
        kind: 'listening', exam, answers, result,
        startedAt, finishedAt, durationMs: finishedAt - startedAt,
      };

      if (state.run) {
        state.run.sections.listening = sectionRecord;
        await advanceFullRun(state);
      } else {
        const id = await Storage.saveExam({
          kind: 'listening', startedAt, finishedAt,
          sections: { listening: sectionRecord },
          totals: { score: result.score, max: result.max },
        });
        location.hash = '#/results/' + id;
      }
    });
  }

  async function runTeil1(body, items, answers) {
    appendBlock(body, `<h3>Teil 1 — Dialoge</h3><p class="muted">Sie hoeren 6 kurze Gespraeche. Jede Aufnahme wird zweimal gespielt.</p>`);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const id = `t1-${i}`;
      appendBlock(body, renderMC(id, `Aufgabe ${i + 1}: ${it.context}`, it.question, it.options));
      await speakItem(body, `Aufnahme ${i + 1}.`, () => Speech.speakDialogue(it.dialogue));
      await Speech.sleep(800);
      await speakItem(body, `Wiederholung.`, () => Speech.speakDialogue(it.dialogue));
      bindMC(body, id, (key) => { answers[i] = key; });
    }
  }

  async function runTeil2(body, items, answers) {
    appendBlock(body, `<h3>Teil 2 — Ansagen</h3><p class="muted">Sie hoeren 4 oeffentliche Ansagen. Jede Aufnahme wird <strong>nur einmal</strong> gespielt.</p>`);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const id = `t2-${i}`;
      appendBlock(body, renderRF(id, `Aufgabe ${i + 1}: ${it.context}`, it.statement));
      await speakItem(body, `Ansage ${i + 1}.`, () => Speech.speak(it.announcement));
      bindRF(body, id, (val) => { answers[i] = val; });
    }
  }

  async function runTeil3(body, items, answers) {
    appendBlock(body, `<h3>Teil 3 — Mitteilungen</h3><p class="muted">Sie hoeren 5 Nachrichten. Jede Aufnahme wird zweimal gespielt.</p>`);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const id = `t3-${i}`;
      appendBlock(body, renderMC(id, `Aufgabe ${i + 1}: ${it.context}`, it.question, it.options));
      await speakItem(body, `Nachricht ${i + 1}.`, () => Speech.speak(it.message));
      await Speech.sleep(800);
      await speakItem(body, `Wiederholung.`, () => Speech.speak(it.message));
      bindMC(body, id, (key) => { answers[i] = key; });
    }
  }

  function appendBlock(body, html) {
    const items = body.querySelector('#items');
    const div = document.createElement('div');
    div.innerHTML = html;
    items.appendChild(div);
    div.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function speakItem(body, label, fn) {
    const lab = body.querySelector('#audio-label');
    lab.textContent = label;
    await fn();
    lab.textContent = 'Beantworten Sie die Frage. Naechste Aufnahme startet automatisch.';
    await Speech.sleep(1500);
  }

  function renderMC(id, header, question, options) {
    const opts = options.map((o) => `
      <label class="opt">
        <input type="radio" name="${id}" value="${o.key}">
        <span><strong>${o.key.toUpperCase()})</strong> ${Util.escapeHtml(o.label)}</span>
      </label>`).join('');
    return `<div class="item" id="${id}">
      <div class="muted">${Util.escapeHtml(header)}</div>
      <div><strong>${Util.escapeHtml(question)}</strong></div>
      ${opts}
    </div>`;
  }

  function bindMC(body, id, onChange) {
    body.querySelectorAll(`#${id} input[type=radio]`).forEach((r) => {
      r.addEventListener('change', () => onChange(r.value));
    });
  }

  function renderRF(id, header, statement) {
    return `<div class="item" id="${id}">
      <div class="muted">${Util.escapeHtml(header)}</div>
      <div><strong>${Util.escapeHtml(statement)}</strong></div>
      <label class="opt"><input type="radio" name="${id}" value="richtig"> Richtig</label>
      <label class="opt"><input type="radio" name="${id}" value="falsch"> Falsch</label>
    </div>`;
  }

  function bindRF(body, id, onChange) {
    body.querySelectorAll(`#${id} input[type=radio]`).forEach((r) => {
      r.addEventListener('change', () => onChange(r.value));
    });
  }

  function validate(e) {
    return e && Array.isArray(e.teil1) && e.teil1.length === 6
      && Array.isArray(e.teil2) && e.teil2.length === 4
      && Array.isArray(e.teil3) && e.teil3.length === 5;
  }

  function score(exam, answers) {
    let s = 0;
    let breakdown = { teil1: [], teil2: [], teil3: [] };

    exam.teil1.forEach((it, i) => {
      const ok = (answers.teil1[i] || '').toLowerCase() === String(it.answer).toLowerCase();
      if (ok) s++;
      breakdown.teil1.push({ given: answers.teil1[i], correct: it.answer, ok });
    });
    exam.teil2.forEach((it, i) => {
      const ok = (answers.teil2[i] || '').toLowerCase() === String(it.answer).toLowerCase();
      if (ok) s++;
      breakdown.teil2.push({ given: answers.teil2[i], correct: it.answer, ok });
    });
    exam.teil3.forEach((it, i) => {
      const ok = (answers.teil3[i] || '').toLowerCase() === String(it.answer).toLowerCase();
      if (ok) s++;
      breakdown.teil3.push({ given: answers.teil3[i], correct: it.answer, ok });
    });

    return { score: s, max: 15, breakdown };
  }

  async function advanceFullRun(state) {
    state.run.cursor++;
    if (state.run.cursor < state.run.order.length) {
      location.hash = '#/' + state.run.order[state.run.cursor];
    } else {
      await finalizeFullRun(state);
    }
  }

  async function finalizeFullRun(state) {
    const finishedAt = Date.now();
    const totals = Object.values(state.run.sections).reduce((acc, s) => {
      acc.score += s.result.score; acc.max += s.result.max; return acc;
    }, { score: 0, max: 0 });
    const id = await Storage.saveExam({
      kind: 'full',
      startedAt: state.run.startedAt,
      finishedAt,
      sections: state.run.sections,
      totals,
    });
    state.run = null;
    location.hash = '#/results/' + id;
  }

  global.ListeningSection = { render, advanceFullRun, finalizeFullRun };
})(window);
