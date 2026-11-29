// Kiosk checkout demo for systems/proto-connect.html.
// Scripted, no network: every word on the device is copied from the real
// kiosk software's labels and confirmation lines; the person and kit are
// fictional. The log beside the device shows what PROTO Connect records.
(function () {
  const K = document.getElementById('kiosk');
  const log = document.getElementById('klog');
  if (!K || !log) return;

  const $ = s => K.querySelector(s) || document.querySelector(s);
  const start = new Date(2026, 11, 7, 9, 41);
  let minute = 0;
  let timer = null;

  const hhmm = () => new Date(start.getTime() + minute * 60000)
    .toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  $('#kdate').textContent = start.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  $('#kclock').textContent = hhmm();

  // Log lines are built with textContent only; nothing here is markup.
  const write = msg => {
    const row = document.createElement('div');
    const t = document.createElement('time');
    t.textContent = hhmm();
    const s = document.createElement('span');
    s.textContent = msg;
    row.append(t, s);
    if (log.dataset.on !== '1') { log.textContent = ''; log.dataset.on = '1'; }
    log.append(row);
    while (log.children.length > 6) log.firstChild.remove();
  };

  const stop = () => { clearTimeout(timer); clearInterval(timer); };
  const show = v => {
    stop();
    K.querySelectorAll('.k-view').forEach(x => x.classList.toggle('on', x.dataset.v === v));
  };

  const done = (title, sub, receipt) => {
    $('#donetxt').textContent = title;
    $('#donesub').textContent = sub;
    const r = $('#rcpt');
    r.style.display = receipt ? '' : 'none';
    r.classList.remove('out');
    show('done');
    if (receipt) requestAnimationFrame(() => requestAnimationFrame(() => r.classList.add('out')));
  };

  const go = {
    tap() {
      minute++;
      write('Badge verified. Signed in: Jordan Lee.');
      show('choose');
      let n = 5;
      const cd = $('#cd');
      cd.textContent = 'Continuing in ' + n;
      timer = setInterval(() => {
        n--;
        cd.textContent = 'Continuing in ' + n;
        if (n <= 0) go.inv();
      }, 1000);
    },
    inv() { show('scan'); },
    connect() { write('Opened Jordan’s workspace on the shared screen.'); show('lock'); },
    clock() { write('Time clock: punched in. No session opened.'); show('lock'); },
    kit() { minute++; write('Scanned PBKT-0300-0000. Status: Ready.'); show('kit'); },
    take() {
      minute++;
      write('Checkout recorded: PBKT-0300-0000 to Jordan Lee.');
      done('Printing your loan receipt.', 'Bring it back to any kiosk.', true);
      timer = setTimeout(() => {
        $('#donetxt').textContent = 'PBKT-0300-0000 is yours.';
        $('#donesub').textContent = 'Tap out, or the kiosk locks itself.';
        write('Receipt printed. Kit shows "Out with Jordan Lee".');
        timer = setTimeout(() => { show('lock'); write('Session closed. Kiosk locked.'); }, 3200);
      }, 2600);
    },
    wrong() { show('wrong'); },
    audit() {
      minute++;
      write('Audit opened: counting against the kit recipe.');
      done('Audit started.', 'Scan each part in the kit.', false);
      timer = setTimeout(() => show('kit'), 2200);
    },
    logged(b) {
      minute++;
      write('Problem ticket opened: ' + b.dataset.why + '. Kit flagged Needs attention.');
      done('Logged. Thanks.', 'Someone on the team will pick it up.', false);
      timer = setTimeout(() => { show('lock'); write('Session closed. Kiosk locked.'); }, 2600);
    },
    lock() { write('Tapped out. Kiosk locked.'); show('lock'); }
  };

  K.addEventListener('click', e => {
    const b = e.target.closest('[data-go]');
    if (!b || !go[b.dataset.go]) return;
    stop();
    go[b.dataset.go](b);
  });
})();
