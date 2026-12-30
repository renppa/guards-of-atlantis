# Guards of Atlantis – PK-seutu

https://renppa.github.io/guards-of-atlantis/

Ottelut, tilastot ja random drafter. Sivusto toimii GitHub Pagesissa ja lukee ottelut Google Sheetistä. Kuka tahansa, jolla on sivuston osoite, voi lisätä ottelun. Lisäämiseen tarvitaan yhteinen salasana.

## Otteluiden korjaaminen

Sivustolta voi vain lisätä otteluita. Korjaa tai poista rivejä suoraan Sheetin `GameLog`-välilehdellä. Sivustolta lisätyn rivin päivämäärässä on muistiinpano "Lisätty sivustolta". Sheetin versiohistoriasta voi palauttaa aiemman tilanteen. Lisäyksiä hyväksytään enintään 40 tunnissa.

## Toinen taulukko

Sivusto voi näyttää myös toisen Google Sheetin ottelut. Lisää Apps Scriptin projektin asetuksissa skriptin ominaisuus `LAHDE`, jonka arvo on taulukon linkki. Taulukkoa vain luetaan, ja siihen lisätyt ja korjatut rivit päivittyvät sivustolle, kun sivu avataan. Sama ottelu näytetään vain kerran. Jos ottelu on molemmissa taulukoissa, poista se molemmista.

## Drafterit

- **Joukkueet:** täysin satunnainen jako tai tasoitettu jako. Tasoitettu vertaa kaikkia mahdollisia jakoja ja arpoo yhden lähes parhaista. Se voi huomioida ratingin, pelattujen ottelujen määrän ja sen, ketkä ovat pelanneet usein yhdessä. Uuden pelaajan rating on 1000.
- **Herot:** valitse, mistä heroista arvotaan ja montako. Tulosta ei sidota pelaajiin.

## Miten tilastot lasketaan

- Ottelut, joista puuttuu voittaja, näkyvät listassa mutta eivät ole mukana tilastoissa.
- Tapot ja kuolemat per ottelu lasketaan vain otteluista, joihin ne on kirjattu.
- Rating on Elo: kaikki aloittavat luvusta 1000, joukkueen vahvuus on pelaajien keskiarvo ja K = 32.
- Vieras hero antaa ratingiin tasoituksen: 100 pistettä, kun pelaaja pelaa heroa ensimmäistä kertaa, 60 toisella ja 30 kolmannella kerralla. Vastustajien tasoitukset vaikuttavat toiseen suuntaan. Arvot ovat tiedostossa `stats.js` kohdassa `HERO_HANDICAP`.
- Jos sama pelaaja on ottelussa kahdesti, ottelu lasketaan hänelle kerran.
- Nimien kirjainkoko yhdistetään, joten `SilverArrow` ja `Silverarrow` ovat sama hero.

## Mitalit

Mitali lasketaan kaikkien ottelujen ratingista: pisteet = 2000 + (rating − 1000) × 12. Tähden saa 140 ja uuden mitalin 840 pisteen välein. Mitali nousee ja laskee ottelujen myötä, ja ensimmäisen saa heti ensimmäisestä ottelusta. Asteikko on tiedoston `medals.js` alussa.

## Tiedostot

| Tiedosto | Sisältö |
|---|---|
| `config.js` | Google Sheet -yhteyden osoite |
| `heroart.js` | Herokuvien poiminta koontikuvasta |
| `herot.webp` | Herojen koontikuva, käytössä julkaisijan luvalla. Kuvien oikeudet kuuluvat pelin julkaisijalle |
| `data.json` | Excelin ottelut, käytössä ennen Sheetin kytkemistä ja yhteysvirheissä |
| `stats.js` | Tilastolaskenta |
| `medals.js` | Mitalien pisterajat ja kuvat |
| `app.js`, `style.css`, `index.html` | Sivusto |
| `apps-script/Code.gs` | Google Sheetiin liitettävä skripti |
