/* Mitalit: ratingista pisteiksi, pisteistä mitaliksi ja tähdiksi. Kuvat piirretään SVG:nä. */
(function (root) {
  const NAMES = ["Rauta", "Kupari", "Pronssi", "Hopea", "Kulta", "Platina", "Timantti"];
  const FACTOR = 12, START = 2000, STAR = 140, MEDAL = STAR * 6, MIN_GAMES = 5;
  const points = elo => Math.max(0, START + (Math.round(elo) - 1000) * FACTOR);
  function rank(elo) {
    const p = points(elo), tier = Math.min(6, Math.floor(p / MEDAL)), stars = Math.min(5, Math.floor((p - tier * MEDAL) / STAR));
    const top = tier === 6 && stars === 5, nextP = tier * MEDAL + (stars + 1) * STAR;
    const next = top ? "" : stars === 5 ? NAMES[tier + 1] : `${NAMES[tier]} ${stars + 1}`;
    return { p, tier, stars, name: NAMES[tier] + (stars ? " " + stars : ""), next, nextP };
  }

  const M = [["#5B6166", "#8D959A", "#C9CFD2", "#3A3F43"], ["#8A4B2C", "#C0764D", "#F0B892", "#59290F"], ["#80561C", "#B98534", "#EBC57C", "#4E320B"], ["#83909A", "#B9C4CB", "#FBFDFE", "#4C5861"], ["#A87708", "#E0B02C", "#FFF0A8", "#634300"], ["#6C93A3", "#A9CBD6", "#F6FDFF", "#33545F"], ["#A87708", "#E8B930", "#FFF6C4", "#5A3C00"]];
  const f = n => n.toFixed(1), pt = (r, a, x, y) => f(x + r * Math.cos(a)) + "," + f(y + r * Math.sin(a));
  const star = (R, r, x = 40, y = 40) => Array.from({ length: 10 }, (_, i) => pt(i % 2 ? r : R, -Math.PI / 2 + i * Math.PI / 5, x, y)).join(" ");
  const laurel = (R, c, e, n) => [-1, 1].flatMap(q => Array.from({ length: n }, (_, i) => {
    const a = Math.PI / 2 + q * (.3 + i * 2.35 / (n - 1)), x = f(40 + R * Math.cos(a)), y = f(40 + R * Math.sin(a));
    return `<ellipse cx="${x}" cy="${y}" rx="4.4" ry="1.9" transform="rotate(${f(a * 180 / Math.PI + 90 + q * 28)} ${x} ${y})" fill="${c}" stroke="${e}" stroke-width=".5"/>`;
  })).join("");
  function coin(k) {
    const m = M[k], big = k < 2, s = `<polygon points="${star(big ? 12 : 9.5, big ? 5 : 4)}"/>`;
    return (k > 4 ? laurel(27.5, `url(#ma${k})`, m[3], 9) : "")
      + `<circle cx="40" cy="40" r="25" fill="url(#ma${k})" stroke="${m[3]}"/><circle cx="40" cy="40" r="21.5" fill="url(#mr${k})" stroke="${m[3]}" stroke-width=".7"/><circle cx="40" cy="40" r="23.2" fill="none" stroke="${m[3]}" stroke-width="1.5" stroke-linecap="round" stroke-dasharray=".01 3.64" opacity=".7"/>`
      + (k === 6 ? `<circle cx="40" cy="40" r="18" fill="#123C8C" stroke="${m[2]}" stroke-width="1.2"/>` : "")
      + (k > 1 ? laurel(17.3, m[2], m[3], 8) : "")
      + (k === 6 ? `<polygon points="40,53 30,37 34,31 46,31 50,37" fill="#CFF1FF" stroke="#2A6E92" stroke-width=".8"/><path d="M30 37h20M34 31l2.5 6L40 53l3.500-16 2.500-6M36.500 37L40 31l3.500 6" fill="none" stroke="#2A6E92" stroke-width=".8"/>`
        : `<g fill="${m[3]}" stroke="${m[3]}" stroke-width="1.8" stroke-linejoin="round" transform="translate(.9 1)">${s}</g><g fill="${m[2]}" stroke="${m[2]}" stroke-width="1.8" stroke-linejoin="round">${s}</g>`);
  }
  // Kuvat määritellään kerran, ja jokainen mitali viittaa niihin
  const defs = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${M.map((m, i) => {
    const g = (id, v, s) => `<linearGradient id="${id}${i}" ${v}>${s.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;
    return g("ma", 'x1="0" y1="0" x2="1" y2="1"', [[0, m[2]], [.38, m[1]], [.62, m[0]], [1, m[2]]]) + g("mr", 'x1="1" y1="1" x2="0" y2="0"', [[0, m[2]], [.5, m[1]], [1, m[0]]]) + `<symbol id="medal${i}" viewBox="7 7 66 66">${coin(i)}</symbol>`;
  }).join("")}</defs></svg>`;
  function svg(tier, stars) {
    const row = stars === null ? "" : Array.from({ length: 5 }, (_, i) => `<polygon points="${star(6.6, 2.9, 7 + i * 13, 75)}" class="${i < stars ? "on" : "off"}"/>`).join("");
    return `<svg viewBox="0 0 66 ${stars === null ? 66 : 83}" aria-hidden="true">${tier === null ? `<circle cx="33" cy="33" r="24" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 4" opacity=".55"/>` : `<use href="#medal${tier}" ${tier < 5 ? 'x="-7" y="-7" width="80" height="80"' : 'width="66" height="66"'}/>`}${row}</svg>`;
  }
  const api = { NAMES, MEDAL, MIN_GAMES, rank, defs, svg };
  if (typeof module !== "undefined") module.exports = api; else root.MEDALS = api;
})(this);
