/* Tilastolaskenta. Ei riipu selaimesta, joten sama tiedosto toimii myös Nodessa. */
(function (root) {
  const clean = v => String(v ?? "").replace(/\s+/g, " ").trim();
  const key = v => clean(v).toLocaleLowerCase("fi");

  // Yhdistää kirjoitusasut (SilverArrow = Silverarrow): yleisin muoto voittaa.
  function canonMap(names) {
    const seen = {};
    for (const n of names) { const k = key(n); if (!k) continue; (seen[k] ??= {})[n] = (seen[k][n] || 0) + 1; }
    const out = {};
    for (const k in seen) out[k] = Object.entries(seen[k]).sort((a, b) => b[1] - a[1])[0][0];
    return out;
  }

  const num = v => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v))) ? null : Number(v);

  // Taulukossa esiintyvät kirjoitusvirheet -> virallinen nimi
  const HERO_FIX = { nebhker: "Nebkher" };

  function normalize(raw) {
    const fix = s => [s[0], HERO_FIX[key(s[1])] || s[1], s[2], s[3]];
    raw = raw.map(m => ({ ...m, win: m.win.map(fix), lose: m.lose.map(fix) }));
    const slots = raw.flatMap(m => [...m.win, ...m.lose]);
    const P = canonMap(slots.map(s => clean(s[0]))), H = canonMap(slots.map(s => clean(s[1])));
    const side = a => a.map(s => ({ player: P[key(s[0])] || "", hero: H[key(s[1])] || "", k: num(s[2]), d: num(s[3]) }))
      .filter(s => s.player || s.hero);
    const list = raw.map((m, i) => {
      const winner = { blue: "blue", red: "red", sininen: "blue", punainen: "red" }[key(m.winner)] || "";
      const condition = { kills: "kills", kill: "kills", push: "push", lane: "lane" }[key(m.condition)] || "";
      return { id: m.row ?? i, date: clean(m.date), winner, condition, map: key(m.map), win: side(m.win), lose: side(m.lose) };
    }).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id);
    // Montako kertaa pelaaja on pelannut samaa heroa ennen tätä ottelua (koko historiasta, rajauksista riippumatta)
    const seen = {};
    for (const m of list) {
      if (!m.winner) continue;
      const slots = [...m.win, ...m.lose], id = s => key(s.player) + "|" + key(s.hero);
      for (const s of slots) s.prior = seen[id(s)] || 0;
      for (const s of slots) seen[id(s)] = (seen[id(s)] || 0) + 1;
    }
    return list;
  }

  const bump = (o, k, won, s) => {
    if (!k) return;
    const e = o[k] ??= { name: k, g: 0, w: 0, k: 0, d: 0 };
    e.g++; if (won) e.w++;
    if (s) { e.k += s.k || 0; e.d += s.d || 0; }
  };

  function entities(matches, field, other) {
    const all = {};
    for (const m of matches) {
      if (!m.winner) continue;
      const color = { win: m.winner, lose: m.winner === "blue" ? "red" : "blue" };
      for (const side of ["win", "lose"]) {
        const won = side === "win", mine = m[side], opp = m[won ? "lose" : "win"];
        const names = [...new Set(mine.map(s => s[field]).filter(Boolean))];
        for (const n of names) {
          const e = all[n] ??= { name: n, g: 0, w: 0, k: 0, d: 0, kg: 0, log: [], other: {}, mates: {}, foes: {}, maps: {}, conds: {}, colors: {} };
          const own = mine.filter(s => s[field] === n);
          const rec = own.some(s => s.k !== null || s.d !== null);
          const k = own.reduce((a, s) => a + (s.k || 0), 0), d = own.reduce((a, s) => a + (s.d || 0), 0);
          e.g++; if (won) e.w++;
          e.k += k; e.d += d; if (rec) e.kg++;
          e.log.push({ m, won, k, d, rec, other: own.map(s => s[other]).filter(Boolean) });
          for (const s of own) bump(e.other, s[other], won, s);
          for (const x of names) if (x !== n) bump(e.mates, x, won);
          for (const x of new Set(opp.map(s => s[field]).filter(Boolean))) if (x !== n) bump(e.foes, x, won);
          bump(e.maps, m.map, won); bump(e.conds, m.condition, won); bump(e.colors, color[side], won);
        }
      }
    }
    for (const e of Object.values(all)) {
      e.l = e.g - e.w; e.wr = e.w / e.g; e.kd = e.d ? e.k / e.d : (e.k ? Infinity : null);
      e.kpg = e.kg ? e.k / e.kg : null; e.dpg = e.kg ? e.d / e.kg : null;
      let run = 0, best = 0, worst = 0;
      for (const x of e.log) { run = x.won ? Math.max(1, run + 1) : Math.min(-1, run - 1); best = Math.max(best, run); worst = Math.min(worst, run); }
      e.streak = run; e.best = best; e.worst = -worst;
      e.variety = Object.keys(e.other).length;
      e.fav = Object.values(e.other).sort((a, b) => b.g - a.g || b.w - a.w || a.name.localeCompare(b.name, "fi"))[0]?.name || "";
      e.first = e.log[0].m.date; e.last = e.log[e.log.length - 1].m.date;
    }
    return all;
  }

  /* Rating: kaikki aloittavat 1000:sta. Voitto-odotus lasketaan vain ennen ottelua pelatuista otteluista.
     Arvot on valittu testaamalla, millä ne ennustavat aiempien otteluiden tulokset parhaiten. */
  const RATING = {
    K: 28, K_NEW: 48, NEW: 5,      // ottelun painoarvo, kalibrointiotteluiden painoarvo ja määrä
    UNFAMILIAR: [60, 35, 15],      // tasoitus, kun pelaaja pelaa heroa 1., 2. tai 3. kertaa
    HERO: .25, HERO_PRIOR: 10,     // heron aiempi menestys ja montako kuviteltua tasapeliä sitä vaimentaa
    PAIR: .25, PAIR_PRIOR: 8,      // joukkuekaverien aiempi menestys yhdessä
    KD: 2, KD_MAX: 3               // omat tapot ja kuolemat verrattuna omaan joukkueeseen
  };
  function elo(matches, players) {
    const R = {}, N = {}, hist = {}, heroes = {}, pairs = {}, c = RATING;
    const mean = a => a.length ? a.reduce((t, x) => t + x, 0) / a.length : 0;
    // Voittoprosentti rating-eroksi. Vähän pelatun arvo jää lähelle nollaa.
    const strength = (e, prior) => { const p = ((e?.w || 0) + prior / 2) / ((e?.g || 0) + prior); return 400 * Math.log10(p / (1 - p)); };
    const add = (o, k, w) => { const e = o[k] ??= { g: 0, w: 0 }; e.g++; e.w += w; };
    const pairKeys = names => names.flatMap((a, i) => names.slice(i + 1).map(b => [a, b].sort().join("|")));
    for (const m of matches) {
      if (!m.winner) continue;
      const known = [...m.win, ...m.lose].every(s => s.k !== null && s.d !== null);
      const team = side => {
        const names = [...new Set(side.map(s => s.player).filter(Boolean))], own = n => side.filter(s => s.player === n);
        const hc = names.map(n => mean(own(n).map(s => s.hero ? c.UNFAMILIAR[s.prior] || 0 : 0)));
        const kd = names.map(n => known ? mean(own(n).map(s => s.k - s.d)) : 0);
        const bonus = c.HERO * mean(side.map(s => s.hero ? strength(heroes[s.hero], c.HERO_PRIOR) : 0)) + c.PAIR * mean(pairKeys(names).map(k => strength(pairs[k], c.PAIR_PRIOR)));
        return { side, names, hc, kd: kd.map(x => x - mean(kd)), bonus, power: mean(names.map(n => R[n] ?? 1000)) + bonus };
      };
      const W = team(m.win), L = team(m.lose);
      if (!W.names.length || !L.names.length) continue;
      const next = [];
      for (const [me, foe, won] of [[W, L, 1], [L, W, 0]]) me.names.forEach((n, i) => {
        const expected = 1 / (1 + 10 ** (((foe.power - mean(foe.hc)) - (me.power - me.hc[i])) / 400));
        next.push([n, ((N[n] || 0) < c.NEW ? c.K_NEW : c.K) * (won - expected) + c.KD * Math.max(-c.KD_MAX, Math.min(c.KD_MAX, me.kd[i]))]);
      });
      for (const [n, d] of next) { R[n] = (R[n] ?? 1000) + d; N[n] = (N[n] || 0) + 1; (hist[n] ??= []).push({ date: m.date, r: R[n], d }); }
      for (const [t, w] of [[W, 1], [L, 0]]) { t.side.forEach(s => s.hero && add(heroes, s.hero, w)); pairKeys(t.names).forEach(k => add(pairs, k, w)); }
    }
    for (const n in players) { players[n].elo = R[n] ?? 1000; players[n].eloHist = hist[n] || []; }
  }

  function pairs(ents) {
    const out = [];
    for (const a of Object.values(ents)) for (const b of Object.values(a.mates))
      if (a.name < b.name) out.push({ name: a.name + " + " + b.name, a: a.name, b: b.name, g: b.g, w: b.w, l: b.g - b.w, wr: b.w / b.g });
    return out;
  }

  function records(matches, players, heroes) {
    const slots = matches.filter(m => m.winner).flatMap(m => [...m.win, ...m.lose].map(s => ({ ...s, m })));
    const top = (rows, f) => {
      const max = Math.max(0, ...rows.map(f)); return max ? { v: max, rows: rows.filter(r => f(r) === max) } : null;
    };
    const tot = m => [...m.win, ...m.lose].reduce((t, s) => t + (s.k || 0), 0);
    const P = Object.values(players);
    return {
      kills: top(slots, s => s.k || 0), deaths: top(slots, s => s.d || 0),
      bloody: top(matches.filter(m => m.winner), tot),
      streak: top(P, p => p.best), cold: top(P, p => p.worst), games: top(P, p => p.g), variety: top(P, p => p.variety),
      heroGames: top(Object.values(heroes), h => h.g)
    };
  }

  function compute(matches) {
    const done = matches.filter(m => m.winner);
    const players = entities(done, "player", "hero"), heroes = entities(done, "hero", "player");
    elo(done, players);
    const count = f => done.reduce((o, m) => { const k = f(m); if (k) o[k] = (o[k] || 0) + 1; return o; }, {});
    const kdMatches = done.filter(m => [...m.win, ...m.lose].some(s => s.k !== null));
    const kills = kdMatches.reduce((t, m) => t + [...m.win, ...m.lose].reduce((a, s) => a + (s.k || 0), 0), 0);
    return {
      done, players, heroes, colors: count(m => m.winner), conds: count(m => m.condition), maps: count(m => m.map),
      months: count(m => m.date.slice(0, 7)), nights: new Set(done.map(m => m.date)).size,
      kills, killMatches: kdMatches.length, playerPairs: pairs(players), heroPairs: pairs(heroes), records: records(done, players, heroes)
    };
  }

  const api = { clean, key, normalize, compute };
  if (typeof module !== "undefined") module.exports = api; else root.GOA = api;
})(this);
