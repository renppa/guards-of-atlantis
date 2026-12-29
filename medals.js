/* Mitalit: ratingista pisteiksi, pisteistä mitaliksi ja tähdiksi. Kuvat piirretään SVG:nä. */
(function (root) {
  const NAMES = ["Rauta", "Kupari", "Pronssi", "Hopea", "Kulta", "Platina", "Timantti"];
  const FACTOR = 12, START = 2000, STAR = 140, MEDAL = STAR * 6, MIN_GAMES = 1;
  const points = elo => Math.max(0, START + (Math.round(elo) - 1000) * FACTOR);
  function rank(elo) {
    const p = points(elo), tier = Math.min(6, Math.floor(p / MEDAL)), stars = Math.min(5, Math.floor((p - tier * MEDAL) / STAR));
    const top = tier === 6 && stars === 5, nextP = tier * MEDAL + (stars + 1) * STAR;
    const next = top ? "" : stars === 5 ? NAMES[tier + 1] : `${NAMES[tier]} ${stars + 1}`;
    return { p, tier, stars, name: NAMES[tier] + (stars ? " " + stars : ""), next, nextP };
  }

  // Värit: pohja, vaalea, korostus, tumma keskusta
  const M = [["#4A5056", "#7C848A", "#B4BBBF", "#2A2E32"], ["#B24A2A", "#E07B52", "#FFBE9E", "#6E2410"], ["#54331C", "#7D5232", "#BC8B62", "#2E1A0C"], ["#98A3AB", "#CBD3D8", "#FFFFFF", "#56616A"], ["#EDAE00", "#FFD22E", "#FFF3A6", "#8A5A00"], ["#4FA3A8", "#9ADBDD", "#EAFFFF", "#1F5F66"], ["#2F6FE0", "#7DB4FF", "#E6F3FF", "#143A86"]];
  const f = n => n.toFixed(1), pt = (r, a, x, y) => f(x + r * Math.cos(a)) + "," + f(y + r * Math.sin(a));
  const star = (R, r, x = 40, y = 40) => Array.from({ length: 10 }, (_, i) => pt(i % 2 ? r : R, -Math.PI / 2 + i * Math.PI / 5, x, y)).join(" ");
  const circle = (r, c) => `<circle cx="40" cy="40" r="${r}" fill="${c}"/>`;
  const laurel = c => [-1, 1].flatMap(q => Array.from({ length: 7 }, (_, i) => {
    const a = Math.PI / 2 + q * (.35 + i * 2.2 / 6), x = f(40 + 20.5 * Math.cos(a)), y = f(40 + 20.5 * Math.sin(a));
    return `<ellipse cx="${x}" cy="${y}" rx="4.6" ry="2" transform="rotate(${f(a * 180 / Math.PI + 90 + q * 28)} ${x} ${y})" fill="${c}"/>`;
  })).join("");
  function coin(k) {
    const m = M[k];
    return circle(36, m[3]) + circle(34.5, m[1]) + `<path d="M${pt(34.5, -Math.PI / 4, 40, 40)}A34.5 34.5 0 0 1 ${pt(34.5, Math.PI * .75, 40, 40)}Z" fill="${m[0]}"/>` + circle(27, m[3]) + laurel(m[1])
      + (k === 6 ? `<g transform="translate(12 12) scale(.7)"><polygon points="40,56 24,36 30,28 50,28 56,36" fill="${m[2]}"/><polygon points="40,56 33,36 47,36" fill="${m[1]}"/><path d="M24 36h32M30 28l3 8 7 20 7-20 3-8M33 36l7-8 7 8M40 56L24 36l6-8h20l6 8z" fill="none" stroke="${m[3]}" stroke-width="1.3" stroke-linejoin="round"/></g>`
        : `<polygon points="${star(12.5, 5.2)}" fill="${m[2]}"/>`);
  }
  // Kuvat määritellään kerran, ja jokainen mitali viittaa niihin
  const defs = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${M.map((_, i) => `<symbol id="medal${i}" viewBox="3 3 74 74">${coin(i)}</symbol>`).join("")}</defs></svg>`;
  function svg(tier, stars) {
    const row = stars === null ? "" : Array.from({ length: 5 }, (_, i) => `<polygon points="${star(6.6, 2.9, 7 + i * 13, 75)}" class="${i < stars ? "on" : "off"}"/>`).join("");
    return `<svg viewBox="0 0 66 ${stars === null ? 66 : 83}" aria-hidden="true">${tier === null ? `<circle cx="33" cy="33" r="24" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 4" opacity=".55"/>` : `<use href="#medal${tier}" width="66" height="66"/>`}${row}</svg>`;
  }
  const api = { NAMES, MEDAL, MIN_GAMES, rank, defs, svg };
  if (typeof module !== "undefined") module.exports = api; else root.MEDALS = api;
})(this);
