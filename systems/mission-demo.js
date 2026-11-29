// Mission feed demo for systems/how-i-build.html.
// Scripted, no network, invented data. The repositories, requests, files and
// test names are made up; the order of the steps and the rules (draft before
// code, risk label, approve, test gate, ship or halt, one-tap revert) are the
// real system's. Every string reaches the page through textContent only.
(function () {
  const feed = document.getElementById('mdfeed');
  const flow = document.querySelector('.md-flow svg');
  const picks = document.querySelectorAll('.md-pick button');
  if (!feed || !flow || !picks.length) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const MISSIONS = [
    {
      ref: 'm-0412', repo: 'inventory-app', from: 'A teammate',
      ask: 'Show when each storage bin was last audited, right on the bin page.',
      plan: 'Read the audit date the app already stores and show it as one line on the bin page.',
      approach: ['Reuse the existing audit records, no new data', 'Add a "Last audited" line to the bin page', 'Test the bin that has never been audited'],
      files: [['bins/page', false], ['bins/last-audit', false], ['bins/last-audit.test', false]],
      tier: ['green', 'GREEN · ordinary change'],
      tierWhy: 'Pages and a read-only query. No migration, sign-in, payments or deploy files.',
      steps: ['Read the repo map and the draft’s notes', 'Wrote the change', 'Wrote a test for a never-audited bin', 'Committed with Why: and Requested-by:'],
      commit: 'Show last-audited date on the bin page [m-0412]\n\nWhy: teammates kept asking when a bin was last counted.\nRequested-by: teammate',
      gate: [['Typecheck', 'ok', 'clean'], ['Unit tests', 'ok', '142 passed'], ['Build', 'ok', 'clean']],
      outcome: 'shipped'
    },
    {
      ref: 'm-0413', repo: 'course-pipeline', from: 'A teammate',
      ask: 'Store each sensor run’s calibration offset, so the weekly report can correct for drift.',
      plan: 'Add one column for the offset, fill it during ingest, and apply it when the report is built.',
      approach: ['Add an offset column, empty by default', 'Fill it during ingest', 'Apply it in the weekly report, with a test using a known drift'],
      files: [['migrations/0042_add_offset.sql', true], ['ingest/offset', false], ['report/weekly', false], ['report/weekly.test', false]],
      tier: ['red', 'RED · database migration'],
      tierWhy: 'It changes the database. Migrations are hard to take back, so this one gets read twice. Red is a label, not a wall: I still decide.',
      steps: ['Read the repo map and the draft’s notes', 'Wrote the migration, empty by default', 'Wrote the ingest and report change', 'Tested a run with a known 0.4 drift', 'Committed with Why: and Requested-by:'],
      commit: 'Store calibration offset per sensor run [m-0413]\n\nWhy: the weekly report drifted after sensors were swapped.\nRequested-by: teammate',
      gate: [['Typecheck', 'ok', 'clean'], ['Unit tests', 'ok', '88 passed'], ['Build', 'ok', 'clean']],
      outcome: 'shipped'
    },
    {
      ref: 'm-0414', repo: 'kiosk-fleet', from: 'A teammate',
      ask: 'Dim the kiosk screen after ten idle minutes, to save the panels overnight.',
      plan: 'Add an idle timer to the kiosk page that dims the screen and wakes it on any badge tap or scan.',
      approach: ['Add a ten minute idle timer', 'Wake on badge tap, scan or touch', 'Test that a badge tap resets the timer'],
      files: [['kiosk/idle-dim', false], ['kiosk/idle-dim.test', false], ['kiosk/page', false]],
      tier: ['yellow', 'YELLOW · device behavior'],
      tierWhy: 'Changes what every kiosk screen does. No migration, sign-in or deploy files.',
      steps: ['Read the repo map and the draft’s notes', 'Wrote the idle timer', 'Wrote the wake-up test', 'Committed with Why: and Requested-by:'],
      commit: 'Dim kiosk screen after ten idle minutes [m-0414]\n\nWhy: panels were lit all night in an empty lab.\nRequested-by: teammate',
      gate: [['Typecheck', 'ok', 'clean'], ['Unit tests', 'bad', '1 failed: badge tap resets idle timer'], ['Build', 'skip', 'not run']],
      outcome: 'halted'
    }
  ];

  let run = 0;          // bumped on every switch; a stale async step checks it and quits
  let current = 0;

  const wait = ms => new Promise(r => setTimeout(r, reduced.matches ? 0 : ms));

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  // Flow diagram: mark stages before `at` done and `at` current.
  const ORDER = ['request', 'draft', 'approve', 'mission', 'gate', 'deploy', 'live'];
  const setFlow = (at, opts = {}) => {
    const idx = ORDER.indexOf(at);
    flow.querySelectorAll('.fl-node').forEach(g => {
      const name = g.dataset.node;
      g.classList.remove('done', 'cur', 'halt');
      if (name === 'halt') { if (opts.halted) g.classList.add('halt'); return; }
      const i = ORDER.indexOf(name);
      if (opts.halted && i > 4) return;
      if (opts.finished ? i <= idx : i < idx) g.classList.add('done');
      else if (i === idx) g.classList.add('cur');
    });
    flow.querySelector('[data-edge="halt"]').classList.toggle('cur', !!opts.halted);
    flow.querySelector('[data-edge="revert"]').classList.toggle('cur', !!opts.reverted);
  };

  const meta = parts => {
    const m = el('div', 'md-meta');
    parts.forEach(p => m.append(el('span', null, p)));
    return m;
  };

  const add = node => { feed.append(node); return node; };

  function requestCard(m) {
    const c = el('div', 'md-card');
    c.append(meta(['Request', m.repo, m.from]), el('p', 'md-ask', m.ask));
    return c;
  }

  function draftCard(m) {
    const c = el('div', 'md-card');
    c.append(meta(['Draft change request', 'read-only pass, no code yet']));
    const chipRow = el('div', 'md-row');
    chipRow.style.marginTop = '0';
    chipRow.append(el('span', 'md-chip ' + m.tier[0], m.tier[1]));
    c.append(chipRow, el('p', null, m.plan));
    const ul = el('ul');
    m.approach.forEach(a => ul.append(el('li', null, a)));
    c.append(ul);
    const files = el('ul', 'md-files');
    files.setAttribute('aria-label', 'Expected files');
    m.files.forEach(([f, hot]) => files.append(el('li', hot ? 'hot' : null, f)));
    c.append(files, el('p', 'md-note', m.tierWhy));

    const row = el('div', 'md-row');
    const btn = el('button', 'md-btn', 'Approve');
    btn.type = 'button';
    row.append(btn, el('span', null, 'The real one comes by email. One tap.'));
    c.append(row);
    btn.addEventListener('click', () => approve(m, row));
    return c;
  }

  function stepList() { return el('ul', 'md-steps'); }

  function stepItem(state, label, note) {
    const li = el('li', state);
    li.append(el('i', null, state === 'ok' ? '✓' : state === 'bad' ? '✗' : '○'));
    li.append(el('span', null, label));
    if (note) li.append(el('small', null, note));
    if (state === 'ok') li.setAttribute('aria-label', label + ', passed' + (note ? ', ' + note : ''));
    if (state === 'bad') li.setAttribute('aria-label', label + ', failed, ' + note);
    if (state === 'skip') li.setAttribute('aria-label', label + ', ' + note);
    return li;
  }

  async function approve(m, row) {
    const me = run;
    const hadFocus = row.contains(document.activeElement);
    row.textContent = '';
    row.append(el('span', null, 'Approved. Mission ' + m.ref + ' starts.'));
    if (hadFocus) feed.focus({ preventScroll: true });
    setFlow('approve', { finished: true });

    await wait(500); if (me !== run) return;
    setFlow('mission');
    const mc = add(el('div', 'md-card'));
    mc.append(meta(['Mission ' + m.ref, m.repo, 'AI coding session']));
    const steps = stepList();
    mc.append(steps);
    for (const s of m.steps) {
      await wait(550); if (me !== run) return;
      steps.append(stepItem('ok', s));
    }
    mc.append(el('pre', 'md-commit', m.commit));

    await wait(600); if (me !== run) return;
    setFlow('gate');
    const gc = add(el('div', 'md-card'));
    gc.append(meta(['Test gate', 'runs on every change']));
    const checks = stepList();
    gc.append(checks);
    for (const [name, state, note] of m.gate) {
      await wait(state === 'skip' ? 200 : 700); if (me !== run) return;
      checks.append(stepItem(state, name, note));
    }

    await wait(500); if (me !== run) return;
    if (m.outcome === 'halted') {
      setFlow('gate', { halted: true });
      const rc = add(el('div', 'md-card halted'));
      const h = el('p', 'md-result', 'Halted. Emailed the failure.');
      h.tabIndex = -1;
      rc.append(h, el('p', null, 'Nothing reached the deploy branch. The failing test and its output are in the email, ready for the next try.'));
      if (hadFocus) h.focus({ preventScroll: true });
      return;
    }
    setFlow('live', { finished: true });
    const rc = add(el('div', 'md-card shipped'));
    const h = el('p', 'md-result', 'Shipped · live in ~5 min');
    const body = el('p', null, 'Pushed to the deploy branch. The production host pulls it on its next check.');
    rc.append(h, body);
    const rrow = el('div', 'md-row');
    const rb = el('button', 'md-btn ghost', 'Revert');
    rb.type = 'button';
    rrow.append(rb, el('span', null, 'Every shipped mission gets one.'));
    rc.append(rrow);
    rb.addEventListener('click', () => revert(rc, h, body, rrow));
    if (hadFocus) rb.focus({ preventScroll: true });
  }

  async function revert(card, head, body, row) {
    const me = run;
    const hadFocus = row.contains(document.activeElement);
    row.textContent = '';
    row.append(el('span', null, 'Reverting: undo commit, push, same five-minute check.'));
    setFlow('live', { finished: true, reverted: true });
    await wait(900); if (me !== run) return;
    card.className = 'md-card reverted';
    head.textContent = 'Reverted. Back to the previous version.';
    body.textContent = 'The undo went out the same way the change did: one commit, pushed, picked up on the next check.';
    head.tabIndex = -1;
    row.textContent = '';
    row.append(el('span', null, 'The change and its undo both stay in the history, with the reason.'));
    if (hadFocus) head.focus({ preventScroll: true });
  }

  function start(i) {
    run++;
    current = i;
    picks.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.m) === i)));
    feed.textContent = '';
    const m = MISSIONS[i];
    add(requestCard(m));
    add(draftCard(m));
    setFlow('draft');
  }

  picks.forEach(b => b.addEventListener('click', () => start(Number(b.dataset.m))));
  start(current);
})();
