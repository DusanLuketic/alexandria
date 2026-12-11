# Poboljšanja

Svaki fajl u folderu `improvements/` (u folderu podataka) je lista predloga za jedan projekat. Predloge piše skill `extract-improvements`, samo na zahtev korisnika. Predlog nije tiket. Korisnik odlučuje šta postaje tiket.

Ovaj format važi kada je jezik beleški u `settings.json` `sr`. Kada je `en`, koristi `format/en/proposals.md`.

## Fajlovi

- Jedan fajl po projektu: `improvements/<ključ>.md`. Ključ je polje `key` projekta iz `projects.json`.
- Skill pravi fajl pri prvom pokretanju za projekat.
- Nov projekat je nov unos u `projects.json`, ručno ili preko MCP alata `set_project`. Unos traži URL repozitorijuma. Format fajla se ne menja.

## Format fajla

```markdown
# Poboljšanja: <Ime projekta>

## Obrađene beleške

| Video | Obrađeno |
| --- | --- |
| `<folder-videa>` | GGGG-MM-DD |

## Predlozi

### <Kratak naslov>
...
```

- Naslov H1 je `# Poboljšanja: <Ime projekta>` sa poljem `name` projekta iz `projects.json`.
- Odeljak „Obrađene beleške“ je prvi. Svaki obrađen folder videa ima jedan red i datum obrade.
- Zadato pokretanje preskače videe iz ove tabele.
- Novi red ide na vrh tabele. Red se ne briše i ne menja.
- Kada jedno pokretanje dodaje više redova, sortiraj ih po imenu foldera opadajuće (najnoviji video prvi) i stavi grupu iznad starijih redova.
- Video je obrađen i kada nije dao nijedan predlog.
- Odeljak „Predlozi“ sadrži jedan odeljak `###` po predlogu. Novi predlog ide na kraj.
- Dok nema predloga, „Predlozi“ sadrži samo jedan red: `Još nema predloga.` Skill ga briše kada doda prvi predlog.

## Format jednog predloga

```markdown
### <Kratak naslov: rezultat, ne tema>

- **Status:** predlog
- **Tiket:** [#123](https://github.com/vlasnik/repo/issues/123)
- **Odluka:** GGGG-MM-DD. Razlog odluke, jedna rečenica.
- **Korist:** visoka | srednja | niska. Jedna rečenica zašto.
- **Cena:** S | M | L
- **Stanje sada:** Šta projekat radi danas. Dokaz:
  - `putanja/do/fajla`, odeljak „Naziv“
- **Predlog:** Šta menjamo. Mesto: `putanja/do/fajla-ili-foldera`.
- **Izvori:**
  - [Naslov videa](../videos/<folder-videa>/note.md) `[mm:ss]`: tvrdnja autora.
- **Rizik:** Šta može da pođe po zlu. Ako je tvrdnja neprovereno: napiši „neprovereno“ i šta treba proveriti.
```

Pravila polja:

- **Naslov** je jedinstven u fajlu. Predlog se poredi po naslovu i po mestu promene.
- **Status** je jedan od: `predlog`, `odobreno`, `odbijeno`, `urađeno`. Pravila su u odeljku „Životni ciklus statusa“.
- **Tiket** je opcionalno polje, odmah posle `Status`. Nema ga dok tiket ne postoji. Agent ga upisuje kada napravi tiket. Jedan link; tekst linka je broj GitHub issue-a, na primer `#123`. Tiket je u GitHub Issues repoa projekta. Stari link ka Linear-u (`FAB-<n>`, `LAK-<n>`) ostaje samo za tiket koji nije prenet u GitHub Issues, jer je zatvoren. Za prenet tiket link vodi ka njegovom issue-u.
- **Odluka** je opcionalno polje, posle `Tiket` (ili posle `Status` kada tiketa nema). Postoji samo kada je status `odbijeno` ili `urađeno`. Počinje datumom odluke, `GGGG-MM-DD`. Za `odbijeno` posle datuma ide razlog, jedna rečenica u jednom redu, najviše 300 znakova. Interfejs, MCP alati i usklađivanje sa tiketom upisuju polje. Kada se predlog vrati u `predlog` ili `odobreno`, polje se briše.
- **Korist** ima sidra. `visoka`: uklanja grešku ili ručni korak koji se ponavlja u običnom radu. `srednja`: štedi vreme ili tokene, ili čini rezultat merljivim, ali se posao može uraditi i bez toga. `niska`: projekat već ima zaobilaznicu koja pokriva većinu slučajeva. Praznina bez uočenog kvara je najviše `srednja`.
- **Cena** računa celu izmenu, sa dokumentacijom, ADR-om i testovima. `S` je do pola dana, `M` do dva dana, `L` duže ili više PR-ova.
- **Stanje sada** ima najviše tri rečenice. Dokaz je putanja do fajla. Posle putanje sme da stoji ime odeljka, ime simbola ili broj linije. Više dokaza ide u pod-stavke ispod polja. Predlog bez putanje se ne piše. Odsustvo je valjan dokaz kada unos navodi šta je traženo i gde.
- **Predlog** navodi konkretno mesto u projektu. „Negde u skillovima“ nije mesto.
- **Izvori** imaju relativni link ka `note.md` i vreme u videu. Tekst linka je `naslov` iz frontmatter-a beleške, bez navodnika oko njega. Jedan red izvora može da ima više vremena, na primer `[03:22]`, `[04:14]`. Tvrdnja autora je odvojena od naše ocene. Naša ocena ide u polje „Rizik“.
- **Rizik** navodi i pravilo rizika ciljnog projekta kada se primenjuje. Kada ciljni projekat nema pravilo rizika, ne navodi nijedno.
- Kada dva videa tvrde suprotno, navedi oba izvora u istom predlogu.
- Neprovereno ostaje neprovereno u predlogu.
- Interfejs u `ui/` parsira ova polja. Izmena formata traži izmenu parsera u `ui/src/content/proposalBlocks.ts`, `ui/src/content/improvementModel.ts` i `ui/src/content/vocabulary.ts`.

## Životni ciklus statusa

```
predlog ──► odobreno ──► urađeno
   │            │
   └──────► odbijeno ◄──┘
```

- `predlog` i `odobreno` su aktivni statusi. `odbijeno` i `urađeno` su krajnji statusi.
- Dozvoljeni prelazi:

| Iz | U |
| --- | --- |
| `predlog` | `odobreno`, `odbijeno`, `urađeno` |
| `odobreno` | `predlog`, `odbijeno`, `urađeno` |
| `odbijeno` | `predlog`, `odobreno` |
| `urađeno` | `predlog`, `odobreno` |

- Prelaz u `odbijeno` traži razlog u polju `Odluka`.
- Status bez tiketa menja korisnik: u interfejsu (lokalna dev verzija, `pnpm --dir ui dev`), preko MCP alata `set_proposal_status` ili ručno u fajlu. Interfejs i MCP alat proveravaju pravila prelaza. Ručna izmena u fajlu ih ne proverava, zato je izbegavaj.
- Skill piše `predlog` za nov predlog. Kada pravi tiket na zahtev korisnika, postavlja `odobreno`. Zahtev za tiket je odobrenje.
- Status predloga sa GitHub tiketom prati tiket. Interfejs i MCP alat ga ne menjaju ručno. Usklađivanje (dugme „Uskladi sa tiketima“, MCP alat `sync_proposal_tickets`) čita stanje tiketa preko `gh`:

| Stanje tiketa | Status predloga |
| --- | --- |
| otvoren | `odobreno` |
| zatvoren kao završen (`completed`) | `urađeno` |
| zatvoren kao `not planned` ili `duplicate` | `odbijeno` |

- Interfejs radi usklađivanje jednom kada otvoriš stranicu „Poboljšanja“. Tiket koji nije GitHub issue (stari link ka Linear-u) ne prati usklađivanje. Za njega status menja korisnik.
- Interfejs i `list_proposals` bez filtera statusa prikazuju samo predloge u statusu `predlog`. Predlog u drugom statusu je vidljiv pod filterom svog statusa i preko linka `?predlog=<id>`.

## Dopuna postojećeg predloga

- Novi video koji podržava postojeći predlog dodaje samo novi red u „Izvori“.
- Izdvajanje ne menja status, ne briše predlog i ne prepisuje ostala polja.
- Samo korak „Ticket for a proposal“ dodaje polje `Tiket` i postavlja `odobreno`, na zahtev korisnika.
- Ako se stanje projekta promenilo, skill ne menja predlog. Napiše to u izveštaju korisniku.

## Primer

```markdown
### Code mode za MCP alate u projektu

- **Status:** predlog
- **Korist:** srednja. Manje tokena kada agent koristi mnogo MCP alata.
- **Cena:** M
- **Stanje sada:** Agent učitava sve MCP alate u context. Dokaz:
  - `.mcp.json`
- **Predlog:** Uvesti gateway sa alatima search i execute. Mesto: `.mcp.json`.
- **Izvori:**
  - [Example video title](../videos/2026-01-15-example-channel-code-mode/note.md) `[08:12]`: Cloudflare server sa 2.600 alata svodi se na dva alata.
- **Rizik:** Brojke su neprovereno. Izmeriti potrošnju tokena pre i posle.
```

Primer je izmišljen i služi samo za oblik. Ne kopiraj njegov sadržaj.
