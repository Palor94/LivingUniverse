const el = id => document.getElementById(id);
const fields = ['brief', 'appearance', 'outfit'];
const caps = { brief: 8000, appearance: 8000, outfit: 2000 };
const pair = { sourceLanguage: 'hu', targetLanguage: 'en' };
const cache = new WeakMap();
let rows = [], account, selected, translator, view = 0, load = 0;

async function get(route) {
  const response = await fetch(route);
  if (!response.ok) {
    const details = await response.json().catch(() => null);
    throw Error(details?.error || 'Sikertelen betöltés (' + response.status + ').');
  }
  return response.json();
}

function render() {
  const q = el('search').value.toLocaleLowerCase('hu');
  el('list').replaceChildren(...rows.filter(r => r.name.toLocaleLowerCase('hu').includes(q)).map(row => {
    const button = document.createElement('button');
    button.textContent = row.name;
    button.setAttribute('aria-current', String(row === selected));
    button.onclick = () => choose(row);
    return button;
  }));
  const inAccount = account?.some(p => p.name === selected?.name);
  el('status').textContent = rows.length + ' helyi karakter' + (account ? ' · ' + account.length + ' persona a Sogni-fiókban' +
    (selected ? ' · ' + (inAccount ? 'A karakter megtalálható a fiókban.' : 'A karakter még nincs a fiókban.') : '') : '');
}

function fitEnglish(lines, cap) {
  const full = lines.join('\n\n');
  if (full.length <= cap) return full;
  const essential = /\b(?:penis|cock|shaft|glans|foreskin|testicles?|scrotum|pubic|groin|circumci\w*|erect\w*|flaccid|girth|cm|mm|sexual\w*|preferences?|orientat\w*|consent|boundar\w*|attraction|intimacy|kinks?|anal|oral)\b/i;
  const profile = /biograph|personalit|appearance|occupation|identity|face|hair|eyes|build|outfit/i;
  const pieces = lines.flatMap(line => {
    const split = line.indexOf(' — ');
    const label = split < 0 ? '' : line.slice(0, split + 3);
    const body = line.slice(label.length);
    return (body.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)|.+/gu) || [body]).map((part, i) => ({
      text: (i === 0 ? label : '') + part.trim(),
      rank: essential.test(label + part) ? 0 : profile.test(label + part) ? 1 : 2
    }));
  });
  const chosen = new Set(), seen = new Set();
  let length = 0;
  for (const rank of [0, 1, 2]) {
    for (const [i, piece] of pieces.entries()) {
      if (piece.rank !== rank || seen.has(piece.text)) continue;
      if (length + piece.text.length + 2 > cap) continue;
      chosen.add(i);
      seen.add(piece.text);
      length += piece.text.length + 2;
    }
  }
  const result = pieces.filter((_, i) => chosen.has(i)).map(p => p.text).join('\n\n');
  if (!result) throw Error('A fordítás kézi rövidítést igényel.');
  return result;
}

async function english(row) {
  if (cache.has(row)) return cache.get(row);
  const result = {};
  for (const key of fields) {
    const paragraphs = (row[key] || '').split(/\n+/u).filter(Boolean);
    const lines = [];
    for (const paragraph of paragraphs) {
      const translated = (await translator.translate(paragraph)).trim();
      if (!translated) throw Error('A fordító üres szöveget adott vissza.');
      lines.push(translated);
    }
    result[key] = fitEnglish(lines, caps[key]);
    if (result[key].length > caps[key]) throw Error('Az angol szöveg hosszabb a Sogni mezőjénél. Rövidítés szükséges.');
  }
  cache.set(row, result);
  return result;
}

async function choose(row) {
  const current = ++view;
  selected = row;
  el('name').textContent = row?.name || '';
  for (const key of [...fields, 'aliases', 'overflow', 'photo']) el(key).value = row?.[key] || '';
  el('language-status').textContent = 'Magyar forrásszöveg';
  render();
  if (!row || !el('english').checked) return;
  for (const key of fields) el(key).value = '';
  el('language-status').textContent = 'Angol fordítás folyamatban…';
  try {
    const translated = await english(row);
    if (view !== current) return;
    for (const key of fields) el(key).value = translated[key];
    el('language-status').textContent = 'Angol Sogni-leírás';
  } catch (error) {
    if (view === current) el('language-status').textContent = error.message;
  }
}

async function reload() {
  const current = ++load, id = selected?.id;
  rows = [];
  await choose(null);
  try {
    const data = await get('/api/sogni-personas/local' + (el('creator').checked ? '?creator=1' : ''));
    if (load !== current) return;
    rows = data;
    await choose(rows.find(r => r.id === id) || rows[0]);
  } catch (error) {
    if (load === current) el('status').textContent = error.message;
  }
}
async function refresh() {
  try { account = await get('/api/sogni-personas/account'); render(); }
  catch (error) { el('status').textContent = error.message; }
}
el('english').onchange = async () => {
  if (el('english').checked && !translator) {
    el('english').disabled = true;
    try {
      if (!('Translator' in window)) throw Error('A helyi fordítás ezen a böngészőn nem érhető el.');
      el('language-status').textContent = 'A Chrome magyar–angol fordítójának betöltése…';
      translator = await Translator.create({ ...pair, monitor(monitor) {
        monitor.addEventListener('downloadprogress', event => {
          el('language-status').textContent = 'Nyelvi csomag letöltése · ' + Math.round(event.loaded * 100) + '%';
        });
      } });
    } catch (error) {
      el('english').checked = false;
      await choose(selected);
      el('language-status').textContent = 'A helyi fordító nem indult el. ' + error.message;
      return;
    } finally { el('english').disabled = false; }
  }
  await choose(selected);
};
el('refresh').onclick = refresh;
el('creator').onchange = reload;
el('search').oninput = render;
el('copy').onclick = () => navigator.clipboard.writeText(el('photo').value);
await Promise.all([reload(), refresh()]);
