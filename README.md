# Guards of Atlantis – PK-seutu

https://renppa.github.io/guards-of-atlantis/

Ottelut, tilastot ja random drafter. Sivusto toimii GitHub Pagesissa ja lukee ottelut Google Sheetistä. Kuka tahansa, jolla on sivuston osoite, voi lisätä ottelun. Lisäämiseen tarvitaan yhteinen salasana.

## Otteluiden korjaaminen

Ottelut-sivulla jokaisessa ottelussa on Muokkaa-linkki. Muutos tarvitsee saman salasanan kuin lisäys ja korvaa ottelun rivin Google Sheetissä. Jos rivi on ehtinyt muuttua, mitään ei tallenneta. Muokkaussivulla ottelun voi myös poistaa. Poistettu rivi siirtyy Sheetin `Poistetut`-välilehdelle, josta sen voi kopioida takaisin. Lisätyn ja muokatun rivin päivämäärässä on muistiinpano, ja Sheetin versiohistoriasta voi palauttaa aiemman tilanteen. Tallennuksia hyväksytään enintään 40 tunnissa.

## Viikkohaku toisesta taulukosta

Skripti voi hakea uudet ottelut toisesta samanlaisesta Google Sheetistä joka keskiviikkoaamu. Toista taulukkoa vain luetaan. Osoite kirjoitetaan Apps Scriptissä riville `LAHDE_LINKKI`, ja funktio `otaViikkohakuKayttoon` suoritetaan kerran. Osoitetta ei tallenneta tähän repoon. Jo siirrettyä ottelua ei haeta uudelleen, vaikka sitä muokattaisiin täällä. Keskeneräiset rivit ohitetaan, kunnes ne on täytetty. Haun voi lopettaa funktiolla `lopetaViikkohaku`.

## Drafterit

- **Joukkueet:** täysin satunnainen jako tai tasoitettu jako. Tasoitettu vertaa kaikkia mahdollisia jakoja ja arpoo yhden lähes parhaista. Se voi huomioida ratingin, pelattujen ottelujen määrän ja sen, ketkä ovat pelanneet usein yhdessä. Uuden pelaajan rating on 1000.
- **Herot:** valitse, mitkä lisäosat ovat mukana, mistä heroista arvotaan ja montako. Tulosta ei sidota pelaajiin.

## Miten tilastot lasketaan

- Ottelut, joista puuttuu voittaja, näkyvät listassa mutta eivät ole mukana tilastoissa.
- Tapot ja kuolemat per ottelu lasketaan vain otteluista, joihin ne on kirjattu.
- Rating on Elo, jossa kaikki aloittavat luvusta 1000. Muutos riippuu siitä, kuinka yllättävä tulos oli. Voitto-odotukseen vaikuttavat:
  - joukkueiden pelaajien keskimääräinen rating
  - herojen aiempi voittoprosentti (pieni paino)
  - joukkuekaverien aiempi menestys yhdessä (pieni paino)
  - heron tuttuus: tasoitus on 60, 35 ja 15, kun pelaaja pelaa heroa 1., 2. ja 3. kertaa
- Ottelun painoarvo on 28, mutta viidessä ensimmäisessä kalibrointiottelussa 48.
- Omat tapot ja kuolemat verrattuna omaan joukkueeseen siirtävät enintään 6 ratingpistettä ottelussa. Jos niitä ei ole kirjattu, ne eivät vaikuta.
- Kartta, joukkueen väri, voittotapa ja joukkueiden tappoero eivät vaikuta. Muut paitsi voittotapa testattiin, eivätkä ne parantaneet ennustetta aiemmilla otteluilla.
- Arvot ovat tiedostossa `stats.js` kohdassa `RATING`.
- Jos sama pelaaja on ottelussa kahdesti, ottelu lasketaan hänelle kerran.
- Nimien kirjainkoko yhdistetään, joten `SilverArrow` ja `Silverarrow` ovat sama hero.

## Mitalit

Mitali lasketaan kaikkien ottelujen ratingista: mitalit alkavat ratingeista 700 (Herald, myös tätä pienemmät), 880 (Guardian), 950 (Crusader), 985 (Archon), 1015 (Legend), 1060 (Ancient) ja 1150 (Divine). Jokainen mitali on 840 MMR ja jokainen tähti 140 MMR. Mitali nousee ja laskee ottelujen myötä, ja ensimmäisen saa heti ensimmäisestä ottelusta. Asteikko on tiedoston `medals.js` alussa.

## Tiedostot

| Tiedosto | Sisältö |
|---|---|
| `config.js` | Google Sheet -yhteyden osoite |
| `heroart.js` | Herokuvien poiminta koontikuvasta |
| `herot.webp` | Herojen koontikuva, käytössä julkaisijan luvalla. Kuvien oikeudet kuuluvat pelin julkaisijalle |
| `data.json` | Excelin ottelut, käytössä ennen Sheetin kytkemistä ja yhteysvirheissä |
| `stats.js` | Tilastolaskenta |
| `medals.js` | Mitalien MMR-rajat |
| `mitalit/` | Dota 2 -mitalien kuvat, käytössä luvalla. Oikeudet kuuluvat Valvelle |
| `app.js`, `style.css`, `index.html` | Sivusto |
| `apps-script/Code.gs` | Google Sheetiin liitettävä skripti |
