const $ = id => document.getElementById(id);
let data = [], timer, audio;
const dialog = $('detail');

function beep() {
  if (!$('sound').checked) return;

  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();

    const o = audio.createOscillator();
    const g = audio.createGain();

    o.frequency.value = 880;
    g.gain.value = .035;

    o.connect(g);
    g.connect(audio.destination);

    o.start();
    o.stop(audio.currentTime + .12);
  } catch {}
}

function finish() {
  clearTimeout(timer);

  $('phase').textContent = 'ANALYSIS COMPLETE';
  $('result').hidden = false;
  $('skip').disabled = true;
}

function open(p) {
  clearTimeout(timer);

  for (const k of ['name', 'type', 'tags']) {
    $(k).textContent = p[k];
  }

  $('desc').textContent = p.description;
  $('phase').textContent = 'SCANNING…';
  $('result').hidden = true;
  $('skip').disabled = false;

  $('scan').style.animation = 'none';
  void $('scan').offsetWidth;
  $('scan').style.animation = '';

  dialog.showModal();

  beep();

  timer = setTimeout(finish, 1600);
}

function render() {
  const q = $('q').value.toLowerCase();

  $('grid').replaceChildren();

  data
    .filter(p =>
      Object.values(p).join(' ').toLowerCase().includes(q)
    )
    .forEach(p => {
      const b = document.createElement('button');
      b.className = 'card';

      const n = document.createElement('strong');
      const s = document.createElement('span');

      n.textContent = p.name;
      s.textContent = p.type;

      b.append(n, s);
      b.onclick = () => open(p);

      $('grid').append(b);
    });
}

$('q').oninput = render;
$('skip').onclick = finish;
$('close').onclick = () => dialog.close();

dialog.addEventListener('close', () => {
  clearTimeout(timer);
});

fetch('data.json')
  .then(r => {
    if (!r.ok) throw Error();
    return r.json();
  })
  .then(d => {
    data = d;

    $('status').textContent =
      `DATABASE ONLINE / ${d.length}名`;

    render();
  })
  .catch(() => {
    $('status').textContent =
      '読み込み失敗：Webサーバー上で開いてください。';
  });
