/**
 * Guards of Atlantis – PK-seutu: yhteys sivuston ja Google Sheetin välillä.
 *
 * Liitä tämä taulukon Apps Script -editoriin (Laajennukset > Apps Script) ja
 * ota käyttöön verkkosovelluksena: Suorita käyttäjänä "Minä", käyttöoikeus "Kaikki".
 *
 * Yhteinen salasana: Projektin asetukset > Skriptin ominaisuudet > lisää ominaisuus SALASANA.
 * Jos ominaisuutta ei ole, otteluita voi lisätä ilman salasanaa.
 *
 * Skripti lukee GameLog-välilehteä, lisää rivejä sen loppuun ja muuttaa yhden ottelun rivin kerrallaan,
 * kun ottelua muokataan sivustolta. Sivustolta poistettu ottelu siirretään Poistetut-välilehdelle.
 *
 * Viikkohaku: kirjoita LAHDE_LINKKI-riville toisen taulukon osoite ja suorita kerran otaViikkohakuKayttoon.
 * Uudet ottelut kopioidaan siitä tähän taulukkoon joka keskiviikkoaamu. Toista taulukkoa vain luetaan.
 */
const LAHDE_LINKKI = '';     // älä tallenna osoitetta julkiseen repoon
const SHEET = 'GameLog';
const TRASH = 'Poistetut';
const COLS = 44;             // A..AR
const MAX_PER_HOUR = 40;     // jarru roskalisäyksille
const MAX_WRONG = 100;       // vääriä salasanoja tunnissa
const MAX_IMPORT = 20;       // enintään näin monta uutta ottelua yhdessä haussa

function doGet() {
  try {
    return json_({ ok: true, locked: !!password_(), edit: true, remove: true, matches: read_() });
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
    if (m.remove && !m.before) throw new Error('Virheellinen pyyntö');
    const row = m.remove ? null : toRow_(m);
    lock.waitLock(20000);

    const cache = CacheService.getScriptCache();
    const id = 'id_' + String(m.id || '').replace(/[^\w-]/g, '').slice(0, 60);
    if (id !== 'id_' && cache.get(id)) return json_({ ok: true, duplicate: true, matches: read_() });

    const hour = 'h_' + Math.floor(Date.now() / 3600000);
    const used = Number(cache.get(hour) || 0);
    if (used >= MAX_PER_HOUR) throw new Error('Liian monta tallennusta tunnin sisällä, yritä myöhemmin uudelleen');

    const sh = sheet_();
    const at = m.before ? findRow_(m.before) : sh.getLastRow() + 1;
    const today = Utilities.formatDate(new Date(), SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(), 'd.M.yyyy');
    if (m.remove) {
      trash_(sh, at, today);
    } else {
      if (at > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 20);
      sh.getRange(at, 1, 1, COLS).setValues([row]);
      const first = sh.getRange(at, 1).setNumberFormat('d.m.yyyy');
      if (m.before) {
        const old = String(first.getNote() || '').split('\n').filter(function (x) { return x && x.indexOf('Muokattu sivustolta') !== 0; });
        first.setNote(old.concat('Muokattu sivustolta ' + today).join('\n'));
      } else {
        first.setNote('Lisätty sivustolta');
      }
    }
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

/** Kopioi rivin Poistetut-välilehdelle ja poistaa sen vasta sitten otteluista. */
function trash_(sh, at, today) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let bin = ss.getSheetByName(TRASH);
  if (!bin) {
    bin = ss.insertSheet(TRASH, ss.getSheets().length);
    sh.getRange(1, 1, 1, COLS).copyTo(bin.getRange(1, 1, 1, COLS));
  }
  const to = bin.getLastRow() + 1;
  if (to > bin.getMaxRows()) bin.insertRowsAfter(bin.getMaxRows(), 20);
  sh.getRange(at, 1, 1, COLS).copyTo(bin.getRange(to, 1, 1, COLS));
  const first = bin.getRange(to, 1);
  first.setNote([first.getNote(), 'Poistettu sivustolta ' + today].filter(String).join('\n'));
  SpreadsheetApp.flush();
  sh.deleteRow(at);
}

/** Suorita tämä kerran editorista. Tekee ensimmäisen haun heti ja ajastaa seuraavat. */
function otaViikkohakuKayttoon() {
  if (LAHDE_LINKKI) PropertiesService.getScriptProperties().setProperty('LAHDE', LAHDE_LINKKI);
  const r = import_();
  lopetaViikkohaku();
  ScriptApp.newTrigger('haeUudetOttelut').timeBased().everyWeeks(1)
    .onWeekDay(ScriptApp.WeekDay.WEDNESDAY).atHour(6).inTimezone('Europe/Helsinki').create();
  console.log('Viikkohaku on käytössä. ' + report_(r));
}

/** Ajastettu haku. Tämän voi myös suorittaa käsin, jos ei halua odottaa. */
function haeUudetOttelut() {
  const r = import_();
  console.log(report_(r));
  // Virheestä Google lähettää taulukon omistajalle sähköpostin. Kelvolliset ottelut on jo tallennettu.
  if (r.bad.length) throw new Error(report_(r));
}

function lopetaViikkohaku() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'haeUudetOttelut') ScriptApp.deleteTrigger(t);
  });
}

function report_(r) {
  return 'Uusia otteluita lisättiin ' + r.added + '.' + (r.bad.length ? ' Lisäämättä jäi: ' + r.bad.join('; ') : '');
}

/** Kopioi toisesta taulukosta ne ottelut, joita täällä ei ole eikä ole aiemmin haettu. */
function import_() {
  const props = PropertiesService.getScriptProperties();
  const link = text_(props.getProperty('LAHDE'));
  const id = (/\/d\/([\w-]{20,})/.exec(link) || /^([\w-]{20,})$/.exec(link) || [])[1];
  if (!id) throw new Error('Toisen taulukon osoite puuttuu tai on virheellinen');
  const other = SpreadsheetApp.openById(id);
  if (id === SpreadsheetApp.getActiveSpreadsheet().getId()) throw new Error('Osoite on tämän taulukon oma osoite');
  const from = other.getSheetByName(SHEET);
  if (!from) throw new Error('Toisessa taulukossa ei ole välilehteä ' + SHEET);
  const head = from.getRange(1, 1, 1, COLS).getValues()[0].map(text_);
  if (head[0] !== 'Date' || head[4] !== 'WinP1' || head[24] !== 'LoseP1') throw new Error('Toisen taulukon sarakkeet ovat muuttuneet');

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const count = {};
    const src = readSheet_(from, other.getSpreadsheetTimeZone()).map(function (m) {
      const k = JSON.stringify([m.date, names_(m, 0), names_(m, 1)]);
      count[k] = (count[k] || 0) + 1;
      m.key = hash_(k + '#' + count[k]);
      return m;
    });
    const seen = String(props.getProperty('HAETUT') || '').split(',').filter(String);
    const own = read_();
    const bin = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TRASH);
    const gone = bin ? readSheet_(bin, SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone()) : [];
    // Ensin täsmälleen samat, sitten melkein samat. Yksi oma ottelu vastaa enintään yhtä toisen taulukon ottelua.
    [same_, similar_].forEach(function (test) {
      src.forEach(function (m) {
        if (m.found) return;
        const i = own.findIndex(function (o) { return test(m, o); });
        if (i >= 0) { own.splice(i, 1); m.found = true; }
      });
    });

    // Sivustolta poistettu ottelu ei palaa haussa.
    src.forEach(function (m) { if (!m.found && gone.some(function (o) { return same_(m, o); })) m.found = true; });

    const fresh = src.filter(function (m) { return !m.found && seen.indexOf(m.key) < 0; });
    if (fresh.length > MAX_IMPORT) throw new Error('Uusia rivejä olisi ' + fresh.length + '. Tarkista toinen taulukko, mitään ei lisätty.');
    const rows = [], bad = [];
    fresh.forEach(function (m) {
      try { rows.push(toRow_(m)); m.found = true; } catch (e) { bad.push('rivi ' + m.row + ' (' + m.date + '): ' + e.message); }
    });
    if (rows.length) {
      const sh = sheet_(), at = sh.getLastRow() + 1;
      if (at + rows.length > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), rows.length + 20);
      sh.getRange(at, 1, rows.length, COLS).setValues(rows);
      rows.forEach(function (_, i) { sh.getRange(at + i, 1).setNumberFormat('d.m.yyyy').setNote('Haettu toisesta taulukosta'); });
      SpreadsheetApp.flush();
    }
    src.forEach(function (m) { if (m.found && seen.indexOf(m.key) < 0) seen.push(m.key); });
    props.setProperty('HAETUT', seen.slice(-900).join(','));
    return { added: rows.length, bad: bad };
  } finally {
    lock.releaseLock();
  }
}

/** Ottelun pelaajat (0) tai herot (1) aakkosjärjestyksessä. */
function names_(m, i) {
  return m.win.concat(m.lose).map(function (p) { return p[i].toLowerCase(); }).filter(String).sort();
}

function same_(a, b) {
  return a.date === b.date && String(names_(a, 0)) === String(names_(b, 0)) && String(names_(a, 1)) === String(names_(b, 1));
}

/** Sama ottelu, vaikka pelaajan nimi tai osa heroista olisi kirjattu eri tavalla. Uusintaottelussa herot vaihtuvat. */
function similar_(a, b) {
  if (a.date !== b.date) return false;
  const x = names_(a, 1), y = names_(b, 1);
  const common = x.filter(function (h) { return y.indexOf(h) >= 0; }).length;
  if (x.length > 1 && common === x.length && x.length === y.length) return true;
  return String(names_(a, 0)) === String(names_(b, 0)) && common * 2 >= Math.min(x.length, y.length);
}

function hash_(t) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, t, Utilities.Charset.UTF_8)).slice(0, 8);
}

/** Etsii muokattavan rivin. Rivin pitää olla täsmälleen sellainen kuin muokkaaja sen näki, muuten mitään ei muuteta. */
function findRow_(before) {
  const same = read_().filter(function (x) { return sign_(x) === sign_(before); });
  const exact = same.filter(function (x) { return x.row === Number(before.row); });
  if (exact.length) return exact[0].row;
  if (same.length === 1) return same[0].row;   // rivi on siirtynyt esimerkiksi lajittelun takia
  throw new Error('Ottelua on muutettu taulukossa sen jälkeen, kun avasit sen. Päivitä sivu ja tee muutos uudelleen.');
}

function sign_(m) { return JSON.stringify([m.date, m.winner, m.condition, m.map, m.win, m.lose]); }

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

function read_() {
  return readSheet_(sheet_(), SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone());
}

function readSheet_(sh, tz) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  const out = [];
  sh.getRange(2, 1, last - 1, COLS).getValues().forEach(function (r, i) {
    const date = dateOut_(r[0], tz);
    if (!date) return;
    out.push({
      row: i + 2, date: date, winner: text_(r[1]).toLowerCase(), condition: text_(r[2]).toLowerCase(),
      map: text_(r[3]).toLowerCase(), win: side_(r, 4), lose: side_(r, 24)
    });
  });
  return out;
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
  if (/^\d{4}-\d{2}-\d{2}$/.test(text_(v))) return text_(v);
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
