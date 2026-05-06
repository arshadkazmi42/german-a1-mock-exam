(function (global) {
  async function render(root, _state, idArg) {
    const id = Number(idArg);
    if (!id) { root.innerHTML = `<div class="card error">Ungueltige Berichts-ID.</div>`; return; }
    const exam = await Storage.getExam(id);
    if (!exam) { root.innerHTML = `<div class="card error">Bericht nicht gefunden.</div>`; return; }

    const totals = exam.totals || {};
    const pct = totals.max ? Math.round((totals.score / totals.max) * 100) : null;

    root.innerHTML = `
      <div class="section-head">
        <div>
          <div class="crumb"><a href="#/">Start</a> &rsaquo; Bericht</div>
          <h2>Pruefungsbericht — ${Util.escapeHtml(exam.kind)}</h2>
        </div>
      </div>

      <section class="card">
        <h3>Gesamtergebnis</h3>
        <div class="kv">
          <div class="k">Datum</div><div>${new Date(exam.startedAt).toLocaleString('de-DE')}</div>
          <div class="k">Dauer</div><div>${Math.round(((exam.finishedAt || Date.now()) - exam.startedAt) / 60000)} min</div>
          <div class="k">Punkte</div><div>${totals.score ?? 0} / ${totals.max ?? 0} ${pct != null ? `(${pct}%)` : ''}</div>
        </div>
        ${pct != null ? `<div class="bar" style="margin-top: 10px;"><span style="width:${pct}%"></span></div>` : ''}
      </section>

      ${Object.entries(exam.sections || {}).map(([name, s]) => renderSection(name, s)).join('')}
    `;
  }

  function renderSection(name, s) {
    const result = s.result || {};
    const score = result.score ?? 0;
    const max = result.max ?? 0;

    let body = '';
    if (name === 'listening' || name === 'reading') {
      body = renderObjective(s);
    } else if (name === 'writing') {
      body = renderWriting(s);
    } else if (name === 'speaking') {
      body = renderSpeaking(s);
    }

    return `<section class="card">
      <h3>${prettyName(name)} — ${score} / ${max}</h3>
      ${body}
    </section>`;
  }

  function prettyName(n) {
    return ({ listening: 'Hoeren', reading: 'Lesen', writing: 'Schreiben', speaking: 'Sprechen' })[n] || n;
  }

  function renderObjective(s) {
    const b = (s.result && s.result.breakdown) || {};
    const block = (label, arr, exam) => {
      if (!arr) return '';
      const rows = arr.map((row, i) => {
        const cls = row.ok ? 'ok' : 'bad';
        return `<tr>
          <td>${i + 1}</td>
          <td>${Util.escapeHtml(String(row.given ?? '-'))}</td>
          <td>${Util.escapeHtml(String(row.correct ?? '-'))}</td>
          <td><span class="${row.ok ? 'ok' : 'error'}">${row.ok ? 'richtig' : 'falsch'}</span></td>
        </tr>`;
      }).join('');
      return `<h4>${label}</h4>
        <table class="report"><thead><tr><th>#</th><th>Antwort</th><th>Loesung</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
    };
    return block('Teil 1', b.teil1) + block('Teil 2', b.teil2) + block('Teil 3', b.teil3);
  }

  function renderWriting(s) {
    const r = s.result || {};
    if (r.error) return `<div class="error">${Util.escapeHtml(r.error)}</div>`;
    const t1 = r.teil1 || {}; const t2 = r.teil2 || {};
    const items = (t1.items || []).map((it, i) => `<tr>
      <td>${i + 1}</td><td>${Util.escapeHtml(it.label || '')}</td>
      <td>${Util.escapeHtml(String(it.given || ''))}</td>
      <td>${Util.escapeHtml(String(it.expected || ''))}</td>
      <td><span class="${it.correct ? 'ok' : 'error'}">${it.correct ? 'richtig' : 'falsch'}</span></td>
    </tr>`).join('');

    return `
      <h4>Teil 1 — Formular (${t1.score ?? 0} / ${t1.max ?? 5})</h4>
      <table class="report">
        <thead><tr><th>#</th><th>Feld</th><th>Antwort</th><th>Loesung</th><th></th></tr></thead>
        <tbody>${items}</tbody>
      </table>
      <h4 style="margin-top: 14px;">Teil 2 — Mitteilung (${t2.score ?? 0} / ${t2.max ?? 5})</h4>
      <div class="kv">
        <div class="k">Inhalt</div><div>${(t2.inhalt && t2.inhalt.score) ?? 0} / ${(t2.inhalt && t2.inhalt.max) ?? 3} — <span class="muted">${Util.escapeHtml((t2.inhalt && t2.inhalt.notes_de) || '')}</span></div>
        <div class="k">Form</div><div>${(t2.form && t2.form.score) ?? 0} / ${(t2.form && t2.form.max) ?? 2} — <span class="muted">${Util.escapeHtml((t2.form && t2.form.notes_de) || '')}</span></div>
      </div>
      <h4 style="margin-top: 14px;">Ihr Text</h4>
      <pre style="white-space: pre-wrap; background: var(--panel-2); padding: 10px; border: 1px solid var(--border); border-radius: 6px;">${Util.escapeHtml(s.answers && s.answers.teil2 || '')}</pre>
    `;
  }

  function renderSpeaking(s) {
    const r = s.result || {};
    if (r.error) return `<div class="error">${Util.escapeHtml(r.error)}</div>`;
    const t1 = r.teil1 || {}; const t2 = r.teil2 || {}; const t3 = r.teil3 || {};
    const t2rows = (t2.items || []).map((it, i) => `<tr>
      <td>${i + 1}</td><td>${Util.escapeHtml(it.stichwort || '')}</td>
      <td>${it.score ?? 0} / ${it.max ?? 1.5}</td>
      <td class="muted">${Util.escapeHtml(it.notes_de || '')}</td>
    </tr>`).join('');
    const t3rows = (t3.items || []).map((it, i) => `<tr>
      <td>${i + 1}</td><td>${Util.escapeHtml(it.bild_beschreibung || '')}</td>
      <td>${it.score ?? 0} / ${it.max ?? 1.5}</td>
      <td class="muted">${Util.escapeHtml(it.notes_de || '')}</td>
    </tr>`).join('');
    return `
      <h4>Teil 1 — Sich vorstellen (${t1.score ?? 0} / ${t1.max ?? 5})</h4>
      <div class="kv">
        <div class="k">Vorstellung</div><div>${(t1.vorstellung && t1.vorstellung.score) ?? 0} / ${(t1.vorstellung && t1.vorstellung.max) ?? 3} — <span class="muted">${Util.escapeHtml((t1.vorstellung && t1.vorstellung.notes_de) || '')}</span></div>
        <div class="k">Buchstabieren</div><div>${(t1.buchstabieren && t1.buchstabieren.score) ?? 0} / 1</div>
        <div class="k">Zahl</div><div>${(t1.zahl && t1.zahl.score) ?? 0} / 1</div>
      </div>
      <h4 style="margin-top: 14px;">Teil 2 — Information (${t2.score ?? 0} / ${t2.max ?? 6})</h4>
      <table class="report"><thead><tr><th>#</th><th>Stichwort</th><th>Punkte</th><th>Hinweise</th></tr></thead><tbody>${t2rows}</tbody></table>
      <h4 style="margin-top: 14px;">Teil 3 — Bitten (${t3.score ?? 0} / ${t3.max ?? 6})</h4>
      <table class="report"><thead><tr><th>#</th><th>Bild</th><th>Punkte</th><th>Hinweise</th></tr></thead><tbody>${t3rows}</tbody></table>
    `;
  }

  global.ResultsSection = { render };
})(window);
