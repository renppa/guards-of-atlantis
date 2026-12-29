(() => {
const { clean, key, normalize, compute } = GOA;
const API = (window.GOA_CONFIG?.apiUrl || "").trim();
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const COLOR = { blue: "Sininen", red: "Punainen" };
const COND = { kills: "Tapot", push: "Push", lane: "Lane" };
const COND_LONG = { kills: "voitto tapoilla", push: "puskemalla baseen", lane: "push counterit loppuivat" };
const HEROES = "Arien,Bain,Brogan,Brynn,Cutter,Dodger,Emmitt,Garrus,Gydion,Hanu,Ignatia,Min,Misa,Mortimer,Mrak,Nebhker,Razzle,Rowenna,Sabina,Silverarrow,Snorri,Swift,Takahide,Tali,Tigerclaw,Trinkets,Ursafar,Wasp,Whisper,Widget,Wuk,Xargatha".split(",");

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("goa." + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("goa." + k, JSON.stringify(v)); } catch { } }
};

let matches = [], all = null;
const filter = { year: "", map: "", size: "" };
const ui = { min: 3, sort: {}, mq: "", mshow: 20 };

/* ---------- muotoilut ---------- */
const pct = x => Math.round(x * 100) + " %";
const dec = (x, n = 2) => x === null || x === undefined ? "–" : x === Infinity ? "∞" : x.toFixed(n).replace(".", ",");
const day = d => { const [y, m, dd] = d.split("-"); return `${+dd}.${+m}.${y}`; };
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : "–";
const pl = n => `<a class="lnk" href="#/pelaajat/${encodeURIComponent(n)}">${esc(n)}</a>`;
const hl = n => `<a class="lnk" href="#/herot/${encodeURIComponent(n)}">${esc(n)}</a>`;
const hex = n => `<span class="hex" aria-hidden="true">${esc(clean(n).slice(0, 2) || "?")}</span>`;
const wrCell = r => `<span class="wr"><span>${pct(r.wr)}</span><i style="--p:${r.wr * 100}%"></i></span>`;
const streak = n => n > 0 ? `${n} voittoa` : `${-n} tappiota`;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/* ---------- lajiteltavat taulukot ---------- */
const tables = {};
function table(id, cols, rows, sort) {
  tables[id] = { cols, rows, sort: ui.sort[id] || sort };
  return `<div class="scroll" data-table="${id}">${tableHtml(id)}</div>`;
}
function tableHtml(id) {
  const { cols, rows, sort: [sk, dir] } = tables[id];
  if (!rows.length) return `<p class="muted">Ei riittävästi otteluita näillä rajauksilla.</p>`;
  const v = r => { const c = cols.find(c => c.k === sk); const x = c?.v ? c.v(r) : r[sk]; return x ?? -Infinity; };
  const sorted = [...rows].sort((a, b) => {
    const x = v(a), y = v(b);
    const c = typeof x === "string" ? String(x).localeCompare(String(y), "fi") : x === y ? 0 : x < y ? -1 : 1;
    return c * dir || (b.g || 0) - (a.g || 0);
  });
  return `<table><thead><tr>${cols.map(c => `<th class="${c.l ? "l" : ""}" ${c.k === sk ? `aria-sort="${dir > 0 ? "ascending" : "descending"}"` : ""}><button data-sort="${c.k}" ${c.tip ? `data-tip="${esc(c.tip)}"` : ""}>${c.t}${c.k === sk ? (dir > 0 ? " ↑" : " ↓") : ""}</button></th>`).join("")}</tr></thead>
  <tbody>${sorted.map(r => `<tr>${cols.map(c => `<td class="${c.l ? "l" : ""}">${c.h ? c.h(r) : esc(r[c.k])}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}
const base = link => [
  { k: "name", t: "Nimi", l: 1, h: r => link(r.name) }, { k: "g", t: "Ottelut" }, { k: "w", t: "Voitot" },
  { k: "wr", t: "Voitto-%", h: wrCell }
];
const kdCols = [
  { k: "k", t: "Tapot" }, { k: "d", t: "Kuolemat" }, { k: "kd", t: "K/D", h: r => dec(r.kd), tip: "Tapot jaettuna kuolemilla. ∞ = ei yhtään kuolemaa." },
  { k: "kpg", t: "Tapot/ott.", h: r => dec(r.kpg), tip: "Vain ottelut, joista tapot on kirjattu." },
  { k: "dpg", t: "Kuol./ott.", h: r => dec(r.dpg), tip: "Vain ottelut, joista kuolemat on kirjattu." }
];
const small = (link, label) => [{ k: "name", t: label, l: 1, h: r => link(r.name) }, { k: "g", t: "Ottelut" }, { k: "w", t: "Voitot" }, { k: "wr", t: "Voitto-%", v: r => r.w / r.g, h: r => wrCell({ wr: r.w / r.g }) }];

/* ---------- kaaviot ---------- */
function hbars(rows, total) {
  const max = Math.max(...rows.map(r => r[1]), 1);
  return rows.map(([n, v]) => `<div class="hbar"><span>${esc(n)}</span><span><i style="width:${v / max * 100}%"></i></span><span>${v} (${pct(v / total)})</span></div>`).join("");
}
function monthChart(months) {
  const ks = Object.keys(months).sort(); if (!ks.length) return "";
  const list = []; let [y, m] = ks[0].split("-").map(Number); const end = ks[ks.length - 1];
  for (let i = 0; i < 240; i++) { const k = `${y}-${String(m).padStart(2, "0")}`; list.push([k, months[k] || 0]); if (k >= end) break; if (++m > 12) { m = 1; y++; } }
  const max = Math.max(...list.map(x => x[1]));
  return `<div class="cols" role="img" aria-label="Ottelut kuukausittain">${list.map(([k, v]) => `<div data-tip="${+k.slice(5)}/${k.slice(0, 4)}: ${v} ottelua">${v || ""}<i style="height:${v / max * 84}%"></i></div>`).join("")}</div>
  <div class="xl" aria-hidden="true">${list.map(([k], i) => `<span>${i === 0 || k.endsWith("-01") ? `${+k.slice(5)}/${k.slice(2, 4)}` : k.endsWith("-07") && i > 1 ? "7" : ""}</span>`).join("")}</div>`;
}
function eloChart(h) {
  if (h.length < 2) return `<p class="muted">Käyrä näkyy, kun otteluita on vähintään kaksi.</p>`;
  const W = 640, H = 220, L = 46, R = 50, T = 14, B = 26, pts = [{ r: 1000, d: 0, date: "" }, ...h];
  const lo = Math.floor(Math.min(...pts.map(p => p.r)) / 50) * 50, hi = Math.ceil(Math.max(...pts.map(p => p.r)) / 50) * 50 || lo + 50;
  const x = i => L + i / (pts.length - 1) * (W - L - R), y = v => T + (hi - v) / ((hi - lo) || 1) * (H - T - B);
  const step = hi - lo > 200 ? 100 : 50, grid = []; for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) grid.push(v);
  const bw = (W - L - R) / (pts.length - 1), last = pts[pts.length - 1];
  return `<svg class="line" viewBox="0 0 ${W} ${H}" role="img" aria-label="Rating otteluittain, nyt ${Math.round(last.r)}">
  ${grid.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="13" fill="var(--mut)">${v}</text>`).join("")}
  <polyline fill="none" stroke="var(--bar)" stroke-width="2" stroke-linejoin="round" points="${pts.map((p, i) => x(i) + "," + y(p.r)).join(" ")}"/>
  <circle cx="${x(pts.length - 1)}" cy="${y(last.r)}" r="5" fill="var(--bar)" stroke="var(--card)" stroke-width="2"/><text x="${x(pts.length - 1) + 10}" y="${y(last.r) + 5}" font-size="15" font-weight="600" fill="var(--ink)">${Math.round(last.r)}</text>
  <text x="${L}" y="${H - 6}" font-size="13" fill="var(--mut)">${day(h[0].date)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end" font-size="13" fill="var(--mut)">${day(last.date)}</text>
  ${pts.map((p, i) => i ? `<rect x="${x(i) - bw / 2}" y="0" width="${bw}" height="${H}" fill="transparent" data-tip="${day(p.date)}: ${Math.round(p.r)} (${p.d > 0 ? "+" : "−"}${Math.abs(Math.round(p.d))})"/>` : "").join("")}</svg>`;
}

/* ---------- ottelut ---------- */
function matchCard(m) {
  const lose = m.winner === "red" ? "blue" : "red";
  const kd = s => s.k === null && s.d === null ? "" : `<span class="kd" data-tip="${s.k ?? 0} tappoa, ${s.d ?? 0} kuolemaa">${s.k ?? 0} / ${s.d ?? 0}</span>`;
  const team = (t, c, label) => `<div class="team ${c}"><h3><span>${label}</span></h3>${t.map(s => `<div class="slot">${hex(s.hero)}<span>${s.player ? pl(s.player) : "–"}<small>${s.hero ? hl(s.hero) : "hero puuttuu"}</small></span>${kd(s)}</div>`).join("")}</div>`;
  return `<article class="card match"><div class="meta"><h3>${day(m.date)}</h3><span>${cap(m.map)}, ${m.win.length}–${m.lose.length}</span><span class="muted">${m.winner ? `Voitto: ${COND[m.condition] || "ei kirjattu"}` : "Tulosta ei kirjattu, ei mukana tilastoissa"}</span></div>
  <div class="vs">${team(m.win, m.winner || "", m.winner ? `${COLOR[m.winner]} voitti` : "Joukkue 1")}${team(m.lose, m.winner ? lose : "", m.winner ? COLOR[lose] : "Joukkue 2")}</div></article>`;
}

/* ---------- rajaukset ---------- */
const filtered = () => matches.filter(m => (!filter.year || m.date.startsWith(filter.year)) && (!filter.map || m.map === filter.map) && (!filter.size || Math.max(m.win.length, m.lose.length) === +filter.size));
const uniq = a => [...new Set(a)].filter(x => x !== "").sort();
function filters(min) {
  const sel = (k, label, opts) => `<label>${label}<select data-filter="${k}"><option value="">Kaikki</option>${opts.map(([v, t]) => `<option value="${esc(v)}" ${String(filter[k]) === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  return `<div class="filters">${sel("year", "Vuosi", uniq(matches.map(m => m.date.slice(0, 4))).reverse().map(y => [y, y]))}${sel("map", "Kartta", uniq(matches.map(m => m.map)).map(x => [x, cap(x)]))}${sel("size", "Joukkuekoko", uniq(matches.map(m => Math.max(m.win.length, m.lose.length))).map(n => [n, `${n} vs ${n}`]))}
  ${min ? `<label>Otteluita vähintään<select data-min>${[1, 3, 5, 10].map(n => `<option ${n === ui.min ? "selected" : ""}>${n}</option>`).join("")}</select></label>` : ""}</div>`;
}
const top = (t, f) => `<div class="top"><h1>${t}</h1>${f || ""}</div>`;

/* ---------- sivut ---------- */
function home() {
  const s = compute(filtered()), n = s.done.length;
  if (!n) return top("Yhteenveto", filters()) + `<p>Ei otteluita näillä rajauksilla.</p>`;
  const b = s.colors.blue || 0, r = s.colors.red || 0, rec = s.records;
  const names = (rows, f) => { const u = [...new Set(rows.map(f))]; return u.slice(0, 4).join(", ") + (u.length > 4 ? ` ja ${u.length - 4} muuta` : ""); };
  const recs = [
    [rec.kills, "Eniten tappoja yhdessä ottelussa", x => `${pl(x.player)} (${esc(x.hero)}, ${day(x.m.date)})`],
    [rec.deaths, "Eniten kuolemia yhdessä ottelussa", x => `${pl(x.player)} (${esc(x.hero)}, ${day(x.m.date)})`],
    [rec.bloody, "Verisin ottelu, tappoja yhteensä", x => day(x.date)],
    [rec.streak, "Pisin voittoputki", x => pl(x.name)], [rec.cold, "Pisin tappioputki", x => pl(x.name)],
    [rec.games, "Eniten otteluita", x => pl(x.name)], [rec.variety, "Eniten eri heroja", x => pl(x.name)], [rec.heroGames, "Pelatuin hero, otteluita", x => hl(x.name)]
  ].filter(x => x[0]);
  const lim = n >= 30 ? 5 : n >= 10 ? 3 : 1;
  const lead = Object.values(s.players).filter(p => p.g >= lim).sort((a, b) => b.elo - a.elo).slice(0, 8);
  const heroes = Object.values(s.heroes).filter(p => p.g >= lim).sort((a, b) => b.wr - a.wr || b.g - a.g).slice(0, 8);
  const ent = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
  return top("Yhteenveto", filters()) +
  `<div class="lane" role="img" aria-label="Sininen ${b} voittoa, punainen ${r} voittoa"><div style="flex:${b || .01}"><b>${b}</b>Sinisen voitot, ${pct(b / n)}</div><div style="flex:${r || .01}"><b>${r}</b>Punaisen voitot, ${pct(r / n)}</div></div>
  <div class="tiles">${[[n, "ottelua"], [s.nights, "pelipäivää"], [Object.keys(s.players).length, "pelaajaa"], [Object.keys(s.heroes).length, "eri heroa"], [s.kills, "kirjattua tappoa"], [dec(s.killMatches ? s.kills / s.killMatches : null, 1), "tappoa / ottelu"]].map(([v, t]) => `<div class="tile"><b>${v}</b><span>${t}</span></div>`).join("")}</div>
  <div class="grid">
  <section class="card"><h2>Pelaajien kärki</h2>${table("lead", [{ k: "name", t: "Pelaaja", l: 1, h: r => pl(r.name) }, { k: "elo", t: "Rating", h: r => Math.round(r.elo), tip: "Elo: alku 1000, voitto vahvempaa joukkuetta vastaan nostaa enemmän." }, { k: "g", t: "Ottelut" }, { k: "wr", t: "Voitto-%", h: wrCell }], lead, ["elo", -1])}<p class="muted small">Vähintään ${lim} ottelua.</p></section>
  <section class="card"><h2>Vahvimmat herot</h2>${table("hlead", [{ k: "name", t: "Hero", l: 1, h: r => hl(r.name) }, { k: "g", t: "Ottelut" }, { k: "wr", t: "Voitto-%", h: wrCell }], heroes, ["wr", -1])}<p class="muted small">Vähintään ${lim} ottelua.</p></section>
  <section class="card"><h2>Miten ottelut ratkeavat</h2>${hbars(ent(s.conds).map(([k, v]) => [COND[k], v]), n)}<h2 style="margin-top:24px">Kartat</h2>${hbars(ent(s.maps).map(([k, v]) => [cap(k), v]), n)}</section>
  <section class="card"><h2>Ennätykset</h2><dl class="rec">${recs.map(([x, t, f]) => `<div><b>${x.v}</b><span><dt>${t}</dt><dd>${names(x.rows, f)}</dd></span></div>`).join("")}</dl></section>
  <section class="card wide"><h2>Ottelut kuukausittain</h2>${monthChart(s.months)}</section></div>
  <h2 style="margin:32px 0 14px">Viimeisin ottelu</h2>${matchCard(s.done[n - 1])}`;
}

function listPage(kind) {
  const isP = kind === "players", s = compute(filtered()), link = isP ? pl : hl, n = s.done.length;
  const rows = Object.values(s[kind]).filter(p => p.g >= ui.min);
  const cols = isP
    ? [base(pl)[0], { k: "elo", t: "Rating", h: r => Math.round(r.elo), tip: "Elo: alku 1000, voitto vahvempaa joukkuetta vastaan nostaa enemmän." }, ...base(pl).slice(1), ...kdCols, { k: "streak", t: "Putki", h: r => streak(r.streak) }, { k: "best", t: "Pisin voittoputki" }, { k: "variety", t: "Eri heroja" }, { k: "fav", t: "Pelatuin hero", l: 1, h: r => hl(r.fav) }]
    : [...base(hl), { k: "pick", t: "Mukana", v: r => r.g, h: r => pct(r.g / n), tip: "Osuus otteluista, joissa hero oli mukana." }, ...kdCols, { k: "variety", t: "Eri pelaajia" }, { k: "fav", t: "Eniten pelannut", l: 1, h: r => pl(r.fav) }, { k: "last", t: "Viimeksi", h: r => day(r.last) }];
  const seen = new Set(Object.keys(s.heroes).map(key)), never = heroList().filter(h => !seen.has(key(h)));
  const pairs = (isP ? s.playerPairs : s.heroPairs).filter(p => p.g >= Math.max(ui.min, isP ? 3 : 2));
  return top(isP ? "Pelaajat" : "Herot", filters(true)) + `<section class="card">${table(kind, cols, rows, isP ? ["elo", -1] : ["wr", -1])}</section>
  ${!isP && never.length ? `<p class="muted">Ei vielä pelattu näillä rajauksilla: ${never.map(esc).join(", ")}</p>` : ""}
  <section class="card" style="margin-top:16px"><h2>${isP ? "Parit samassa joukkueessa" : "Heroparit samassa joukkueessa"}</h2>${table(kind + "Pairs", [{ k: "name", t: "Pari", l: 1, h: r => link(r.a) + " + " + link(r.b) }, { k: "g", t: "Ottelut" }, { k: "w", t: "Voitot" }, { k: "wr", t: "Voitto-%", h: wrCell }], pairs, ["wr", -1])}</section>`;
}

function detail(kind, name) {
  const isP = kind === "players", s = compute(filtered()), e = Object.values(s[kind]).find(x => key(x.name) === key(name));
  const back = `<p><a href="#/${isP ? "pelaajat" : "herot"}">${isP ? "Kaikki pelaajat" : "Kaikki herot"}</a></p>`;
  if (!e) return back + top(esc(name), filters()) + `<p>Ei tuloksellisia otteluita näillä rajauksilla.</p>`;
  const link = isP ? pl : hl, other = isP ? hl : pl;
  const tiles = [[e.g, "ottelua"], [pct(e.wr), `voittoja (${e.w}–${e.l})`], ...(isP ? [[Math.round(e.elo), "rating"]] : [[pct(e.g / s.done.length), "otteluista mukana"]]), [`${e.k} / ${e.d}`, "tapot / kuolemat"], [dec(e.kd), "K/D"], [dec(e.kpg), "tappoa / ottelu"], [e.best, "pisin voittoputki"], [e.variety, isP ? "eri heroa" : "eri pelaajaa"]];
  const split = (o, f) => Object.values(o).sort((a, b) => b.g - a.g).map(x => ({ ...x, label: f(x.name) }));
  const cond = [...split(e.maps, cap), ...split(e.colors, c => COLOR[c])];
  return back + top(esc(e.name), filters()) + `<div class="tiles">${tiles.map(([v, t]) => `<div class="tile"><b>${v}</b><span>${t}</span></div>`).join("")}</div>
  <div class="form" role="img" aria-label="Viimeiset ottelut: ${e.log.slice(-15).map(x => x.won ? "voitto" : "tappio").join(", ")}">${e.log.slice(-15).map(x => `<span class="${x.won ? "w" : ""}" data-tip="${day(x.m.date)}: ${x.won ? "voitto" : "tappio"}, ${esc(x.other.join(", "))}">${x.won ? "V" : "T"}</span>`).join("")}</div>
  <div class="grid">${isP ? `<section class="card wide"><h2>Rating otteluittain</h2>${eloChart(e.eloHist)}</section>` : ""}
  <section class="card"><h2>${isP ? "Herot" : "Pelaajat"}</h2>${table("d1", [...small(other, isP ? "Hero" : "Pelaaja"), { k: "k", t: "Tapot" }, { k: "d", t: "Kuolemat" }], Object.values(e.other), ["g", -1])}</section>
  <section class="card"><h2>Kartat ja puolet</h2>${table("d2", [{ k: "label", t: "", l: 1 }, ...small(link).slice(1)], cond, ["g", -1])}</section>
  <section class="card"><h2>Samassa joukkueessa</h2>${table("d3", small(link, isP ? "Pelaaja" : "Hero"), Object.values(e.mates), ["g", -1])}</section>
  <section class="card"><h2>Vastassa</h2>${table("d4", small(link, isP ? "Pelaaja" : "Hero"), Object.values(e.foes), ["g", -1])}<p class="muted small">Voitto-% kertoo, kuinka usein ${esc(e.name)} voitti.</p></section></div>
  <h2 style="margin:32px 0 14px">Ottelut</h2>${[...e.log].reverse().slice(0, 10).map(x => matchCard(x.m)).join("")}${e.g > 10 ? `<button class="btn sec" data-allm="${esc(e.name)}">Näytä kaikki ${e.g} ottelua</button>` : ""}`;
}

function matchPage() {
  return top("Ottelut", filters()) + `<label class="small muted">Hae pelaajan tai heron nimellä<input id="mq" type="search" value="${esc(ui.mq)}"></label><div id="mlist" style="margin-top:16px">${matchList()}</div>`;
}
function matchList() {
  const q = key(ui.mq), rows = filtered().filter(m => !q || [...m.win, ...m.lose].some(s => key(s.player).includes(q) || key(s.hero).includes(q))).reverse();
  return `<p class="muted">${rows.length} ottelua</p>` + rows.slice(0, ui.mshow).map(matchCard).join("") + (rows.length > ui.mshow ? `<button class="btn sec" data-more>Näytä lisää</button>` : "");
}

/* ---------- drafter ---------- */
const heroList = () => { const m = {}; for (const h of [...HEROES, ...Object.keys(all?.heroes || {})]) m[key(h)] = h; return Object.values(m).sort((a, b) => a.localeCompare(b, "fi")); };
const rnd = n => { const a = new Uint32Array(1), lim = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };
const dr = Object.assign({ mode: "heroes", count: 6, per: 1, off: [], players: [], result: null }, store.get("draft", {}));
const pool = () => heroList().filter(h => !dr.off.includes(key(h)));
const heroStat = h => { const e = all.heroes[h]; return e ? `${e.g} ott., voitto ${pct(e.wr)}` : "ei vielä pelattu"; };
function drafter() {
  const p = pool(), names = uniq([...Object.values(all.players).sort((a, b) => b.g - a.g).slice(0, 24).map(x => x.name), ...dr.players]);
  names.sort((a, b) => (all.players[b]?.g || 0) - (all.players[a]?.g || 0));
  const need = dr.players.length * dr.per, teams = dr.mode === "teams";
  const problem = teams ? (dr.players.length < 2 ? "Valitse vähintään kaksi pelaajaa." : dr.players.length > 10 ? "Pelaajia voi olla enintään 10." : need > p.length ? `Tarvitaan ${need} heroa, mutta valittuna on ${p.length}.` : "") : p.length < 1 ? "Valitse vähintään yksi hero." : "";
  const card = (h, i, pos) => `<div class="pick" style="--i:${i}">${hex(h)}<h3>${hl(h)}</h3><div class="small muted">${heroStat(h)}</div><button class="chip" data-swap="${pos}">Vaihda</button></div>`;
  let res = "";
  if (dr.result?.heroes && !teams) res = `<div class="draft">${dr.result.heroes.map((h, i) => card(h, i, i)).join("")}</div>`;
  if (dr.result?.teams && teams) res = `<div class="vs">${["blue", "red"].map(c => `<div class="card"><div class="team ${c}"><h3>${COLOR[c]}</h3>${dr.result.teams[c].map(x => `<div class="slot">${hex(x.heroes[0])}<span>${esc(x.player)}<small>${x.heroes.map(hl).join(" tai ")}</small></span></div>`).join("")}</div></div>`).join("")}</div><div class="acts"><button class="btn sec" data-tomatch>Siirrä ottelulomakkeelle</button></div>`;
  return top("Random drafter") + `<section class="card">
  <fieldset class="seg"><legend>Mitä arvotaan?</legend>${[["heroes", "Pelkät herot"], ["teams", "Joukkueet ja herot"]].map(([v, t]) => `<label><input type="radio" name="dmode" value="${v}" ${dr.mode === v ? "checked" : ""}><span>${t}</span></label>`).join("")}</fieldset>
  ${teams ? `<fieldset><legend>Pelaajat (${dr.players.length})</legend><div class="chips">${names.map(n => `<button class="chip" data-dplayer="${esc(n)}" aria-pressed="${dr.players.includes(n)}">${esc(n)}</button>`).join("")}</div>
  <form id="dadd" class="filters" style="margin:12px 0 20px"><input name="n" aria-label="Uusi pelaaja" placeholder="Muu pelaaja" maxlength="30" style="width:200px"><button class="btn sec">Lisää</button></form></fieldset>` : ""}
  <label for="dcount" style="font-weight:600;display:block;margin-bottom:8px">${teams ? "Hero-vaihtoehtoja per pelaaja" : "Heroja"}</label>
  <div class="step"><button class="btn sec" data-step="-1" aria-label="Vähemmän">−</button><input id="dcount" type="number" inputmode="numeric" min="1" max="${teams ? 5 : p.length}" value="${teams ? dr.per : dr.count}"><button class="btn sec" data-step="1" aria-label="Enemmän">+</button></div>
  <div class="acts"><button class="btn" data-draw ${problem ? "disabled" : ""}>${teams ? "Arvo joukkueet ja herot" : "Arvo herot"}</button></div>${problem ? `<p class="muted">${problem}</p>` : ""}</section>
  <div style="margin:20px 0" aria-live="polite">${res}</div>
  <section class="card"><h2>Arvonnassa mukana ${p.length}/${heroList().length} heroa</h2><p class="muted">Poista hero arvonnasta napauttamalla sitä.</p><div class="chips">${heroList().map(h => `<button class="chip" data-dhero="${esc(key(h))}" aria-pressed="${!dr.off.includes(key(h))}">${esc(h)}</button>`).join("")}</div>
  <div class="acts"><button class="btn sec" data-dall="1">Valitse kaikki</button><button class="btn sec" data-dall="0">Tyhjennä</button><button class="btn sec" data-dlast>Poista edellisen ottelun herot</button></div></section>`;
}
const clampDraft = () => { dr.count = Math.max(1, Math.min(pool().length || 1, Math.floor(dr.count) || 1)); dr.per = Math.max(1, Math.min(5, Math.floor(dr.per) || 1)); };
const keepScroll = () => { const y = scrollY; clampDraft(); store.set("draft", dr); render(false); scrollTo(0, y); };
function draw() {
  clampDraft();
  if (dr.mode === "heroes") dr.result = { heroes: shuffle(pool()).slice(0, dr.count) };
  else {
    const ps = shuffle(dr.players), hs = shuffle(pool()), first = rnd(2) ? "blue" : "red", half = Math.ceil(ps.length / 2);
    const give = ps.map((player, i) => ({ player, heroes: hs.slice(i * dr.per, (i + 1) * dr.per) }));
    dr.result = { teams: { [first]: give.slice(0, half), [first === "blue" ? "red" : "blue"]: give.slice(half) } };
  }
  keepScroll();
}

/* ---------- ottelun lisäys ---------- */
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : Date.now() + "-" + rnd(1e9);
const blank = () => ({ id: uuid(), date: today(), map: "pieni", winner: "", condition: "", blue: [0, 1, 2].map(() => ["", "", "", ""]), red: [0, 1, 2].map(() => ["", "", "", ""]) });
let form = store.get("form", null) || blank(), formMsg = "", sending = false;
let locked = store.get("locked", false), pw = store.get("pw", "");
function addPage() {
  const radio = (n, opts) => opts.map(([v, t, sub, c]) => `<label class="${c || ""}"><input type="radio" name="${n}" value="${v}" ${form[n] === v ? "checked" : ""}><span>${t}${sub ? `<small>${sub}</small>` : ""}</span></label>`).join("");
  const team = c => `<fieldset class="team ${c}"><legend class="sr"><h3>${COLOR[c]}</h3></legend><div class="edit hd" aria-hidden="true"><span>Pelaaja</span><span>Hero</span><span>Tapot</span><span>Kuol.</span></div>
  ${form[c].map((r, i) => `<div class="edit">${[["Pelaaja", "players"], ["Hero", "heroes"]].map(([t, l], j) => `<input data-f="${c}.${i}.${j}" list="dl-${l}" value="${esc(r[j])}" aria-label="${COLOR[c]} ${i + 1}: ${t}" maxlength="30" autocomplete="off">`).join("")}${["tapot", "kuolemat"].map((t, j) => `<input data-f="${c}.${i}.${j + 2}" type="number" inputmode="numeric" min="0" max="30" value="${esc(r[j + 2])}" aria-label="${COLOR[c]} ${i + 1}: ${t}">`).join("")}${form[c].length > 1 ? `<button type="button" class="x" data-del="${c}.${i}" aria-label="Poista pelaaja ${i + 1}">×</button>` : ""}</div>`).join("")}
  ${form[c].length < 5 ? `<button type="button" class="btn sec" data-addp="${c}">Lisää pelaaja</button>` : ""}</fieldset>`;
  return top("Lisää ottelu") + (API ? "" : `<div class="msg ok">Tallennus ei ole vielä käytössä, koska Google Sheetiä ei ole kytketty sivustoon. Voit täyttää lomakkeen ja kopioida ottelun taulukkoon liitettävänä rivinä.</div>`) + `<form id="mform" class="card stack" novalidate>
  <div class="f3"><label>Päivä<input type="date" name="date" value="${form.date}" max="${today()}"></label><label>Kartta<input name="map" list="dl-maps" value="${esc(form.map)}" maxlength="30" autocomplete="off"></label></div>
  <div class="vs">${team("blue")}${team("red")}</div><div id="fhint" class="muted small" style="margin:12px 0 20px">${hint()}</div>
  <fieldset class="seg"><legend>Voittaja</legend>${radio("winner", [["blue", "Sininen", "", "cb"], ["red", "Punainen", "", "cr"]])}</fieldset>
  <fieldset class="seg"><legend>Voittotapa</legend>${radio("condition", Object.keys(COND).map(k => [k, COND[k], COND_LONG[k]]))}</fieldset>
  ${API && locked ? `<label class="pw">Salasana<input type="password" name="pw" value="${esc(pw)}" maxlength="100" autocomplete="current-password"><small class="muted">Sama kaikille. Laite muistaa sen tallennuksen jälkeen.</small></label>` : ""}
  <div id="fmsg" aria-live="polite">${formMsg}</div>
  <div class="acts">${API ? `<button class="btn" ${sending ? "disabled" : ""}>${sending ? "Tallennetaan…" : "Tallenna ottelu"}</button>` : ""}<button type="button" class="btn ${API ? "sec" : ""}" data-copy>Kopioi taulukkorivinä</button><button type="button" class="btn sec" data-clear>Tyhjennä lomake</button></div></form>`;
}
const known = (n, list) => list.find(x => key(x) === key(n));
function hint() {
  const rows = [...form.blue, ...form.red], P = Object.keys(all.players), H = heroList(), out = [];
  const allP = uniq([...P, ...matches.flatMap(m => [...m.win, ...m.lose].map(s => s.player))]);
  const np = uniq(rows.map(r => clean(r[0])).filter(n => n && !known(n, allP))), nh = uniq(rows.map(r => clean(r[1])).filter(n => n && !known(n, H)));
  if (np.length) out.push(`Uusi pelaaja: ${np.map(esc).join(", ")}.`);
  if (nh.length) out.push(`Tuntematon hero, tarkista kirjoitusasu: ${nh.map(esc).join(", ")}.`);
  const dup = uniq(rows.map(r => key(r[0])).filter((n, i, a) => n && a.indexOf(n) !== i));
  if (dup.length) out.push(`Sama pelaaja kahdesti: ${dup.map(n => esc(cap(n))).join(", ")}.`);
  return out.join(" ") || "Tapot ja kuolemat voi jättää tyhjiksi, jos niitä ei laskettu.";
}
function buildMatch() {
  const err = [], H = heroList(), P = uniq(matches.flatMap(m => [...m.win, ...m.lose].map(s => s.player))), M = uniq(matches.map(m => m.map));
  const okName = n => /^\p{L}[\p{L}\p{N} .'’-]{0,29}$/u.test(n);
  if (!/^\d{4}-\d\d-\d\d$/.test(form.date) || form.date > today()) err.push("Tarkista päivämäärä.");
  if (!okName(clean(form.map))) err.push("Kirjoita kartan nimi.");
  const used = {};
  const team = c => form[c].map(r => [clean(r[0]), clean(r[1]), r[2], r[3]]).filter(r => r.some(x => x !== "")).map(r => {
    if (!r[0] || !r[1]) err.push(`${COLOR[c]}: ${r[0] || r[1] || "rivi"} – täytä sekä pelaaja että hero.`);
    else for (const n of [r[0], r[1]]) if (!okName(n)) err.push(`Tarkista nimi: ${esc(n)}`);
    const h = known(r[1], H) || r[1]; if (h && used[key(h)]) err.push(`${esc(h)} on ottelussa kahdesti.`); used[key(h)] = 1;
    const st = x => { if (x === "") return null; const n = Number(x); if (!Number.isInteger(n) || n < 0 || n > 30) err.push(`${esc(r[0])}: tapot ja kuolemat ovat kokonaislukuja 0–30.`); return n; };
    return [known(r[0], P) || r[0], h, st(r[2]), st(r[3])];
  });
  const blue = team("blue"), red = team("red");
  if (!blue.length) err.push("Siniseltä puuttuvat pelaajat."); if (!red.length) err.push("Punaiselta puuttuvat pelaajat.");
  if (!form.winner) err.push("Valitse voittaja."); if (!form.condition) err.push("Valitse voittotapa.");
  if (err.length) { showMsg(`<ul>${[...new Set(err)].map(e => `<li>${e}</li>`).join("")}</ul>`); return null; }
  return { id: form.id, date: form.date, map: known(form.map, M) || key(form.map), winner: form.winner, condition: form.condition, win: form.winner === "blue" ? blue : red, lose: form.winner === "blue" ? red : blue };
}
function showMsg(html, ok) { formMsg = html ? `<div class="msg ${ok ? "ok" : ""}">${html}</div>` : ""; const el = $("#fmsg"); if (el) el.innerHTML = formMsg; }
async function submit() {
  if (sending) return; const m = buildMatch(); if (!m) return;
  if (locked && !clean(pw)) { showMsg("Kirjoita salasana."); $("[name=pw]").focus(); return; }
  sending = true; showMsg(""); render(false);
  try {
    // text/plain pitää pyynnön yksinkertaisena, jolloin Apps Script hyväksyy sen ilman CORS-esikyselyä
    const j = await (await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ ...m, password: pw }) })).json();
    if (j.code === "password") { setLocked(true); store.set("pw", ""); }
    if (!j.ok) throw Object.assign(new Error(j.error || "Tuntematon virhe"), { server: 1 });
    if (locked) store.set("pw", pw);
    use(j.matches); store.set("cache", j.matches); form = blank(); store.set("form", null); sending = false; showMsg("");
    location.hash = "#/ottelut"; notice(`Ottelu ${day(m.date)} tallennettu.`, 6000);
  } catch (e) {
    sending = false; render(false);
    showMsg(e.server ? `Tallennus ei onnistunut: ${esc(e.message)}` : "Yhteys taulukkoon katkesi. Tiedot ovat tallessa tässä lomakkeessa. Yritä uudelleen, sama ottelu ei tallennu kahdesti.");
  }
}
function setLocked(v) { const changed = locked !== !!v; locked = !!v; store.set("locked", locked); return changed; }
async function copyRow() {
  const m = buildMatch(); if (!m) return;
  const cells = [day(m.date), m.winner, m.condition, m.map]; for (const t of [m.win, m.lose]) for (let i = 0; i < 5; i++) cells.push(...(t[i] || ["", "", "", ""]).map(x => x ?? ""));
  const text = cells.join("\t");
  try { await navigator.clipboard.writeText(text); showMsg("Rivi kopioitu. Liitä se GameLog-välilehden ensimmäisen tyhjän rivin A-soluun.", true); }
  catch { showMsg(`Kopiointi ei onnistunut automaattisesti. Kopioi rivi tästä:<textarea readonly style="width:100%;height:80px">${esc(text)}</textarea>`, true); }
}

/* ---------- reititys ja tapahtumat ---------- */
const route = () => location.hash.replace(/^#\/?/, "").split("/").map(x => { try { return decodeURIComponent(x); } catch { return x; } });
function render(focus = true) {
  const [p, arg] = route();
  app.innerHTML = p === "pelaajat" ? (arg ? detail("players", arg) : listPage("players")) : p === "herot" ? (arg ? detail("heroes", arg) : listPage("heroes"))
    : p === "ottelut" ? matchPage() : p === "drafter" ? drafter() : p === "lisaa" ? addPage() : home();
  $$("nav a").forEach(a => a.getAttribute("href") === "#/" + (p || "") ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  $("#tip").hidden = true;
  if (focus) { scrollTo(0, 0); app.focus({ preventScroll: true }); }
}
addEventListener("hashchange", () => { ui.mshow = 20; formMsg = ""; render(); });

document.addEventListener("click", e => {
  const t = e.target.closest("button"); if (!t) return; const d = t.dataset;
  if (d.sort) {
    const box = t.closest("[data-table]"), id = box.dataset.table, [k, dir] = tables[id].sort;
    ui.sort[id] = tables[id].sort = d.sort === k ? [k, -dir] : [d.sort, tables[id].cols.find(c => c.k === d.sort).l ? 1 : -1];
    box.innerHTML = tableHtml(id); $(`[data-sort="${d.sort}"]`, box).focus({ preventScroll: true });
  }
  else if ("more" in d) { ui.mshow += 20; $("#mlist").innerHTML = matchList(); }
  else if (d.allm) { ui.mq = d.allm; location.hash = "#/ottelut"; }
  else if ("draw" in d) draw();
  else if (d.step) { dr.mode === "teams" ? dr.per += +d.step : dr.count += +d.step; keepScroll(); $(`[data-step="${d.step}"]`).focus({ preventScroll: true }); }
  else if (d.swap) { const h = dr.result.heroes, free = pool().filter(x => !h.includes(x)); if (free.length) { h[+d.swap] = free[rnd(free.length)]; keepScroll(); } else notice("Arvonnassa ei ole enää vapaita heroja.", 4000); }
  else if (d.dhero) { dr.off = dr.off.includes(d.dhero) ? dr.off.filter(x => x !== d.dhero) : [...dr.off, d.dhero]; keepScroll(); }
  else if (d.dplayer) { dr.players = dr.players.includes(d.dplayer) ? dr.players.filter(x => x !== d.dplayer) : [...dr.players, d.dplayer]; keepScroll(); }
  else if (d.dall) { dr.off = d.dall === "1" ? [] : heroList().map(key); keepScroll(); }
  else if ("dlast" in d) { const m = all.done[all.done.length - 1]; if (m) dr.off = uniq([...dr.off, ...[...m.win, ...m.lose].map(s => key(s.hero))]); keepScroll(); }
  else if ("tomatch" in d) { const f = blank(); for (const c of ["blue", "red"]) f[c] = dr.result.teams[c].map(x => [x.player, x.heroes.length === 1 ? x.heroes[0] : "", "", ""]); form = f; store.set("form", form); location.hash = "#/lisaa"; }
  else if (d.addp) { form[d.addp].push(["", "", "", ""]); store.set("form", form); render(false); $(`[data-f="${d.addp}.${form[d.addp].length - 1}.0"]`).focus(); }
  else if (d.del) { const [c, i] = d.del.split("."); form[c].splice(+i, 1); store.set("form", form); render(false); }
  else if ("clear" in d) { form = blank(); store.set("form", null); showMsg(""); render(false); }
  else if ("copy" in d) copyRow();
});
document.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "mq") { ui.mq = t.value; ui.mshow = 20; $("#mlist").innerHTML = matchList(); }
  else if (t.dataset.f) { const [c, i, j] = t.dataset.f.split("."); form[c][i][j] = t.value; store.set("form", form); $("#fhint").innerHTML = hint(); }
  else if (t.name === "pw") pw = t.value;
  else if (t.closest("#mform") && t.name) { form[t.name] = t.value; store.set("form", form); }
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.filter) { filter[t.dataset.filter] = t.value; const y = scrollY; render(false); scrollTo(0, y); }
  else if ("min" in t.dataset) { ui.min = +t.value; render(false); }
  else if (t.name === "dmode") { dr.mode = t.value; keepScroll(); }
  else if (t.id === "dcount") { dr.mode === "teams" ? dr.per = +t.value : dr.count = +t.value; keepScroll(); }
});
document.addEventListener("submit", e => {
  e.preventDefault();
  if (e.target.id === "mform") { if (API) submit(); }
  else if (e.target.id === "dadd") { const raw = clean(e.target.n.value), n = known(raw, Object.keys(all.players)) || raw; if (n && !dr.players.some(x => key(x) === key(n))) dr.players.push(n); keepScroll(); }
});
const tip = $("#tip");
document.addEventListener("pointermove", e => {
  const t = e.target.closest?.("[data-tip]"); if (!t) { tip.hidden = true; return; }
  tip.textContent = t.dataset.tip; tip.hidden = false;
  tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 12)) + "px"; tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 12) + "px";
});

/* ---------- lataus ---------- */
let nt; function notice(t, ms) { const el = $("#notice"); el.textContent = t; el.hidden = !t; clearTimeout(nt); if (ms) nt = setTimeout(() => el.hidden = true, ms); }
function use(raw) {
  matches = normalize(raw); all = compute(matches);
  const dl = (id, a) => $(id).innerHTML = a.map(x => `<option value="${esc(x)}">`).join("");
  const cnt = {}; for (const m of matches) for (const s of [...m.win, ...m.lose]) if (s.player) cnt[s.player] = (cnt[s.player] || 0) + 1;
  dl("#dl-players", Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])); dl("#dl-heroes", heroList()); dl("#dl-maps", uniq(matches.map(m => m.map)));
}
(async () => {
  const file = async () => (await (await fetch("data.json")).json()).matches;
  try {
    if (API) {
      const cached = store.get("cache", null); if (cached) { use(cached); render(false); }
      try { const j = await (await fetch(API)).json(); if (!j.ok) throw new Error(j.error); store.set("cache", j.matches); use(j.matches); const ch = setLocked(j.locked); if (cached && !ch && ["lisaa", "drafter"].includes(route()[0])) return; }
      catch (e) { console.error(e); if (!cached) use(await file()); notice("Google Sheetiin ei saatu yhteyttä. Näytetään aiemmin tallennetut ottelut."); }
    } else use(await file());
    render(false);
  } catch (e) { console.error(e); app.innerHTML = "<p>Otteluita ei voitu ladata. Päivitä sivu ja yritä uudelleen.</p>"; }
})();
})();
