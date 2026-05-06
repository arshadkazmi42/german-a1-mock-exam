(function (global) {
  async function render(root, state) {
    root.innerHTML = `
      <section class="card">
        <h2>Willkommen zur Mock-Pruefung</h2>
        <p class="muted">
          Diese Pruefung folgt dem offiziellen Format der <strong>Goethe-Zertifikat A1: Start Deutsch 1</strong>.
          Jede Pruefung wird neu durch Claude generiert. Es gibt keine Hilfe waehrend der Pruefung — keine Hinweise, kein Wiederholen einzelner Aufgaben.
        </p>
        <div class="row" style="margin-top: 12px;">
          <button class="btn" id="start-full">Komplette Pruefung starten</button>
          <button class="btn secondary" id="open-history">Verlauf &amp; Berichte</button>
        </div>
      </section>

      <section class="card">
        <h3>Einzelne Module ueben</h3>
        <div class="tile-grid">
          <div class="tile" data-go="#/listening">
            <h3>Hoeren</h3>
            <p>3 Teile, 15 Aufgaben — Audio (Web Speech), ca. 20 min.</p>
          </div>
          <div class="tile" data-go="#/reading">
            <h3>Lesen</h3>
            <p>3 Teile, 15 Aufgaben — 25 min Countdown.</p>
          </div>
          <div class="tile" data-go="#/writing">
            <h3>Schreiben</h3>
            <p>Formular + Mitteilung — 20 min Countdown.</p>
          </div>
          <div class="tile" data-go="#/speaking">
            <h3>Sprechen</h3>
            <p>Sich vorstellen + 2 Karten — Mikrofon erforderlich.</p>
          </div>
        </div>
      </section>

      <section class="card" id="history-card">
        <h3>Verlauf</h3>
        <div id="history-body"><span class="spinner"></span> Laden...</div>
      </section>
    `;

    root.querySelectorAll('[data-go]').forEach((el) => {
      el.addEventListener('click', () => { location.hash = el.getAttribute('data-go'); });
    });

    root.querySelector('#open-history').addEventListener('click', () => {
      document.getElementById('history-card').scrollIntoView({ behavior: 'smooth' });
    });

    root.querySelector('#start-full').addEventListener('click', () => {
      state.run = {
        startedAt: Date.now(),
        kind: 'full',
        order: ['listening', 'reading', 'writing', 'speaking'],
        cursor: 0,
        sections: {},
      };
      location.hash = '#/' + state.run.order[0];
    });

    await renderHistory(root);
  }

  async function renderHistory(root) {
    const body = root.querySelector('#history-body');
    let exams = [];
    try { exams = await Storage.listExams(); }
    catch (e) { body.innerHTML = `<div class="error">DB-Fehler: ${Util.escapeHtml(e.message)}</div>`; return; }
    if (!exams.length) { body.innerHTML = `<div class="muted">Noch keine Pruefungen abgelegt.</div>`; return; }

    const rows = exams.map((e) => {
      const d = new Date(e.startedAt).toLocaleString('de-DE');
      const totals = e.totals || {};
      const score = totals.score != null ? `${totals.score} / ${totals.max}` : '-';
      const pct = totals.max ? Math.round((totals.score / totals.max) * 100) : null;
      return `<tr>
        <td>${d}</td>
        <td>${Util.escapeHtml(e.kind || '')}</td>
        <td>${score}${pct != null ? ` (${pct}%)` : ''}</td>
        <td><a href="#/results/${e.id}">Bericht</a></td>
        <td><button class="btn secondary" data-del="${e.id}">Loeschen</button></td>
      </tr>`;
    }).join('');

    body.innerHTML = `
      <table class="report">
        <thead><tr><th>Datum</th><th>Typ</th><th>Punkte</th><th></th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;

    body.querySelectorAll('[data-del]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!confirm('Pruefungsbericht wirklich loeschen?')) return;
        await Storage.deleteExam(b.getAttribute('data-del'));
        renderHistory(root);
      });
    });
  }

  global.HomeSection = { render };
})(window);
