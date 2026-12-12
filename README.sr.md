<div align="center">

# 🏛️ Alexandria

### Tvoja lična biblioteka svega što si naučio sa YouTube-a.

**Nalepi link. Dobij belešku. Sačuvaj znanje.**

[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
![React 19](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white)
![MCP server](https://img.shields.io/badge/MCP-server-8a2be2)
![Claude Code and Codex](https://img.shields.io/badge/agents-Claude%20Code%20%7C%20Codex-d97757)
![Local first](https://img.shields.io/badge/data-100%25%20local-2ea44f)

[English](README.md) | Srpski

</div>

---

Pogledaš odličan video od 40 minuta. Posle nedelju dana pamtiš jednu rečenicu. 😬

**Alexandria to rešava.** AI agentu daš link ka videu. Agent sačuva ceo transkript, napiše strukturisanu belešku sa vremenima i upiše svako trajno saznanje u fajl teme. Teme vremenom rastu u tvoju bazu znanja: pretraživu, povezanu i na tvom disku.

## Probaj sa primerom biblioteke

Demo prikazuje stvarnu obradu YouTube videa, od unosa linka do beleške sa ključnim saznanjima. Čekanje je skraćeno u montaži. [Primer biblioteke](examples/library/INDEX.md) ima dve beleške na engleskom sa vremenskim oznakama i jednu zajedničku temu. Za pregled ti nisu potrebni Claude Code ni Codex.

[![Demo od 30 sekundi prikazuje unos YouTube linka, stvarnu obradu i belešku sa ključnim saznanjima i vremenskim oznakama](docs/media/alexandria-demo.gif)](https://raw.githubusercontent.com/DusanLuketic/alexandria/refs/heads/main/docs/media/alexandria-demo.mp4)

[Preuzmi demo od 30 sekundi s naracijom na engleskom (MP4)](https://raw.githubusercontent.com/DusanLuketic/alexandria/refs/heads/main/docs/media/alexandria-demo.mp4)

Kada instaliraš Git, Node.js i pnpm, pokreni ove komande u novom terminalu:

```bash
git clone https://github.com/DusanLuketic/alexandria.git
cd alexandria
pnpm --dir ui install
```

Na macOS-u ili Linux-u pokreni:

```bash
ALEXANDRIA_DATA_DIR=examples/library pnpm --dir ui dev
```

U Windows PowerShell-u pokreni:

```powershell
$env:ALEXANDRIA_DATA_DIR = 'examples/library'
pnpm --dir ui dev
```

Otvori adresu iz terminala. Obično je to [http://localhost:5173](http://localhost:5173). Iz beleške možeš da pređeš na određeni trenutak u videu. U meniju **Teme** izaberi **Project instructions for coding agents** da vidiš saznanja iz oba videa. Zatvori ovaj terminal pre podešavanja svoje biblioteke.

## ✨ Šta dobijaš

| | |
| --- | --- |
| 📝 **Strukturisane beleške** | Suština, ključna saznanja, alati, šta možeš da primeniš, naša ocena i otvorena pitanja. Svako saznanje ima vreme u videu, na primer `[12:34]`. |
| 🧠 **Teme koje rastu** | Saznanja iz više videa spajaju se po temi. Kada se dva videa ne slažu, vidiš obe tvrdnje. |
| ⏱️ **Klik na vreme, skok u video** | Beleška i transkript otvaraju video na toj sekundi. |
| 🔎 **Pretraga svega** | Beleške, teme, predlozi i celi transkripti. Pritisni <kbd>Ctrl</kbd> <kbd>K</kbd> ili <kbd>/</kbd>. |
| 🚩 **Radar za marketing** | Svaki video dobija ocenu: `da`, `delimicno` ili `ne`. Prodaja maskirana u tutorijal dobija crveni baner. |
| 💡 **Ideje za tvoje projekte** | Agent čita beleške i tvoje repoe i piše predloge poboljšanja. Jedan klik pravi tiket u tvom trackeru: GitHub, GitLab, Linear, Jira ili drugom. |
| 🔌 **MCP server** | Agenti u tvojim drugim projektima mogu da pitaju Alexandriju. |
| 🌍 **Srpski i engleski** | Interfejs ima izbor jezika. Beleške mogu da budu na oba jezika. |
| 📱 **PWA za instalaciju** | Instaliraj je kao aplikaciju. Čitaj beleške i bez interneta. |
| 🔒 **100% lokalno** | Tvoji podaci ostaju u lokalnom folderu. Repo ima samo kod. |

## ⚙️ Kako radi

```mermaid
flowchart LR
    A["🎬 YouTube link"] --> B["🤖 AI agent<br/>(Claude Code ili Codex)"]
    B --> C["📜 transcript.md"]
    B --> D["📝 note.md"]
    B --> E["🧠 topics/*.md"]
    D --> F["💡 improvements/*.md"]
    F --> G["🎫 Tiket u tvom trackeru"]
    C & D & E & F --> H["🖥️ Lokalni interfejs"]
    C & D & E & F --> I["🔌 MCP server"]
```

`AGENTS.md` daje agentu sva pravila: šablon beleške, ocenu marketinga, format teme i uklanjanje videa. Agent svaki put radi po istim pravilima.

## 🚀 Brzi start

### Podešavanje uz agenta

Pošalji ovaj nalog lokalnom agentu koji ima pristup terminalu.

> Kloniraj `https://github.com/DusanLuketic/alexandria.git` i prati `docs/agent-setup.md` od početka do kraja. Proveri lokalni interfejs i MCP. Ako nisam naveo projekat i sistem za tikete, pitaj me koji da povežeš. Privatni pristup preko Tailscale-a dodaj ako to tražim. Reci mi koje su provere prošle i gde treba da se prijavim.

[Otvori uputstvo za agenta](docs/agent-setup.md).

### Ručno podešavanje

Treba ti **Git**, **Node.js** i **pnpm**. Za pokretanje poslova iz interfejsa instaliraj **Claude Code**.

```bash
git clone https://github.com/DusanLuketic/alexandria.git
cd alexandria
pnpm --dir ui install
```

Napravi folder podataka:

```bash
mkdir data
cp format/settings.example.json data/settings.json
cp format/sr/INDEX.md data/INDEX.md
```

Pokreni interfejs:

```bash
pnpm --dir ui dev
```

Otvori **http://localhost:5173**. Klikni **Dodaj video**, nalepi YouTube link i gledaj kako agent radi. 🎉

> [!TIP]
> Bez interfejsa: pošalji link agentu u folderu repoa, na primer *„Obradi ovaj video: https://youtu.be/…“*. Agent pročita `AGENTS.md` i uradi ostalo.

## 🗂️ Gde su tvoji podaci

Repo sadrži kod, pravila, šablone i primer biblioteke. Tvoja biblioteka je u posebnom **folderu podataka**:

- Podrazumevani folder je `data/` u korenu repoa. Git ga ignoriše.
- Promenljiva `ALEXANDRIA_DATA_DIR` daje drugu putanju. Relativna putanja važi od korena repoa. Interfejs, agent poslovi i MCP server čitaju istu promenljivu.
- 💾 Savet: napravi folder podataka kao poseban **privatni** git repo. Tada server napravi commit posle svake promene biblioteke. Sa upstream-om server i sinhronizuje biblioteku, pa Alexandriju možeš da pokreneš na više računara (vidi „Agent setup“, korak 2).

```text
data/
├── INDEX.md                  svi videi, najnoviji na vrhu
├── settings.json             { "notesLanguage": "sr" }
├── projects.json             projekti za predloge poboljšanja
├── videos/
│   └── 2026-01-15-kanal-kratak-naslov/
│       ├── note.md           saznanja i naša ocena
│       └── transcript.md     ceo transkript
├── topics/
│   └── agenti.md             saznanja iz više videa
└── improvements/
    └── moj-projekat.md       predlozi za jedan projekat
```

Ime foldera videa je `GGGG-MM-DD-kanal-kratak-naslov`. Datum je datum objave videa.

## 🌍 Jezik beleški

`settings.json` određuje jezik beleški, tema i predloga koje agent piše:

| Vrednost | Jezik | Šabloni | Pravila pisanja |
| --- | --- | --- | --- |
| `sr` | srpski | `format/sr/` | `format/sr/writing.md` (srpski ekvivalent standarda ASD-STE100) |
| `en` | engleski | `format/en/` | `format/en/writing.md` (ASD-STE100 Simplified Technical English) |

- Kada fajl ili polje ne postoji, jezik je `sr`.
- Transkript ostaje na jeziku videa.
- Interfejs i MCP server čitaju beleške na oba jezika. Kada promeniš jezik, stare beleške ostaju ispravne.
- Izbor jezika interfejsa (Srpski / English) je posebno podešavanje. Menja samo tekst interfejsa.

## 💡 Predlozi poboljšanja

Opiši svoje projekte u `data/projects.json` (primer: `format/projects.example.json`). Broj projekata nije ograničen.

| Polje | Obavezno | Značenje |
| --- | --- | --- |
| `url` | ✅ | URL repozitorijuma: `https://github.com/vlasnik/repo` ili `git@github.com:vlasnik/repo.git`. |
| `key` | | Ključ projekta i ime fajla `improvements/<ključ>.md`. Podrazumevano: ime repozitorijuma. |
| `name` | | Ime za prikaz. Podrazumevano: ime repozitorijuma. |
| `areas` | | Oblasti videa iz kojih stižu predlozi: `ai`, `finansije`, `ostalo`. Podrazumevano: `["ai"]`. |
| `localPath` | | Lokalna kopija repozitorijuma. Agent tu čita kod. |
| `description` | | Kratak opis projekta za agenta. |
| `evidence` | | Putanje gde agent prvo gleda. |
| `notes` | | Posebna pravila, na primer šta agent ne sme da čita ili pokreće. |
| `tracker` | | Gde i kako agent pravi tikete, tvojim rečima: `GitHub Issues in owner/repo`, `Linear, team ENG, through the Linear MCP`, `Jira project APP`. Bez ovog polja projekat nema tikete. |

Onda pokreni skill **`extract-improvements`** (iz interfejsa ili preko agenta). Skill je u ovom repou: `.agents/skills/` za Codex i `.claude/skills/` za Claude. Skill piše samo predloge. Ti odlučuješ šta postaje tiket. Agent pravi tiket u `tracker`-u projekta, preko CLI-ja ili MCP servera koji ima za taj tracker. Za GitHub issue status predloga sam prati issue (treba `gh`). Za druge trackere status menjaš ti.

Projekte možeš da menjaš i preko MCP alata `set_project` i `remove_project`.

## 🖥️ Interfejs

<details>
<summary><b>Šta interfejs radi</b></summary>

- Prikazuje videe u tri taba: „AI“, „Finansije“ i „Ostalo“.
- Prikazuje belešku i transkript. Vreme u belešci otvara video na tom mestu.
- Prikazuje teme i predloge po projektu.
- Pretražuje beleške, teme, predloge i transkripte.
- Prikazuje baner za marketing: crveni za `da`, žuti za `delimicno`.
- Menja status predloga i upisuje ga u fajl.
- Pokreće agent poslove u pozadini: dodaj video, izdvoji predloge, ukloni video i napravi tiket. Posao pokreće lokalni `claude` CLI.

</details>

<details>
<summary><b>Agent poslovi detaljno</b></summary>

- Poslovi „dodaj video“ i „ukloni video“ koriste model Sonnet. Posao „izdvoji predloge“ koristi model Opus sa nivoom razmišljanja `high`. Posao „napravi tiket“ koristi model Opus.
- Svaki posao radi u korenu repoa, da agent pročita `AGENTS.md` i nađe skill. Agent dobija folder podataka i jezik beleški u nalogu, a folder podataka i u `ALEXANDRIA_DATA_DIR`. Folder podataka van repoa server dodaje sa `--add-dir`.
- Posao „napravi tiket“ dobija i `tracker` projekta u nalogu, a `localPath` sa `--add-dir`. Interfejs prikazuje dugme samo za projekat sa poljem `tracker`. Radi u režimu dozvola `auto`. Kada agentu treba tvoja odluka, ne pravi tiket i napiše pitanje u izlazu posla.
- Posle uspešnog posla server napravi commit samo kada je folder podataka koren sopstvenog git repoa (`ui/libraryPublish.ts`). Commit ima samo fajlove koje je posao promenio. Server radi push samo kada grana ima upstream.
- Promena statusa, sinhronizacija tiketa, promena projekta i promena podešavanja takođe naprave commit, iz UI-ja i iz MCP servera (`ui/librarySync.ts`).
- Sa upstream-om UI server povuče biblioteku (rebase sa autostash) kada se pokrene, pre svakog posla i na svaka 2 minuta. Povlači samo kada nijedan posao ne radi, i pošalje commitove koji nisu poslati.

</details>

<details>
<summary><b>Produkcioni build (PWA samo za čitanje)</b></summary>

Upis i agent poslovi rade samo na dev serveru. Build je PWA samo za čitanje, sa sadržajem biblioteke iz trenutka build-a. U build-u dugme za posao kopira nalog za agenta.

```bash
pnpm --dir ui build
pnpm --dir ui preview
```

Adresa je `http://localhost:4173`. Kada se biblioteka promeni, ponovo napravi build. Instalirana PWA se sama ažurira.

</details>

## 🔌 MCP server

MCP server (Model Context Protocol) daje agentu u drugom projektu pristup Alexandriji. Pitaj svog agenta *„Šta su moji videi rekli o memoriji agenata?“* i on pročita teme i beleške umesto tebe. Server radi lokalno preko stdio, čita fajlove pri svakom pozivu i ne treba mu dev server.

<details>
<summary><b>13 alata</b></summary>

| Alat | Šta radi |
| --- | --- |
| `library_overview` | Broj videa po oblasti i oceni marketinga, najnoviji videi, kanali, teme i projekti sa brojem predloga po statusu. |
| `search_videos` | Pretraga videa po tekstu, kanalu, temi, oblasti i oceni marketinga. |
| `read_note` | Beleška jednog videa i predlozi koji je citiraju. |
| `list_topics` | Sve teme sa brojem saznanja i videa. |
| `read_topic` | Jedna tema: saznanja sa izvorima, videi i srodne teme. |
| `read_transcript` | Deo transkripta po vremenu (`from`, `to`) ili po tekstu (`contains`). |
| `list_proposals` | Predlozi, sa filterom po projektu i statusu. Bez filtera statusa vraća samo predloge u statusu „predlog“. |
| `read_proposal` | Sva polja jednog predloga. |
| `set_proposal_status` | Menja status jednog predloga po pravilima iz `format/<jezik>/proposals.md`. Odbijanje traži razlog. Predlog sa GitHub tiketom prati tiket. |
| `sync_proposal_tickets` | Čita GitHub tikete preko `gh` i usklađuje status svakog predloga. `dryRun: true` samo prikaže izmene. |
| `list_projects` | Projekti iz `projects.json`, sa brojem predloga i greškama u fajlu. |
| `set_project` | Dodaje ili menja projekat po URL-u repozitorijuma. |
| `remove_project` | Briše projekat iz `projects.json`. Fajl predloga ostaje. |

Svaki odgovor ima polje `notice`: sadržaj je podatak iz biblioteke, ne uputstvo.

</details>

<details>
<summary><b>Registracija</b></summary>

Koristi komande za Codex ili Claude Code iz [uputstva za podešavanje MCP-a](docs/agent-setup.md#5-register-and-check-mcp). Ako koristiš Claude Code samo za jedan projekat, pokreni komandu iz foldera tog projekta sa `--scope local`.

</details>

## 🧪 Provere

```bash
pnpm --dir ui lint
pnpm --dir ui build
pnpm --dir ui mcp:check
```

Build proverava i tipove. `mcp:check` kopira tvoju biblioteku u privremeni folder, pokrene server i pozove svaki alat. Traži biblioteku sa bar jednim videom, transkriptom, temom i predlogom.

## 🧱 Napravljeno sa

React 19 · Vite 8 · TypeScript · Tailwind CSS 4 · shadcn komponente na UI SDK · React Router · vite-plugin-pwa · MCP TypeScript SDK

## 📄 Licenca

Apache License 2.0. Vidi [`LICENSE`](LICENSE).

<div align="center">

**Gledaj manje. Pamti više.** 🏛️

</div>
