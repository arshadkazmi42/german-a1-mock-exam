// Sprechen module. Uses webkitSpeechRecognition (de-DE) per task; per-task hard cap.

(function (global) {
  const TASK_LIMIT_MS = 60_000;

  async function render(root, state) {
    root.innerHTML = `
      <div class="section-head">
        <div>
          <div class="crumb"><a href="#/">Start</a> &rsaquo; Sprechen</div>
          <h2>Sprechen</h2>
        </div>
        <div id="timer-pill" class="timer">--:--</div>
      </div>
      <div id="sp-body" class="card"><span class="spinner"></span> Pruefung wird generiert...</div>
    `;

    let exam;
    try { exam = await Api.generateSpeaking(); }
    catch (e) { root.querySelector('#sp-body').innerHTML = `<div class="error">${Util.escapeHtml(e.message)}</div>`; return; }
    if (!validate(exam)) { root.querySelector('#sp-body').innerHTML = `<div class="error">Ungueltige Pruefungsdaten.</div>`; return; }

    const body = root.querySelector('#sp-body');
    const startedAt = Date.now();
    const answers = { teil1: { vorstellung: '', buchstabieren: '', zahl: '' }, teil2: [], teil3: [] };

    body.innerHTML = `
      <p class="muted">Mikrofon erforderlich. Pro Aufgabe haben Sie maximal 60 Sekunden. Sie koennen die Aufnahme manuell beenden.</p>
      <div id="stage"></div>
      <div id="finish-row" class="row hidden" style="margin-top: 12px;">
        <button class="btn" id="finish">Auswertung anfordern</button>
      </div>
    `;

    const stage = body.querySelector('#stage');

    try {
      // Teil 1
      stage.insertAdjacentHTML('beforeend', `<div class="card"><h3>Teil 1 — Sich vorstellen</h3>
        <p>${Util.escapeHtml(exam.teil1.instruction_de)}</p>
        <p>Sprechen Sie ueber: ${exam.teil1.prompts.map((p) => `<strong>${Util.escapeHtml(p)}</strong>`).join(', ')}.</p>
        <div id="t1a"></div>
      </div>`);
      answers.teil1.vorstellung = await runTask(stage.querySelector('#t1a'), 'Aufnahme starten');

      stage.insertAdjacentHTML('beforeend', `<div class="card"><h3>Teil 1 — Buchstabieren &amp; Zahl</h3>
        <p>${Util.escapeHtml(exam.teil1.follow_up.instruction_de)}</p>
        <p>Buchstabieren Sie: <strong>${Util.escapeHtml(exam.teil1.follow_up.spell_word)}</strong></p>
        <div id="t1b"></div>
        <p>Nennen Sie die Zahl: <strong>${exam.teil1.follow_up.say_number}</strong></p>
        <div id="t1c"></div>
      </div>`);
      answers.teil1.buchstabieren = await runTask(stage.querySelector('#t1b'), 'Buchstabieren aufnehmen');
      answers.teil1.zahl = await runTask(stage.querySelector('#t1c'), 'Zahl aufnehmen');

      // Teil 2
      stage.insertAdjacentHTML('beforeend', `<div class="card"><h3>Teil 2 — Thema: ${Util.escapeHtml(exam.teil2.thema)}</h3>
        <p>Bilden Sie zu jedem Stichwort eine Frage <em>oder</em> einen Satz.</p>
        <div id="t2"></div>
      </div>`);
      const t2c = stage.querySelector('#t2');
      for (let i = 0; i < exam.teil2.cards.length; i++) {
        const card = exam.teil2.cards[i];
        t2c.insertAdjacentHTML('beforeend', `<div class="item">
          <div class="muted">Karte ${i + 1}</div>
          <div><strong>Stichwort:</strong> ${Util.escapeHtml(card.stichwort)}</div>
          <div id="t2-${i}"></div>
        </div>`);
        const text = await runTask(stage.querySelector(`#t2-${i}`), `Karte ${i + 1} aufnehmen`);
        answers.teil2.push({ stichwort: card.stichwort, transcript: text });
      }

      // Teil 3
      stage.insertAdjacentHTML('beforeend', `<div class="card"><h3>Teil 3 — Bitten formulieren: ${Util.escapeHtml(exam.teil3.thema)}</h3>
        <p>Formulieren Sie zu jeder Karte eine hoefliche Bitte oder Aufforderung.</p>
        <div id="t3"></div>
      </div>`);
      const t3c = stage.querySelector('#t3');
      for (let i = 0; i < exam.teil3.cards.length; i++) {
        const card = exam.teil3.cards[i];
        t3c.insertAdjacentHTML('beforeend', `<div class="item">
          <div class="muted">Karte ${i + 1}</div>
          <div><strong>Bild:</strong> ${Util.escapeHtml(card.bild_beschreibung)}</div>
          <div id="t3-${i}"></div>
        </div>`);
        const text = await runTask(stage.querySelector(`#t3-${i}`), `Karte ${i + 1} aufnehmen`);
        answers.teil3.push({ bild_beschreibung: card.bild_beschreibung, transcript: text });
      }
    } catch (e) {
      stage.insertAdjacentHTML('beforeend', `<div class="error">Fehler: ${Util.escapeHtml(e.message)}</div>`);
    }

    body.querySelector('#finish-row').classList.remove('hidden');
    body.querySelector('#finish').addEventListener('click', () => finalize(body, exam, answers, startedAt, state));
  }

  function runTask(host, label) {
    return new Promise((resolve) => {
      host.innerHTML = `
        <div class="row" style="align-items: center;">
          <button class="btn" data-act="start">${Util.escapeHtml(label)}</button>
          <button class="btn danger hidden" data-act="stop">Aufnahme beenden</button>
          <span class="muted" data-role="hint"></span>
        </div>
        <div class="audio-stage hidden" data-role="stage"><div class="pulse"></div><span data-role="live"></span></div>
        <textarea data-role="text" placeholder="Transkript erscheint hier..." rows="3"></textarea>
      `;
      const startBtn = host.querySelector('[data-act=start]');
      const stopBtn  = host.querySelector('[data-act=stop]');
      const stage    = host.querySelector('[data-role=stage]');
      const live     = host.querySelector('[data-role=live]');
      const ta       = host.querySelector('[data-role=text]');
      const hint     = host.querySelector('[data-role=hint]');

      let rec;
      let cap;
      let done = false;

      function finishWith(text) {
        if (done) return;
        done = true;
        try { rec && rec.stop(); } catch (_e) {}
        clearTimeout(cap);
        startBtn.disabled = true;
        stopBtn.classList.add('hidden');
        stage.classList.add('hidden');
        ta.value = text;
        ta.disabled = true;
        resolve(text);
      }

      startBtn.addEventListener('click', () => {
        try {
          rec = Speech.createRecognizer();
        } catch (e) { hint.textContent = e.message; return; }

        startBtn.classList.add('hidden');
        stopBtn.classList.remove('hidden');
        stage.classList.remove('hidden');

        rec.onText(({ final, interim }) => {
          ta.value = final + (interim ? ' ' + interim : '');
          live.textContent = (interim || final || '...').slice(-80);
        });
        rec.onEnd(({ final }) => finishWith(final || ta.value));
        rec.start();
        cap = setTimeout(() => finishWith(ta.value), TASK_LIMIT_MS);
      });

      stopBtn.addEventListener('click', () => {
        try { rec && rec.stop(); } catch (_e) { finishWith(ta.value); }
      });
    });
  }

  function validate(e) {
    return e && e.teil1 && Array.isArray(e.teil1.prompts)
      && e.teil2 && Array.isArray(e.teil2.cards) && e.teil2.cards.length >= 4
      && e.teil3 && Array.isArray(e.teil3.cards) && e.teil3.cards.length >= 4;
  }

  async function finalize(body, exam, answers, startedAt, state) {
    body.querySelector('#finish').disabled = true;
    body.insertAdjacentHTML('beforeend', `<div class="muted" id="grading"><span class="spinner"></span> Auswertung laeuft (Claude)...</div>`);

    let result;
    try { result = await Api.evaluateSpeaking(exam, answers); }
    catch (e) {
      body.querySelector('#grading').innerHTML = `<span class="error">Auswertung fehlgeschlagen: ${Util.escapeHtml(e.message)}</span>`;
      result = { total: { max: 17, score: 0 }, error: e.message };
    }

    const finishedAt = Date.now();
    const score = (result.total && result.total.score) || 0;
    const max = (result.total && result.total.max) || 17;
    const sectionRecord = {
      kind: 'speaking', exam, answers,
      result: { ...result, score, max },
      startedAt, finishedAt, durationMs: finishedAt - startedAt,
    };

    if (state.run) {
      state.run.sections.speaking = sectionRecord;
      ListeningSection.finalizeFullRun
        ? await ListeningSection.finalizeFullRun(state)
        : (location.hash = '#/');
    } else {
      const id = await Storage.saveExam({
        kind: 'speaking', startedAt, finishedAt,
        sections: { speaking: sectionRecord },
        totals: { score, max },
      });
      location.hash = '#/results/' + id;
    }
  }

  global.SpeakingSection = { render };
})(window);
