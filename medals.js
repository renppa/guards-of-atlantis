/* Mitalit: ratingista pisteiksi, pisteistä mitaliksi ja tähdiksi. Mitalien kuvat ovat kansiossa mitalit/. */
(function (root) {
  const NAMES = ["Herald", "Guardian", "Crusader", "Archon", "Legend", "Ancient", "Divine"];
  // Rating, josta kukin mitali alkaa. Viimeinen luku on raja, jossa ylin mitali olisi täynnä. Keskellä välit ovat pienemmät, jotta pelaajat jakautuvat eri mitaleille.
  const FROM = [700, 880, 950, 985, 1015, 1060, 1150, 1275];
  const STAR = 140, MEDAL = STAR * 6, MIN_GAMES = 1;
  function points(elo) {
    const e = Math.round(elo); let i = 0;
    while (i < 6 && e >= FROM[i + 1]) i++;
    return Math.max(0, Math.round(MEDAL * (i + (e - FROM[i]) / (FROM[i + 1] - FROM[i]))));
  }
  function rank(elo) {
    const p = points(elo), tier = Math.min(6, Math.floor(p / MEDAL)), stars = Math.min(5, Math.floor((p - tier * MEDAL) / STAR));
    const top = tier === 6 && stars === 5, nextP = tier * MEDAL + (stars + 1) * STAR;
    const next = top ? "" : stars === 5 ? NAMES[tier + 1] : `${NAMES[tier]} ${stars + 1}`;
    return { p, tier, stars, name: NAMES[tier] + (stars ? " " + stars : ""), next, nextP };
  }

  const f = n => n.toFixed(1), pt = (r, a, x, y) => f(x + r * Math.cos(a)) + "," + f(y + r * Math.sin(a));
  const star = (R, r, x = 40, y = 40) => Array.from({ length: 10 }, (_, i) => pt(i % 2 ? r : R, -Math.PI / 2 + i * Math.PI / 5, x, y)).join(" ");
  // Kuvat määritellään kerran, ja jokainen mitali viittaa niihin
  const defs = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${NAMES.map((_, i) => `<symbol id="medal${i}" viewBox="0 0 240 180"><image href="mitalit/${i}.webp?v=20" width="240" height="180"/></symbol>`).join("")}</defs></svg>`;
  function svg(tier, stars) {
    const row = stars === null ? "" : Array.from({ length: 5 }, (_, i) => `<polygon points="${star(6.6, 2.9, 7 + i * 13, 57)}" class="${i < stars ? "on" : "off"}"/>`).join("");
    return `<svg viewBox="0 0 66 ${stars === null ? 50 : 65}" aria-hidden="true">${tier === null ? `<circle cx="33" cy="25" r="20" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 4" opacity=".55"/>` : `<use href="#medal${tier}" width="66" height="49.5"/>`}${row}</svg>`;
  }
  const api = { NAMES, MEDAL, MIN_GAMES, rank, defs, svg };
  if (typeof module !== "undefined") module.exports = api; else root.MEDALS = api;
})(this);
