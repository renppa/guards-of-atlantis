(() => {
const { clean, key, normalize, compute } = GOA;
const API = (window.GOA_CONFIG?.apiUrl || "").trim();
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const COLOR = { blue: "Sininen", red: "Punainen" };
const COND = { kills: "Tapot", push: "Push", lane: "Lane" };
const COND_LONG = { kills: "voitto tapoilla", push: "puskemalla baseen", lane: "push counterit loppuivat" };
const HEROES = "Arien,Bain,Brogan,Brynn,Cutter,Dodger,Emmitt,Garrus,Gydion,Hanu,Ignatia,Min,Misa,Mortimer,Mrak,Nebkher,Razzle,Rowenna,Sabina,Silverarrow,Snorri,Swift,Takahide,Tali,Tigerclaw,Trinkets,Ursafar,Wasp,Whisper,Widget,Wuk,Xargatha".split(",");

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("goa." + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("goa." + k, JSON.stringify(v)); } catch { } }
};

document.body.insertAdjacentHTML("afterbegin", MEDALS.defs());
let matches = [], rawRows = [], all = null;
const filter = { year: "", map: "", size: "" };
const ui = { min: 3, sort: {}, mq: "", mshow: 20 };

/* ---------- muotoilut ---------- */
const pct = x => Math.round(x * 100) + " %";
const dec = (x, n = 2) => x === null || x === undefined ? "–" : x === Infinity ? "∞" : x.toFixed(n).replace(".", ",");
const day = d => { const [y, m, dd] = d.split("-"); return `${+dd}.${+m}.${y}`; };
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : "–";
const pl = n => `<a class="lnk" href="#/pelaajat/${encodeURIComponent(n)}">${esc(n)}</a>`;
const num = n => String(n).replace(/\B(?=(\d{3})+$)/g, " ");
// Mitali perustuu aina kaikkiin otteluihin, rajauksista riippumatta
function medal(n, cls = "") {
  const p = all.players[n], g = p ? p.g : 0;
  if (g < MEDALS.MIN_GAMES) { const t = "Mitalin saa ensimmäisestä ottelusta"; return `<button type="button" class="medal ${cls}" data-tip="${t}" aria-label="${t}">${MEDALS.svg(null, 0)}</button>`; }
  const k = MEDALS.rank(p.elo), t = `${k.name}: ${num(k.p)} MMR${k.next ? `. Seuraava ${k.next}: ${num(k.nextP)} MMR` : ""}`;
  return `<button type="button" class="medal ${cls}" data-tip="${t}" aria-label="${t}">${MEDALS.svg(k.tier, k.stars)}</button>`;
}
const pm = n => `<span class="pm">${medal(n)}${pl(n)}</span>`;
const hl = n => `<a class="lnk" href="#/herot/${encodeURIComponent(n)}">${esc(n)}</a>`;
const wrCell = r => `<span class="wr"><span>${pct(r.wr)}</span><i style="--p:${r.wr * 100}%"></i></span>`;
const streak = n => n > 0 ? `${n} ${n === 1 ? "voitto" : "voittoa"}` : `${-n} ${n === -1 ? "tappio" : "tappiota"}`;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/* ---------- lajiteltavat taulukot ---------- */
const tables = {};
function table(id, cols, rows, sort) {
  tables[id] = { cols, rows, sort: ui.sort[id] || sort };
  return `<div class="scroll t-${id}" data-table="${id}">${tableHtml(id)}</div>`;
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
  return `<table><thead><tr>${cols.map(c => `<th class="${c.l ? "l" : ""} ${c.p || ""}" ${c.k === sk ? `aria-sort="${dir > 0 ? "ascending" : "descending"}"` : ""}><button data-sort="${c.k}" ${c.tip ? `data-tip="${esc(c.tip)}"` : ""}>${c.t}${c.k === sk ? (dir > 0 ? " ↑" : " ↓") : ""}</button></th>`).join("")}</tr></thead>
  <tbody>${sorted.map(r => `<tr>${cols.map(c => `<td class="${c.l ? "l" : ""} ${c.p || ""}">${c.h ? c.h(r) : esc(r[c.k])}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
}
const base = link => [
  { k: "name", t: "Nimi", l: 1, h: r => link(r.name) }, { k: "g", t: "Ottelut" }, { k: "w", t: "Voitot", p: "hs" },
  { k: "wr", t: "Voitto-%", h: wrCell }
];
const kdCols = [
  { k: "k", t: "Tapot", p: "hm" }, { k: "d", t: "Kuolemat", p: "hm" }, { k: "kd", t: "K/D", p: "hs", h: r => dec(r.kd), tip: "Tapot jaettuna kuolemilla. ∞ = ei yhtään kuolemaa." },
  { k: "kpg", t: "Tapot/ott.", p: "hl", h: r => dec(r.kpg), tip: "Vain ottelut, joista tapot on kirjattu." },
  { k: "dpg", t: "Kuol./ott.", p: "hl", h: r => dec(r.dpg), tip: "Vain ottelut, joista kuolemat on kirjattu." }
];
const small = (link, label) => [{ k: "name", t: label, l: 1, h: r => link(r.name) }, { k: "g", t: "Ottelut" }, { k: "w", t: "Voitot", p: "hs" }, { k: "wr", t: "Voitto-%", v: r => r.g ? r.w / r.g : null, h: r => r.g ? wrCell({ wr: r.w / r.g }) : `<span class="muted">–</span>` }];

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
  const W = innerWidth <= 560 ? 340 : 640, H = 220, L = 46, R = 50, T = 14, B = 26, pts = [{ r: 1000, d: 0, date: "" }, ...h];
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
function matchCard(m, editable) {
  const lose = m.winner === "red" ? "blue" : "red";
  const kd = s => s.k === null && s.d === null ? "" : `<span class="kd" data-tip="${s.k ?? 0} tappoa, ${s.d ?? 0} kuolemaa">${s.k ?? 0} / ${s.d ?? 0}</span>`;
  const team = (t, c, label) => `<div class="team ${c}"><h3><span>${label}</span></h3>${t.map(s => `<div class="slot">${s.player ? medal(s.player) : ""}<span>${s.player ? pl(s.player) : "–"}<small>${s.hero ? hl(s.hero) : "hero puuttuu"}</small></span>${kd(s)}</div>`).join("")}</div>`;
  return `<article class="card match"><div class="meta"><h3>${day(m.date)}</h3><span>${cap(m.map)}, ${m.win.length}–${m.lose.length}</span><span class="muted">${m.winner ? `Voitto: ${COND[m.condition] || "ei kirjattu"}` : "Tulosta ei kirjattu, ei mukana tilastoissa"}</span></div>
  <div class="vs">${team(m.win, m.winner || "", m.winner ? `${COLOR[m.winner]} voitti` : "Joukkue 1")}${team(m.lose, m.winner ? lose : "", m.winner ? COLOR[lose] : "Joukkue 2")}</div>${editable && canEdit ? `<a class="edlink" href="#/muokkaa/${m.id}" aria-label="Muokkaa ottelua ${day(m.date)}">Muokkaa</a>` : ""}</article>`;
}

/* ---------- rajaukset ---------- */
const filtered = () => matches.filter(m => (!filter.year || m.date.startsWith(filter.year)) && (!filter.map || m.map === filter.map) && (!filter.size || Math.max(m.win.length, m.lose.length) === +filter.size));
const uniq = a => [...new Set(a)].filter(x => x !== "").sort();
function filters(min) {
  const sel = (k, label, opts) => `<label>${label}<select data-filter="${k}"><option value="">Kaikki</option>${opts.map(([v, t]) => `<option value="${esc(v)}" ${String(filter[k]) === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  return `<div class="filters">${sel("year", "Vuosi", uniq(matches.map(m => m.date.slice(0, 4))).reverse().map(y => [y, y]))}${sel("map", "Kartta", uniq(matches.map(m => m.map)).map(x => [x, cap(x)]))}${sel("size", "Joukkuekoko", uniq(matches.map(m => Math.max(m.win.length, m.lose.length))).map(n => [n, `${n} vs ${n}`]))}
  ${min ? `<label>Otteluita vähintään<select data-min>${[1, 3, 5, 10].map(n => `<option ${n === ui.min ? "selected" : ""}>${n}</option>`).join("")}</select></label>` : ""}</div>`;
}
const top = (t, f, raw) => `<div class="top">${raw ? t : `<h1>${t}</h1>`}${f || ""}</div>`;
const heroHead = n => `<div class="hhead"><h1>${esc(n)}</h1>${HEROART.html(key(n))}</div>`;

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
  <section class="card"><h2>Pelaajien kärki</h2>${table("lead", [{ k: "name", t: "Pelaaja", l: 1, h: r => pm(r.name) }, { k: "elo", t: "Rating", h: r => Math.round(r.elo), tip: "Alku 1000. Yllättävä voitto nostaa eniten. Viisi ensimmäistä ottelua ovat kalibrointia." }, { k: "g", t: "Ottelut" }, { k: "wr", t: "Voitto-%", h: wrCell }], lead, ["elo", -1])}<p class="muted small">Vähintään ${lim} ottelua.</p></section>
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
    ? [base(pm)[0], { k: "elo", t: "Rating", h: r => Math.round(r.elo), tip: "Alku 1000. Yllättävä voitto nostaa eniten. Viisi ensimmäistä ottelua ovat kalibrointia." }, ...base(pl).slice(1), ...kdCols, { k: "streak", t: "Putki", p: "hm", h: r => streak(r.streak) }, { k: "best", t: "Pisin putki", p: "hl", tip: "Pisin voittoputki" }, { k: "variety", t: "Eri heroja", p: "hm" }, { k: "fav", t: "Pelatuin hero", l: 1, p: "hl", h: r => hl(r.fav) }]
    : [...base(hl), { k: "pick", t: "Mukana", p: "hs", v: r => r.g, h: r => pct(r.g / n), tip: "Osuus otteluista, joissa hero oli mukana." }, ...kdCols, { k: "variety", t: "Eri pelaajia", p: "hl" }, { k: "fav", t: "Eniten pelannut", l: 1, p: "hm", h: r => pl(r.fav) }, { k: "last", t: "Viimeksi", p: "hm", h: r => day(r.last) }];
  const seen = new Set(Object.keys(s.heroes).map(key)), never = heroList().filter(h => !seen.has(key(h)));
  const pairs = (isP ? s.playerPairs : s.heroPairs).filter(p => p.g >= Math.max(ui.min, isP ? 3 : 2));
  return top(isP ? "Pelaajat" : "Herot", filters(true)) + `<section class="card">${table(kind, cols, rows, isP ? ["elo", -1] : ["wr", -1])}<p class="muted small more">Kapealla näytöllä osa sarakkeista on piilossa. Lisää tilastoja näet napauttamalla nimeä.</p></section>
  ${!isP && never.length ? `<p class="muted">Ei vielä pelattu näillä rajauksilla: ${never.map(esc).join(", ")}</p>` : ""}
  <section class="card" style="margin-top:16px"><h2>${isP ? "Parit samassa joukkueessa" : "Heroparit samassa joukkueessa"}</h2>${table(kind + "Pairs", [{ k: "name", t: "Pari", l: 1, h: r => link(r.a) + " + " + link(r.b) }, { k: "g", t: "Ottelut" }, { k: "w", t: "Voitot", p: "hs" }, { k: "wr", t: "Voitto-%", h: wrCell }], pairs, ["wr", -1])}</section>`;
}

function detail(kind, name) {
  const isP = kind === "players", s = compute(filtered()), e = Object.values(s[kind]).find(x => key(x.name) === key(name));
  const back = `<p><a href="#/${isP ? "pelaajat" : "herot"}">${isP ? "Kaikki pelaajat" : "Kaikki herot"}</a></p>`;
  if (!e) return back + top(isP ? esc(name) : heroHead(name), filters(), !isP) + `<p>Ei tuloksellisia otteluita näillä rajauksilla.</p>`;
  const link = isP ? pm : hl, other = isP ? hl : pm;
  const tiles = [[e.g, "ottelua"], [pct(e.wr), `voittoja (${e.w}–${e.l})`], ...(isP ? [[Math.round(e.elo), "rating"]] : [[pct(e.g / s.done.length), "otteluista mukana"]]), [`${e.k} / ${e.d}`, "tapot / kuolemat"], [dec(e.kd), "K/D"], [dec(e.kpg), "tappoa / ottelu"], [e.best, "pisin voittoputki"], [e.variety, isP ? "eri heroa" : "eri pelaajaa"]];
  const split = (o, f) => Object.values(o).sort((a, b) => b.g - a.g).map(x => ({ ...x, label: f(x.name) }));
  const played = new Set(Object.keys(e.other).map(key)), zero = isP ? heroList().filter(h => !played.has(key(h))) : [];
  const others = [...Object.values(e.other).sort((a, b) => a.name.localeCompare(b.name, "fi")), ...zero.map(name => ({ name, g: 0, w: 0, k: 0, d: 0 }))];
  const cond = [...split(e.maps, cap), ...split(e.colors, c => COLOR[c])];
  return back + top(isP ? `<span class="pm">${medal(e.name, "big")}${esc(e.name)}</span>` : heroHead(e.name), filters(), !isP) + `<div class="tiles">${tiles.map(([v, t]) => `<div class="tile"><b>${v}</b><span>${t}</span></div>`).join("")}</div>
  <div class="form" role="img" aria-label="Viimeiset ottelut: ${e.log.slice(-15).map(x => x.won ? "voitto" : "tappio").join(", ")}">${e.log.slice(-15).map(x => `<span class="${x.won ? "w" : ""}" data-tip="${day(x.m.date)}: ${x.won ? "voitto" : "tappio"}, ${esc(x.other.join(", "))}">${x.won ? "V" : "T"}</span>`).join("")}</div>
  <div class="grid">${isP ? `<section class="card wide"><h2>Rating otteluittain</h2>${eloChart(e.eloHist)}<p class="muted small" style="margin-bottom:0">Ratingiin vaikuttavat voitto tai tappio, joukkueiden vahvuudet, herojen ja joukkuekaverien aiempi menestys, heron tuttuus sekä omat tapot ja kuolemat. Viisi ensimmäistä ottelua ovat kalibrointia, joten niissä rating liikkuu enemmän.</p></section>` : ""}
  <section class="card"><h2>${isP ? `Herot (pelattu ${e.variety}/${e.variety + zero.length})` : "Pelaajat"}</h2>${table("d1", [...small(other, isP ? "Hero" : "Pelaaja"), { k: "k", t: "Tapot" }, { k: "d", t: "Kuolemat" }], others, ["g", -1])}</section>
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
  return `<p class="muted">${rows.length} ottelua</p>` + rows.slice(0, ui.mshow).map(m => matchCard(m, true)).join("") + (rows.length > ui.mshow ? `<button class="btn sec" data-more>Näytä lisää</button>` : "");
}

/* ---------- drafter ---------- */
const heroList = () => { const m = {}; for (const h of [...HEROES, ...Object.keys(all?.heroes || {})]) m[key(h)] = h; return Object.values(m).sort((a, b) => a.localeCompare(b, "fi")); };
const rnd = n => { const a = new Uint32Array(1), lim = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };
const dr = Object.assign({ tab: "teams", method: "balanced", use: ["elo", "games"], players: [], teams: null, off: [], count: 6, heroes: null }, store.get("draft2", {}));
const PACKS = [["Peruspeli", "arien xargatha brogan wasp sabina tigerclaw dodger"], ["Devoted", "whisper misa ursafar silverarrow tali"], ["Defiant", "garrus bain cutter trinkets nebkher"],
  ["Wayward", "brynn mortimer widget takahide emmitt"], ["Renowned", "min swift wuk hanu ignatia"], ["Arcane", "rowenna mrak snorri razzle gydion"]].map(([name, h]) => ({ name, heroes: h.split(" ") }));
// Lisäosa on mukana, jos vähintään yksi sen heroista on valittu
const packOn = p => p.heroes.some(h => !dr.off.includes(h));
if (dr.noPacks) { dr.off = [...new Set([...dr.off, ...PACKS.filter(p => dr.noPacks.includes(p.name)).flatMap(p => p.heroes)])]; delete dr.noPacks; }
const pool = () => heroList().filter(h => !dr.off.includes(key(h)));
const heroStat = h => { const e = all.heroes[h]; return e ? `${e.g} ott., voitto ${pct(e.wr)}` : "ei vielä pelattu"; };
const USE = { elo: ["Rating", "yhtä vahvat joukkueet"], games: ["Pelatut ottelut", "kokeneet jaetaan tasan"], mates: ["Vaihtelevat parit", "erottaa usein yhdessä pelanneet"] };
const pStat = n => { const p = all.players[n]; return p ? { elo: p.elo, g: p.g, wr: p.wr, mates: p.mates } : { elo: 1000, g: 0, wr: null, mates: {} }; };
const mean = (t, f) => t.reduce((s, n) => s + f(pStat(n)), 0) / t.length;
const winProb = (a, b) => 1 / (1 + 10 ** ((mean(b, p => p.elo) - mean(a, p => p.elo)) / 400));

// Käy läpi kaikki jaot ja arpoo yhden lähes parhaista, jotta uusi arvonta voi antaa eri joukkueet.
function balancedTeams(ps, use) {
  const n = ps.length, size = Math.ceil(n / 2), splits = [];
  for (let mask = 0; mask < 1 << n; mask++) {
    const a = ps.filter((_, i) => mask >> i & 1);
    if (a.length !== size || (n % 2 === 0 && !(mask & 1))) continue;
    const b = ps.filter((_, i) => !(mask >> i & 1));
    const together = t => t.reduce((s, x, i) => s + t.slice(i + 1).reduce((q, y) => q + (pStat(x).mates[y]?.g || 0), 0), 0);
    splits.push({ a, b, elo: Math.abs(mean(a, p => p.elo) - mean(b, p => p.elo)), games: Math.abs(mean(a, p => p.g) - mean(b, p => p.g)), mates: together(a) + together(b) });
  }
  for (const k of use) {
    const v = splits.map(s => s[k]), lo = Math.min(...v), span = Math.max(...v) - lo || 1;
    for (const s of splits) s.score = (s.score || 0) + (s[k] - lo) / span / use.length;
  }
  splits.sort((x, y) => x.score - y.score);
  const near = splits.filter(s => s.score <= splits[0].score + .08).slice(0, 8), pick = near[rnd(near.length)];
  return [pick.a, pick.b];
}
function drawTeams() {
  const ps = shuffle(dr.players), half = Math.ceil(ps.length / 2);
  const [a, b] = dr.method === "balanced" && dr.use.length ? balancedTeams(ps, dr.use) : [ps.slice(0, half), ps.slice(half)];
  dr.teams = rnd(2) ? { blue: a, red: b } : { blue: b, red: a };
}
const drawHeroes = () => { clampDraft(); dr.heroes = shuffle(pool()).slice(0, dr.count); };

function drafter() {
  const tabs = `<fieldset class="seg"><legend class="muted">Mitä arvotaan?</legend>${[["teams", "Joukkueet"], ["heroes", "Herot"]].map(([v, t]) => `<label><input type="radio" name="dtab" value="${v}" ${dr.tab === v ? "checked" : ""}><span>${t}</span></label>`).join("")}</fieldset>`;
  return dr.tab === "teams" ? top("Random team drafter") + tabs + teamDrafter() : top("Random hero drafter") + tabs + heroDrafter();
}
function teamDrafter() {
  const names = [...new Set([...Object.values(all.players).sort((a, b) => b.g - a.g).slice(0, 24).map(x => x.name), ...dr.players])];
  const n = dr.players.length, bal = dr.method === "balanced";
  const problem = n < 2 ? "Valitse vähintään kaksi pelaajaa." : n > 10 ? "Pelaajia voi olla enintään 10." : bal && !dr.use.length ? "Valitse vähintään yksi huomioitava asia." : "";
  let res = "";
  if (dr.teams) {
    const p = Math.round(winProb(dr.teams.blue, dr.teams.red) * 100);
    const team = c => { const t = dr.teams[c]; return `<div class="card"><div class="team ${c}"><h3>${COLOR[c]}</h3>${t.map(x => { const s = pStat(x); return `<div class="slot">${medal(x)}<span><b>${esc(x)}</b><small>${s.g ? `${s.g} ott., voitto ${pct(s.wr)}` : "uusi pelaaja"}</small></span><span class="kd muted">rating ${Math.round(s.elo)}</span></div>`; }).join("")}
      <p class="muted small" style="margin:10px 0 0">Keskimäärin: rating ${Math.round(mean(t, s => s.elo))}, otteluita ${dec(mean(t, s => s.g), 0)}</p></div></div>`; };
    res = `<div class="vs stacked">${team("blue")}${team("red")}</div><p>Ratingin mukaan sininen voittaa ${p} % ja punainen ${100 - p} % todennäköisyydellä.</p><div class="acts"><button class="btn sec" data-tomatch>Siirrä ottelulomakkeelle</button></div>`;
  }
  return `<section class="card"><fieldset><legend>Pelaajat (${n})</legend><div class="chips">${names.map(x => `<button class="chip" data-dplayer="${esc(x)}" aria-pressed="${dr.players.includes(x)}">${esc(x)}</button>`).join("")}</div>
  <form id="dadd" class="filters" style="margin:12px 0 20px"><input name="n" aria-label="Uusi pelaaja" placeholder="Muu pelaaja" maxlength="30" style="width:200px"><button class="btn sec">Lisää</button>${n ? `<button type="button" class="btn sec" data-dnone>Tyhjennä valinnat</button>` : ""}</form></fieldset>
  <fieldset class="seg"><legend>Jakotapa</legend>${[["random", "Täysin satunnainen", "pelkkä arpa"], ["balanced", "Tasoitettu", "huomioi pelihistorian"]].map(([v, t, s]) => `<label><input type="radio" name="dmethod" value="${v}" ${dr.method === v ? "checked" : ""}><span>${t}<small>${s}</small></span></label>`).join("")}</fieldset>
  ${bal ? `<fieldset class="seg"><legend>Mitä huomioidaan?</legend>${Object.entries(USE).map(([v, [t, s]]) => `<label><input type="checkbox" name="duse" value="${v}" ${dr.use.includes(v) ? "checked" : ""}><span>${t}<small>${s}</small></span></label>`).join("")}</fieldset>` : ""}
  <button class="btn" data-draw ${problem ? "disabled" : ""}>Arvo joukkueet</button>${problem ? `<p class="muted">${problem}</p>` : ""}</section>
  <div id="dres" style="margin:20px 0" aria-live="polite">${res}</div>`;
}
function heroDrafter() {
  const p = pool(), list = heroList();
  const card = (h, i) => `<div class="pick" style="--i:${i}">${HEROART.html(key(h))}<h3>${hl(h)}</h3><div class="small muted">${heroStat(h)}</div><button class="chip" data-swap="${i}">Vaihda</button></div>`;
  const art = HEROART.fixed ? "" : HEROART.on() ? `<p class="small muted">Herokuvat ovat vain tällä laitteella. <button class="tb" data-artclear>Poista kuvat</button></p>`
    : `<p class="small muted">Haluatko herojen kuvat näkyviin? Valitse kuva, jossa ovat kaikki 32 heroa. Se tallentuu vain tälle laitteelle. <button class="tb" data-artadd>Lisää herokuvat</button></p>`;
  return `<section class="card"><fieldset class="packs"><legend>Mitkä lisäosat ovat mukana?</legend><div class="chips">${PACKS.map(x => `<button class="chip" data-dpack="${x.name}" aria-pressed="${packOn(x)}">${x.name}</button>`).join("")}</div></fieldset>
  <h2>Valitse herot, joista arvotaan (${p.length}/${list.length})</h2>${HEROART.on() ? `<div class="hgrid">${list.map(h => `<button class="ht" data-dhero="${esc(key(h))}" aria-pressed="${!dr.off.includes(key(h))}">${HEROART.html(key(h)) || `<i class="hero none" aria-hidden="true"></i>`}<span>${esc(h)}</span></button>`).join("")}</div>`
    : `<div class="chips">${list.map(h => `<button class="chip" data-dhero="${esc(key(h))}" aria-pressed="${!dr.off.includes(key(h))}">${esc(h)}</button>`).join("")}</div>`}
  <div class="acts" style="margin-bottom:24px"><button class="btn sec" data-dall="1">Valitse kaikki</button><button class="btn sec" data-dall="0">Poista kaikki</button><button class="btn sec" data-dlast>Poista edellisen ottelun herot</button></div>
  <label for="dcount" style="font-weight:600;display:block;margin-bottom:8px">Montako heroa arvotaan?</label>
  <div class="step"><button class="btn sec" data-step="-1" aria-label="Vähemmän">−</button><input id="dcount" type="number" inputmode="numeric" min="1" max="${p.length}" value="${dr.count}"><button class="btn sec" data-step="1" aria-label="Enemmän">+</button></div>
  <div class="acts"><button class="btn" data-draw ${p.length ? "" : "disabled"}>Arvo herot</button></div>${p.length ? "" : `<p class="muted">Valitse vähintään yksi hero.</p>`}</section>
  <div id="dres" style="margin:20px 0" aria-live="polite">${dr.heroes ? `<div class="draft">${dr.heroes.map(card).join("")}</div>` : ""}</div>${art}`;
}
const clampDraft = () => { dr.count = Math.max(1, Math.floor(dr.count) || 1); const n = pool().length; if (n) dr.count = Math.min(n, dr.count); };
const keepScroll = () => { const y = scrollY; clampDraft(); store.set("draft2", dr); const f = document.activeElement, sel = f?.name && f.value ? `[name="${f.name}"][value="${f.value}"]` : f?.dataset?.dplayer ? `[data-dplayer="${CSS.escape(f.dataset.dplayer)}"]` : f?.dataset?.dhero ? `[data-dhero="${CSS.escape(f.dataset.dhero)}"]` : f?.dataset?.dpack ? `[data-dpack="${f.dataset.dpack}"]` : "";
  render(false); scrollTo(0, y); if (sel) $(sel)?.focus({ preventScroll: true }); };
function draw() {
  dr.tab === "teams" ? drawTeams() : drawHeroes(); keepScroll();
  $("#dres").scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

/* ---------- ottelun lisäys ---------- */
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : Date.now() + "-" + rnd(1e9);
const blank = () => ({ id: uuid(), date: today(), map: "pieni", winner: "", condition: "", blue: [0, 1, 2].map(() => ["", "", "", ""]), red: [0, 1, 2].map(() => ["", "", "", ""]) });
let form = store.get("form", null) || blank(), formMsg = "", sending = false;
// Muokattava ottelu: before on rivi sellaisena kuin se taulukossa oli. Uuden ottelun luonnos odottaa sillä välin draft-muuttujassa.
let edit = null, draft = null, canEdit = store.get("canEdit", false), canRemove = store.get("canRemove", false), asking = false;
const saveForm = () => { if (!edit) store.set("form", form); };
function startEdit(id) {
  if (edit && edit.row === id) return true;
  const before = rawRows.find(x => x.row === id), m = matches.find(x => x.id === id);
  if (!before || !m) return false;
  if (!edit) draft = form;
  const rows = t => t.map(s => [s.player, s.hero, s.k ?? "", s.d ?? ""]), red = m.winner === "red";
  edit = { row: id, before }; formMsg = ""; asking = false;
  form = { id: uuid(), date: m.date, map: m.map, winner: m.winner, condition: m.condition, blue: rows(red ? m.lose : m.win), red: rows(red ? m.win : m.lose) };
  return true;
}
function stopEdit() { if (edit) { form = draft; edit = draft = null; } }
let locked = store.get("locked", false), pw = store.get("pw", "");
function addPage() {
  const radio = (n, opts) => opts.map(([v, t, sub, c]) => `<label class="${c || ""}"><input type="radio" name="${n}" value="${v}" ${form[n] === v ? "checked" : ""}><span>${t}${sub ? `<small>${sub}</small>` : ""}</span></label>`).join("");
  const team = c => `<fieldset class="team ${c}"><legend class="sr"><h3>${COLOR[c]}</h3></legend><div class="edit hd" aria-hidden="true"><span>Pelaaja</span><span>Hero</span><span>Tapot</span><span>Kuol.</span></div>
  ${form[c].map((r, i) => `<div class="edit">${[["Pelaaja", "players"], ["Hero", "heroes"]].map(([t, l], j) => `<input data-f="${c}.${i}.${j}" list="dl-${l}" value="${esc(r[j])}" aria-label="${COLOR[c]} ${i + 1}: ${t}" maxlength="30" autocomplete="off">`).join("")}${["tapot", "kuolemat"].map((t, j) => `<input data-f="${c}.${i}.${j + 2}" type="number" inputmode="numeric" min="0" max="30" value="${esc(r[j + 2])}" aria-label="${COLOR[c]} ${i + 1}: ${t}">`).join("")}${form[c].length > 1 ? `<button type="button" class="x" data-del="${c}.${i}" aria-label="Poista pelaaja ${i + 1}">×</button>` : ""}</div>`).join("")}
  ${form[c].length < 5 ? `<button type="button" class="btn sec" data-addp="${c}">Lisää pelaaja</button>` : ""}</fieldset>`;
  return (edit ? `<p><a href="#/ottelut">Kaikki ottelut</a></p>` : "") + top(edit ? "Muokkaa ottelua" : "Lisää ottelu") + (edit ? `<p class="muted">Muutos korvaa ottelun tiedot Google Sheetissä. Tilastot ja MMR lasketaan sen jälkeen uudelleen.</p>` : "") + (API ? "" : `<div class="msg ok">Tallennus ei ole vielä käytössä, koska Google Sheetiä ei ole kytketty sivustoon. Voit täyttää lomakkeen ja kopioida ottelun taulukkoon liitettävänä rivinä.</div>`) + `<form id="mform" class="card stack" novalidate>
  <div class="f3"><label>Päivä<input type="date" name="date" value="${form.date}" max="${today()}"></label><label>Kartta<input name="map" list="dl-maps" value="${esc(form.map)}" maxlength="30" autocomplete="off"></label></div>
  <div class="vs">${team("blue")}${team("red")}</div><div id="fhint" class="muted small" style="margin:12px 0 20px">${hint()}</div>
  <fieldset class="seg"><legend>Voittaja</legend>${radio("winner", [["blue", "Sininen", "", "cb"], ["red", "Punainen", "", "cr"]])}</fieldset>
  <fieldset class="seg"><legend>Voittotapa</legend>${radio("condition", Object.keys(COND).map(k => [k, COND[k], COND_LONG[k]]))}</fieldset>
  ${API && locked ? `<label class="pw">Salasana<input type="password" name="pw" value="${esc(pw)}" maxlength="100" autocomplete="current-password"><small class="muted">Sama kaikille. Laite muistaa sen tallennuksen jälkeen.</small></label>` : ""}
  <div id="fmsg" aria-live="polite">${formMsg}</div>
  <div class="acts">${API ? `<button class="btn" ${sending ? "disabled" : ""}>${sending ? "Tallennetaan…" : edit ? "Tallenna muutokset" : "Tallenna ottelu"}</button>` : ""}${edit ? `<a class="btn sec" href="#/ottelut">Peruuta</a>` : `<button type="button" class="btn ${API ? "sec" : ""}" data-copy>Kopioi taulukkorivinä</button><button type="button" class="btn sec" data-clear>Tyhjennä lomake</button>`}</div>
  ${edit && canRemove ? `<div class="rm">${asking ? `<p><b>Poistetaanko ottelu ${day(edit.before.date)}?</b> Se poistuu sivustolta ja tilastoista kaikilta. Rivi jää talteen taulukon Poistetut-välilehdelle.</p><div class="acts"><button type="button" class="btn danger" data-rmyes ${sending ? "disabled" : ""}>${sending ? "Poistetaan…" : "Kyllä, poista"}</button><button type="button" class="btn sec" data-rmno ${sending ? "disabled" : ""}>Älä poista</button></div>` : `<button type="button" class="btn sec rmb" data-rm>Poista ottelu</button>`}</div>` : ""}</form>`;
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
async function submit(remove) {
  if (sending) return; const m = remove ? { id: form.id + "-poisto", remove: true, date: edit.before.date } : buildMatch(); if (!m) return;
  if (locked && !clean(pw)) { showMsg("Kirjoita salasana."); $("[name=pw]").focus(); return; }
  sending = true; showMsg(""); render(false);
  try {
    // text/plain pitää pyynnön yksinkertaisena, jolloin Apps Script hyväksyy sen ilman CORS-esikyselyä
    const j = await (await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ ...m, password: pw, ...(edit ? { before: edit.before } : {}) }) })).json();
    if (j.code === "password") { setLocked(true); store.set("pw", ""); }
    if (!j.ok) throw Object.assign(new Error(j.error || "Tuntematon virhe"), { server: 1 });
    if (locked) store.set("pw", pw);
    const was = edit; if (edit) stopEdit(); else { form = blank(); store.set("form", null); }
    use(j.matches); store.set("cache", j.matches); sending = false; showMsg("");
    location.hash = "#/ottelut"; notice(remove ? `Ottelu ${day(m.date)} poistettu.` : was ? `Ottelun ${day(m.date)} muutokset tallennettu.` : `Ottelu ${day(m.date)} tallennettu.`, 6000);
  } catch (e) {
    sending = false; render(false);
    showMsg(e.server ? `${remove ? "Poisto" : "Tallennus"} ei onnistunut: ${esc(e.message)}` : "Yhteys taulukkoon katkesi. Tiedot ovat tallessa tässä lomakkeessa. Yritä uudelleen, sama tallennus ei mene perille kahdesti.");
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
  const [p, arg] = route(), editing = p === "muokkaa" && startEdit(+arg);
  if (p !== "muokkaa") stopEdit();
  app.innerHTML = p === "pelaajat" ? (arg ? detail("players", arg) : listPage("players")) : p === "herot" ? (arg ? detail("heroes", arg) : listPage("heroes"))
    : p === "ottelut" ? matchPage() : p === "drafter" ? drafter() : p === "lisaa" || editing ? addPage() : p === "muokkaa" ? `<p><a href="#/ottelut">Kaikki ottelut</a></p><h1>Ottelua ei löydy</h1><p>Sen rivi on voinut siirtyä taulukossa. Avaa ottelu uudelleen Ottelut-sivulta.</p>` : home();
  $$("nav a").forEach(a => a.getAttribute("href") === "#/" + (p === "muokkaa" ? "ottelut" : p || "") ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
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
  else if (d.step) { dr.count += +d.step; keepScroll(); $(`[data-step="${d.step}"]`).focus({ preventScroll: true }); }
  else if (d.swap) { const h = dr.heroes, free = pool().filter(x => !h.includes(x)); if (free.length) { h[+d.swap] = free[rnd(free.length)]; keepScroll(); } else notice("Arvonnassa ei ole enää vapaita heroja.", 4000); }
  else if (d.dhero) { dr.off = dr.off.includes(d.dhero) ? dr.off.filter(x => x !== d.dhero) : [...dr.off, d.dhero]; keepScroll(); }
  else if (d.dplayer) { dr.players = dr.players.includes(d.dplayer) ? dr.players.filter(x => x !== d.dplayer) : [...dr.players, d.dplayer]; dr.teams = null; keepScroll(); }
  else if ("dnone" in d) { dr.players = []; dr.teams = null; keepScroll(); }
  else if (d.dpack) { const p = PACKS.find(x => x.name === d.dpack), rest = dr.off.filter(h => !p.heroes.includes(h)); dr.off = packOn(p) ? [...rest, ...p.heroes] : rest; keepScroll(); }
  else if (d.dall) { dr.off = d.dall === "1" ? [] : heroList().map(key); keepScroll(); }
  else if ("dlast" in d) { const m = all.done[all.done.length - 1]; if (m) dr.off = uniq([...dr.off, ...[...m.win, ...m.lose].map(s => key(s.hero))]); keepScroll(); }
  else if ("tomatch" in d) { const f = blank(); for (const c of ["blue", "red"]) f[c] = dr.teams[c].map(x => [x, "", "", ""]); form = f; store.set("form", form); location.hash = "#/lisaa"; }
  else if (d.addp) { form[d.addp].push(["", "", "", ""]); saveForm(); render(false); $(`[data-f="${d.addp}.${form[d.addp].length - 1}.0"]`).focus(); }
  else if (d.del) { const [c, i] = d.del.split("."); form[c].splice(+i, 1); saveForm(); render(false); }
  else if ("clear" in d) { form = blank(); store.set("form", null); showMsg(""); render(false); }
  else if ("copy" in d) copyRow();
  else if ("rm" in d || "rmno" in d) { asking = "rm" in d; const y = scrollY; showMsg(""); render(false); scrollTo(0, y); const f = $(asking ? "[data-rmno]" : "[data-rm]"); f.focus({ preventScroll: true }); f.scrollIntoView({ block: "nearest" }); }
  else if ("rmyes" in d) submit(true);
  else if ("artadd" in d) pickArt();
  else if ("artclear" in d) HEROART.clear().then(() => { keepScroll(); notice("Herokuvat poistettu tältä laitteelta.", 4000); });
});
document.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "mq") { ui.mq = t.value; ui.mshow = 20; $("#mlist").innerHTML = matchList(); }
  else if (t.dataset.f) { const [c, i, j] = t.dataset.f.split("."); form[c][i][j] = t.value; saveForm(); $("#fhint").innerHTML = hint(); }
  else if (t.name === "pw") pw = t.value;
  else if (t.closest("#mform") && t.name) { form[t.name] = t.value; saveForm(); }
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.filter) { filter[t.dataset.filter] = t.value; const y = scrollY; render(false); scrollTo(0, y); }
  else if ("min" in t.dataset) { ui.min = +t.value; render(false); }
  else if (t.name === "dtab") { dr.tab = t.value; keepScroll(); }
  else if (t.name === "dmethod") { dr.method = t.value; keepScroll(); }
  else if (t.name === "duse") { dr.use = t.checked ? [...dr.use, t.value] : dr.use.filter(x => x !== t.value); keepScroll(); }
  else if (t.id === "dcount") { dr.count = +t.value; keepScroll(); }
});
document.addEventListener("submit", e => {
  e.preventDefault();
  if (e.target.id === "mform") { if (API) submit(); }
  else if (e.target.id === "dadd") { const raw = clean(e.target.n.value), n = known(raw, Object.keys(all.players)) || raw; if (n && !dr.players.some(x => key(x) === key(n))) { dr.players.push(n); dr.teams = null; } keepScroll(); }
});
const tip = $("#tip");
function showTip(t, x, y) {
  tip.textContent = t.dataset.tip; tip.hidden = false;
  tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, x)) + "px";
  tip.style.top = (y - tip.offsetHeight - 12 < 8 ? y + 24 : y - tip.offsetHeight - 12) + "px";
}
const tipAt = t => { const r = t.getBoundingClientRect(); showTip(t, r.left, r.top); };
document.addEventListener("pointermove", e => {
  if (e.pointerType === "touch") return;
  const t = e.target.closest?.("[data-tip]"); t ? showTip(t, e.clientX + 12, e.clientY) : tip.hidden = true;
});
// Kosketusnäytöllä napautus näyttää tiedon, ja napautus muualle piilottaa sen
document.addEventListener("click", e => { const t = e.target.closest?.("[data-tip]"); t && !t.dataset.sort ? tipAt(t) : tip.hidden = true; });
document.addEventListener("focusin", e => { if (e.target.matches?.(".medal:focus-visible")) tipAt(e.target); });
document.addEventListener("focusout", () => tip.hidden = true);
addEventListener("scroll", () => tip.hidden = true, { passive: true });

/* ---------- herokuvat ---------- */
function pickArt() {
  const f = document.createElement("input"); f.type = "file"; f.accept = "image/*";
  f.onchange = async () => {
    if (!f.files[0]) return;
    try { const saved = await HEROART.add(f.files[0]); keepScroll(); notice(saved ? "Herokuvat lisätty tälle laitteelle." : "Herokuvat näkyvät, mutta selain ei voinut tallentaa niitä. Lisää ne ensi kerralla uudelleen.", 6000); }
    catch (e) { notice(e.message, 8000); }
    scrollTo({ top: 0 });
  };
  f.click();
}

/* ---------- lataus ---------- */
let nt; function notice(t, ms) { const el = $("#notice"); el.textContent = t; el.hidden = !t; clearTimeout(nt); if (ms) nt = setTimeout(() => el.hidden = true, ms); }
function use(raw) {
  rawRows = raw; matches = normalize(raw); all = compute(matches);
  const dl = (id, a) => $(id).innerHTML = a.map(x => `<option value="${esc(x)}">`).join("");
  const cnt = {}; for (const m of matches) for (const s of [...m.win, ...m.lose]) if (s.player) cnt[s.player] = (cnt[s.player] || 0) + 1;
  dl("#dl-players", Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])); dl("#dl-heroes", heroList()); dl("#dl-maps", uniq(matches.map(m => m.map)));
}
(async () => {
  await HEROART.load();
  const file = async () => (await (await fetch("data.json")).json()).matches;
  try {
    if (API) {
      const cached = store.get("cache", null); if (cached) { use(cached); render(false); }
      try { const j = await (await fetch(API)).json(); if (!j.ok) throw new Error(j.error); store.set("cache", j.matches); use(j.matches); canEdit = !!j.edit; store.set("canEdit", canEdit); canRemove = !!j.remove; store.set("canRemove", canRemove); const ch = setLocked(j.locked);
        const stale = edit && JSON.stringify(rawRows.find(x => x.row === edit.row)) !== JSON.stringify(edit.before);
        if (stale) { stopEdit(); notice("Ottelu oli muuttunut taulukossa. Näytetään uusimmat tiedot.", 6000); }
        if (cached && !ch && !stale && (edit || ["lisaa", "drafter"].includes(route()[0]))) return; }
      catch (e) { console.error(e); if (!cached) use(await file()); notice("Google Sheetiin ei saatu yhteyttä. Näytetään aiemmin tallennetut ottelut."); }
    } else use(await file());
    render(false);
  } catch (e) { console.error(e); app.innerHTML = "<p>Otteluita ei voitu ladata. Päivitä sivu ja yritä uudelleen.</p>"; }
})();
})();
