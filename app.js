const $ = id => document.getElementById(id);
let data = [], timer, audio, selected, frame, textTimer;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const hideBoot = () => { $('boot').hidden = true; };
$('bootSkip').onclick = hideBoot;
const dialog = $('detail');

function beep() {
  if (!$('sound').checked) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = 880;
    g.gain.value = .035;
    o.connect(g);
    g.connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + .12);
  } catch {}
}

function finish(instant = false) {
  clearTimeout(timer);
  $('phase').textContent = 'ANALYSIS COMPLETE';
  $('result').hidden = false;
  $('skip').disabled = true;
  drawRadar(selected, instant);
  revealText(instant);
  dialog.classList.add('complete');
}

function open(p) {
  clearInterval(textTimer);
  selected = p;
  cancelAnimationFrame(frame);
  clearTimeout(timer);
  for (const k of ['name', 'type', 'tags']) $(k).textContent = p[k];
  $('desc').textContent = p.description;
  $('details').replaceChildren();
  for (const [label, value] of Object.entries(p.details || {})) {
    const h = document.createElement('h3');
    const text = document.createElement('p');
    h.textContent = label;
    text.textContent = value;
    $('details').append(h, text);
  }
  dialog.classList.remove('complete');
  $('phase').textContent = 'SCANNING…';
  $('result').hidden = true;
  $('skip').disabled = false;
  $('scan').style.animation = 'none';
  void $('scan').offsetWidth;
  $('scan').style.animation = '';
  dialog.showModal();
  beep();
  setTimeout(() => { if (dialog.open && selected === p && !$('skip').disabled) beep(); }, 350);
  setTimeout(() => { if (dialog.open && selected === p && !$('skip').disabled) beep(); }, 700);
  timer = setTimeout(finish, 1600);
}

function render() {
  const q = $('q').value.toLowerCase();
  $('grid').replaceChildren();
  data.filter(p => Object.values(p).join(' ').toLowerCase().includes(q))
    .forEach(p => {
      const b = document.createElement('button');
      b.className = 'card';
      const n = document.createElement('strong'), s = document.createElement('span');
      n.textContent = p.name;
      s.textContent = p.type;
      b.append(n, s);
      b.onclick = () => open(p);
      $('grid').append(b);
    });
}

$('q').oninput = render;
$('skip').onclick = () => finish(true);
$('close').onclick = () => dialog.close();
dialog.addEventListener('close', () => {
  clearTimeout(timer);
  cancelAnimationFrame(frame);
  clearInterval(textTimer);
});

fetch('data.json')
  .then(r => {
    if (!r.ok) throw Error();
    return r.json();
  })
  .then(d => {
    data = d;
    $('status').textContent = `DATABASE ONLINE / ${d.length}名`;
    render();
    $('bootText').textContent = `${d.length}名のデータを読み込みました`;
    $('bootBar').style.width = '100%';
    setTimeout(hideBoot, reduced.matches ? 0 : 900);
  })
  .catch(() => {
    hideBoot();
    $('status').textContent = '読み込み失敗：Webサーバー上で開いてください。';
  });

function drawRadar(person, instant = false) {
  cancelAnimationFrame(frame);
  const axes = ['交流', '情報共有', '提案', 'ユーモア', '気遣い', '実務報告'];
  const values = axes.map((_, i) => {
    const v = person?.scores?.[i];
    return Number.isInteger(v) && v >= 1 && v <= 5 ? v : null;
  });
  const point = (i, r) => [
    170 + Math.sin(i * Math.PI / 3) * r,
    125 - Math.cos(i * Math.PI / 3) * r
  ];
  const polygon = radii => radii.map((r, i) => point(i, r).join(',')).join(' ');
  let grid = '';
  for (let r = 1; r <= 5; r++) {
    grid += `<polygon points="${polygon(Array(6).fill(r * 18))}" fill="none" stroke="#36536b"/>`;
  }
  axes.forEach((label, i) => {
    const [x, y] = point(i, 90);
    const [lx, ly] = point(i, 110);
    grid += `<line x1="170" y1="125" x2="${x}" y2="${y}" stroke="#36536b"/>`;
    grid += `<text x="${lx}" y="${ly + 4}" text-anchor="middle" fill="#d4e4f2" font-size="12">${label}</text>`;
  });
  const complete = values.every(v => v !== null);
  $('scores').replaceChildren();
  const cells = axes.map(label => {
    const row = document.createElement('div');
    row.className = 'score';
    const name = document.createElement('span');
    name.textContent = label;
    const value = document.createElement('strong');
    row.append(name, value);
    $('scores').append(row);
    return value;
  });
  $('scoreNote').textContent = complete
    ? '語句の出現割合による参考値。能力や性格の優劣ではありません。'
    : '語句の出現割合による参考値。材料不足・該当語句なしは未判定。';
  function paint(t) {
    let shape = complete ? `<polygon points="${polygon(values.map(v => v * 18 * t))}" fill="#54d6c5" fill-opacity=".23" stroke="#79dcd3" stroke-width="2"/>` : '';
    values.forEach((v, i) => {
      cells[i].textContent = v === null ? '未判定' : `${Math.round(v * t)}/5`;
      if (v !== null) {
        const [x, y] = point(i, v * 18 * t);
        shape += `<circle cx="${x}" cy="${y}" r="3" fill="#aaffee"/>`;
      }
    });
    $('radar').innerHTML = grid + shape;
  }
  if (instant || values.every(v => v === null) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    paint(1);
    return;
  }
  const start = performance.now();
  function step(now) {
    const t = Math.min(1, (now - start) / 1000);
    paint(1 - (1 - t) ** 3);
    if (t < 1) frame = requestAnimationFrame(step);
  }
  paint(0);
  frame = requestAnimationFrame(step);
}

function revealText(instant) {
  clearInterval(textTimer);
  const nodes = [$('desc'), ...$('details').querySelectorAll('p')];
  const full = [selected.description, ...Object.values(selected.details || {})];
  nodes.forEach((node, i) => { node.textContent = full[i]; });
  if (instant || reduced.matches) return;
  nodes.forEach(node => { node.textContent = ''; });
  let i = 0, j = 0;
  textTimer = setInterval(() => {
    if (!dialog.open || i >= nodes.length) { clearInterval(textTimer); return; }
    j += 5;
    nodes[i].textContent = full[i].slice(0, j);
    if (j >= full[i].length) { i++; j = 0; }
  }, 18);
}

$('save').onclick = async () => {
  const p = selected;
  if (!p) return;
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  const lines = [p.tags, p.description, ...Object.entries(p.details || {}).map(([k,v]) => k + '：' + v), '語句の出現率による参考値。性格診断ではありません。'];
  const measure = canvas.getContext('2d');
  measure.font = '28px sans-serif';
  const wrapped = lines.map(line => {
    const out = [];
    let part = '';
    for (const ch of line) {
      if (measure.measureText(part + ch).width > 790) { out.push(part); part = ''; }
      part += ch;
    }
    out.push(part);
    return out;
  });
  canvas.height = Math.max(1300, 990 + wrapped.reduce((n, a) => n + a.length * 40 + 15, 0));
  const c = canvas.getContext('2d');
  c.fillStyle = '#101e30';
  c.fillRect(0, 0, 900, canvas.height);
  c.strokeStyle = '#79dcd3';
  c.strokeRect(20, 20, 860, canvas.height - 40);
  c.fillStyle = '#79dcd3';
  c.font = '26px sans-serif';
  c.fillText('NONAME / PERSONALITY SCANNER', 50, 80);
  c.fillStyle = '#ffffff';
  c.font = 'bold 54px sans-serif';
  c.fillText(p.name, 50, 155);
  c.font = '32px sans-serif';
  c.fillText(p.type, 50, 205);
  drawRadar(p, true);
  const svg = $('radar').cloneNode(true);
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svg.setAttribute('width', '680');
  svg.setAttribute('height', '500');
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], {type:'image/svg+xml'}));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    c.drawImage(img, 110, 220, 680, 500);
  } finally { URL.revokeObjectURL(url); }
  const axes = ['交流','情報共有','提案','ユーモア','気遣い','実務報告'];
  c.font = '28px sans-serif';
  axes.forEach((a,i) => c.fillText(a + '  ' + (p.scores[i] == null ? '未判定' : p.scores[i] + '/5'), 55 + (i%2)*430, 755 + Math.floor(i/2)*42));
  let y = 925;
  for (const group of wrapped) {
    for (const line of group) { c.fillText(line, 55, y); y += 40; }
    y += 15;
  }
  canvas.toBlob(blob => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = p.name + '.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
};
