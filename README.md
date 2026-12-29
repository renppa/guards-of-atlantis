# Guards of Atlantis – PK-seutu

Ottelut, tilastot ja random drafter. Sivusto toimii GitHub Pagesissa ja lukee ottelut Google Sheetistä. Kuka tahansa, jolla on sivuston osoite, voi lisätä ottelun. Lisäykseen voi asettaa kaikille yhteisen salasanan.

## Käyttöönotto

### 1. Julkaise sivusto
1. Tee reposta julkinen: **Settings → General → Danger Zone → Change visibility**. Ilmaisella GitHub-tilillä Pages vaatii julkisen repon. Samalla pelaajien nimet ja ottelut ovat julkisia.
2. Ota Pages käyttöön: **Settings → Pages → Deploy from a branch → main, / (root) → Save**.

### 2. Vie Excel Google Sheetiksi
1. Lataa Excel Google Driveen ja avaa se.
2. Valitse **Tiedosto → Tallenna Google Sheets -muodossa**. Käytä jatkossa tätä uutta tiedostoa. Apps Script ei toimi .xlsx-muodossa.
3. Säilytä välilehden nimi `GameLog` ja sen sarakejärjestys.

### 3. Kytke taulukko sivustoon
1. Avaa Sheetissä **Laajennukset → Apps Script**.
2. Korvaa editorin sisältö tiedostolla [`apps-script/Code.gs`](apps-script/Code.gs) ja tallenna.
3. Valitse **Ota käyttöön → Uusi käyttöönotto → Verkkosovellus**.
   - Suorita käyttäjänä: **Minä**
   - Käyttöoikeus: **Kaikki** (ei "Kaikki, joilla on Google-tili")
4. Hyväksy käyttöoikeudet ja kopioi osoite, joka päättyy `/exec`.
5. Liitä osoite tiedostoon [`config.js`](config.js) kenttään `apiUrl` ja tallenna muutos.

Itse taulukkoa ei tarvitse jakaa kenellekään.

Jos muutat `Code.gs`-koodia myöhemmin, julkaise se kohdasta **Ota käyttöön → Hallinnoi käyttöönottoja → Muokkaa → Uusi versio**. Silloin osoite pysyy samana.

## Salasana ottelun lisäämiseen

1. Avaa Apps Script -editorissa **Projektin asetukset** (hammasratas) → **Skriptin ominaisuudet → Lisää skriptin ominaisuus**.
2. Kirjoita ominaisuudeksi `SALASANA` ja arvoksi haluamasi salasana. Tallenna.

Salasana on vain Googlen skriptin asetuksissa. Älä kirjoita sitä tähän repoon, koska repo on julkinen. Vaihda salasana muuttamalla arvoa. Jos poistat ominaisuuden, otteluita voi lisätä ilman salasanaa. Tilastot näkyvät aina ilman salasanaa.

## Otteluiden korjaaminen

Sivustolta voi vain lisätä otteluita. Korjaa tai poista rivejä suoraan Sheetin `GameLog`-välilehdellä. Sivustolta lisätyn rivin päivämäärässä on muistiinpano "Lisätty sivustolta". Sheetin versiohistoriasta voi palauttaa aiemman tilanteen. Lisäyksiä hyväksytään enintään 40 tunnissa.

## Drafterit

- **Joukkueet:** täysin satunnainen jako tai tasoitettu jako. Tasoitettu vertaa kaikkia mahdollisia jakoja ja arpoo yhden lähes parhaista. Se voi huomioida ratingin, pelattujen ottelujen määrän ja sen, ketkä ovat pelanneet usein yhdessä. Uuden pelaajan rating on 1000.
- **Herot:** valitse, mistä heroista arvotaan ja montako. Tulosta ei sidota pelaajiin.

## Miten tilastot lasketaan

- Ottelut, joista puuttuu voittaja, näkyvät listassa mutta eivät ole mukana tilastoissa.
- Tapot ja kuolemat per ottelu lasketaan vain otteluista, joihin ne on kirjattu.
- Rating on Elo: kaikki aloittavat luvusta 1000, joukkueen vahvuus on pelaajien keskiarvo ja K = 32.
- Jos sama pelaaja on ottelussa kahdesti, ottelu lasketaan hänelle kerran.
- Nimien kirjainkoko yhdistetään, joten `SilverArrow` ja `Silverarrow` ovat sama hero.

## Tiedostot

| Tiedosto | Sisältö |
|---|---|
| `config.js` | Google Sheet -yhteyden osoite |
| `data.json` | Excelin ottelut, käytössä ennen Sheetin kytkemistä ja yhteysvirheissä |
| `stats.js` | Tilastolaskenta |
| `app.js`, `style.css`, `index.html` | Sivusto |
| `apps-script/Code.gs` | Google Sheetiin liitettävä skripti |
