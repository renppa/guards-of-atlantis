/**
 * Guards of Atlantis – PK-seutu: yhteys sivuston ja Google Sheetin välillä.
 *
 * Liitä tämä taulukon Apps Script -editoriin (Laajennukset > Apps Script) ja
 * ota käyttöön verkkosovelluksena: Suorita käyttäjänä "Minä", käyttöoikeus "Kaikki".
 *
 * Yhteinen salasana: Projektin asetukset > Skriptin ominaisuudet > lisää ominaisuus SALASANA.
 * Jos ominaisuutta ei ole, otteluita voi lisätä ilman salasanaa.
 *
 * Toinen taulukko: lisää ominaisuus LAHDE, jonka arvo on toisen taulukon linkki. Sivusto näyttää silloin
 * myös sen GameLog-välilehden ottelut. Toista taulukkoa vain luetaan, eikä linkki näy sivustolla.
 *
 * Skripti osaa vain lukea GameLog-välilehden ja lisätä uusia rivejä sen loppuun.
 * Se ei muuta eikä poista olemassa olevia rivejä.
 */
const SHEET = 'GameLog';
const COLS = 44;             // A..AR
const MAX_PER_HOUR = 40;     // jarru roskalisäyksille
const MAX_WRONG = 100;       // vääriä salasanoja tunnissa

function doGet() {
  try {
    return json_({ ok: true, locked: !!password_(), matches: read_(), source: source_ });
  } catch (e) {
    return json_({ ok: false, error: String(e.message || e) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    if (!e || !e.postData || e.postData.contents.length > 10000) throw new Error('Virheellinen pyyntö');
    const m = JSON.parse(e.postData.contents);
    if (!passwordOk_(m.password)) return json_({ ok: false, code: 'password', locked: true, error: 'Väärä salasana' });
    const row = toRow_(m);
    lock.waitLock(20000);

    const cache = CacheService.getScriptCache();
    const id = 'id_' + String(m.id || '').replace(/[^\w-]/g, '').slice(0, 60);
    if (id !== 'id_' && cache.get(id)) return json_({ ok: true, duplicate: true, matches: read_() });

    const hour = 'h_' + Math.floor(Date.now() / 3600000);
    const used = Number(cache.get(hour) || 0);
    if (used >= MAX_PER_HOUR) throw new Error('Liian monta lisäystä tunnin sisällä, yritä myöhemmin uudelleen');

    const sh = sheet_();
    const at = sh.getLastRow() + 1;
    if (at > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 20);
    sh.getRange(at, 1, 1, COLS).setValues([row]);
    sh.getRange(at, 1).setNumberFormat('d.m.yyyy').setNote(NOTE);
    SpreadsheetApp.flush();

    cache.put(id, '1', 21600);
    cache.put(hour, String(used + 1), 3600);
    return json_({ ok: true, matches: read_() });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function password_() {
  return String(PropertiesService.getScriptProperties().getProperty('SALASANA') || '').trim();
}

function passwordOk_(given) {
  const right = password_();
  if (!right) return true;
  const cache = CacheService.getScriptCache();
  const k = 'w_' + Math.floor(Date.now() / 3600000);
  const wrong = Number(cache.get(k) || 0);
  if (wrong >= MAX_WRONG) throw new Error('Liian monta väärää salasanaa, yritä tunnin päästä uudelleen');
  if (String(given || '').trim() === right) return true;
  cache.put(k, String(wrong + 1), 3600);
  return false;
}

function sheet_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET);
  if (!sh) throw new Error('Välilehteä ' + SHEET + ' ei löydy');
  return sh;
}

let source_ = 'none';         // none = ei toista taulukkoa, ok = luettu, error = lukeminen ei onnistunut
const NOTE = 'Lisätty sivustolta';

function read_() {
  const own = rows_(SpreadsheetApp.getActiveSpreadsheet(), true);
  const link = String(PropertiesService.getScriptProperties().getProperty('LAHDE') || '').trim();
  if (!link) return own.map(function (m) { delete m.site; return m; });
  let shared = [];
  try {
    const id = (/\/d\/([\w-]{20,})/.exec(link) || [])[1] || link;
    shared = rows_(SpreadsheetApp.openById(id), false);
    source_ = 'ok';
  } catch (e) {
    console.error(e);
    source_ = 'error';
  }
  return merge_(shared, own);
}

function rows_(book, notes) {
  const sh = book.getSheetByName(SHEET);
  if (!sh) throw new Error('Välilehteä ' + SHEET + ' ei löydy');
  const last = sh.getLastRow();
  if (last < 2) return [];
  const tz = book.getSpreadsheetTimeZone();
  const note = notes ? sh.getRange(2, 1, last - 1, 1).getNotes() : [];
  const out = [];
  sh.getRange(2, 1, last - 1, COLS).getValues().forEach(function (r, i) {
    const date = dateOut_(r[0], tz);
    if (!date) return;
    out.push({
      row: i + 2, date: date, winner: text_(r[1]).toLowerCase(), condition: text_(r[2]).toLowerCase(),
      map: text_(r[3]).toLowerCase(), win: side_(r, 4), lose: side_(r, 24), site: notes && note[i][0] === NOTE
    });
  });
  return out;
}

/**
 * Yhdistää taulukot niin, ettei sama ottelu näy kahdesti. Jaetun taulukon rivi on aina se, joka näytetään.
 * Sivustolta lisätty ottelu jätetään pois vain, jos jaetussa taulukossa on täysin sama ottelu.
 * Muu oma rivi (vanha kopio) jätetään pois, jos samalta päivältä löytyy ottelu, jossa on vähintään puolet samoista pelaajista.
 */
function merge_(shared, own) {
  const free = shared.slice(), keep = [];
  const pairs = function (m) { return m.win.map(function (s) { return 'w' + s[0] + '|' + s[1]; }).concat(m.lose.map(function (s) { return 'l' + s[0] + '|' + s[1]; })).map(function (x) { return x.toLowerCase(); }).sort(); };
  const people = function (m) { return m.win.concat(m.lose).map(function (s) { return s[0].toLowerCase(); }); };
  const common = function (a, b) { const left = b.slice(); return a.filter(function (x) { const i = left.indexOf(x); if (i < 0) return false; left.splice(i, 1); return true; }).length; };
  const full = function (m) { return [m.date, m.winner, m.condition].concat(pairs(m)).join(';'); };
  own.filter(function (m) { return m.site; }).forEach(function (m) {
    const i = free.findIndex(function (x) { return full(x) === full(m); });
    if (i < 0) keep.push(m); else free.splice(i, 1);
  });
  own.filter(function (m) { return !m.site; }).forEach(function (m) {
    let best = -1, top = 0;
    free.forEach(function (x, i) {
      if (x.date !== m.date) return;
      const same = common(people(m), people(x));
      if (same * 2 < Math.max(people(m).length, people(x).length)) return;
      const score = same * 10 + common(pairs(m), pairs(x)) * 10 + (x.condition === m.condition ? 5 : 0) + (x.winner === m.winner ? 5 : 0);
      if (score > top) { top = score; best = i; }
    });
    if (best < 0) keep.push(m); else free.splice(best, 1);
  });
  return shared.concat(keep.map(function (m) { m.row += 100000; return m; })).map(function (m) { delete m.site; return m; });
}

function side_(r, start) {
  const out = [];
  for (let c = start; c < start + 20; c += 4) {
    if (text_(r[c]) || text_(r[c + 1])) out.push([text_(r[c]), text_(r[c + 1]), num_(r[c + 2]), num_(r[c + 3])]);
  }
  return out;
}

function text_(v) { return String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim(); }
function num_(v) { return v === '' || v === null || isNaN(Number(v)) ? null : Number(v); }

function dateOut_(v, tz) {
  if (v instanceof Date) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/.exec(text_(v));
  if (!m) return '';
  const y = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
  return y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
}

/** Tarkistaa ottelun ja muuttaa sen GameLog-riviksi. Kirjaimella alkavat nimet estävät kaavojen syötön. */
function toRow_(m) {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(m.date));
  if (!d) throw new Error('Päivämäärä puuttuu');
  const date = new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), 12);
  if (date.getMonth() !== Number(d[2]) - 1 || date.getFullYear() < 2015 || date.getTime() > Date.now() + 2 * 86400000) {
    throw new Error('Tarkista päivämäärä');
  }
  if (['blue', 'red'].indexOf(m.winner) < 0) throw new Error('Voittaja puuttuu');
  if (['kills', 'push', 'lane'].indexOf(m.condition) < 0) throw new Error('Voittotapa puuttuu');
  const row = [date, m.winner, m.condition, name_(m.map, 'Kartta')];
  const heroes = {};
  [m.win, m.lose].forEach(function (team) {
    if (!Array.isArray(team) || team.length < 1 || team.length > 5) throw new Error('Joukkueessa pitää olla 1–5 pelaajaa');
    for (let i = 0; i < 5; i++) {
      const s = team[i];
      if (!s) { row.push('', '', '', ''); continue; }
      const hero = name_(s[1], 'Hero');
      if (heroes[hero.toLowerCase()]) throw new Error(hero + ' on ottelussa kahdesti');
      heroes[hero.toLowerCase()] = true;
      row.push(name_(s[0], 'Pelaaja'), hero, stat_(s[2]), stat_(s[3]));
    }
  });
  return row;
}

function name_(v, label) {
  const s = text_(v);
  if (!/^\p{L}[\p{L}\p{N} .'’-]{0,29}$/u.test(s)) throw new Error(label + ': tarkista nimi "' + s.slice(0, 30) + '"');
  return s;
}

function stat_(v) {
  if (v === null || v === undefined || v === '') return '';
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 30) throw new Error('Tapot ja kuolemat: 0–30');
  return n;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
