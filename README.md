# Guards of Atlantis – PK-seutu

https://renppa.github.io/guards-of-atlantis/

Ottelut, tilastot ja random drafter. Sivusto toimii GitHub Pagesissa ja lukee ottelut Google Sheetistä. Kuka tahansa, jolla on sivuston osoite, voi lisätä ottelun. Lisäämiseen tarvitaan yhteinen salasana.

## Otteluiden korjaaminen

Sivustolta voi vain lisätä otteluita. Korjaa tai poista rivejä suoraan Sheetin `GameLog`-välilehdellä. Sivustolta lisätyn rivin päivämäärässä on muistiinpano "Lisätty sivustolta". Sheetin versiohistoriasta voi palauttaa aiemman tilanteen. Lisäyksiä hyväksytään enintään 40 tunnissa.

## Drafterit

- **Joukkueet:** täysin satunnainen jako tai tasoitettu jako. Tasoitettu vertaa kaikkia mahdollisia jakoja ja arpoo yhden lähes parhaista. Se voi huomioida ratingin, pelattujen ottelujen määrän ja sen, ketkä ovat pelanneet usein yhdessä. Uuden pelaajan rating on 1000.
- **Herot:** valitse, mitkä lisäosat ovat mukana, mistä heroista arvotaan ja montako. Tulosta ei sidota pelaajiin.

## Miten tilastot lasketaan

- Ottelut, joista puuttuu voittaja, näkyvät listassa mutta eivät ole mukana tilastoissa.
- Tapot ja kuolemat per ottelu lasketaan vain otteluista, joihin ne on kirjattu.
- Rating on Elo: kaikki aloittavat luvusta 1000, joukkueen vahvuus on pelaajien keskiarvo ja K = 32.
- Vieras hero antaa ratingiin tasoituksen: 100 pistettä, kun pelaaja pelaa heroa ensimmäistä kertaa, 60 toisella ja 30 kolmannella kerralla. Vastustajien tasoitukset vaikuttavat toiseen suuntaan. Arvot ovat tiedostossa `stats.js` kohdassa `HERO_HANDICAP`.
- Jos sama pelaaja on ottelussa kahdesti, ottelu lasketaan hänelle kerran.
- Nimien kirjainkoko yhdistetään, joten `SilverArrow` ja `Silverarrow` ovat sama hero.

## Mitalit

Mitali lasketaan kaikkien ottelujen ratingista: mitalit alkavat ratingeista 700 (Herald, myös tätä pienemmät), 880 (Guardian), 950 (Crusader), 985 (Archon), 1015 (Legend), 1060 (Ancient) ja 1150 (Divine). Jokainen mitali on 840 pistettä ja jokainen tähti 140 pistettä. Mitali nousee ja laskee ottelujen myötä, ja ensimmäisen saa heti ensimmäisestä ottelusta. Asteikko on tiedoston `medals.js` alussa.

## Tiedostot

| Tiedosto | Sisältö |
|---|---|
| `config.js` | Google Sheet -yhteyden osoite |
| `heroart.js` | Herokuvien poiminta koontikuvasta |
| `herot.webp` | Herojen koontikuva, käytössä julkaisijan luvalla. Kuvien oikeudet kuuluvat pelin julkaisijalle |
| `data.json` | Excelin ottelut, käytössä ennen Sheetin kytkemistä ja yhteysvirheissä |
| `stats.js` | Tilastolaskenta |
| `medals.js` | Mitalien pisterajat |
| `mitalit/` | Dota 2 -mitalien kuvat, käytössä luvalla. Oikeudet kuuluvat Valvelle |
| `app.js`, `style.css`, `index.html` | Sivusto |
| `apps-script/Code.gs` | Google Sheetiin liitettävä skripti |
