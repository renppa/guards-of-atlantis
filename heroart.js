/* Herokuvat: poimitaan yhdestä koontikuvasta, jossa kaikki herot ovat samoilla paikoilla.
   Kuva tallentuu vain käyttäjän omaan selaimeen. Jos config.js:n heroImage on asetettu, käytetään sitä kaikille. */
(function (root) {
  const W = 1067, H = 1900, CW = 183.5, CH = 238, STEP = 146.5;
  const ROWS = [[30, 2, "arien xargatha brogan wasp sabina tigerclaw dodger"], [345, 134.5, "whisper misa ursafar silverarrow tali"], [662, 135, "garrus bain cutter trinkets nebkher"],
    [978, 134.5, "brynn mortimer widget takahide emmitt"], [1294, 135, "min swift wuk hanu ignatia"], [1611, 127, "rowenna mrak snorri razzle gydion"]];
  const POS = {};
  for (const [y, x, names] of ROWS) names.split(" ").forEach((n, i) => POS[n] = [x + i * STEP, y]);
  const fixed = (root.GOA_CONFIG?.heroImage || "").trim();
  let url = "";
  const show = u => { if (url.startsWith("blob:")) URL.revokeObjectURL(url); url = u; document.documentElement.style.setProperty("--heroes", u ? `url("${u}")` : "none"); };
  const db = (mode, f) => new Promise((ok, no) => {
    const o = indexedDB.open("goa", 1);
    o.onupgradeneeded = () => o.result.createObjectStore("art");
    o.onerror = () => no(o.error);
    o.onsuccess = () => { const t = o.result.transaction("art", mode), r = f(t.objectStore("art")); t.oncomplete = () => { o.result.close(); ok(r.result); }; t.onerror = t.onabort = () => { o.result.close(); no(t.error); }; };
  });
  // Oikea koontikuva tunnistetaan mittasuhteesta, valkoisesta reunasta ja kuvarivien paikoista
  function check(img) {
    const w = img.naturalWidth, h = img.naturalHeight;
    if (w < 500 || Math.abs(w / h - W / H) > .008) return false;
    const c = document.createElement("canvas"); c.width = 107; c.height = 190;
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, 107, 190);
    const avg = (a, b, cw, ch) => { const d = x.getImageData(a, b, cw, ch).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += Math.min(d[i], d[i + 1], d[i + 2]); return s / (d.length / 4); };
    return avg(94, 40, 10, 140) > 235 && avg(1, 40, 2, 20) > 235 && ROWS.every(([y, rx, n]) => avg(Math.round(rx / 10) + 5, Math.round(y / 10) + 3, n.split(" ").length * 14 - 4, 18) < 190);
  }
  async function add(file) {
    const u = URL.createObjectURL(file), img = new Image(); img.src = u;
    try { await img.decode(); } catch { URL.revokeObjectURL(u); throw new Error("Kuvaa ei voitu avata."); }
    if (!check(img)) { URL.revokeObjectURL(u); throw new Error("Tämä ei näytä herojen koontikuvalta. Valitse rajaamaton kuva, jossa ovat kaikki 32 heroa."); }
    show(u);
    try { await db("readwrite", s => s.put(file, "sheet")); return true; } catch { return false; }
  }
  async function load() {
    if (fixed) { show(fixed); return true; }
    try { const b = await db("readonly", s => s.get("sheet")); if (b) { show(URL.createObjectURL(b)); return true; } } catch { }
    return false;
  }
  async function clear() { show(""); try { await db("readwrite", s => s.delete("sheet")); } catch { } }
  const has = k => !!url && k in POS;
  const html = k => { if (!has(k)) return ""; const [x, y] = POS[k]; return `<i class="hero" aria-hidden="true" style="background-position:${(x / (W - CW) * 100).toFixed(3)}% ${(y / (H - CH) * 100).toFixed(3)}%"></i>`; };
  root.HEROART = { add, load, clear, html, has, on: () => !!url, fixed: !!fixed };
})(this);
