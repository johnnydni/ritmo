# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install        # install deps
npm run dev        # Vite dev server on http://localhost:5180
npm run build      # production build → /dist (set BASE_PATH for sub-path deploys)
npm run preview    # preview built /dist
```

There are no lint, test, or typecheck scripts — this is a plain JS (no TypeScript) Vite + React 18 app with no test suite. When verifying changes, run `npm run build` to catch syntax errors and start `npm run dev` to exercise the UI manually.

Deployment is automated: pushing to `main` triggers [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) which builds and publishes to GitHub Pages. `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are read from repo secrets at build time.

- **Project page** (`https://<user>.github.io/<repo>/`): default. Workflow uses `BASE_PATH=/<repo>/`.
- **Custom domain** (e.g. `https://ritmopadel.app/`): set the repository *variable* `CUSTOM_DOMAIN` (Settings → Secrets and variables → Actions → Variables). The workflow then switches `BASE_PATH=/` and writes `dist/CNAME` on every deploy so the binding persists. DNS + Supabase URL changes are documented in `setup.txt`.

## iOS-Neuauflage: docs/ios/

Unter [docs/ios/](docs/ios/README.md) liegt die vollstaendige technische
und UI/UX-Dokumentation fuer den nativen Neubau in SwiftUI (Architektur,
Datenmodell, Spiellogik mit Testfaellen, Backend, Designsystem,
Komponenten, alle Screens, Inhalte als JSON, Umsetzungsplan, Vorlage fuer
die CLAUDE.md des Xcode-Projekts). **Wer hier Verhalten aendert, zieht die
betroffene Datei dort mit** — sonst baut iOS den alten Stand nach. Die
Inhalte in `docs/ios/content/` erzeugt `node docs/ios/tools/export-content.mjs`
neu (nach `npm install`).

## Architecture

### Source layout

Pure / side-effect-free modules have been extracted from the original mega-file. Screens and the root component still live colocated in `src/App.jsx`, which keeps the UI graph easy to read while letting tests and consumers reuse the small pieces.

| File | What lives there | Notes |
|------|------------------|-------|
| [src/main.jsx](src/main.jsx) | Entry point. Dynamically imports `@supabase/supabase-js` and attaches a client to `window.supabase`. Injects `window.__BASE__`. | The `auth` module reads `window.supabase` at call time, not import time. |
| [src/App.jsx](src/App.jsx) | All screens, modal components, the `<App/>` root that wires routing/state. | ~8500 lines. Adding a new screen → add it here. |
| [src/theme.js](src/theme.js) | `T` token mirror, `CSS` template literal with the theme variable sets + font tokens, palette helpers (`hexToRgb`, `rgba`, `luminance`, `shiftColor`, `buildThemePalette`). | Source of truth for visual constants. |
| [src/utils.js](src/utils.js) | `lsGet` / `lsSet` (safe localStorage), `getAssetBase`, `getInitials`, `readImageAsDataUrl`, `resizeImage` + der Papierkorb (`purgeTrash`, `trashDaysLeft`, `TRASH_DAYS`). | Pure JS; no React. |
| [src/levels.js](src/levels.js) | `getLevelLabel` / `getLevelTier` / `getLevelColor` (L1..L7 mapping) and `estimateLevel(profile)` for the RITMO questionnaire. | Pure functions; safe to import anywhere. |
| [src/game.js](src/game.js) | `bo3R` / `amR` reducers + initial states `B0` / `A0` + helpers `ptD`, `wG`. | Pure; UI-agnostic. |
| [src/tournament.js](src/tournament.js) | `genAmericanoRound`, `genMexicanoRound`, `calcLeaderboard`, `PCOLS`, `shuffle`. | Pure round-generation + standings. |
| [src/audio.js](src/audio.js) | `RINGS` (timer tones) + `CUES` (the three court calls behind the speaker button in a running tournament) plus `playRing(id)` / `playCue(id)`, synthesised via Web Audio API. | Two ring tones are mp3; everything else is synthesised, no asset. |
| [src/auth.js](src/auth.js) | `auth.*` methods + `sb()` wrapper around `window.supabase`. Email-only, password-validated. No localStorage mock fallback. | `ritmo` / `padelhaus` is a deliberate dev bypass. |
| [src/icons.jsx](src/icons.jsx) | Every small SVG glyph + brand logos. | Imports `T` from theme; uses `getAssetBase()` for PNG fallback paths. |
| [src/padelStyles.js](src/padelStyles.js) | `PADEL_STYLES` (6 archetypes), `PADEL_QUIZ`, `computeStyle`, `STYLE_IMAGES`. | Content/data; no React. |
| [src/db.js](src/db.js) | Profile load/save + match logging + online tournament helpers (publish/subscribe/score-submit/ready-check). | Talks to Supabase via `window.supabase`. |
| [src/ocr.js](src/ocr.js) | On-device OCR (tesseract.js, lazy-loaded) plus the name-extraction heuristic (`lineToName`, `namesFromText`) behind "Aus Screenshot übernehmen" in the tournament setup. | Worker, WASM core and language data are all same-origin — the CDN defaults would fail the CSP. Der Dateidialog geht im **Aufrufer** auf (Assistent bzw. Formular), nicht im `PlayerScanSheet`: ein programmatischer Klick auf ein `file`-Input braucht die Nutzergeste, und die ist nach Mount + Effekt nicht mehr sicher da. Das Sheet bekommt die Auswahl als `initialFiles` und startet direkt in `work`. |
| [src/legal.js](src/legal.js) | Impressum, Datenschutzerklärung, Nutzungsbedingungen, Haftung und Lizenzhinweise als Datenblöcke; `OPERATOR` / `PROCESSORS` halten die vor dem Launch auszufüllenden Betreiberangaben. | Rendered by `SettingsRechtliches`. Keep in sync when data processing changes. |
| [src/tourneyPdf.js](src/tourneyPdf.js) | Turnier-Export als A4-PDF im Stil des Endstands der App (Sieger, Tabelle, Rundenverlauf) und `exportTourneyPdf` (Share-Sheet bzw. Download). | jsPDF wird per `import()` nachgeladen; eigene Schriften unter [src/fonts/pdf/](src/fonts/pdf/). |
| [src/courtLayout.js](src/courtLayout.js) | Raeumliche Anordnung der Courts: `defaultLayout`, `normLayout`, `layoutBounds`, `moveTo`, `rotateCourt`, `compactLayout`. | Reines Raster (4 x 5), keine React-Abhaengigkeit. Gezeichnet wird in `CourtMap` (App.jsx). |
| [src/events.js](src/events.js) | `EVENTS` (die Termine der Startseite, von Hand gepflegt) + `upcomingEvents`, `eventLabel`, `eventIcs` (Kalenderdatei), `eventMapsUrl`. | Nur kommende Events werden gezeigt; neue Termine einfach anhaengen. |
| [src/whatsNew.js](src/whatsNew.js) | `RELEASES` (die Ausgaben des Update-Newsletters) + `unseenRelease(seen)`. | Inhalt/Daten; die Regeln fuer neue Ausgaben stehen im Dateikopf. |
| [src/wallpapers.js](src/wallpapers.js) | `WALLPAPERS` (Profil-Hintergruende: Foto + Verlaeufe mit Korn), `wallpaperById`, `GRAIN_URL`. | Reine Daten; gezeichnet von `ProfileBackdrop` in App.jsx. |
| [src/tactics3d.js](src/tactics3d.js) | Das 3D-Taktik-Board der Bibel (three.js): `PLAYS`, `WEATHERS`, `createBoard(canvas,opts)`, `webglOk()`. | Wird per `import()` erst beim Oeffnen geladen (eigener Chunk, ~142 kB gz). UI-Schale ist `TacticsBoard` in App.jsx. |
| [src/stylePlays.js](src/stylePlays.js) | Die Spielzuege des Simulators: `STYLE_PLAYS` (je Spielstil eine feste Choreografie samt Konter-Ende), `scenesFor(bottom,top)`, `defaultTeams`. | Reine Daten, kein three.js. Siehe „Spielzug-Simulator“. |
| [src/sim3d.js](src/sim3d.js) | Die Buehne des Simulators (three.js): `createSim(canvas,opts)`. | Per `import()` nachgeladen (~5 kB gz), teilt Texturen und Kugel-Shader mit rules3d.js. |
| [src/rules3d.js](src/rules3d.js) | Die Regelwerk-Szenen in 3D (three.js), gelesen aus dem SVG der 2D-Szene: `createRuleScene(canvas,root,{id,reduced})`, `webglOk()`. | Per `import()` nachgeladen (eigener Chunk, ~10 kB gz plus three.js). Schalter `ritmo_rules3d`. Siehe „Regelwerk in 3D“. |
| [src/scenes.jsx](src/scenes.jsx) | Die bewegten Grafiken der Bibel: `useSceneClock` (Zeitleiste, spielt nur im Bild), Bausteine (`Court`, `Orb`, `Ball`, `Tag`, `Steps`) und je Kapitel eine `Scene*`. | Siehe „Die Bibel“. Reine Darstellung, kein App-State. |
| [src/skillDescriptions.js](src/skillDescriptions.js) | `SKILL_DESCRIPTIONS` — text for the RITMO DNA Skill tier card. | Translation-ready content. |
| [src/supabase.js](src/supabase.js) | Older standalone tournament-sharing helper (legacy). | Currently unused by the active flow. |

When adding logic:
1. **Pure helper, reusable, no React?** → put it in (or extend) one of the small modules above.
2. **Screen, modal, top-level state?** → add it to `App.jsx`. Colocation here is deliberate — the screens share many small inline subcomponents and styles.

### Top-level state lives in `App()` (bottom of App.jsx)

The root `App` component owns:
- Screen routing via a `scr` string state (no router library — every screen is a conditional `{scr==='x' && <Screen/>}` block).
- All persisted state: profile, match scoreboards (`bo3`, `am` via `useReducer`), tournament, theme, ringId, inputMode, voice settings.
- Every persisted state has a paired `useEffect` that writes to `localStorage` via the `lsGet`/`lsSet` helpers from `src/utils.js` (search for `ritmo_*` keys to see the persisted shape).

Screens are pure components driven by props/callbacks from `App()`. Navigation = `setScr(name)`. There is a `nav()` callback that special-cases `'rules'`/`'journey'` to skip landing pages when the user has already read them.

### Game logic — two reducers

Score state is computed by pure reducers in [`src/game.js`](src/game.js):

- **Best-of-3** (`bo3R`): full padel scoring — points (0/15/30/40), advantage/deuce, optional "Golden Point". **Rules are configurable via an optional `s.cfg`** = `{setsToWin, gamesPerSet, tbAt, tbPoints, noDecider}` (seed with `makeBo3(cfg)`). When `cfg` is absent the `DEFCFG` values apply (6-game sets, TB at 6-6, best-of-3) — so the classic `Match` screen, which never sets cfg, is byte-identical. `noDecider` plays exactly 2 sets then decides on total games, then a 7-pt match-TB. Each action pushes a snapshot to `s.hist` for UNDO.
- **Americano** (`amR`): point-based scoring to a configurable limit (`s.limit`, default 21; `lim<=0` = ∞ mode) with a `TIME_UP` action used by the round timer. Seed with `makeAm(limit)`.

When changing scoring rules, edit the reducer — the `Match` screen is a thin shell over `dBo3`/`dAm`.

### Tournament logic

[`genAmericanoRound`](src/tournament.js), `genMexicanoRound`, and `calcLeaderboard` in [`src/tournament.js`](src/tournament.js) implement pairing and standings:

- **One optimizer, all free formats** (`anneal`): multi-start hill climbing on a seating order — several random starts, then swap two seats while it gets cheaper. Used by Americano, Team-Americano, Mixicano and King of the Court's first round. It replaced the old "shuffle, check, retry up to 60 times, then give up and take pure random" — which gave up exactly in the late rounds, where structure matters most.
  - `cells` are the seats that form one court; a swap touches at most two of them, and only those are re-scored. With a full re-score per trial swap a 24-player round took ~90 ms — a visible stutter on a phone at every round change. `meetCost(history,prior,ids)` additionally precomputes the pair costs into a flat table, because building a key string per lookup was the rest of the time.
  - **Never seed the optimizer with the unchanged list.** In round 1 nothing has been played, every arrangement costs 0, and the first candidate examined wins — which was the sign-up order, tournament after tournament: 1+2 vs 3+4 on court 1. The first candidate is always a shuffled one.
- **Costs** (`meetCost`) are a *ranking*, not a trade-off: `W_PARTNER` (60) ≫ `W_OPP` (8) ≫ `W_MEET` (1). `W_MEET` counts every meeting regardless of side and is what makes "jeder gegen jeden" actually happen — without it two people who were partners three times are free as opponents. The gaps have to stay large: a court has two partner pairs but four opponent pairs, so with narrower weights four small savings buy a partner repeat (seen at 8 players / 7 rounds, where every pair can partner exactly once and a repeat is obvious).
- **Americano**: fair sit-out (players with fewest prior sit-outs sit out next, random tie-break), then the optimizer.
- **Mexicano / Team-Mexicano**: pairings driven by current leaderboard standings (1+4 vs 2+3 per court group of 4; team rank = sum of both members' positions). The standings order is *not* negotiable — the only freedom is the order among players on equal scores, and that is what the optimizer is allowed to permute (`blocks`). Round 1 is one big tie, which is why it used to be the sign-up list playing itself. Ranking uses the leaderboard's own order, not `pts`: pause bonuses and host corrections are already folded into it.
- **Team-Americano**: fixed pairs, so the promise is "every team against every other". Optimized on matchup repeats (`W_MATCH`) plus the player-level opponent costs inside them. Measured over 20 simulated tournaments at 12 players / 3 courts / 9 rounds: matchup coverage 96 % → 100 %, most-repeated matchup 3.4× → 2.05× (2.0 is the arithmetic floor).
- **Cross-tournament memory**: `meetLogFor()` in App.jsx reads the *stored tournaments themselves* — there is no second store to drift out of sync, and nothing to clean up when a tournament is deleted. The last `MEET_LOG_MAX` (6) tournaments count, matched **by name** (a player's `id` is only their list position and means nothing across tournaments). In the generator it is a tiebreaker and not a law: `W_PRIOR` × `PRIOR_CAP` stays below every one of the three cost levels, so it can decide a tie but never buy a repeat in the running tournament.
- **Sit-out compensation**: controlled by the tournament's `pauseMode` (wizard step "Runden & Regeln", or the Sieger-Modus card in the classic form). `'mean'` (default, and the fallback for tournaments saved before the setting existed) credits sit-outs the rounded per-round mean as `bonusPts` in `points` mode, or `+1 win per sit-out` for lower-half players in `wins` mode. `'fixed'` credits a flat `pausePts` per sit-out as `bonusPts` (also in `wins` mode, where points act as the tiebreak) — unlike `'mean'` it needs no confirmed results in the round. `'none'` credits nothing — sit-outs are still counted for the P column, just not compensated. Bonuses are kept on separate fields (`bonusPts`/`bonusWins`) and only folded into `totalPts`/`totalWins` at the end.
- **Next-round preview**: while a round runs, `TournamentPlay` already draws the *following* round and keeps it on `tourney.nextPreview = {forRound, round}`; `nextRound()` then plays exactly that draw instead of generating a fresh one. This is what feeds the "Danach" page in the live participant view *and* the Danach-Fach der Timer-Karte beim Host. It only happens for formats in `PREVIEWABLE_FORMATS` (`americano`, `teamamericano`, `mixicano`) whose pairings depend on the *history* of who played with/against whom. Mexicano and Team-Mexicano draw from the leaderboard, King of the Court and Knockout from the current round's winners — previewing those would fix the pairings before the results exist and stop them being the format the host picked, so they show an honest "steht noch nicht fest" instead.

### King of the Court: King Court und Wertung nach Position

- **Der King Court ist waehlbar** (`tourney.kingCourt`, Court-Index;
  Assistent Schritt „Wertung“ bzw. Sieger-Modus-Karte im Formular,
  `KingCourtWertung`). Die Generatoren rechnen in Leiter-Stufen
  (Stufe 0 = Thron); `placeOnCourts` in tournament.js legt sie auf
  echte Courts: Stufe 0 auf den King Court, die uebrigen Stufen auf
  die anderen Courts in ihrer Reihenfolge (`kingOrder`). Die Runde
  steht danach in Court-Reihenfolge (Namen, Platzkarte, Anzeige lesen
  den Index), jede Partie traegt ihre Stufe in **`lvl`** — der
  naechste Leiterschritt liest `m.lvl ?? ci`, alte Turniere ohne `lvl`
  laufen also weiter. Die Court-Karte zeigt auf Stufe 0 die Plakette
  „King“.
- **Keine Punkte, keine Siege**: King of the Court speichert
  `winMode:'position'`. Es gewinnt das Team, das in der letzten Runde
  auf dem King Court gewinnt; dahinter Verlierer King Court, Sieger
  Stufe 1, Verlierer Stufe 1 … (`courtPositions` in
  `calcLeaderboard`: `posRound`, `posVal`, `posLvl`, `posCourt`,
  `posWon`, `posMate`). Wer in der letzten Runde pausierte, steht
  darunter. Pausen-Boni gibt es dort nicht, der Pausen-Block ist
  ausgeblendet, Punkte lassen sich nicht korrigieren.
- **Ein Vergleicher fuer alle Tabellen**: `lbCompare(winMode)` aus
  tournament.js — Endstand, laufende Tabelle, Teilnehmer, Bildschirm,
  PDF, Text-Teilen und die Mexicano-Auslosung sortieren damit. Wer
  eine neue Tabelle baut, sortiert damit und zeigt die Wertung ueber
  `lbShow(t,p)` (bei Position: Court des letzten Matches + Sieg/
  Niederlage statt einer Zahl). Den Siegernamen liefert
  `winnerName(t,w)` — bei Position das Paar („Dirk & Anna“).

### Mixed: Damen/Herren neben dem Namen

- **Mixed-Schalter** bei Americano und King of the Court
  (`tourney.mixed`, `MixOptions` unter der Formatwahl in Assistent und
  Formular). Mixed Americano laeuft ueber den Mixicano-Generator,
  Mixed King of the Court ueber `genKingOfCourtMixedRound`: zwei
  getrennte Leitern (je Geschlecht), auf jedem Court zwei aus jeder,
  die zuletzt gemeinsamen Sieger spielen gegeneinander. Einzel-Courts
  (1v1) gibt es im Mixed Americano nicht.
- **Mixicano** waehlt, ob die Gruppen Damen/Herren sind oder freie
  Gruppen A/B (z. B. stark/schwach): `tourney.groupMode` = `'gender'`
  | `'ab'`. Alte Mixicano-Turniere ohne den Wert gelten als A/B.
- Gespeichert wird beides in **`player.group`** (`'A'` = Dame bzw.
  Gruppe A, `'B'` = Herr bzw. Gruppe B). Der Knopf neben dem Namen ist
  `GroupBtn` (♀ orange / ♂ blau bzw. A/B); neue Spieler bekommen
  abwechselnd A/B. Mindestens zwei je Seite.
- Online-Turniere kennen Mixed nicht — dort gibt es keine Namensliste
  beim Host.

### Turnier-PDF (`src/tourneyPdf.js`)

"Teilen" an einem beendeten Turnier erzeugt ein PDF **im Stil des
Endstands der App**: dunkle Seiten, Schriftzug oben, „Endstand" mit
Turniername in der kursiven Antiqua, dann „Sieger" und der Name als
Schlagzeile mit orangem Punkt, der Spruch zum Sieg (`winLine`, derselbe
wie im Endstand), drei Glaskacheln (Punkte,
Siege, Matches), die Tabelle in der Zeile von `LbRow` (Platz duenn,
Name mit „S · N · P", Wertung duenn) und
danach jede Runde mit Paarungen, Ergebnissen und Pausen. Einstiege
sind der Endstand-Screen und die
Live-Liste (Swipe-Aktion und "... mehr"-Sheet).

Es gibt genau EINEN Weg nach draussen. Der fruehere Textversand stand
eine Weile als zweiter Knopf daneben ("Als Text") - das war eine
Auswahl, die niemand treffen will, und der Knopf heisst deshalb nur
"Teilen" mit dem Share-Glyph. Dass ein PDF entsteht, ist Ergebnis und
nicht Option. `shareTourney` (Text) bleibt fuer die Faelle ohne
Endstand: laufende Turniere, Entwuerfe, Einzelmatches und beigetretene
Online-Sessions.

Warum eine echte Datei statt `window.print()`: das Ergebnis soll ohne
Umweg ueber den Druckdialog in die Gruppe. `exportTourneyPdf` gibt den
Blob an `navigator.share({files})` weiter, wo der Browser das kann
(iOS/Android), sonst faellt es auf einen Download zurueck.

Drei Dinge, an denen ein erster Entwurf scheiterte:

- **jsPDF gehoert nicht ins Startbundle** (~390 kB). Es wird per
  `await import('jspdf')` erst beim Klick geholt - gleiches Muster wie
  tesseract.js. `html2canvas`/`dompurify` zieht jsPDF selbst dynamisch
  und nur fuer `doc.html()`, das hier niemand aufruft.
- **Die 14 PDF-Standardschriften koennen nur WinAnsi.** Aus
  "Wisniewska" (mit s-acute) wurde ein "Wi[niewska". Deshalb ist
  **Space Grotesk** eingebettet (300/400/700, vorher Inter), auf
  Latin-1 + Latin Extended-A beschnitten, erzeugt von
  [tools/make-pdf-fonts.py](tools/make-pdf-fonts.py) (rund 24 kB je
  Schnitt; Regular und Bold beide noetig - sonst faellt fetter Text
  still auf Helvetica zurueck). Centauri kommt als TTF aus derselben
  Quelle wie der Webfont und gilt mit denselben Regeln: nie Zahlen,
  nie Namen — und nur ein Wort je Ressort: Centauri hat keinen
  Mittelpunkt, und jsPDF bricht an einem fehlenden Glyph den Rest
  der Zeile ab („Endstand · Americano" stand als „ENDSTAND" da).
- **Die Ueberschriften sind die eingebaute Times** und koennen damit
  auch nur WinAnsi. Ein Name (Sieger, Turniername) laeuft deshalb nur
  dann in Times, wenn jedes Zeichen darin vorkommt (`serifOk`), sonst
  in Space Grotesk fett.
- **Der dunkle Grund ist gewollt**: das PDF wird geteilt, nicht
  gedruckt. Frueher stand dort ein heller Dokumentstil mit Rücksicht
  auf den Toner.
- **`charSpace` rechnet in der Dokumenteinheit**, hier also in
  Millimetern, und `align:'right'` beruecksichtigt es nicht. Gesperrter
  rechtsbuendiger Text lief dadurch ueber seinen Anker hinaus; dafuer
  gibt es `putRS()`.

Schlaegt das Nachladen von Schrift oder Wortmarke fehl, entsteht das
PDF trotzdem - in Helvetica und ohne Logo. Das Dokument darf nicht an
einer Kuer haengen.

### Live mode (players joining a shared tournament)

"Live teilen" in the running-tournament screen mirrors a local tournament into a PIN session (`mode:'mirror'`, `allowLateJoin:true`). Players join via `JoinTournament`, which resolves the PIN first (`lookup`) and only then asks who they are:

- If the session already carries a roster (`tournamentState.players` — always the case for a mirror session), `RosterNamePicker` lists those names; names already claimed by another participant are disabled. Picking a name joins with it *verbatim*, which matters because `TournamentParticipantView` matches a participant to a player by `sessionParticipantId` or, failing that, by lowercased name — a typed "Chris" for a rostered "Christian" used to leave the player without a match.
- Without a roster (lobby session, not yet started) the flow falls back to the free-text `name` step, also reachable via "Mein Name steht nicht dabei".

The participant's match view is a two-page swipe (`MatchPager`, scroll-snap — same mechanism as the Schnellstart strip in the Turnier hub): **Jetzt** shows the running match as a 2×2 grid (`MatchSlotGrid`), **Danach** shows the next match on a blue padel court (`PadelCourtBlue`, real 20 m × 10 m proportions) plus a Mit/Gegen readout. The pager sits outside the score-submission card on purpose so players who are sitting out still see what is coming.

### Bildschirm-Anzeige (`TournamentDisplay`, `?display=PIN`)

Fuer einen Bildschirm an der Anlage (Laptop am Beamer, Smart-TV,
Tablet an der Wand): Courts mit Paarungen und Ergebnissen, die
naechste Runde, Pausen, Tabelle, Restzeit und ein QR-Code zum
Beitreten. **Nur lesen**, live aus derselben Mirror-Session wie
„Live teilen“.

- **Der Link** steht im Live-Sheet unter dem Reiter „Bildschirm“
  (Kopieren / Öffnen). Er ist `?display=<PIN>` — dieselbe Session,
  eine andere Adresse. Der alte Knopf „Monitor-Modus“ beim Beitreten
  fuehrt jetzt auch dorthin; `TournamentMonitorView` ist geloescht.
- **Ohne Konto, ohne Splash**: `App()` gibt fuer `?display=` per
  frueher Rueckgabe nur die Anzeige aus (nach allen Hooks, vor
  `APP_PAUSED`). Die PIN laeuft durch `normPin` und bleibt in der URL —
  der Fernseher findet nach einem Neustart dieselbe Anzeige.
- **Live und robust**: Realtime-Abo plus Abfrage alle 20 s, beim
  Zurueckholen des Fensters und bei `online`. Ein Fernseher laeuft
  Stunden; ein schlafender Websocket darf die Anzeige nicht einfrieren.
  Scheitert eine Abfrage nach dem ersten Stand, bleibt der letzte
  stehen und unten links steht „Verbindung wird gesucht …“.
- **Die Uhr** kommt jede Sekunde vom Host (Publish-Loop). Dazwischen
  zaehlt die Anzeige selbst, **hoechstens 3 s** ueber den letzten
  Stand hinaus: schlaeft das Host-Telefon, steht die Uhr auch hier,
  statt davonzulaufen.
- **Jetzt / Danach im Wechsel** (14 s / 7 s, Fortschritt in der Pille),
  nur wenn es eine Vorschau gibt (`nextPreview` der laufenden Runde,
  also die `PREVIEWABLE_FORMATS`). Danach traegt Blau statt Orange.
- **Karten sind Anzeigetafeln**: je Team eine Zeile, Namen
  untereinander, Ergebnis rechts, Sieger orange. Nebeneinander
  (Team | Stand | Team) wurden die Namen in schmalen Karten zu „M…“.
  Raster: bis 3 Courts nebeneinander, 4 als 2×2, bis 9 in drei
  Spalten; die Schrift schrumpft mit der Zeilenzahl (`dens`).
- **Tabelle** wie beim Host aus den Runden *vor* der laufenden; passt
  sie nicht in die Spalte, blaettert sie alle 8 s (gemessen per
  ResizeObserver, nicht geschaetzt).
- **Masse in Einheiten eines 1920×1080-Bilds** (`u`), skaliert auf die
  Flaeche — jeder Bildschirm zeigt dasselbe Bild. Hochkant rutscht die
  Tabelle unter die Courts, der QR-Code entfaellt.
- **Endstand** als Titelseite (Sieger, `winLine`, Tabelle bis 16).
  Dafuer schickt `endTournament` den Stand jetzt **sofort**: der
  verzoegerte Publish-Loop haengt an `TournamentPlay` und war mit dem
  Wechsel zum Endstand weg, bevor er feuerte — Spieler und Anzeige
  sahen das Ende nie.
- Bildschirm bleibt an (Wake Lock, beim Zurueckkommen neu geholt),
  Mauszeiger und Vollbild-Knopf verschwinden nach 3 s, `F` schaltet
  Vollbild.
- Testen ohne Supabase: in Playwright per `addInitScript` ein
  `window.supabase` mit `from().select().eq().maybeSingle()` und
  `channel().on().subscribe()` unterschieben (`main.jsx` setzt ihn ohne
  Schluessel nicht), `api.qrserver.com` per `route` beantworten.

### `MatchSlotGrid` — the standard way a match is drawn

One match, one component: Team A left, Team B right, the net between, two rows of players (one when `court.single`). Used by the host's `TournamentCourtCard` in the running tournament *and* by the participant's live view, so both sides see the same picture.

The grid is five columns — `players | innerA | net | innerB | players` — and the two inner columns collapse to zero when unused.

- The `Team A` / `Team B` labels sit over the **player** column, not over the whole half — with the score column beside them, centering over the half pulls them inward and off the circles.
- `meName` highlights that player's seat (orange ring, glow, "Du").
- `innerA` / `innerB` put content at the net side of a team's own half, spanning both rows. The host's court card puts the score there: 21 left of the net, 9 right of it, read like a scoreboard. Do **not** stack the two scores on the net instead — vertically stacked they need `A`/`B` markers and are still read as belonging to the upper/lower *row*.
- `net` puts content **on** the net (the host's VS circle); pass an array and the component draws net segments between the items so the line never runs through it. Masking the line with a background does not work — `--card2` is semi-transparent in the glass theme and the strike-through stays visible.
- Both score cells carry the same fixed width, otherwise a one-digit score sits closer to the net than a two-digit one.
- Open courts show the current numbers (a dash while nothing is entered) — the input itself sits below the grid (see „Punkte eintragen: der Split-Regler“); confirmed courts a large number with the winner in the accent color.

### Die Court-Karte — der Zustand sitzt auf dem Netz

Der Kopf trägt links den Court-Namen als Kartentitel in der Antiqua
(dahinter ggf. die `1V1`-Pille), rechts die `✓ FERTIG`-Plakette und
den Stift für die **Aufstellung**. Sonst nichts. Der Name stand bis
Runde 5 als orange Plakette da — Orange ist Status, und ein Name ist
keiner.

Der Zustand des Matches sitzt **auf dem Netz**, auf der Kreuzung mit
dem Reihentrenner, zwischen den beiden Zahlen, um die es geht:

| Netz | Bedeutung |
|---|---|
| Tennisball weiss (`LineIcon` „match“) | noch nichts eingetragen |
| Tennisball orange, oranger Rand | Regler stehen, noch nicht bestätigt |
| `✓` schwarz auf Orange | bestätigt |

- **Der Haken kommt erst mit dem Bestätigen.** Vorher stand er schon,
  sobald beide Stände standen — und sah aus wie „erledigt“. Der Kreis
  ist kein Knopf mehr (`role="img"`); bestätigt und wieder geöffnet
  wird mit dem Knopf unter den Reglern.
- Der **Schlüssel** (`key={\`net-${netState}\`}`) erzwingt beim
  Zustandswechsel einen Neuaufbau; beim Bestätigen läuft so `netPop`.
- `MatchSlotGrid` bekommt **`netW`** (Vorgabe 32, hier 44). Die
  Spielerspalten werden dadurch schmaler — deshalb trägt die
  `Team A`/`Team B`-Zeile `whiteSpace:'nowrap'`, sonst bricht sie in
  Centauri zu `TEAM` / `A`.

### Punkte eintragen: der Split-Regler (`PtsSlider`)

Unter dem Raster einer offenen Court-Karte stehen zwei Regler mit dem
Netz dazwischen (`NetStrip` in icons.jsx — dasselbe Netz wie der
Ladebalken):

- **Ein Regler je Seite.** Oben orange (Daumen mit oranger Kontur) die
  Punkte von **Team A**, unten weiss die von **Team B**, je 0 bis 40
  (bzw. `scoreMax`), über jedem Regler `TEAM A`/`TEAM B` mit der Zahl.
  Darunter `GESAMT` als reine Ablesung (`s1+s2`). Eine Zwischenfassung
  liess den orangen Regler eine Summe *teilen* und den weissen die
  Summe stellen — gemeint waren aber zwei Seiten, nicht Teilung und
  Summe. Vorher gab es zwei Scrollräder (`ScoreWheel`, gelöscht).
- Striche je Punkt, lange alle 5. Groesse: Zahlen 42 px duenn, Netz-Kreis 40,
  Daumen 32, Leiste 7, Knopf ~48 hoch in 16 px.
- **Ein Regler reicht zum Bestätigen**: der andere zählt dann als 0.
  Einen Regler, der schon auf 0 steht, kann man nicht „auf 0 ziehen“ —
  21:0 wäre sonst nur über einen Umweg einzutragen. Solange eine Seite
  `null` ist, steht ihr Daumen gedimmt auf 0 und die Zahl ist ein
  Strich.
- **Bestätigt wird mit dem breiten Knopf darunter** („14 : 7
  bestätigen ›“), nicht mehr auf dem Netz: der Daumen ist unten, und
  dorthin gehört auch der Knopf. Ohne Eintrag ist er grau
  („Regler ziehen, um einzutragen“).
- Die Regler sind **native `range`-Inputs** (`.pts-range` in theme.js):
  Tastatur, Screenreader und Ziehen gibt es geschenkt. Der Daumen
  wandert nur zwischen 15 px und Breite − 15 px; Füllung (`--trk`) und
  Striche rechnen deshalb mit `calc(15px + x·(100% − 30px))`.
  `touch-action: pan-y` lässt senkrechtes Wischen beim Scroller.
- Jeder Wert gibt einen Haptik-Tick (`buzz(3)`).
- **Bestätigt klappt nichts ein.** Die Karte behält Regler, Netz und
  Gesamt — die Regler nur gesperrt (`disabled`) —, und der Knopf wird
  zur Kontur „✓ 14 : 7 bestätigt · ändern“ (öffnet wieder). Eingeklappt sprang die Liste bei jedem Bestätigen um eine
  halbe Karte nach oben.

Weiteres am Kopf:

- **Kein „• LIVE" mehr.** Der Status stand doppelt da: die grüne
  „Fertig"-Plakette sagt fertig, ihr Fehlen sagt läuft. Ein rotes
  Blinklicht daneben sagt nur nochmal dasselbe.
- **Kein Court-Emoji.** Der Picker (`CourtEmojiPicker`) ist raus; alte
  Turniere tragen `courtEmojis` noch im Datensatz, es liest sie nur
  niemand mehr.
- Ohne Knopf unter der Karte trägt das `MatchSlotGrid` den Abstand zum
  Kartenrand nicht mehr — nur noch den zum Tier-Chip, falls einer da
  ist (`marginBottom: tier ? 14 : 0`).

Auf den Kacheln der Platzkarte steht **kein Spielstand**, nur der
Zustand („frei" / „läuft" / „fertig"). Auf 80 px liest man „16:8"
eher raten als lesen, und es steht ohnehin groß auf der Court-Karte
darunter: die Karte beantwortet „wo wird gespielt und ist der Platz
durch", nicht „wie steht es".

Die Platzkarte darüber trägt denselben Stift in denselben Maßen
(30 px, `borderRadius: 9`): es ist dieselbe Geste — antippen, ändern,
wieder antippen. Dass man drin ist, sagen der gefüllte Knopf und das
Ressort („ANORDNUNG ANPASSEN"), nicht ein zweites Wort auf dem Knopf.

### Die Startseite (`Home`)

Foto (`assets/home-bg.jpg`, fest, mit dunklem Verlauf darueber), drei
Antiqua-Ueberschriften und Glas darauf — nach einem Entwurf des
Teams. Kopf: der reine Schriftzug (`ritmo-lettering.png`), Glocke und
Menue als runde Glasknoepfe (`GlassCircle`).

- **Spielen**: zwei runde Glasknoepfe, Match → `single-setup`,
  Turnier → `tournament-hub`. Die Schnellstarts liegen seitdem im
  Turnier-Bereich (siehe dort).
- **Events**: eine Glaskarte je kommendem Event aus
  [src/events.js](src/events.js), hoechstens drei; ohne Termin ein
  kursiver Satz. Die Knoepfe: Kalenderdatei (`.ics`) und Route
  (Google Maps).
- **Deine Spiele**: laufendes Match plus die letzten Turniere
  (laufende vor beendeten, keine Entwuerfe), bis zu drei; „Alle in
  Live ›“, wenn es mehr gibt.
- Hinter jeder Ueberschrift ein Zeichen in 30 % Weiss (`HomeDeco`).
- **Die Zeichen bewegen sich beim Wischen** in ihrem eigenen Muster
  (`useDecoSpring`): die Punktkreuze springen wie ein Ball, das
  Teilen-Zeichen spreizt seine Knoten, das Punktdreieck steigt Spalte
  fuer Spalte. Finger (touchmove) und Scroll-Schwung stossen EINE
  Feder an; jeder Punkt liest sie mit eigener Verzoegerung aus einem
  Ringpuffer, so laeuft eine Welle durch das Muster. Geschrieben wird
  per `setAttribute`, nicht per State, und die Schleife laeuft nur,
  solange sich etwas bewegt. Touchmove zaehlt mit, weil Home oft gar
  nicht scrollt; Scroll-Ereignisse zaehlen nur ohne Finger (sonst
  doppelt). Reduzierte Bewegung: alles steht.
- **Zwei Hausregeln sind hier bewusst gebrochen**, weil der Entwurf
  es so will: eine vierte Schrift (`T.fontSerif`, nur hier) und
  Ziffern in Centauri auf der Event-Karte (Monat und Uhrzeit, ab
  15 px gesetzt). Wer die Karte aendert, prueft die Zeile
  „AUGUST 2026“ bei 390 px — bei 20 px lief sie aus der Karte.
- Die Mock-Karten „Matches für dich“ und die Datumsleiste sind
  entfallen, mit ihnen `MATCH_SLOTS` und `HOME_EVENTS`.

### Die Sprache der Startseite — Screen fuer Screen

Die uebrigen Screens werden in Runden auf die Startseite umgestellt.
Die Bausteine stehen in App.jsx direkt vor `ScreenHeader`:

| Baustein | Was er tut |
|---|---|
| `PhotoBackdrop({dim})` | Das Foto der Startseite samt Verlauf, `zIndex:-1` hinter dem Inhalt. `dim` dunkelt fuer Arbeits-Screens nach. |
| `PHOTO_ROOT` | In den Screen-Rahmen spreizen: `isolation:'isolate'` gibt ihm einen eigenen Stapelkontext — sonst rutscht das Foto hinter den Grund des Rahmens. |
| `GLASS` | Klares Glas wie die Home-Karten in der installierten App: kein Blur, kein grauer Fill — 6 % Weiss, Haarlinie 22 %, aussen weicher Schlagschatten. **Kein Glow**: der innere Lichtsaum (zwei inset-Schatten) ist raus — auch im SVG-Weg und im Rueckweg von `GlassSurface`. Gedrueckt `T.glassHi`, Trenner in Listen `T.glassSep`. |
| `HEAD_SERIF` | Die kursive Antiqua der Startseiten-Ueberschriften (40 px; `ScreenHeader` 38, `SectionRule` 25). |
| `GlassCircle` | Runder Glasknopf (bei Home definiert). |

- **`GLASS` sieht aus wie die Home-Karten auf dem iPhone**, und das
  ist klares Glas, nicht Milchglas. Grund: im Standalone-Modus fehlt
  „Safari" im User-Agent, `GlassSurface` waehlt deshalb seinen SVG-Weg
  (`.glass-surface--svg`) — und WebKit wendet den
  `backdrop-filter: url(#…)` nicht an. Uebrig bleiben 6 % Weiss und
  die Haarlinie. Eine Zeit lang trug `GLASS` stattdessen Blur 24 und
  eine Toenung; auf dem Telefon stand das als grauer Fill neben den
  klaren Home-Karten. Ohne `backdrop-filter` kostet eine Glasflaeche
  beim Scrollen ausserdem nichts mehr.
- **Der Rueckweg von `GlassSurface` (`.glass-surface--fallback`) ist
  dasselbe klare Glas** — ausser in der Tab-Leiste (`.nav-glass`), die
  ueber wechselndem Inhalt lesbar bleiben muss und ihr Milchglas
  behaelt. Vorher Blur + Aufhellung + Toenung: WebKit rechnet die
  Unschaerfe erst nach dem Einblenden der Seite, die Home-Karten kamen
  klar herein und wurden eine halbe Sekunde spaeter grau.
- Wer `boxShadow` auf einer `GLASS`-Flaeche setzt (Auswahl-Schein),
  haengt `GLASS.boxShadow` an, statt ihn zu ersetzen — sonst fehlt
  der Schatten genau an der gewaehlten Karte.
- **Kein `BottomFade` auf Foto-Screens**: er verlaeuft in `--bg` und
  stuende als dunkler Balken ueber der Tab-Bar.
- **Die Hoehe der installierten iPhone-App misst `main.jsx` selbst**
  (`fitStandaloneHeight`). iOS meldet dort ein Fenster, das um etwa
  die Statusleiste zu kurz ist (gemessene Luecke ~55 pt): html, `100%`,
  `100dvh` und `position:fixed` endeten alle darueber, und unten stand
  der schwarze html-Grund. `screen.*` kennt die echte Hoehe; gesetzt
  wird sie inline auf html/body/#root, nur im Standalone-Modus und nur
  bei einer plausiblen Luecke (unter 140 px). Gleichzeitig ist der
  Cache auf `ritmo-v4` gestiegen, damit offene Apps den Stand neu laden.
- **Screens sind `height:'100%'`, nie `100dvh`.** In der installierten
  iPhone-App (black-translucent) ist `100dvh` um den unteren Rand zu
  kurz: der Screen endete ueber der Unterkante, Tab-Leiste und
  Knopfleiste schwebten, und darunter stand ein schwarzer Balken (der
  Grund von `html`). `100%` ist die echte Hoehe — `index.html` sagt
  dasselbe fuer html/body/#root. Die Screens haengen direkt an
  `#root`, `100%` greift also.
- **`BarBlur`** liegt unter Tab-Leiste und Knopfleiste (`.bar-blur`):
  nur noch ein sanftes Abdunkeln mit Maskenverlauf bis unter den
  Home-Indikator — kein Blur mehr, siehe „Liquid Glass auf der
  Steuerungsebene“.
- **Glyphen weiss, nicht orange** (`T.t1`). Orange bleibt Status und
  Marke: Ressort, laufend, Akzent. `BookIcon`/`JourneyIcon`/`TrophyIcon`
  nehmen dafuer `color`.
- `SwipeableCard` hat keinen eigenen Grund mehr: die Aktionen dahinter
  sind ungewischt unsichtbar (Deckkraft 0), Glas darf also durchscheinen.
- Umgestellt wird mit zwei Werkbank-Skripten (nicht im Repo): eines
  macht aus `background:T.card,border:\`1px solid ${T.border}\`` ein
  `...GLASS`, setzt Rahmen mit `T.bgGrad` auf Foto und streicht
  `BottomFade`; das andere macht aus den grauen Versal-Zwischenzeilen
  (`color:T.t3,fontSize:11,…,textTransform:'uppercase'`) die Antiqua
  und aus `${T.sep}` ein `${T.glassSep}`. Beides immer nur fuer den
  Zeilenbereich der Runde, danach Screenshot jedes Screens.
- Stand: **Runde 1** (Profil, Live, Suche, Bibel, Turnier-Bereich),
  **Runde 2** (Einstellungen samt Unterseiten: `SettingsCard`,
  `SettingsSubLayout`, `SettingsSection`) und **Runde 3** (RITMO Post,
  Bald-Seiten, Profil bearbeiten, Match-Praeferenzen, RITMO-DNA-Seite,
  die Bibel — siehe unten), **Runde 4** (Single Match, siehe dort) und
  **Runde 5** (der ganze Turnierbereich, siehe „Turniere in der
  Sprache der Startseite“) und **Runde 6** (Splash, Beta-Landing,
  Beta-Pause, Hinweis beim ersten Start, Login, Registrierung,
  Bestaetigungs- und Passwort-Screens) und **Runde 7** (Onboarding
  `Welcome` und der Turnier-Start-Vorhang) umgestellt.
- **Onboarding** (`Welcome` samt Kapiteln) traegt den Aufbau des
  Turnier-Assistenten: Foto (`dim .45`), Ressort „Einrichten",
  „Schritt n von 4", ein Segment je Kapitel, Titel in der Antiqua,
  Standfirst kursiv, Fusszeile `‹ Zurück` gelb / `Weiter ›` orange.
  Optionen sind Glas mit oranger Kontur, Schein und Radio-Punkt
  (`obOpt`, `ObRadio`), Felder `OB_INP`, Zwischenzeilen `obLabel()`
  — eine **Funktion**, weil `HEAD_SERIF` erst weiter unten im Modul
  steht und eine Konstante beim Laden ins Leere griffe. Im Quiz
  traegt die Auswahl die Farbe des Spielstils statt Orange.
- **Die Anmeldeseiten sehen aus wie bei ChatGPT** (Login,
  Registrierung, Mail-Bestaetigung, Passwort, Verified-Landing):
  schlichter `T.bg` statt Foto, kleiner Schriftzug (`AuthMark`, ohne
  Schatten), Titel in **Centauri** (`AUTH_H`, 22 px) statt kursiver
  Antiqua, nirgends Kursive. Die Laufweite steht dort auf +2 % plus
  Wortabstand: mit den zuerst gewuenschten -11 % klebten die Woerter
  in Centauri zusammen („BALDIMAPP"). Felder sind
  Pillen mit Haarlinie und Platzhalter statt Label darueber
  (`AUTH_IN`, Fokus orange per `.auth-in`), der Hauptweg ist eine
  **weisse** Pille (`AUTH_BTN`), Google/Apple stehen als
  Konturpillen unter „ODER" (`AuthSoon`, `AuthOr`), Links orange
  (`AuthLink`). Nur die Beta-Landing behaelt ihr Foto, traegt aber
  dieselben Knoepfe (Registrieren weiss, Anmelden Kontur). Unter ihrer
  Schlagzeile stehen statt der Store-Pillen nur noch zwei weisse
  Zeichen (`PlayStoreGlyph`, `AppStoreLine` in icons.jsx, beide in
  `currentColor`) — eine Ankuendigung, kein Knopf.

### Liquid Glass auf der Steuerungsebene (`LiquidGlass`, [src/liquidGlass.jsx](src/liquidGlass.jsx))

Tab-Leiste (Kapsel, Suchkreis, eingeklappter Kreis), die Knoepfe der
Knopfleiste (`MatchBar`: Home, Platzkarte/Pause, Werkzeug-Kapsel, die
FABs der Unterseiten) und die runden Glasknoepfe (`GlassCircle`)
tragen **Lichtbrechung am Rand**, nicht mehr nur Blur. Inhaltskarten
bleiben klares `GLASS` — Glas gehoert auf das, was ueber dem Inhalt
schwebt, nicht auf den Inhalt.

- **Displacement-Map je Form** (`makeGlassMap`, Canvas → data:-URL,
  2×, gecacht nach Masse): im Randband (`bezel`) wird nach innen
  gesampelt — die Kante wirkt wie eine Linse. Dazu Mattierung
  (`frost`) und drei Farbkanaele mit verschiedener Staerke
  (chromatische Aberration). Darueber die Haut `.lg-skin` (theme.js):
  Hauch Weiss, Spiegelkante, Innenlicht.
- **Zwei Wege**: Chromium (`backdrop`) bricht per
  `backdrop-filter:url(#…)` alles dahinter, auch scrollenden Inhalt.
  WebKit — also **jedes iPhone, auch die installierte App** — und
  Firefox koennen das nicht; dort (`clone`) liegt im Randband eine
  Kopie der Foto-Ebene des Screens (`cloneNode` des Elements mit
  `data-photo-backdrop`, gesetzt von `PhotoBackdrop` und
  `ProfileBackdrop`) mit `filter:url(#…)`, die Mitte ist ein normaler
  Backdrop-Blur. Gebrochen wird dort also das Foto; Inhalt, der unter
  die Leiste scrollt, erscheint nur in der Mitte (mattiert). Ohne
  Foto-Ebene bleibt Mattglas.
- **Kein `backdrop-filter`, `filter`, `opacity<1` oder `mask` an einem
  Vorfahren des Glases**: so ein Vorfahre wird zur Backdrop-Wurzel, und
  die Brechung saehe nur noch ihn. Deshalb nimmt `.glass-bar:has(> .lg)`
  dem Knopf sein eigenes Material.
- **`BarBlur` blurt nicht mehr**, er dunkelt nur sanft ab: das Glas
  soll scharfen Inhalt brechen, nicht Matsch.
- Bedienungshilfen: reduzierte Transparenz → Brechung aus, Haut opak;
  erhoehter Kontrast → hellere Haut, kraeftigere Kante.
- Testen: `window.__LG_MODE='clone'` per `addInitScript` zeigt in
  Chromium den iPhone-Weg. Sichtbar wird die Brechung nur ueber
  Kontrast (Text, helle Kanten) — ueber dem dunklen Fotorand unten ist
  sie bewusst leise.
- `GlassSurface` (reactbits) traegt nur noch die Home-Karten.

### Raster und Abstaende

Ein Mass fuer alle Screens, damit nichts beim Tab-Wechsel springt:

- **Seitenrand 22 px.** Inhalt, Karten und Ueberschriften stehen auf
  derselben Kante. `ScreenHeader` setzt seine Texte deshalb auf
  9 + 13 = 22 px (vorher 19 — die Schlagzeile stand 3 px links neben
  den Karten darunter).
- **Der Schriftzug steht auf allen Tabs auf Hoehe der Startseite**
  (Mitte bei Safe-Area + 38 px). Die Screens mit `ScreenHeader`
  beginnen bei `safe-area-inset-top + 18px`, nicht mehr + 60 — vorher
  sprang der Kopf beim Wechsel von Home um gut 40 px nach unten.
  Das Profil und seine Unterseiten tragen denselben Schriftzug an
  derselben Stelle.
- **Kopf**: Ressort → Titel 9, Titel → Haarlinie 12, Haarlinie →
  Vorspann 10, danach 24 bis zum Inhalt.
- **`SectionRule`**: 30 davor, 16 danach, Haarlinie 10 unter dem
  Label.
- **Karten** atmen mindestens 16 px innen (`HubBigCard` 20/18,
  Match-Karten im Verlauf 16/18).

### Das Profil (`Profile`, `ProfileDNA`, `ProfileHistory`, `ProfileAbout`)

Ein Magazin, kein Armaturenbrett (Entwurf „G“): links gesetzt, der
Name gross mit Punkt, **eine** Zahl im Mittelpunkt — das RITMO-Level
in 104 px duenn —, darunter drei Kennzahlen (Matches, Siege, Turniere;
`ProfileTrio`, linksbuendig mit Haarlinien) und drei Zeilen in die
Unterseiten. Die Health-Karten (Angepinnt, Highlights, Wochen-Chart)
sind raus, mit ihnen `AvatarWithUpload` und `BarChart`.

- **Das Level dreht wie eine Slot-Machine** (`SlotNumber`/`SlotReel`),
  **gewollt, nicht zufaellig**: jede Ziffer eine Walze (0–9 viermal
  untereinander, 1em sichtbar). Beim ersten Einblenden startet jede
  Walze auf der Null und dreht eine feste Zahl Runden — die erste
  eine, die zweite zwei, die dritte drei —, langsam und ohne
  Nachfedern (1,4 / 1,95 / 2,5 s, `cubic-bezier(.3,.05,.12,1)`), also
  von links nach rechts nacheinander stehend. Bei einer Aenderung
  dreht nur die betroffene Walze, vorwaerts und unter einer Runde.
  Nach dem Anhalten springt sie unsichtbar in den mittleren Durchlauf
  zurueck. Bei reduzierter Bewegung steht die Zahl sofort.
  **Das Ziel wird synchron ueber `posRef` gerechnet, nicht in einem
  `setPos`-Updater**: der laeuft erst beim Rendern, wenn `first` schon
  zurueckgesetzt ist — dann nahm schon das erste Eindrehen den Weg
  einer Aenderung, und eine Aenderung drehte eine Runde zu viel.
  Weil das Profil per `KeepTab` stehen bleibt, laeuft das Eindrehen
  beim ersten Besuch des Tabs, nicht bei jedem Tab-Wechsel.
- **Unterseiten** teilen `ProfileSub`: Schriftzug, Ressort, Schlagzeile
  (52–64 px), Haarlinie; unten Home links, Person rechts (zurueck).
  Routen `profile-dna`, `profile-history`, `profile-about`.
  `profile-ritmodna` (die alte, ausfuehrliche DNA-Seite) bleibt als
  „Alles über <Stil>“ hinter der neuen DNA-Seite, `profile-edit`
  hinter „Über mich“.
- **RITMO DNA** zeigt „Dein Mix“: wie sich die Quiz-Antworten auf die
  Stile verteilen. Echte Werte aus `quizAnswers` — keine erfundenen
  Staerke-Prozente.
- **Match-Verlauf**: Siege, Niederlagen, Serie; das Level-Diagramm
  (`LevelChart`) mit Zeitraum-Schalter (Rechteck mit runden Ecken,
  reihum 3 → 6 → 12 Wochen); Tabs Alle / Single Match / Turnier;
  Matches nach Monat als `MatchCard` (Anzeigetafel: beide Teams, je
  ihr Ergebnis, eigenes Team mit „DU“). **Satz-Matches zeigen immer
  drei Satzspalten** — ein nicht gespielter dritter Satz steht als
  gedimmter Strich da.
- **Level-Verlauf braucht ein Log**: das Level steht im Profil nur als
  aktueller Wert. `pushLevel` (utils.js) schreibt `ritmo_level_log`
  bei jeder Aenderung, ausgeloest von einem Effekt in `App()`. Ohne
  zwei Punkte im Fenster steht unter der Linie ein Hinweis, ohne Level
  gar keine Linie.
- **Match-Log mit Namen**: `logMatchLocal` speichert jetzt auch
  `player_names`, `score_a/b`, `user_team` und `event`
  (Turniername bzw. „Single Match“); `loadMatchHistory()` liest
  Supabase zuerst, sonst das lokale Log. Aeltere Eintraege ohne Namen
  zeigen „Dein Team“ / „Gegner“.
- **Hintergrund** (`profile.wallpaper`, [src/wallpapers.js](src/wallpapers.js)):
  Tipp aufs Profilbild oeffnet ein Menue (Foto waehlen, Hintergrund
  ändern, Foto entfernen) — vorher ging direkt der Dateidialog auf. Im
  `WallpaperSheet` uebernimmt ein Tipp sofort, „Fertig“ schliesst.
  `ProfileBackdrop` zeichnet das Foto der Startseite oder Verlauf +
  Korn (SVG-Rauschen als data-URL, `mix-blend-mode:overlay`). Gilt fuer
  das Profil und alle drei Unterseiten.
- Der Schalter „Öffentliches Profil“ ist nicht mitgekommen: er zeigte
  auf die Spielersuche, und die gibt es nicht mehr.

### Turniere in der Sprache der Startseite (Runde 5)

Assistent, Konfigurator, Beitreten, Lobby, Teilnehmeransicht, laufendes
Turnier, Endstand und alle Sheets darunter. **Nur Darstellung**: kein
Handler, kein State, keine Regel und nichts in `src/tournament.js`
wurde angefasst — Paarungen, Wertung und Pausen-Ausgleich laufen
unverändert.

- **Foto unter allem**, gedimmt nach Arbeit: Assistent `.45`,
  laufendes Turnier `.32`, Beitreten/Teilnehmer `.25`, Endstand `.2`.
  Der Assistent ist ein `position:fixed`-Overlay und bekommt
  `PHOTO_ROOT` + `PhotoBackdrop` genauso wie ein Screen.
- **Assistent**: Kopf aus Ressort (Centauri), „Schritt n von 7“ (Space Grotesk
  — Ziffern nie in Centauri) und sieben Segmenten statt eines Balkens
  (der alte rechnete mit `/6` und lief im letzten Schritt über).
  Schritt-Titel in der Antiqua, Standfirst kursiv. Fusszeile ohne
  eigenen Grund: `‹ Zurück` gelb, `Weiter ›` / `Turnier starten ›`
  orange — auch der Start war vorher grün.
- **Auswahl** überall wie in Single Match: Pillen weiss mit schwarzer
  Schrift (Modus, Format, Sieger-Modus, Pausen, Rundenpriorität);
  gewählte Karten Glas mit oranger Kontur und Schein plus Radio-Punkt
  statt Haken.
- **Kartentitel** in der Antiqua (21 px), Sheet-Titel 24 px. Ausnahme:
  Titel, die eine Zahl *sind* („3 Turniere“ im Papierkorb), bleiben
  Space Grotesk.
- **Zahlen** in Space Grotesk mit `tabular-nums`. Das `ui-monospace` der Timer,
  PINs und Spielstände ist raus.
- **Kopf des laufenden Turniers**: Timer-Karte, Ansicht- und
  Historie-Knopf sind Glas mit weissem Glyph statt schwarz mit oranger
  2-px-Kontur. Die Zeit ist weiss, **orange nur solange sie läuft**,
  rot wenn abgelaufen. Der aktive Ansicht-Knopf (Tabelle) ist weiss mit
  schwarzem Glyph — dieselbe Sprache wie die Auswahl-Pillen.
- **Werkzeug-Fach**: Glyphen weiss; der Live-Glyph wird orange, solange
  gespiegelt wird (Status).
- **Endstand**: siehe „Endstand: die Titelseite".
- **Beitreten**: der Einleitungs-Block (`SetupHero`, inzwischen gelöscht, mit demselben Glyph
  wie der Kopf) ist zum Standfirst geworden. QR-Scan ist eine weisse
  Pille, der PIN-Knopf in der Leiste orange.
- Getestet mit einem durchgespielten Americano (8 Spieler, 2 Courts,
  Ergebnisse (damals über Scrollräder), Rundenwechsel, Beenden über beide Schritte,
  Endstand). Lobby und Teilnehmeransicht brauchen eine Supabase-Session
  und sind nur im Code umgestellt — wer dort etwas ändert, prüft sie an
  einer echten Session.

### Single Match: Aufstellung und Scoreboard

**Setup (`SingleSetup`)** ist eine Aufstellung, kein Formular: die vier
Namen stehen auf einem Court von oben, Team 2 oben, Team 1 (du) unten,
das Netz dazwischen. Darunter zwei Modus-Karten mit Klartext und NUR
die Optionen des gewaehlten Modus (Golden Point bzw. Spielziel), am
Ende ein grosser „Match starten“-Knopf mit einer Zusammenfassung.

- Die Namensfelder sind eine **Render-Funktion** (`seat(idx)`), keine
  innen definierte Komponente — die wuerde bei jedem Tastendruck neu
  gemountet, und das Feld verloere den Fokus.
- Team A ist immer das Team des Nutzers (`user_team:'A'` beim
  Loggen). Deshalb gibt es keinen „Seiten tauschen“-Knopf.

**Anzeige (`Match`, Hochformat)** ist ein Scoreboard: zwei grosse
Glasflaechen, die GANZE Flaeche ist der Punkt-Knopf. Team B oben,
Team A unten — wie im Setup.

- **Rueckgaengig in Daumenhoehe** zwischen den Flaechen. Vorher gab es
  auf dem Telefon gar keins (nur per Ring/Presenter); ein Vertipper
  kostete den ganzen Spielstand.
- **„Aufschlag rechts/links“** auf der Flaeche des aufschlagenden
  Teams (`servingTeam`/`isDeuce`, dieselbe Rechnung wie die
  `ServiceIndicator`-Skizze im Vollbild).
- Einstand/Vorteil/Golden Point stehen als **Wort in der Antiqua**.
  Beim Vorteil der Gegenseite bleibt die Stelle leer — ein Strich in
  104 px stand als grauer Balken da.
- **Americano „Split 21“ endet, wenn BEIDE zusammen 21 Punkte haben**
  (`amR`: `pA+pB>=lim`), nicht bei 21 fuer ein Team. Der Status zaehlt
  deshalb die offenen Punkte herunter („Noch 16 von 21 Punkten“); das
  Setup sagt „21 gesamt“ und nennt ein Beispiel (18:3).
- **Sieg als Karte** (Ergebnis, „Neues Match“, „Letzter Punkt zurück“,
  „Startseite“) statt eines Banners am Seitenende.
- Vollbild (`bigScreen`) behaelt sein Layout; es bekommt nur das Foto
  mit `dim .62` — dort zaehlen auf dem Fernseher nur die Zahlen.
- **Der Aufschlag im Vollbild ist ein oranger Ring mit Pfeil**
  (`ServeOrb`), rechts neben den Games des aufschlagenden Teams — er
  ersetzt die kleine Court-Skizze (`ServiceIndicator`) in der Ecke,
  die man am Court aus ein paar Metern nicht mehr las. Der Pfeil zeigt
  aus Sicht des Aufschlaegers (oben = zum Netz): von rechts ↖, von
  links ↗. Wechselt das Team, **gleitet** der Ring in die andere
  Haelfte (0,7 s, `--ease-ios`); wechselt die Seite, dreht sich nur
  der Pfeil. Die Position wird an der Games-Zeile gemessen
  (`data-serve-row`/`data-serve-col`), weil Zoom und Vorteil/Einstand
  sie verschieben.

### Die Bibel: Regelwerk, Journey, App-FAQ

Neu gebaut als Magazin, nicht nur umgefaerbt.

- **`WissenList`** — das Inhaltsverzeichnis von Regelwerk und Journey:
  eine Glaskarte, je Kapitel eine Zeile mit grosser kursiver Nummer
  (`01`, orange), Titel in der Antiqua, Vorspann. Die Kapitel-Icons
  stehen nur noch gross auf der Kapitelseite.
- **`RulesDetailLayout`** — die Kapitelseite fuer ALLE Kapitel beider
  Teile: „Kapitel n von N“, Titel, Vorspann, Icon im Glaskreis, ein
  Fortschrittsbalken aus Segmenten (statt 6-px-Punkten). Foto mit
  `dim .38` — hier wird gelesen. Am Ende „‹ Zurück“ / „Weiter ›“:
  das Wischen zum Blaettern bleibt, aber es kennt keiner.
- **Blaettern ist eine Bahn, kein Screenwechsel** (`ChapterPager`).
  Regelwerk und Journey haben je EINEN Rahmen, der stehen bleibt
  (Foto, Kopf, Knopfleiste); die Kapitel liegen nebeneinander. Vorher
  war jedes Kapitel ein eigener Screen: Weiter hiess Abbauen und
  Neubauen, alles blendete von vorn ein. Jetzt:
  - Gerendert werden das aktuelle Kapitel und seine Nachbarn,
    **geschluesselt nach Kapitel-id** — der Nachbar wird zum aktuellen,
    ohne neu gebaut zu werden (gemessen: dieselben DOM-Knoten).
  - Die Bahn folgt dem Finger (Achse zuerst, Gummiband an den Enden,
    Schwung zaehlt) und faehrt mit `--ease-ios` aus (`PG_MS` 440);
    erst dann springt `scr`, im selben Bild steht dx wieder auf 0.
  - Der Kopf rechnet mit `p = Kapitel − dx/Breite`: Segmente fuellen
    sich stetig, Titel/Vorspann/Icon blenden ueber. Knopf und Wischen
    laufen auf derselben Kurve.
  - `RulesDetailLayout` erkennt den Blaetterer am Kontext (`PagerCtx`)
    und liefert dann nur die Seite (eigener Scroller) und meldet
    Titel/Vorspann/Icon. Ausserhalb (Spielstile) bleibt es der ganze
    Screen wie bisher. Ein neues Kapitel kommt in `RULES_COMPS` bzw.
    `JOURNEY_COMPS` und in die Reihenfolge.
- **Spielstile** (Journey → Spielstile, sieben Typen): die Uebersicht
  ist ein **Spektrum** — alle Typen auf einer Karte zwischen Abwehr
  und Angriff (x), Kopf und Bauch (y), der eigene Typ
  (`profile.styleType`) leuchtet orange; darunter dieselben sieben
  als Zeilen. Die Detailseite hat **drei Reiter**: „Der Typ" (Poster
  ganz, Leitspruch, Kernwerte, vier Skalen, Staerken/Schwaechen,
  Lieblingsschlaege, Seite, Passt zu), „Als Partner" und „Als
  Gegner" (je eine Ansage, zwei Saetze, drei nummerierte Punkte).
  Geblaettert wird mit dem `ChapterPager` (`unit="Spielstil"`,
  `STYLE_COMPS`); die Blaettern-Knoepfe nennen den Nachbarn
  (`prevLabel`/`nextLabel`).
  - Inhalte stehen in **`STYLE_GUIDE`** (padelStyles.js), angelehnt
    an echte Padel-Rollen (Allrounder, Abschluss-Spieler links,
    Aufbauspieler rechts, Verteidiger, Kreativer, Laeufer,
    Momentum-Spieler). Die alten Felder `strengths`/`weaknesses`/
    `shots`/`partners` in `PADEL_STYLES` werden daraus gespeist — eine
    Quelle fuer Journey und Profil.
  - `pos` und `scales` sind **redaktionell gesetzt**, keine Messung.
  - Hysterica hat kein Poster: `StylePoster` zeichnet dann einen
    Karton in Posterfarbe mit dem Zeichen des Typs.
- **Textbausteine** `RulesH` (Antiqua mit kurzer oranger Haarlinie),
  `RulesP`/`RulesUl` (15 px statt 13, Punkte statt Striche),
  `RulesDef` (Begriff in der Antiqua, Erklaerung darunter, Haarlinie
  links). Wer ein Kapitel schreibt, nimmt diese vier — dann sieht es
  von selbst aus wie die anderen.
- **Schlagarten** (`RulesGlossar`): je Schlag eine Strichzeichnung aus
  [public/assets/shots/](public/assets/shots/), schwarz auf transparent,
  gesetzt als **CSS-Maske** in `T.t1` (`ShotArt`) — als `<img>` stuende
  eine schwarze Linie auf dunklem Glas. Volea und Drive zeigen Vorhand
  und Rueckhand nebeneinander; die Chiquita hat keine Zeichnung. Die
  gelieferten Dateien `lop.svg` und `vibora.svg` waren vertauscht (der
  Ausfallschritt mit steigender Flugkurve ist der Globo, die
  Ausholbewegung ueber Kopf die Víbora) — wer neue liefert, prueft das
  Bild, nicht den Dateinamen. Die alten Strichmaennchen (`ShotBase`
  samt sieben `*Figure`) sind raus.
- **Schlaegerformen** (Journey → Schläger, `RacketShapes`): Rund,
  Tropfen und Diamant als Strichzeichnungen unter
  [public/assets/rackets/](public/assets/rackets/), auf einer Achse
  Kontrolle → Power, gesetzt mit `ShotArt` (`dir="rackets"`). Die SVGs
  sind 1:1 aus der Vorlage des Teams vektorisiert (Ausschnitt,
  Schriftzug „SWEETSPOT“ weiss uebermalt, Schwelle, potrace auf
  doppelter Aufloesung) — gefuellte Konturen, kein Text darin.
  Dieselben Dateien traegt die Szene oben im Kapitel (`SceneRacket`):
  die Zeichnung liegt als Bild UEBER der Buehne, das SVG darunter
  malt nur den Sweet Spot (`RK_SPOT`, in Buehnen-Einheiten gemessen),
  der durch die leere Flaeche leuchtet. Der Formwechsel ist ein
  Kartendreher (`scaleX`), der Regler laeuft Kontrolle → Power mit. `ShotArt` steht dort in einem festen Rahmen (Breite
  100 %, Hoehe 132): in einer zentrierten Spalte faellt sein `flex:1`
  sonst auf Breite 0 zusammen, und die Zeichnung ist unsichtbar.
  **Die Schlaeger sind keine Maske, sondern `<img>` in festen
  Pixeln** (`ratio` an `ShotArt`, `RACKET_RATIO`; Breite = Hoehe x
  Verhaeltnis), schwarz → weiss per `filter:invert(1)`. Als CSS-Maske
  standen sie auf dem iPhone in der Breite gestaucht — mit `contain`
  in einer breiteren Box und auch noch mit `100% 100%` in einer Box mit
  `aspect-ratio`. Die Szene rechnet ihre Bildbreite genauso je Datei
  (`RK_RATIO`).
- **Dateien ohne Hash im Namen liefert der Service Worker
  cache-first** (`public/sw.js`): eine geaenderte Zeichnung unter
  demselben Namen bleibt auf dem Telefon alt. Deshalb haengt an den
  Schlaeger-URLs `?v=` (`RACKET_V` bzw. `?v=2` in der Szene) — wer die
  Dateien neu liefert, zaehlt hoch, und beim Deploy steigt `CACHE`
  (jetzt `ritmo-v7`).
- **Regelwerk und Journey sind nach Frage getrennt.** Das Regelwerk
  sagt, *was gilt*; die Journey, *wie du besser spielst*. Beide
  Inhaltsverzeichnisse sind gruppiert (`group` am Kapitel, `WissenList`
  setzt je Gruppe eine `SectionRule` und eine Glaskarte, die Nummern
  laufen durch):
  - **Regelwerk** (`RULES_CHAPTERS`, daraus `RULES_ORDER`): *Das Spiel*
    — Court & Ausrüstung, Aufschlag, Wände & Ballwechsel, Zählweise,
    Fair Play; *Turnierformate* — Americano, Mexicano, Weitere Formate,
    Pausen & Wertung.
  - **Journey** (`JOURNEY_CHAPTERS`, daraus `JOURNEY_ORDER` ohne
    Spielstile, die eine eigene Unterseite sind): *Dein Spiel* — RITMO
    DNA, Spielstile; *Technik* — Schlagarten, Schlagwahl; *Taktik* —
    Aufschlag-Taktik, Aufstellungen, Hand-Seiten; *Ausrüstung* —
    Schläger, Bälle.
  - **Schlagarten** (`RulesGlossar`) stand im Regelwerk und ist in die
    Journey gewandert: eine Technik, keine Regel — und direkt vor der
    Schlagwahl, die auf sie aufbaut. Route jetzt `journey-glossar`.
  - Wo ein Thema in beiden Teilen vorkommt, steht die Regel im
    Regelwerk und die Anleitung in der Journey, mit Verweis statt
    Wiederholung (Aufschlag ↔ Aufschlag-Taktik, Schläger & Ball im
    Court-Kapitel ↔ Ausrüstung).
  Jedes Regelwerk-Kapitel ist ein `RulesChapter` (Kopf aus der Liste,
  Szene oben, Text darunter). „Weitere Formate“ liest **`FORMAT_RULES`** aus
  tournament.js — derselbe Text wie im Info-Aufklapper des
  Konfigurators; wer ein Format aendert, aendert beide auf einmal.
- **Fakten nach FIP**, nicht nach Gefuehl: Aufschlaglinie 6,95 m vom
  Netz, Rueckwand 3 m Glas + 1 m Gitter, Aufschlag nach dem Aufspringen
  ans Glas erlaubt, ans Gitter Fehler, Por 3/Por 4 = ueber Seiten- bzw.
  Rueckwand. Die alte Fassung hatte die Aufschlaglinie bei ~3 m, den
  Padel-Ball bei „4,6 PSI“ und den Contrapared falsch — wer hier etwas
  ergaenzt, prueft es nach.
- **Die Szenen** ([src/scenes.jsx](src/scenes.jsx)) sind Funktionen der
  Zeit: `useSceneClock(dauer)` liefert t in Sekunden, `seg(t,a,b,kurve)`
  einen Einsatz von 0 bis 1, `win()` ein Ein-Halten-Aus. So steht jede
  Choreografie an einer Stelle und in Sekunden lesbar, statt in
  dreissig CSS-Keyframes. Gespielt wird **nur, solange die Szene im
  Bild ist** (IntersectionObserver); bei reduzierter Bewegung steht
  ein Standbild (`still`).
- **Massstab**: der Court ist 10 × 20 m mit 1 m = 9 Einheiten, die
  Aufschlaglinien liegen exakt bei 6,95 m. Der Ball fliegt auf einer
  Parabel: Schatten am Boden, Ball um die Hoehe versetzt, dahinter ein
  kurzer Schweif — so liest man die Hoehe ohne Seitenansicht.
- **Beschriftung in Szenen**: Centauri nur fuer kurze Woerter
  (`Kicker`, hoechstens ~14 Zeichen bei 160 Einheiten Breite) —
  „Neue Partner jede Runde“ lief aus der Karte. Saetze als `Tag` in
  der Antiqua (`serif`) oder in Space Grotesk.
- Die **Schlagarten-Zeichnungen** ziehen sich beim ersten Sichtkontakt
  von links ein (`clip-path`, `useInView`) — Maske auf Maske geht
  nicht, die Zeichnung IST schon die Maske.
- Wer die Szenen im Browser prueft: **nicht waehrend eines
  Testlaufs neu bauen.** Die laufende Vorschau laedt sonst Chunks, die
  es nicht mehr gibt, und die Seite wird schwarz — das sieht aus wie
  ein Absturz der Szene und ist keiner.
- **`WissenLanding`** — der Einstieg vor dem ersten Lesen: Kopf wie
  ueberall, Bild als gerahmte Karte, Schlagzeile, grosser Weiter-Knopf.
- **App-FAQ** ist nach Themen gruppiert (`APP_FAQ` = Gruppen mit
  `items`), durchsuchbar (Fragen UND Antworten, Treffer markiert per
  `Hl`), Akkordeon mit Plus, das zum Kreuz kippt. Die Antworten nennen
  Wege in der App so, wie sie dort beschriftet sind — wer einen Screen
  umbenennt, sucht hier mit.

### Regelwerk in 3D (`Rule3D`, [src/rules3d.js](src/rules3d.js))

Die 3D-Fassung ist **keine eigene Animation, sondern die 2D-Szene im
Raum**. `Rule3D` rendert die Szene aus scenes.jsx unsichtbar mit
(`opacity:0` — gleiche Uhr, gleicher Platz, das `aria-label` bleibt
fuer Screenreader), und `createRuleScene(canvas, root)` liest je Bild
deren SVG aus. Wer eine Szene aendert, aendert sie in scenes.jsx; die
3D-Fassung zieht von selbst mit. Betroffen sind die neun animierten
Kapitel (alle ausser Schlagarten).

- **Semantik per `data-k`** in scenes.jsx wird zu echten Koerpern:
  `court` (Boden, Linien, Netz, Glas, Gitter — mit denselben
  Einsaetzen fuer `draw`/`walls`/`mesh` und `glassHi` wie `Court`),
  `mini` (Mini-Court, `data-dir="h"` = Netz laengs wie bei King of
  the Court), `orb` (Glaskugel, Teamfarbe als Randleuchten, Nummer
  darin) und `ball` (echte Hoehe `z`, Schattenfleck, Schweif aus
  `data-trail`). Wer einen Baustein neu baut, gibt ihm diese
  Attribute mit.
- **Alles andere wird flach auf den Boden gelegt**: Linien, Pfade
  (M/L/H/V/Z), Rechtecke, Kreise, Text — in Farbe, Deckkraft,
  Strichmuster und Zeichen-Fortschritt (`pathLength=1` + Dash-Offset)
  des SVG, Text in seiner Schrift als Textur. Gekippte Ellipsen
  (Aufpraller) werden wieder rund. `data-slab` macht aus einem
  Rechteck eine Glasplatte, auf der Text und Kugeln stehen
  (Anzeigetafel der Zaehlweise).
- **Kamera rahmt den Inhalt** (`svg.getBBox()`), nicht die viewBox;
  die Flaeche waechst nur und die Kamera folgt weich. Neigung je
  Kapitel in `POL`.
- **Kein eigener Hintergrund**: transparent, der Boden ist nur
  Schattenfaenger (`ShadowMaterial`) — die Szene steht wie die
  2D-Fassung auf der Karte.
- **Abschaltbar**: Einstellungen → Anpassung → „Regelwerk" →
  „Animationen in 3D" (`ritmo_rules3d`, Vorgabe an). Ohne WebGL oder
  wenn der Chunk nicht laedt, steht die 2D-Szene sichtbar da.
- Ziehen dreht die Kamera (±1,2 rad) und stoppt die Weitergabe, sonst
  blaettert das Kapitel um. Gespielt wird nur im Bild; bei
  reduzierter Bewegung zeigt 2D ein Standbild, 3D liest alle 400 ms.
- Testen in Playwright mit SwiftShader (siehe Taktik-Board), dort
  ~5–9 fps. `ritmo_rules_read=true` ueberspringt die Landing. Lange
  Laeufe mit vielen Kapiteln in einer Seite haengen SwiftShader auf —
  ein Kapitel je Browserstart.

### Spielzug-Simulator (`StyleSim`, [src/stylePlays.js](src/stylePlays.js), [src/sim3d.js](src/sim3d.js))

Journey → Spielstile → Karte „Wer gegen wen?“ (Route `style-sim`).
**Nur ansehen**: man waehlt zwei Typen je Team (zwei Poster-Reihen),
darunter stehen die fertigen Szenen dieser Paarung, ein Tipp spielt
sie im Kino ab. Nichts wird gerechnet oder simuliert.

- **Ein Spielzug je Spielstil** (`STYLE_PLAYS`): der typische Punkt
  des Typs (Toro: Smash por tres, Muro: der Lob, Chico: die Chiquita,
  Individuoso: der Aufbau, Fantasma: die Finte, Motor: der Konter,
  Hysterica: der Lauf). Eine Paarung zeigt je vorkommendem Typ eine
  Szene, also bis zu vier.
- **Das Ende haengt vom Gegner ab**: steht drueben ein Typ aus
  `counter.by`, ersetzt `counter.steps` die Schritte ab `from` (Muro
  bringt Toros Smash zurueck, Motor laeuft Fantasmas Finte ab …), und
  die Unterzeile der Szene sagt es schon in der Liste.
- **Rollen statt Plaetze**: geschrieben wird aus Sicht des Helden
  (H, P, G, g; Held bei z > 0). `scenesFor` setzt die Namen ein,
  dreht die Szene um 180°, wenn der Held oben spielt, und stellt die
  Gegner so, wie der Zug sie braucht (der Konter-Typ ist G). Die
  Seiten eines Teams koennen deshalb von Szene zu Szene wechseln —
  die Kugeln gleiten beim Start sichtbar auf ihre Plaetze.
- **Ein Schritt** = Satz, Positionen am Ende, Wegpunkte des Balls
  `[x, hoehe, z, bogen]` (Aufsetzer und Wand sind einfach Wegpunkte),
  optional eine Zielzone. Die Fakten sind redaktionell gesetzt — wer
  einen Zug aendert, schaut ihn sich an.
- **EIN Canvas, zwei Ansichten**: Uebersicht von oben in einem Band
  zwischen Auswahl und Liste, Kino tief hinter dem unteren Team. Das
  Band ist ein Ausschnitt per `setViewOffset` (gemessen im DOM,
  `setBand`), die Kamera faehrt dazwischen — kein zweiter Canvas, kein
  Schnitt. Im Kino duerfen die vorderen Ecken aus dem Bild laufen,
  sonst diktiert die Grundlinie vor der Kamera den Abstand.
- **Die Typen sind Glaskugeln mit Karton-Scheibchen**: Posterfarbe,
  darauf das Zeichen des Typs in seiner Akzentfarbe — auf Canvas
  **selbst gezeichnet** (`symbol`), weil auf Glyphen wie dem Sechseck
  nicht auf jedem Geraet Verlass ist. Unten orange, oben blau.
- Die Wand zur Kamera traegt weder Rahmen noch Gitter — sie stuende
  im Kino zwischen Zuschauer und Spiel.
- Im Kino: Tipp pausiert, ✕ bricht ab, am Ende geht es von selbst
  zurueck; gesehene Szenen tragen einen orangen Play-Ring. Die Wahl
  der Teams liegt in `ritmo_sim_teams`. Reduzierte Bewegung: die
  Schritte springen, statt zu fliegen.
- Testen wie das Regelwerk in 3D (SwiftShader, ~5 fps).

### Das Taktik-Board (`TacticsBoard`, [src/tactics3d.js](src/tactics3d.js))

**Derzeit ausgeblendet** (`TACTICS_ON=false` vor `RitmoBibel`): Code,
Route und Engine bleiben, nur die Karte in der Bibel fehlt. Auf `true`
stellen, und sie ist wieder da.

Ein 3D-Court in der Bibel (Karte „Taktik-Board“, Route `tactics`), im
Stil eines Indie-Spiels: Toon-Shading mit drei Stufen, schwarze
Konturen (inverted hull), eine schwebende Insel mit Clubhaus, zweitem
Court, Teich, Bach samt Wasserfall, Windmuehle, Ballon, Wolken, Voegeln
und Nachbarinseln. Wetter: Sonne, Regen, Nacht, Nebel, Schnee.

- **three.js liegt nicht im Startbundle.** `TacticsBoard` holt
  `tactics3d.js` per `import()` und wartet auf `document.fonts.ready`
  (die Nummern-Sprites werden auf Canvas gesetzt). Ohne WebGL steht
  „Kein 3D." statt einer leeren Flaeche.
- **Datenmodell**: ein Spielzug ist `{id,name,sub,steps}`, ein Schritt
  `{label, p:[[x,z]×4], b:[x,y,z], h}` — vier Spielerpositionen in
  Metern (Netz bei z=0), Ballposition und Bogenhoehe zum naechsten
  Schritt. Spieler bewegen sich mit Easing, der Ball auf `4h·u(1−u)`.
- **Bearbeiten**: Spieler oder Ball ziehen aendert den aktuellen
  Schritt (Haelften werden erzwungen), leere Flaeche ziehen dreht die
  Kamera, Pinch/Rad zoomt. „+ Schritt“ bis 8, „Löschen“ bis 2,
  „Zurück“ stellt den mitgelieferten Spielzug wieder her.
- Gespeichert: `ritmo_tactics` (Aenderungen je Spielzug-id),
  `ritmo_tactics_wx`, `ritmo_tactics_play`, `ritmo_tactics_hint`.
- **Lichtmasten zwischen Kamera und Court blenden aus** — sonst steht
  in der Schraegsicht ein Mast mitten im Spielzug.
- Die Schleife rendert nicht, solange `document.hidden`; `dispose()`
  raeumt Geometrien, Materialien, Observer und Listener ab. Wer etwas
  in die Szene haengt, haengt es in dieselbe Aufraeumliste.
- Testen in Playwright nur mit SwiftShader
  (`--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`).

### Titelbild eines Turniers (`tourney.cover`)

Ein Turnier kann ein Titelbild tragen. `cover` ist **entweder der
Dateiname eines mitgelieferten Motivs** (`COVERS` in utils.js:
journeyhero, home-bg, regelwerkhero, splash-intro-poster) **oder ein
eigenes Foto als JPEG-DataURL**. `coverSrc()` macht daraus ein `src`
und lässt alles andere fallen — ein Datensatz aus localStorage ist
keine vertrauenswürdige Quelle für ein `src`-Attribut.

- **Gewählt** wird mit `CoverPicker`: im Assistenten im Schritt
  Wertung unter dem Namen, im Formular als eigene Karte unter dem
  Turniernamen. Vorschau 16:9 mit dem Namen darauf, vier Motive, ein
  Feld für ein eigenes Foto, ✕ entfernt. Der Dateidialog hängt am
  `<label>` (Nutzergeste).
- **Eigene Fotos** laufen durch `processImageUpload` auf `COVER_MAX`
  (800 px) — Magic Bytes, Canvas-Neukodierung, kein EXIF. Ein Turnier
  liegt in localStorage, und dort ist Platz knapp.
- **Gezeigt** wird es auf der laufenden Live-Karte (das Bild ist der
  Kopf, Format oben, Name unten), als 46er-Vorschau statt
  Pokal/Stift auf den schlanken Zeilen, im Endstand hinter dem
  Siegernamen (per Maske nach unten ausgeblendet, nicht per Verlauf in
  eine Farbe) und im PDF als Band über Kopf und Sieger
  (`coverBand`: auf Canvas zugeschnitten, abgedunkelt, unten in
  Streifen ausgeblendet — jsPDF kennt keine Verlaufsmaske).
- Wandert mit durch Entwurf, Start und „Turnier bearbeiten“
  (`saveTourneyEdit` übernimmt `cover`, auch `null` zum Entfernen).
  Dabei übernimmt es jetzt auch `pauseMode`/`pausePts` — die fielen
  beim Bearbeiten bisher still weg.

### Papierkorb (`ritmo_trash`)

Ein gelöschtes Turnier ist nicht weg: es liegt **`TRASH_DAYS` (7) Tage**
im Papierkorb und räumt sich danach selbst ab. Ein Turnier ist ein
Abend Arbeit — Namen, Runden, Ergebnisse —, und ein Wisch nach links
ist schnell gemacht.

- Der **Undo-Toast bleibt trotzdem**: er deckt die nächsten Sekunden
  ab („falsch gewischt"), der Papierkorb den nächsten Morgen. Beide
  Wege führen über `restoreTrash`, es gibt also nur eine Rückholung.
- **Aufgeräumt wird bei jeder Benutzung, nicht per Timer**
  (`purgeTrash` beim Laden und bei jedem Schreiben). Ein Timer läuft
  nur, solange die App offen ist — und genau dann ist auch niemand
  sieben Tage weg. `purgeTrash` überlebt dabei auch Einträge ohne
  `deletedAt`.
- `TRASH_MAX` (30) deckelt gegen die localStorage-Quote: ein Turnier
  trägt alle Runden mit sich.
- **„Alle löschen" löscht auch nicht mehr endgültig** — es schiebt in
  den Papierkorb. Der einzige endgültige Weg ist der rote Knopf im
  Papierkorb selbst (bzw. „Papierkorb leeren").
- Der Einstieg ist eine **Zeile am Ende der Live-Liste**, kein Knopf im
  Kopf: der Papierkorb ist kein Werkzeug, das man sucht, sondern ein
  Ort, an dem etwas liegt. Er erscheint nur, wenn etwas drin ist.
- Im Sheet stehen die beiden Knöpfe nebeneinander und tragen
  Gegenteil-Farben: **gelb zurück** (wie überall, siehe Theming), **rot
  endgültig**. Kein Wischen dort — im Papierkorb ist ein Fehlwisch
  nicht mehr rückgängig zu machen.

### Wischen in der Live-Liste (`SwipeableCard`)

Nach links wischen legt drei Aktionen frei (mehr, Teilen, Löschen),
ganz durchziehen loescht.

- **Achse zuerst**: erst ab 8 px und eindeutig waagerecht (|dx| >
  1,4·|dy|) wird es ein Wischen, sonst gehoert die Geste dem Scroller.
  Die Geste steht in Refs, nicht im State — schnelle Wischer enden im
  selben Frame wie das letzte touchmove.
- **Folgt dem Finger 1:1** bis knapp hinter die Loesch-Schwelle
  (`DEL` = Leiste + 60 px), erst dann Gummiband (hoechstens 70 px).
  Eine fruehere Bremse ab der Leiste verlangte fast die ganze
  Bildschirmbreite bis zum Loeschen.
- **Ueber der Schwelle** uebernimmt „Löschen“ den ganzen Streifen, die
  anderen blenden aus, und es gibt einen kurzen Haptik-Tick (auch beim
  Zuruecknehmen) — man sieht und spuert, dass Loslassen loescht.
- **Loeschen in zwei Schritten**: die Karte gleitet ganz hinaus, dann
  schliesst sich ihr Platz — Hoehe auf 0 und die Luecke der Liste per
  `marginBottom: -gap` —, erst danach `onDelete`. Vorher verschwand
  sie nach 200 ms schlagartig, und die Liste sprang.
- **Die Pills liegen unter der Karte** (`zIndex` der Karte 5) und
  nehmen erst ab 8 px Freilegung Beruehrungen an. Vorher lag
  „Löschen“ unsichtbar (Deckkraft 0, aber mit z-index) ueber den
  rechten 74 px der Karte: ein Tipp auf den Pfeil loeschte.
- Testen in Playwright: CDP-Touch und Maus erreichen die Karte, seit
  die Pills nicht mehr darueber liegen; im Zweifel `new Touch(...)` /
  `TouchEvent` im Page-Kontext auf das Element unter dem Finger.

### „Turnier bearbeiten“ aus dem Werkzeug-Fach

Erst faehrt das Fach ein (240 ms), dann wechselt der Screen, und die
Einstellungen schieben sich von rechts herein (`.push-in` in theme.js:
die Kinder gleiten 36 px, `--ease-ios`, 0,46 s). Vorher passierte
beides im selben Moment. Animiert werden die **Kinder**, nicht der
Screen: ein `translate` auf dem Rahmen machte ihn waehrend der
Animation zum Bezugsrahmen fuer das fixe Foto, und das Foto rutschte
mit.

### Die Timer-Karte — und was danach kommt

Die Karte links in der Kopfzeile des laufenden Turniers zeigt die
Rundenzeit **und** ist der Aufklapper fuer die naechste Auslosung.
Tippen tauscht die Uhr gegen `DANACH / Runde N`; darunter faehrt ein
Fach aus mit einer Zeile je Court (Court-Name, beide Paare, `VS`) und
einer Pausen-Zeile. Der Host sah die Vorschau bisher nirgends — sie
stand nur in der Teilnehmeransicht, obwohl er derjenige ist, der die
Leute ruft.

- Gezeigt wird **genau** `tourney.nextPreview` — dieselbe Auslosung,
  die `nextRound()` spaeter einloest. Nichts wird fuer die Anzeige
  neu gewuerfelt, sonst waere das Fach eine andere Runde als die,
  die dann gespielt wird.
- Formate ohne Vorschau (Mexicano, Team-Mexicano, K.-o., King of the
  Court) bekommen denselben ehrlichen Satz wie die Teilnehmeransicht,
  statt einer erfundenen Paarung.
- **Aufgeklappt tritt die Uhr ganz beiseite**, mitsamt ihrem
  Start/Pause-Knopf und dem Fortschrittsbalken: eine Uhr steuern, die
  man nicht sieht, ist Blindflug, und ein halb gefuellter Balken
  hinter „Runde 2" misst nichts, was dort steht. Der runde Knopf
  traegt dann die Stoppuhr und fuehrt zurueck.
- Die **Hoehe wird gemessen** (`offsetHeight` des Inhalts), nicht
  geschaetzt — eine Runde hat mal einen Court und mal sechs. Gleiche
  Regel wie beim Werkzeug-Fach: mit einem zu grossen Wert laeuft der
  erste Teil des Uebergangs ins Leere. Ab 320 px scrollt das Fach in
  sich, damit das Turnier darunter nicht verschwindet.
- **Laufend ist die Karte eine Mini-Kapsel** wie der Timer im Single
  Match (`TimerCapsule`): Knopf links, Zeit rechts in allen
  Zustaenden; ab dem ersten Start wird sie schwarz und ganz rund, der
  Knopf getoent mit orangem Glyph, „Timer“ bzw. „Zeit um“ vor der
  Zahl, die Ziffern duenn und orange (pausiert gedimmt). Der
  Fortschrittsbalken ist entfallen. Aufgeklappt bleibt sie Glas.
- **Zuruecksetzen** (`resetTimer`) waechst ab dem Start neben
  Play/Pause heraus (34 px, wie „abbrechen" im Single Match) und
  stellt die volle Rundenzeit angehalten wieder her — die Karte ist
  danach wieder im Ruhezustand. Das Wort „Timer" klappt dafuer weg,
  beides passt bei 390 px nicht nebeneinander. Bei „Zeit um" fehlt
  der Knopf: dort traegt der Hauptknopf schon den Neustart.
- Das Fach **schiebt**, statt sich darueberzulegen: was darin steht,
  liest man im Vergleich mit dem, was gerade laeuft.
- Der Rundenwechsel schliesst es (derselbe Effekt, der den
  Court-Filter zuruecksetzt) — danach ist „danach" etwas anderes.

### Beta-Pause (`APP_PAUSED`)

**Derzeit offen** (`APP_PAUSED=false`). Der Schalter bleibt fuer den
naechsten Bedarf: auf `true`, und nach dem Splash steht nur noch
`BetaPause` — ein Dank an die Beta-Tester und der Hinweis, dass RITMO
weiterentwickelt wird. `App()` rendert in diesem Zustand per frueher
Rueckgabe nur Splash und diese Seite — kein Login, kein Home, kein
`?join=`, keine Verified-Landing.

- **Zu- und aufmachen:** `APP_PAUSED` in App.jsx umstellen, deployen.
  Dazu den Cache-Namen in `public/sw.js` hochzaehlen (beim Aufmachen
  `ritmo-v3`): erst der neue Worker laedt offene Fenster und aus dem
  Hintergrund geholte PWAs neu, sonst stuende dort die alte Seite, bis
  jemand die App selbst neu startet.
- Nach dem Splash schaltet ein **eigener Merker** (`pauseShown`), nicht
  `scr`: Effekte wie der Auth-Listener stellen `scr` um und duerfen
  weder den Splash abwuergen noch die Sperre umgehen.
- **Die Geraetedaten bleiben**: Profil, Turniere und Papierkorb liegen
  weiter in localStorage und sind beim Wiederaufmachen da.
- **Der Cache darf die alte App nicht weiterreichen.** Mit `ritmo-v1`
  lief sie offline aus dem Service-Worker-Cache einfach weiter. Seit
  `ritmo-v2` loescht `activate` jeden fremden Cache, laedt offene
  Fenster einmal neu, und Navigationen gehen mit `cache:'no-cache'`
  raus (GitHub Pages erlaubt `index.html` sonst 10 Minuten im
  HTTP-Cache). `main.jsx` registriert mit `updateViaCache:'none'` und
  fragt beim Zurueckholen der PWA aus dem Hintergrund selbst nach
  einem neuen Worker.
- **Das Neuladen in `activate` wird angestossen, nicht abgewartet.**
  Die Navigation laeuft durch den neuen Worker und wartet auf
  `activated` — verkettet in `waitUntil` hing er fuer immer in
  `activating`.
- Gemessen mit echtem Service Worker (alte Version gecacht, dann
  Deploy): ab `ritmo-v2` steht der neue Stand schon beim ersten Start
  mit Netz, danach auch offline (Aufmachen v2 → v3 so nachgemessen).
  Von `ritmo-v1` aus konnte es einen Start laenger dauern — v1 holte
  `index.html` noch durch den HTTP-Cache. Beim Testen nach
  `setOffline(false)` kurz warten: sofort danach scheitert der
  Netzabruf noch, und der Cache liefert die alte Seite — das sieht aus
  wie ein Fehler im Worker und ist keiner. **Wer nie wieder online geht, behaelt die alte
  App** — der Code liegt auf seinem Geraet, dagegen hilft kein
  Server.

### App abschalten: der Kill-Switch (`shutdown/`, `APP_OFFLINE`)

**Hosting ausschalten entfernt die App nicht von den Geraeten.** Der
Service Worker liegt auf dem Telefon und liefert die gecachte App,
sobald die Navigation am Netz scheitert (kein DNS, kein TLS, offline).
Ein Browser entfernt einen Worker nie von selbst; er laesst sich nur
ersetzen — und zwar ausschliesslich von **demselben Origin unter
demselben Pfad** (`<base>sw.js`). Ist der Server weg, ist der Worker
fuer immer da. Antwortet der Server nur mit 404, kommt die 404-Seite
(gemessen) — gecacht gezeigt wird die alte App erst, wenn gar keine
Antwort kommt.

Deshalb gibt es den Kill-Switch, und die Reihenfolge ist zwingend:
**erst Kill-Switch veroeffentlichen, lange stehen lassen, erst dann
Hosting abschalten.**

1. Repo-Variable `APP_OFFLINE` = `true` (Settings → Secrets and
   variables → Actions → Variables). Ab dann laeuft `deploy.yml`
   nicht mehr, und `shutdown.yml` veroeffentlicht bei jedem Push auf
   main bzw. von Hand nur noch [shutdown/](shutdown/).
2. GitHub Pages muss an sein (Source: GitHub Actions), unter
   **derselben Adresse** wie bisher — beim eigenen Domainnamen also
   `CUSTOM_DOMAIN` gesetzt und DNS wieder auf GitHub.
3. Workflow „RITMO abschalten (Kill-Switch)" starten.

Was dann passiert, sobald ein Geraet die App **einmal mit Netz**
oeffnet: der neue `sw.js` (Abschalt-Worker, ohne fetch-Handler)
loescht alle Caches, meldet sich ab und laedt die Fenster neu;
`kill.js` in der Seite tut dasselbe noch einmal, falls die Seite
schon unter dem alten Worker geladen wurde. Danach steht die
Danke-Seite da, und offline kommt nichts mehr. `404.html` ist
dieselbe Seite, damit auch tiefe Links (`?join=…`) aufraeumen.
localStorage (Profil, Turniere) bleibt unangetastet.

Gemessen mit echtem Worker (alte App gecacht → Server auf
`shutdown/` umgestellt → neu geladen): Worker 1 → 0, Caches
`ritmo-v7` → leer, offline danach `ERR_INTERNET_DISCONNECTED` statt
alter App. **Geraete, die waehrend der Kill-Switch-Zeit nie online
gehen, behalten die alte App** — dort hilft nur, die App vom
Startbildschirm zu loeschen bzw. die Websitedaten zu loeschen.

Zurueck zur App: `APP_OFFLINE` entfernen und `deploy.yml` laufen
lassen; der neue `public/sw.js` registriert sich dann wieder.

### Der Splash: Intro-Video, Schriftzug, Ladebalken

Das Intro-Video (`assets/splash-intro.mp4`, Handschlag am Netz von
oben, 8,4 s) laeuft vollflaechig unter einem leichten Verlauf, darauf
mittig der Schriftzug und darunter der Ladebalken, gemessen an der
Breite des Schriftzugs (`lw`, min(58vw, 250px)). Er fuellt sich ueber die
Laenge des Videos (`SPL_MS` = 8400). Der Splash endet mit dem Video
(`ended`), Tippen startet sofort.

**Der Ladebalken ist einer fuer die ganze App** (`LoadBar` in
icons.jsx), und er ist ein **Tennisnetz**: oben das weisse Band,
links und rechts die Pfosten, dazwischen das Maschennetz, das sich von
links nach rechts hell fuellt (nach rechts heller, Maske 45 % → 100 %).
`pct` zeigt einen Stand (Screenshot-Scan), `dur` fuellt einmal durch
(Splash, `ldNet`), ohne beides wischt das Helle unbestimmt hindurch
(`ldNetRun`). `BallSpinner` zeichnet nur noch dieses Netz, die Aufrufer
(Lobby, Beitreten) blieben.

- `w` ist die Breite des Schriftzugs daneben; das Netz steht **5 %
  kleiner** (`NET_K`), alle Masse skalieren aus `w/226` (Band und
  Pfosten 3, Netzhoehe 22, Masche 7 bei 226 px).
- Gefuellt wird per **`clip-path`** auf der hellen Lage, nicht per
  Breite: so stehen die Maschen still, statt mitzuwandern.
- Die Maschen sind zwei gekreuzte `repeating-linear-gradient` in
  `currentColor` (= `T.t1`); die Deckkraft sitzt auf der Lage.
- Davor standen dort ein Tacho-Bogen aus acht Balken und F1-Entwuerfe
  (Speed, Drehzahl, Startampel); gewaehlt wurde das Netz aus einer
  Runde Tennis-Mocks.

- **Das Video ist heruntergerechnet**: 720p, H.264, ohne Ton,
  `+faststart` — 0,7 MB statt 15,7 MB im Original. Wer ein neues
  liefert, rechnet es genauso um (`ffmpeg -an -vf scale=720:-2
  -c:v libx264 -crf 24 -movflags +faststart`) und legt ein Standbild
  daneben (`splash-intro-poster.jpg`).
- **Der Service Worker laesst Range-Anfragen durch** (`sw.js`, ab
  `ritmo-v6`). Safari fragt Videos mit `bytes=0-1` an und will 206;
  ein 200 mit der ganzen Datei aus dem Cache, und das Video spielt auf
  dem iPhone gar nicht.
- **Laeuft das Video nach 1,5 s nicht** (Stromsparmodus auf iOS,
  fehlender Codec, kein Netz), endet der Splash 0,9 s spaeter — statt
  acht Sekunden ein Standbild zu zeigen. Die harte Obergrenze ist
  `SPL_MS` + 1,6 s.
- **„Skip Intro" bleibt** und merkt sich die Wahl (`ritmo_skip_intro`,
  beim Logout geloescht). Dann steht statt des Videos das Foto der
  Startseite da, das Video wird gar nicht erst geladen, und der Balken
  laeuft in `SPL_MS_SKIP` (0,7 s) durch.
- Playwrights Chromium kann kein H.264 (`MediaError` 4). Wer den
  Splash dort testet, leitet die Datei per `route` auf eine WebM-Kopie
  um — sonst sieht man nur den Rueckweg.
- html/body/`theme-color` stehen waehrend des Splash auf Schwarz, damit
  iOS die Safe-Areas nicht in der Theme-Farbe toent; der Theme-Sync
  der App pausiert solange (`scr==='splash'`).

### Der Turnier-Start-Vorhang und sein Orb (`TennisOrb`)

Zwischen „Start" und der ersten Runde liegt ein kurzer Vorhang
(`TournamentStartSplash`): ein Ball dreht sich, holt aus und schiesst
auf den Betrachter zu. Er steht auf dem Foto der Startseite (`dim .5`)
mit dem Schriftzug oben und unter dem Ball nur „Aufschlag" — kein
Turniername, kein Satz, kein Ladebalken: fuer gut eine Sekunde war
das zu viel. Der Screenwechsel passiert dabei **sofort** —
der Vorhang deckt ihn nur zu, statt die App künstlich langsamer zu
machen.

Der Ball ist seit dem Orb kein Aufkleber mehr, der sich im Kreis
dreht, sondern eine echte Kugel aus Punkten:

- Die Punkte sitzen per **Fibonacci-Gitter** auf der Kugel, werden je
  Bild gedreht, perspektivisch projiziert und von hinten nach vorn
  gezeichnet. Rund wird der Ball dadurch von selbst: vorn gross und
  hell, hinten klein und matt. Ein CSS-Spin um die Z-Achse kann das
  nicht, weil er nichts über die dritte Achse weiss.
- Die Naht ist die **echte Tennisball-Kurve**
  (`x = a·cos t + b·cos 3t`, `y = a·sin t − b·sin 3t`, `z = c·sin 2t`).
  Sie liegt genau dann auf der Einheitskugel, wenn **a + b = 1** und
  **c = 2·√(ab)** — deshalb stehen dort 0,7 / 0,3 / 0,9165 und keine
  „schön gerundeten" Zahlen.
- Die Naht ist eine **eigene, dichte Punktreihe**, und das Feld lässt
  ihr Platz (Punkte näher als 0,085 fallen raus). Ohne beides franst
  die Linie aus, und aus der S-Kurve wird ein oranger Fleck.
- **Canvas, nicht SVG**: 1200 Punkte je Bild als DOM-Knoten zu bewegen
  kostet mehr, als der ganze Vorhang dauert.
- **Canvas kennt keine CSS-Variablen.** `T.o` ist `var(--o)` und
  landet als solcher String im `fillStyle` — also unsichtbar. Die
  Farben werden im Effekt einmal per `getComputedStyle` aufgelöst.
- Bei `prefers-reduced-motion` wird **ein** Bild gezeichnet und keine
  Schleife gestartet.

### `MatchBar` im laufenden Turnier — das Werkzeug-Fach

Die Leiste zeigt im Ruhezustand nur **Home**, den **Werkzeug-Schalter**
(`ToolsIcon`, vier Kacheln) und — wenn die Runde fertig ist —
**Nächste Runde**. Beenden, Live teilen, Ansagen und Bearbeiten liegen
im Fach: vier Knöpfe, die man pro Runde vielleicht einmal anfasst,
standen dauerhaft über dem Turnier, das man ständig ansieht.

- Ein `rightButtons`-Eintrag mit **`items`** ist ein Fach — und das Fach
  ist **keine zweite Leiste neben dem Schalter, sondern derselbe Knopf,
  der sich streckt**: eine Kapsel, die geschlossen exakt der 48er-Kreis
  des Schalters ist und offen bis über die vier Werkzeuge reicht. Der
  Schalter liegt mit drin, ganz rechts. Vorher lag die Kapsel *neben*
  dem Schalter und wuchs per `max-width` aus dem Nichts — das sah aus
  wie eine zweite Leiste, die eingeblendet wird, nicht wie eine Fläche,
  die sich verformt.
- Die Kapsel liegt **absolut** und ist rechts verankert, ein
  48-px-Platzhalter hält der Reihe den Platz frei. Grund ist Arithmetik:
  sechs runde Knöpfe passen bei 390 px nicht nebeneinander (vier
  Werkzeuge 230 px + Schalter + Weiter + Home = 376 von 342). Im Fluss
  müsste etwas schrumpfen; *über* der Leiste darf es einfach liegen.
- **Die Breite IST die Animation** (48 → `48 + gap + n*48 + (n-1)*gap + pad`,
  bei vier Werkzeugen 278). Aufgehen mit einem Hauch Überschwingen
  (`cubic-bezier(.22,1.08,.36,1)`, 440 ms), Zugehen kurz und ohne
  (280 ms): beim Schließen will niemand noch einmal nachfedern.
- **Kein Glas auf Glas.** Im Fach tragen die Knöpfe `btn.plain` — die
  Kapsel ist das Material, die Werkzeuge sind nur noch Glyphen darauf.
  `plain` muss dabei ausdrücklich `background:'transparent'` setzen,
  sonst malt der Browser seinen eigenen (weißen) Knopfgrund.
- Der Schalter-Glyph **dreht sich 45°**, solange offen ist: aus vier
  Kacheln wird eine Raute. Das ist der einzige Zustand, den der Knopf
  selbst noch trägt.
- Die Knöpfe im Fach blenden **gestaffelt** (35 ms je Position) und in
  beide Richtungen von innen nach außen: beim Ausfahren erscheint der
  am Schalter zuerst, beim Einfahren verschwindet der äußerste zuerst.
  Die Reihe bewegt sich dadurch wie eine Kette und nicht wie ein Block.
  Der Staffel-Style liegt auf `btn.fx`, das in `MatchBar` **ganz
  zuletzt** gemergt wird — es muss auch die `opacity` überschreiben
  dürfen, die `fab` für den Disabled-Zustand setzt. Die Knöpfe kommen
  dabei **unter dem Schalter hervor** (`translateX(14px) scale(.6)`)
  und verschwinden wieder darunter; die Kapsel schneidet sie ab
  (`overflow:hidden`).
- Solange das Fach offen ist, blendet **Home** aus (`homeHidden`): das
  Fach wächst über ihn hinweg, und ein halb verdeckter Knopf sieht
  kaputt aus.
- Das Fach fährt nach **4,5 s** von allein ein, und jeder Griff hinein
  schließt es — die Entscheidung ist getroffen. Timer und Zustand
  liegen in `TournamentPlay`, `MatchBar` bleibt ein reiner Renderer.
- Der **Live-Punkt wandert auf den Schalter**, solange das Fach zu ist.
  Dass gerade gespiegelt wird, darf nicht hinter einem Knopf
  verschwinden.
- **Live teilen stand davor oben** neben Timer, Ansicht und Historie.
  Diese Reihe steuert die *laufende Runde*; Teilen ist eine Aktion am
  Turnier. Der Timer bekommt dadurch die Breite zurück, die der
  vierte 58-px-Knopf gekostet hat.
- **Der breite „Nächste Runde"-Knopf steht am Ende der Liste** — wer
  oben steht, sieht ihn nicht und weiß nicht, dass die Runde fertig
  ist. Er wandert deshalb als Pfeil in die Leiste, solange er selbst
  nicht im Bild ist, und verschwindet dort wieder, sobald man unten
  ankommt. Es ist derselbe Knopf, nicht ein zweiter Weg.
- Gemessen wird per `IntersectionObserver` **am Knopf selbst**, mit
  dem Scroll-Container als `root` und `threshold: 0.9`. Nicht über
  eine Scroll-Position: die Frage ist „sieht man ihn?", und nur die
  beantwortet das ohne geratenen Schwellenwert. Die 0.9 verhindert das
  Flackern, wenn vom breiten Knopf nur ein Streifen am unteren Rand
  hängt.
- `btn.hidden` in `MatchBar` blendet einen Knopf weg, statt ihn aus
  dem Array zu nehmen: Breite 0 plus `marginLeft:-10` gegen das
  `gap` der Reihe. Ein Knopf, der einfach verschwindet, lässt die
  Reihe springen und vom rechten Rand abrücken. Gilt nur für Knöpfe,
  die nicht die ersten der Gruppe sind — davor gibt es keine Lücke zu
  schlucken.
- Fünf Knöpfe plus Home sind bei 390 px die Obergrenze: 48 px je
  Knopf, 10 px Lücke, 24 px Rand — 328 von 342 px. Ein sechster passt
  nicht.

### Der Padel-Schläger (`PadelRacketIcon`)

Ein Schläger für die ganze App: Live-Tab, die Eyebrow über den
Matches, das Schläger-Kapitel der Bibel. Vorher waren es drei — ein
Kreis mit drei Punkten und einem Strich im Tab, eine **Ellipse mit
Saitenkreuz** (`RacketMini`, also ein Tennisschläger) in den Listen,
dazu zwei PNGs.

- **Die Kontur ist gerechnet, nicht gemalt.** Der Kopf ist ein Kreis
  (r 8 um 9/9); die beiden Streben sind die Parallelkurven *einer*
  Bézier-Mittellinie im Abstand 1,7, und aus denselben Kurven entsteht
  das Herz — der Durchbruch zwischen Kopf und Griff. Deshalb ist die
  Strebe oben so dick wie unten und das Herz sitzt zwangsläufig mittig.
  Die 40-Punkt-Polylinien der Werkbank sind anschliessend je Kante auf
  **eine** Kubische gefittet (max. Abweichung 0,025 von 28, also
  unsichtbar); im Repo stehen nur die zwei fertigen Pfade.
- **Das Herz ist unten spitz, nicht oben.** Ein Dreieck mit der Spitze
  nach oben liest sich als Bleistift, und eine nach unten
  durchhängende Oberkante als Mund mit Zunge. Beides ist passiert.
- **Hochkant, 18:28.** `size` ist immer die HÖHE. Mit quadratischer
  Box wird der Griff zum Stummel und der ganze Glyph zur Glühbirne —
  das war der erste Entwurf, zweimal.
- **Drei Lochbilder statt eines**: 3/4/3 ab 30 px, 2/3/2 ab 20 px,
  darunter fünf im Würfelbild. Sieben Löcher bei 15 px sind ein
  Grauschleier.
- Gefüllt (`active`) werden die Löcher per `evenodd` **ausgestanzt**,
  nicht in `--bg` übermalt: `--bg` ist im Glass-Theme ein Verlauf,
  übermalte Löcher wären Flecken. Gleiche Falle wie beim Netz in
  `MatchSlotGrid`.
- `RacketMini` ist nur noch der alte Name auf dieselbe Zeichnung, damit
  die sechs Aufrufer bleiben können.

Wer die Form ändert, rechnet sie neu und prüft sie **im Satz**: bei
22 px in der Tab-Bar und bei 150 px nebeneinander.

### Die Linien-Palette (`LineIcon`, „Haarlinie")

Die Glyphen der App sind **ein Satz** in [src/icons.jsx](src/icons.jsx)
(`LN` + `LineIcon({name,size,color,sw})`): 24er-Raster, 1,25er
Strich, runde Enden, nichts gefuellt — so fein wie die Antiqua
daneben. Masse kommt vom Glaskreis, nicht vom Glyph.

- Die alten Komponenten (`HomeIcon`, `TrophyIcon`, `EditIcon`,
  `TrashIcon`, `ToolsIcon`, `SpeakerIcon`, `BellIcon`, `MenuIcon`,
  `PersonGlyph`, `BookIcon`, `SearchIcon`, `StopwatchIcon`,
  `PeopleIcon`, in App.jsx die Tab-Glyphen, `ShareIcon`,
  `HistoryIcon`, `ScanGlyph`, die Home-Glyphen fuer Match, Kalender,
  Route und der Live-teilen-Sender) **behalten ihre Namen** und
  zeichnen nur noch mit `LineIcon` — die Aufrufer bleiben, wie sie
  sind. Ein neuer Glyph kommt als Eintrag in `LN`, nicht als eigenes SVG.
- **Unter ~19 px waechst der Strich mit** (`24/size`), sonst faellt
  1,25 unter einen Geraetepixel und wird grau.
- **Aktiv** heisst in der Tab-Leiste: derselbe Glyph mit 1,75er Strich
  auf der hellen Pille — nicht gefuellt. Gefuellte Glyphen stehen nur
  noch in Knoepfen, deren Flaeche selbst die Farbe ist (Play/Pause im
  orangen Kreis).
- Der Schlaeger (`PadelRacketIcon`) und die Modus-Glyphen bleiben
  eigene Zeichnungen; sie sind Bildsprache, keine Werkzeugsymbole.
- Turnier auf Home ist nur noch der Pokal — Schlaeger plus Pokal
  schief uebereinander war das einzige zusammengesetzte Zeichen.

### `TournamentModeIcon` — die sieben Modus-Glyphen

Steht in [src/icons.jsx](src/icons.jsx) und rechts auf den Format-Karten
im Schritt 1 des Assistenten — dort, wo vorher ein Haken stand. Der
Haken sagte nur, was die orange Kontur schon sagt; die Auswahl trägt
jetzt `aria-pressed`, und der Platz trägt die Information, um die es
geht.

Die Bildsprache ist eine Grammatik, kein Sammelsurium:

`SCHLÄGER (oder PAAR)  +  genau EIN Zeichen darüber  =  MODUS`

- Der Schläger steht **einmal** im Satz (`TM_HEAD` + `TM_GRIP`) und
  wird nur verschoben, skaliert und gedreht. `TmRacket` rechnet die
  Strichstärke gegen die Skalierung (`TM_SW/k`) — sonst würden die
  Paare dünner als die Solisten.
- Der Kopf ist ein **Tropfen, kein Kreis**: ein hohler Kreis mit Stiel
  liest sich bei 28 px als Ball oder Lupe.
- **Nichts umschließt etwas anderes.** Ein Ring um zwei Köpfe wurde
  zuverlässig als Eule gelesen, ein Strahlenkranz direkt am Kopf machte
  aus der Sonne eine Glühbirne. Der Abstand zwischen Grundwort und
  Zeichen ist das, was beide lesbar hält.
- Team-Americano und Team-Mexicano tragen dasselbe Paar und
  unterscheiden sich **nur** im Zeichen darüber (Kreispfeil bzw. ↑↓).
- Farbe: `active` → `T.o`, sonst `T.t3`. Keine weiteren Farben, keine
  Verläufe, keine Rasterbilder.

Wer einen Glyph ändert, prüft ihn im Satz — nicht einzeln. Die
Fallstricke stehen oben, weil jeder davon einmal passiert ist.

### `CourtMap` — die Anlage als Skizze

Ein Court war lange nur eine Zeile in einer Liste; auf der Anlage ist
er ein Ort. Jedes Turnier traegt deshalb eine Anordnung — pro Court ein
Rasterfeld und eine Ausrichtung (`tourney.courtLayout`, Logik in
[src/courtLayout.js](src/courtLayout.js)).

Dieselbe Karte steht an drei Stellen und tut dort zwei Dinge:

- **Setup** (Assistent, Schritt "Courts", und die Court-Karte im freien
  Formular): `editable` — erst den Platz antippen, dann das Feld.
  **Kein Drag**: auf 390 px trifft ein Finger das Raster nicht
  zuverlaessig, und ein Zug, der danebengeht, sieht aus wie ein
  kaputter Knopf. Ein belegtes Zielfeld *tauscht* die beiden Plaetze,
  statt den Zug zu verweigern.
- **Laufendes Turnier** (ab 2 Courts): **ein Knopf in der Mitte der
  Knopfleiste** (`MatchBar` `center` — Pille mit Karten-Glyph und
  „Platzkarte“, zwischen Home und Werkzeugen) legt die Platzkarte
  **ueber den ganzen Turnier-Screen** (`mapOpen`, Overlay mit Foto,
  `zIndex 4`, die Leiste bleibt darueber). Darin: Ressort, „Die
  Anlage.“, grosse Plaetze (`glyphH 64`) mit Zustand („läuft“ /
  „fertig“), die Pause-Leiste und eine Zaehlung (laufen / fertig /
  Pause); oben Stift (Anordnung anpassen) und ✕. Ein Tipp auf einen
  Platz schliesst die Karte und rollt die Court-Reihe dorthin
  (`goCourt`); hervorgehoben ist der Court im Bild (`carIdx`). Der
  Knopf wird weiss, solange die Karte offen ist, Home blendet dann
  aus. Ist rechts der „Nächste Runde“-Pfeil da, schrumpft die Pille
  auf den Glyph (`compact`) — sonst stossen sie bei 390 px an.
  Vorher stand die Karte als eingefahrene Glaskarte ueber den Courts.

**Auf einen Blick**: Kopf (Titel 28 statt 38, `titleFs`), Timer-Reihe,
EINE Court-Karte mit Raster, beiden Reglern und Bestaetigen, darunter
die Punkte — alles ueber der Knopfleiste bei 390 × 844. Dafuer traegt
das Raster der Court-Karte keine `Team A`/`Team B`-Zeile
(`heads={false}` — die Regler darunter sind beschriftet) und knappere
Plaetze (`avatar 38`, `slotPad 8px`).

**Die Pausierenden sind ein Knopf unten**, neben der Platzkarte
(`MatchBar` `center` nimmt ein Array): runder Glasknopf mit blauem
Pause-Glyph und blauer Zahl (`badge`, wie viele aussetzen); ohne
Pause in der Runde fehlt er. Ein Tipp oeffnet einen **Dialog** in der
Mitte (`pauseOpen`): `PAUSE` + „Runde n“, „Setzen aus.“ in der
Antiqua, je Spieler Kugel und Name, darunter in Blau, was die Pause
einbringt (nach `pauseMode`), „Alles klar“ schliesst, ebenso ein Tipp
daneben. Vorher stand eine Pause-Leiste unter den Courts; die
Platzkarte im Vollbild zeigt sie weiterhin (`pauseStrip`). Kommt der
Weiter-Pfeil dazu, wird die Platzkarte-Pille zum Kreis — Pille,
Pause-Knopf, Werkzeuge und Pfeil passen bei 390 px sonst nicht.

**Die Court-Karten stehen nebeneinander** und werden von links nach
rechts gewischt (Scroll-Snap, `carRef`): jede Karte `100% − 22px`
breit, 14 px Rand (`margin: 0 -22px`, `padding: 0 14px`,
`scrollPaddingLeft 14`), die naechste schaut herein; darunter Punkte
je Court (aktiv orange und breit, bestaetigt hell, offen gedimmt;
antippbar). Untereinander war bei fuenf Courts ein langer Weg bis zum
letzten. Beim Rundenwechsel springt die Reihe auf Court 1 und die
Platzkarte geht zu.

- `normLayout` laeuft **bei jeder Benutzung**, nie nur beim Speichern:
  so ueberleben Turniere von vor dieser Funktion, geaenderte
  Court-Zahlen und halb kaputte Datensaetze ohne Sonderfall.
- Die Glyph-Box traegt das Seitenverhaeltnis des Platzes (20 x 10 m) per
  `aspectRatio`, **nicht** `preserveAspectRatio="none"` — sonst skalieren
  waagerechte und senkrechte Linien unterschiedlich und das Netz sieht
  nach Fehler aus statt nach Grundriss.

### `PlayerScanSheet` — das Fenster zum Screenshot-Scan

Drei Zustaende, ein Kopf: Ressort ("AUS SCREENSHOT"), Zeile, orange
Haarlinie — dieselbe Anmutung wie die Screen-Koepfe. Der Titel sagt,
wo man steht ("Wird gelesen", "12 Namen gefunden"), statt zu
wiederholen, was der Knopf davor schon gesagt hat.

- **Lesen**: Schritt, Bildzaehler, Balken. Der Datenschutz-Satz steht
  genau hier — das ist der Moment, in dem jemand wartet und liest.
- **Liste**: Zaehler plus Sammelschalter (bei zwoelf Namen will niemand
  zwoelf Haken einzeln wegklicken), dann eine Zeile je Name im Bild der
  spaeteren Spielerliste: Haken-Kreis, Name auf einer Linie. Man sieht,
  was man bekommt.
- **Fehler**: der einzige Weg, auf dem die Auswahlkarte noch erscheint.

Zwei Dinge, die beim Umbau aufgeflogen sind:

- Das Sheet haengt per `createPortal` am **Body**. Der Wizard-Schritt
  bildet einen eigenen Stapelkontext; darin bekam das
  `position:fixed`-Overlay weder die volle Hoehe noch lag es ueber Kopf-
  und Fusszeile des Assistenten — das Sheet stand oben abgeschnitten und
  unten unter dem Weiter-Knopf.
- Der Grund ist **zweilagig** (`linear-gradient(--card,--card), --bg`).
  `--card` allein ist halbtransparent: sobald das Sheet ueber dem
  Assistenten lag, schien dessen oranger Weiter-Knopf hindurch. Gleiche
  Falle wie beim Netz in `MatchSlotGrid` und beim Rand des
  `MinuteRuler`. Die klebende Fusszeile traegt denselben Grund.

### Tastatur: das Feld rollt mit

Wer unten in einem langen Formular in ein Feld tippt, bekommt vom
Browser einen Sprung: die Tastatur fährt hoch, das Feld liegt
dahinter, und die Seite springt hart nach oben. Ein App-weiter Effekt
in `App()` rollt es stattdessen weich in den sichtbaren Bereich, in
derselben Zeit, in der die Tastatur aufgeht.

- Gerechnet wird gegen das **`visualViewport`**, nicht gegen
  `window.innerHeight`. Auf iOS schrumpft das Layout-Viewport beim
  Öffnen der Tastatur gar nicht — nur `visualViewport` weiß, wo der
  sichtbare Bereich aufhört. Aus demselben Grund reicht
  `scrollIntoView({block:'center'})` nicht: es zentriert im
  *Layout*-Viewport und lässt das Feld trotzdem hinter der Tastatur.
- Gerollt wird der **nächste scrollende Vorfahre**, nicht das Fenster:
  die Screens sind `100%` hoch, gescrollt wird immer eine Box darin
  (auch in den Sheets).
- Bewegt wird **nur, was nötig ist** (Band von 26 px an beiden
  Rändern). Ein Feld, das schon bequem im Bild steht, bleibt stehen —
  sonst wandert bei jedem Feldwechsel das halbe Formular.
- Ausgelöst von `focusin` **und** `visualViewport.resize`: beim Fokus
  weiß noch niemand, wie hoch die Tastatur wird. Der Fokus-Anlauf ist
  der Fallback für Browser ohne `visualViewport`.
- **Kein globales `scroll-behavior: smooth`.** Das würde auch
  den `MinuteRuler` treffen, der seine Startposition per
  `scrollTop` setzen — die würden beim Aufbau sichtbar dorthin fahren
  statt schon dort zu stehen.

### Bottom-Sheets (`useSheetDrag`)

Nach unten wischen schliesst ein Sheet. Ob eine Geste das darf,
entscheidet sich **beim Aufsetzen des Fingers** und gilt bis zum
Loslassen: nur wenn der Inhalt ganz oben steht (`scrollTop <= 0`).
Vorher wurde der Drag mitten in der Geste neu angekert, sobald die
Liste oben ankam — wer in einer langen Liste (erkannte Namen aus dem
Screenshot) zurueck nach oben wischte, hat damit das Sheet zugezogen
statt gescrollt.

Dazu entscheidet die erste Bewegung ueber 6 px die Achse; eine
waagerechte Geste gibt den Drag ganz ab. Innerhalb einer erlaubten
Geste bleibt der Anker stehen, waehrend die Liste noch scrollt — so
geht es ab dem Listenanfang nahtlos ins Ziehen ueber.

### Schnellzugriff im Konfigurator

Unter dem Titel steht eine Leiste aus vier Kacheln — Spieler, Courts,
Zeit, Runde. Jede zeigt ihren aktuellen Wert (die Leiste sagt also
etwas, auch ohne dass man tippt) und oeffnet per Tipp ein `QuickSheet`
mit genau dieser Einstellung. Das Formular darunter ist lang; diese
vier fasst man staendig an.

Entscheidend: ein Schnellzugriff stellt **genau einen Wert** — die
Anzahl, die Uhrzeit, die Dauer. Spieler und Courts bekommen einen
`QuickStepper` (grosse Zahl, Minus, Plus), Zeit die `TimeDial`, Runde
den `MinuteRuler`. Namen, Court-Namen, Platzkarte und die
Rundenempfehlung bleiben im Formular: wer zwischendurch schnell einen
Spieler mehr braucht, will nicht die halbe Konfiguration im Sheet
haben.

Ein erster Entwurf zeigte im Sheet die komplette Karte aus dem
Formular. Technisch huebsch (eine Quelle), in der Hand aber ein
zweites Formular im ersten — und genau das soll der Schnellzugriff ja
abkuerzen.

- Das Sheet traegt **nur das Ressort**, keine Ueberschrift: bei einem
  einzigen Bedienelement sagt der Wert selbst, worum es geht.
- Ein deaktivierter Stepper-Knopf bleibt stehen, statt zu
  verschwinden — eine Reihe, die ihre Breite aendert, springt.
- **Der Zaehler traegt eine Skala** (`CountControl`, Spieler und
  Teams — im Schnellzugriff und im Schritt 2 des Assistenten): hinter
  Zahl und Minus/Plus laeuft ein Lineal links und rechts bis an die
  Bildschirmkante (`bleed` = Seitenrand des Containers, 18 bzw. 22),
  ein Strich je Wert, lang alle 4. Auf der Zeile ziehen schiebt die
  Skala (nach links = mehr, `CC_STEP` 12 px je Wert, Haptik je Wert,
  beim Loslassen schnappt sie ein); die Knoepfe bleiben fuer den
  einzelnen Schritt. Die Mitte blendet per Maske aus, Werte jenseits
  von min/max stehen gedimmt — die Skala endet nicht. Kein
  Schiebemodus mehr ab 5: eine Schiene mit Daumen zwischen den
  Knoepfen sah aus wie ein zweites Bedienelement, nicht wie eins.
  `role="slider"` mit Pfeiltasten; `touch-action: pan-y`. Courts haben
  kein `onSet` und damit keine Skala. Der Screenshot-Scan steht im
  Assistenten als Pille unter dem Zaehler, nicht mehr rechts daneben.
  Spieler 4–32, Teams 2–16 (ein groesserer Bestand verlaengert die
  Skala). `setPlayerCount`/`setTeamCount` schneiden wie das Minus am
  Ende ab.
- Im Online-Modus fehlen Spieler und Zeitfenster in der Leiste — dort
  gibt es beides im Formular auch nicht (Spieler joinen per PIN).
- Am Body und zweilagiger Grund wie beim `PlayerScanSheet`, aus
  denselben zwei Gruenden.

### Update-Newsletter („Was ist neu", `ritmo_whatsnew`)

Nach einem Update laeuft beim ersten Start **einmal** ein Newsletter:
ein Bild je Neuerung, ein Satz dazu, und im Bild sitzt eine orange
Marke auf der Stelle, um die es geht. Danach ist die Ausgabe abgehakt
und kommt nicht wieder.

**Eine neue Ausgabe veroeffentlichen** — drei Schritte:

1. Ausschnitte der **echten App** aufnehmen (keine Montagen) und als
   JPEG unter `public/assets/whatsnew/` ablegen. Ein Bild bleibt
   deutlich unter 100 kB; zusammen sollten sie 200 kB nicht reissen —
   sie liegen im Startbundle-Pfad und jeder laedt sie genau einmal.
2. Einen Eintrag in `RELEASES` (src/whatsNew.js) anhaengen: neue `id`,
   `kicker`, `title` und die `slides`. Jede Folie traegt `img`,
   `ratio` (das Seitenverhaeltnis DES AUSSCHNITTS, z. B. `'366 / 248'`),
   `title`, `text` und optional `spots`.
3. Fertig — die neue `id` steht in keinem Merker, also geht sie beim
   naechsten Start auf.

Was dabei leicht schiefgeht:

- **`ratio` muss zum Bild passen.** Die Marken sind Prozentangaben
  auf dem Bild; stimmt das Verhaeltnis nicht, sitzen sie daneben.
  Deshalb bringt jede Folie ihr eigenes mit, statt dass alle in ein
  3:4-Korsett gezwungen werden.
- **Die Marke sitzt auf der Sache, nicht auf ihrer Beschriftung.**
  Ein Schildchen, das genau das Wort zudeckt, um das es geht, ist
  schlimmer als gar keins. Hoechstens zwei Marken pro Bild.
- **Der Text ist fuer Nutzer, nicht fuer Entwickler.** „Leg deine
  festen Formate als Karte an" — nicht „neue Persistenzschicht fuer
  Schnellstarts". Keine Versionsnummern, keine Dateinamen, keine
  Schalter, die im Bild nicht vorkommen.
- **Beim allerersten Start wird alles still abgehakt** (erkannt am
  fehlenden Profil): wer die App gerade installiert hat, kennt nichts
  Altes und braucht keine Neuigkeiten.
- Gezeigt wird **nur auf Home** — waehrend Splash, Login, Onboarding
  oder einem laufenden Turnier hat niemand darauf gewartet.
- Abgehakt wird auch beim `×`: wer ihn drueckt, hat entschieden.

### Schnellstarts im Turnier-Bereich (`ritmo_quickstarts`)

Sie standen bis zur neuen Startseite im Spielen-Streifen auf Home und
liegen jetzt in `TournamentHub`, unter „Turnier starten / beitreten“:
wer einen Schnellstart will, will ein Turnier, und genau dorthin
fuehrt der Turnier-Knopf auf Home.

Die „Sofort"-Karten sind **keine feste Liste
mehr**. Wer jeden Dienstag dieselbe Runde spielt, legt sie einmal an —
Name, Format, Spieler, Courts, Rundendauer, Wertung — und tippt sie
danach nur noch an. Die vier mitgelieferten (`DEFAULT_QUICK_STARTS`)
sind die Startaufstellung, nicht das Gesetz: wer sie löscht, ist sie
los.

- Gespeichert wird **auch die leere Liste**. Den Schlüssel zu löschen
  würde beim nächsten Start die vier Standardkarten zurückholen —
  „ich will keine Schnellstarts" ist aber eine Entscheidung.
- `normQuickStarts` läuft beim Laden **und** bei jedem Schreiben
  (gleiche Regel wie `normLayout`): Formate, die es nicht mehr gibt,
  Spielerzahlen jenseits von 4–32 und mehr Courts als Viererfelder
  werden eingefangen, statt später im Konfigurator zu knallen.
- Die **Unterzeile wird gerechnet** (`quickStartSub`), nie getippt.
  Sonst steht auf der Karte „8 Spieler", während zehn drin sind. Auf
  der Karte ohne Rundendauer (`short`) — drei Angaben brechen dort in
  die dritte Zeile.
- Die Karte **startet**, der Stift oben rechts **ändert** — dieselbe
  Geste wie auf der Court-Karte. Ein Knopf im Knopf ist kein gültiges
  HTML, deshalb liegt der Stift als Geschwister daneben und die Karte
  darunter, beide in einem `position:relative`-Rahmen.
- Am Ende des Streifens steht die gestrichelte „+"-Karte (dieselbe
  Sprache wie die Papierkorb-Zeile in der Live-Liste). Ab `QS_MAX`
  (12) verschwindet sie.
- Der Schnellstart setzt jetzt auch den **Turniernamen** vor
  (`quickStartPreset` → `name`, im Konfigurator hinter `saved?.name`):
  ein wiederkehrendes Format heisst jeden Dienstag gleich.
- Gruppen (Mixicano) hängen am **Format**, nicht an einem zweiten
  Schalter im Datensatz — ein `groups:true`, das nicht zum Format
  passt, kann es damit nicht geben.
- Die Rückfrage vors Löschen liegt **im** Sheet-Overlay, dessen
  `onClick` schliesst. Sie braucht deshalb einen Wrapper, der den
  Klick abfängt, sonst macht „Behalten" beides zu.

### Turnier-Setup: Assistent zuerst

"Turnier starten" oeffnet den **Assistenten** (`TournamentWizard`) —
er liegt als Vollbild-Overlay ueber dem freien Konfigurator
(`TournamentSetup`), der dieselben States haelt. Schliessen bedeutet
deshalb nicht "abbrechen", sondern "frei weiterbauen": alles Getippte
steht im Formular darunter, und die Karte "Turnier-Assistent ›" fuehrt
zurueck.

Von allein geht er nur bei einem **frischen** Turnier auf
(`!isEdit && !seed`). Ein Entwurf, ein Schnellstart-Preset oder das
Bearbeiten eines laufenden Turniers bringt schon eine Konfiguration
mit — wer die oeffnet, will sie sehen und nicht in Schritt 1 von 7
landen.

Beide Wege zeigen dieselbe Spielerliste (Nummernkreis, Ressort, Name
auf einer Linie) und dieselben Bausteine (`MinuteRuler`, `CourtMap`,
Screenshot-Scan). Wer einen davon aendert, aendert beide.

**Keine Zwischensequenz mehr.** Bis zu diesem Stand lief vor dem
Assistenten `PadelIntro` („Ping Pong? Tennis? Pickleball? Meh." →
„Padel? Hell yeah.") — sie ist samt CSS raus. Dass beim automatischen
Aufgehen kein Formular durchblitzt, leistet allein `entrance=false`:
der Assistent steht im selben Frame deckend da, ohne Blende.

### Feste Teams als Karten (`TeamRoster`)

Bei den Formaten mit festen Paaren (`FORMATS[f].team`: Team-Americano,
Team-Mexicano, K.-o.) traegt man **Teams** ein, nicht eine lange
Spielerliste. Vorher ergaben sich die Paare aus der Listen-Reihenfolge
(1+2, 3+4, …), und wer ein Team aendern wollte, zaehlte in der Liste
und tippte Namen um.

- **Eine Karte je Team**: `TEAM` + Nummer, zwei Namen auf Linien.
  „+ Team“ legt ein Paar an, × oder Wischen nimmt das ganze Paar raus
  (ab mehr als zwei Teams). Der Zaehler oben, die Karte im Formular und
  der Schnellzugriff zaehlen Teams statt Spieler.
- **Tauschen**: erst eine Kugel antippen (orange Ring), dann die
  zweite — die beiden Spieler wechseln die Plaetze, auch zwischen
  Teams. Ein zweiter Tipp auf dieselbe Kugel hebt die Auswahl auf.
- **Der Datensatz bleibt die flache Liste in Paaren.** `fixedTeams`,
  die Auslosung, die Wertung und alte Turniere lesen dieselbe
  Reihenfolge; `addTeam`/`removeTeam`/`swapPlayers` in
  `TournamentSetup` arbeiten nur auf ihr. Nichts in tournament.js
  wurde angefasst.
- **Ungerade Zahl** (nach dem Wechsel von einem Einzelformat): die
  letzte Karte zeigt „+ Partner“ statt eines zweiten Namens, „+ Team“
  ist solange weg — sonst rutschten die Paare um eine Stelle.
- Beide Wege nutzen denselben Baustein: der Assistent (Schritt 2, mit
  Fly-in/-out ueber `cls`) und das Formular (mit dem Spielstil-Knopf
  ueber `extra`). Screenshot-Scan und „Zuletzt dabei“ fuellen die
  Teams der Reihe nach.
- **Teamname und Teamfoto** (Variante „Avatar“): links auf der Karte
  ein runder Fotoknopf (`TeamPhotoPick`, Dateidialog am `<label>`,
  `processImageUpload` auf `TEAM_PHOTO_MAX` = 320 px, × entfernt),
  daneben der Name in der Antiqua (`TEAM_NAME_MAX` = 22). Beides
  freiwillig: ohne Name heisst das Team „Anna & Ben“, ohne Foto steht
  eine Kugel mit den Initialen (`TeamBadge`).
- **Gespeichert in `tourney.teams[k]` = `{name,photo}`, je
  Paar-Position** — nicht am Spieler. Tauscht man Spieler zwischen
  Teams, bleibt der Name beim Team. `addTeam`/`removeTeam`/
  `dropLastTeam` halten das Array mit; `teamsOut()` schreibt beim
  Start, im Entwurf und beim Bearbeiten genau einen Eintrag je Team
  (Foto durch `teamPhotoSrc`, nur JPEG-DataURLs).
- **Im Turnier** liest alles ueber `teamInfo(tourney,playerId)`:
  die Court-Karte (`MatchSlotGrid` mit `teams` — eine Reihe je Seite
  mit Foto, Name und den Spielern klein darunter; lange Namen brechen
  auf bis zu drei Zeilen statt „Die Wa…“), die Tabelle und der
  Endstand (eine Zeile je Team, `teamRows`; der Sieger ist das Team).
  Eine Punktekorrektur gilt dort fuer beide Partner.
- **Live-Sitzungen bekommen die Namen, nicht die Fotos**
  (`pubTourney`): der Stand geht im Sekundentakt raus, ein Foto sind
  20–30 kB. Bildschirm-Anzeige, Teilnehmeransicht und PDF zeigen
  weiterhin die Spielernamen.

### `MinuteRuler` — die Rundendauer

Eine waagerechte Skala mit Schnappraster, darunter Zeiger und Dauer als
`mm:ss`. Sie steht an **beiden** Wegen zur selben Einstellung: im freien
Konfigurator (`TournamentSetup`) und im Schritt "Runden & Regeln" des
Assistenten (`TournamentWizard`). Der Assistent hatte dort lange ein
−/+‑Paar; zwei Wege zur selben Einstellung sollen nicht zwei
Bedienungen sein.

- Die Masse (`RL_*`) stammen aus einer Vorlage und sind gemessen, nicht
  geschätzt — wer sie ändert, misst nach.
- Der Wert läuft **während** des Wischens nur nach innen (`live`), nach
  aussen erst 110 ms nach dem letzten Scroll-Event. Sonst rendert der
  ganze Setup-Screen bei jedem Scroll-Tick neu.
- Der Zeiger folgt dem Wert auch von aussen (Empfehlung, geladener
  Entwurf), aber nicht, während der Nutzer selbst wischt (letzte
  500 ms) — sonst kämpfen Snap und Korrektur gegeneinander.
- Die Ränder blenden per CSS-Maske aus, **nicht** per Farbverlauf in
  `--card`: die Karte ist im Glass-Theme halbtransparent, ein Verlauf
  daraus legt einen hellen Schleier über den Rand. Dieselbe Falle wie
  beim Netz in `MatchSlotGrid`.
- `RL_TIME_FS` setzt auch die Ablesezeile der `TimeDial` im Zeit-Schritt
  des Assistenten. Zwei Zeitangaben im selben Assistenten sollen nicht
  aus zwei Uhren stammen — wer die Größe ändert, ändert beide.

### Endstand: die Titelseite (`TournamentLeaderboard`)

Der Endstand ist eine **Titelseite**: kein Kopf mit „Endstand", die
Schlagzeile IST der Siegername — `SIEGER` als Ressort, darunter der
Name mit Punkt in der kursiven Antiqua, so gross, wie er in die Zeile
passt (`nameFs`: 88 px bis 6 Zeichen, dann 68 / 52 / 42).

- Darunter **ein Spruch** (`winLine` in tournament.js, Liste
  `WIN_LINES`, `{n}` = Siegername) — „Wer nicht gewinnt, verliert.",
  „Die Maschine hat gewonnen. Bitte Padelöl nachfüllen." … Gewaehlt
  aus der Turnier-id, nicht bei jedem Rendern neu: dasselbe Turnier
  traegt in App und PDF immer denselben Spruch. Vorher stand dort
  eine Rechnung („mit 10 Punkten Vorsprung vor …").
- **Auch nach dem Abschluss editierbar**: die Wertung in „Ganze
  Tabelle" ist wie im laufenden Turnier ein Knopf zum Anpassen
  (`PointsEditModal`, gespeichert als Korrektur ueber `withPoints` —
  dieselbe Funktion wie im laufenden Turnier). „Turnier bearbeiten"
  oeffnet es wieder (`finished:false`) und fuehrt in die letzte Runde;
  dort sind Ergebnisse, Aufstellung und Einstellungen wie gewohnt
  editierbar, „Beenden" schliesst es erneut ab.
- **Drei Zahlen** in Glaskacheln: Punkte, Siege, Matches; die Zahl der
  gewaehlten Wertung steht orange. Duenne Ziffern (Space Grotesk 300) wie die
  laufende Timer-Kapsel.
- **Die Tabelle klappt auf** („Ganze Tabelle", mit den Kugeln 2–4 als
  Vorschau), statt den Sieger nach oben zu schieben; daneben
  „Rundenverlauf" (Sheet). Danach „Teilen" (PDF) und „Neues Turnier".
- Die **Partikel-Szene** ueber dem Namen (Pokal → Ball → Konfetti,
  `WinnerParticles` samt `pc*`-Helfern) ist mit der Titelseite raus —
  wer sie zurueckwill, findet sie in der Git-Historie.

Das **Konfetti** (`ConfettiBurst`) fliegt aus der Mitte statt von oben
zu fallen: Schwerkraft, Luftwiderstand, Drall — und jedes Stück kippt
um seine eigene Achse (`scaleX` über einen Kosinus). Genau dieses
Kippen ist der Unterschied zwischen „Rechtecke fallen" und Konfetti.

- Es hängt per Portal **am Body**, nicht in der Sieger-Karte: die hat
  `overflow:hidden` für ihre runden Ecken, und Konfetti, das an einer
  Kante endet, ist keins.
- Die Stücke starten **versetzt** (bis 520 ms). Alles auf einmal ist
  ein Knall, der vorbei ist, bevor man hinsieht.
- Es läuft **einmal** und hält dann an — eine Endlosschleife am
  Endstand wäre Kirmes. Bei `prefers-reduced-motion` startet es gar
  nicht.

### `LbRow` — die Turniertabelle

Eine Zeile, vier Aufrufer: die Tabelle im laufenden Turnier (Tab
"Tabelle"), der Endstand („Ganze Tabelle“), die Live-Teilnehmeransicht
und der Bestaetigungsschritt vor dem Beenden (`EndReviewSheet`).
**Ruhig, grosse Zahlen** — keine Spalten, keine Farbkante, kein Kopf:

`Platz | Name + „4 S · 0 N · 1 P“ | Wertung`

- Der **Platz** ist eine duenne Ziffer (Space Grotesk 300, 24 px), 1–3 in den
  Medaillenfarben (`LB_MEDAL`, dieselben wie `MedalIcon`), sonst
  gedimmt.
- **Keine Kugel mit Spielernummer** mehr zwischen Platz und Name — in
  der Tabelle las sich die Nummer als zweiter Platz. `highlight`
  (eigene Zeile in der Teilnehmeransicht) gibt der Zeile den
  `oSoft`-Grund.
- **Siege, Niederlagen, Pausen** stehen als Unterzeile unter dem
  Namen. Die SP/S/N/P-Spalten mit Haarlinien sind raus — senkrecht
  verglichen hat sie niemand, gelesen wird von der Wertung her.
- Die **Wertung** kommt als `children`, normalerweise `LbScore`: Zahl
  in Space Grotesk 300 / 28 px, der Fuehrende orange, darunter die Einheit und
  ggf. der `PauseBonusChip`. Im laufenden Turnier ist sie ein Knopf
  (Punkte anpassen) mit kleinem Stift vor der Einheit; angepasste
  Werte zeigen „angepasst“ statt der Einheit. Der Knopf greift per
  negativem Rand bis an die Zeilenkante — der Stift allein war ein
  12-px-Ziel.
- `LbHead`/`LbStats` gibt es nur noch fuer die Ligatabelle auf Home
  (`rules={false}`).
- Der **Endstand** rollt als *eine* Seite: die Tabellenkarte waechst
  auf ihre volle Hoehe, gescrollt wird der Screen.

### Theming

Themes are defined as CSS variable sets in the `CSS` template literal in [`src/theme.js`](src/theme.js). Only `glass` (RITMO Liquid Glass) is selectable — the sets for `dark`, `light`, `padel`, `wimbledon` and `funky` are still in the file but no longer offered in Settings → Anpassung, and stored legacy values fall back to `glass`. The `T` object is the JS mirror — components use `T.bg`, `T.card`, etc., which all resolve to `var(--bg)`. The active theme is set via `document.documentElement.setAttribute('data-theme', theme)` plus a sync of the `--bg` value to `<body>` background and the `theme-color` meta tag (so iOS/Android system chrome matches).

When adding a styled element: use the `T.*` tokens. Never hardcode hex colors in components — the theme switch will break.

**Vier Rollen, vier Farben** — jede Farbe hat eine Aufgabe, und ein
Knopfstapel soll sich daran ablesen lassen:

| Token | Rolle | Beispiel |
|---|---|---|
| `T.o` | die Marke, „weiter" | `Weiter →` |
| `T.r` | Abbruch / Endgültiges | `Turnier jetzt beenden` |
| `T.blue` | nachsehen, Nebenhandlung | `Review` im Beenden-Sheet, `PauseBonusChip` |
| `T.yellow` | der Weg zurück | `Zurück`, `← Zurück zur Prüfung` |

Im Beenden-Sheet (`EndReviewSheet`) tragen die drei Wege aus Schritt 1
diese Farben als **Kreise nebeneinander** statt als drei Knopfzeilen
untereinander: `← Zurück` (gelb), `Review` (blau), `→ Weiter`
(orange), jeder mit weißer Beschriftung darunter. Drei volle Zeilen
für drei Wörter waren ein Drittel des Sheets, und drei gleich breite
Balken sagen nicht, welcher der Hauptweg ist. Das Wort steht *unter*
dem Kreis, nicht darin — im Kreis würde es die Farbe zerschneiden, und
ein farbiger Kreis allein ist ein Raten. Die Tinte im Kreis ist
`'#000'` bzw. `'#fff'`, nicht `T.bg`/`T.t1`: sie richtet sich nach der
Füllung, nicht nach dem Theme (gleiches Muster wie der orange
Weiter-Knopf, der seit jeher `'#000'` trägt).

**Beide Schritte liegen in derselben Rasterzelle** (`display:grid`,
beide auf `gridArea:'1 / 1'`, der inaktive auf `visibility:hidden`).
Die Zelle ist so hoch wie der höhere von beiden, und damit ist das
Sheet in beiden Schritten gleich hoch — der Knopfrand springt beim
„Weiter" nicht mehr um ~200 px nach unten. Keine feste Zahl: Schritt 2
misst je nach Feld und offenen Ergebnissen 580 bis 660 px, das Raster
misst selbst. Die Knopfreihe trägt `marginTop:'auto'`, damit sie in
beiden Schritten auf derselben Höhe sitzt.

**Schritt 2 trägt dieselbe Reihe** — `← Zurück` (gelb) und
`■ Turnier beenden` (rot) — und bewusst **dasselbe
Drei-Spalten-Raster** mit leerer dritter Spalte, obwohl dort nur zwei
Knöpfe stehen. So bleibt „Zurück" in beiden Schritten auf demselben
Pixel (x = 18 bei 390 px) statt zu wandern, wenn man hin und her geht.
Der Abstand ist zugleich der Schutz: zwischen den beiden Kreisen liegen
über 60 px, und „beenden" ist unwiderruflich.

`--yellow` / `--yellowSoft` stehen wie `--homeHeaderGrad` als
*abgeleitete* Tokens unter den Theme-Sätzen, nicht in jedem einzeln:
die Farbe gehört zu keiner Palette. Die hellen Sätze bekommen ein
dunkleres Amber — `#FFC93C` verschwindet auf Weiß. Vor dieser Rolle
trugen „zurück" und „nachsehen" beide die graue Standardkontur; in
einem Stapel aus drei Knöpfen sah der Ausweg aus wie die Nebensache
daneben.

### Tabs bleiben stehen (`KeepTab`)

Home, Profil, Live, Suche und Bibel werden nach dem ersten Besuch
**nicht mehr abgebaut**: `KeepTab` haelt sie gemountet und schaltet nur
`visibility`. Vorher wurde jeder Tab beim Verlassen weggeworfen — beim
Zurueckkommen neu gebaut, Bilder neu dekodiert, Einblenden von vorn,
Scrollposition weg. Das wirkte wie ein Neuladen bei jedem Tipp.

- **`visibility`, nicht `display:none`**: ein Element, das aus
  `display:none` zurueckkommt, startet seine CSS-Animationen neu
  (`.fu` & Co.) — genau das Refresh-Gefuehl.
- **Absolut im `#root`**, der dafuer `position:relative` traegt — nicht
  `fixed`: das Fenster ist in der iPhone-App zu kurz.
- Ein Tab wird erst beim ersten Besuch gebaut; beim Abmelden
  (`alive={loggedIn}`) fallen alle weg.
- Gehaltene Tabs blenden nur beim ersten Besuch ein (eigene
  `screenIn`-Regel auf `.keep-tab`), danach steht der Wechsel sofort —
  wie bei einer nativen Tab-Leiste.
- Ein gehaltener Tab rendert mit, wenn sich `App`-State aendert. Wer
  dort einen teuren Effekt oder Timer einbaut, denkt daran, dass er
  auch laeuft, solange der Tab unsichtbar ist.

### Tab-Leiste wie unter iOS 26 (`TabBar`)

Nachgebaut ist das **Verhalten** der iOS-26-Leiste, nicht ihr Material
oder ihre Symbole (eigene Glyphen, eigenes `GlassSurface`):

- **Kapsel + Suchkreis**: Home, Profil, Live, Bibel in einer Glaskapsel;
  die Suche steht als eigener Glaskreis rechts daneben, wie die
  Such-Rolle unter iOS. Eingeklappt bleibt der Suchkreis rechts stehen.
- **Auswahl** ist eine helle Kapsel *hinter* dem Tab (`.liquid-pill`,
  13 % Weiss, kein Glas, keine Kante). Der gewaehlte Tab traegt die
  Akzentfarbe — Symbol **und** Label (die Tab-Glyphen nehmen dafuer
  `color`, die Leiste reicht `currentColor` durch) —, die anderen
  Weiss. Alle Labels im selben Schnitt, nichts springt.
- **Fingerauflegen macht eine Linse**: die Kapsel waechst (`scale`
  1.16), wird heller, folgt dem Finger ueber die Tabs (Haptik-Tick je
  Tab) und schnappt beim Loslassen mit einer Feder (`cubic-bezier(.3,
  1.32,.42,1)`, 520 ms) auf den Tab darunter. Ein Tipp ist dieselbe
  Geste ohne Ziehen; `onClick` bleibt nur fuer die Tastatur.
- **Gleiten ueber den Screenwechsel**: jeder Tab-Screen hat seine
  eigene Leiste (`KeepTab`). Ein Tab-Wechsel geht ueber `navPillBus`:
  die Leiste des Ziels startet an der Lage der alten Kapsel (ohne
  Transition) und faehrt per Feder an ihren Platz; **alle anderen
  Leisten setzen ihre Kapsel still unter ihren eigenen Tab zurueck.**
  Ohne das stand sie beim naechsten Besuch dort, wo der Finger sie
  losgelassen hatte (Kapsel unter Home, Profil orange — im Video
  vom Telefon). Der Rueckweg liest den aktiven Tab per `activeRef`
  erst beim Ausfuehren: die Home-Leiste bekommt ihn als wechselnden
  Wert. Fuer frisch gebaute Leisten gilt `navPillPrev` beim Mount.
- **Liquid-Glass-Kante** (`.lg-rim`, `.lg-spec` in theme.js) ueber
  jeder Glasflaeche der Leiste, in allen Browsern: eine duenne
  Spiegelkante als `conic-gradient` (zwei helle Lichtpunkte, dazwischen
  ein Hauch Blau, Rosa, Gold, Mint wie Dispersion an einer Glaskante),
  per Maske nur auf dem Rand; dazu ein weicher Glanz oben und ein
  Reflex unten. Beim Ziehen setzt die Leiste `--lg-a`/`--lg-x` nach
  der Fingerposition, das Licht wandert mit. Die Linse (Finger liegt
  auf) traegt dieselbe Kante, kraeftiger.

### Tab-Leiste: einklappen wie iOS (`navStore`)

Die Leiste verhaelt sich wie die iOS-26-Tab-Leiste mit „minimize on
scroll": **kein Timer**. Sie klappt ein, wenn man im Inhalt nach unten
scrollt (mehr als 6 px am Stueck, ab 64 px Abstand vom Anfang), und auf
beim Zurueckscrollen, ganz oben (unter 24 px), beim Antippen des
Kreises und bei jedem Tab-Tipp.

- Vorher zog sie sich ausserhalb von Home nach 2,6 s von selbst
  zusammen. Seit die Tabs stehen bleiben (`KeepTab`), kamen Suche und
  Bibel dadurch schon eingeklappt zurueck — „sofort eingeklappt".
- **Ein Zustand fuer alle Leisten** (`navStore`, Modul-Ebene mit
  Abonnenten): jeder Tab-Screen hat seine eigene `TabBar`, und sie
  muessen beim Wechsel uebereinstimmen.
- Gehoert wird per `scroll`-Listener in der Capture-Phase am Dokument
  (scroll blubbert nicht), aber nur auf Scroller im **sichtbaren**
  `.keep-tab`.
- Eingeklappt steht ein Kreis (`NAV_MINI`, 52 pt) unten links mit dem
  Symbol des **aktiven** Tabs — vorher immer Home, man sah nicht mehr,
  wo man war. Ausgeklappt ist die Leiste `NAV_H` (62 pt) hoch; die
  Knopfleiste (`MatchBar`) steht auf derselben Mittellinie.
- Zusammenziehen 0,28 s ohne Anlauf, Aufgehen 0,46 s mit kaum
  sichtbarer Feder (`--ease-out-soft`), beides zur linken Kante hin.
  Aufgeklappt wird ohne Umweg: die Bar waechst direkt aus dem Kreis.

### Bewegung (theme.js)

Ein System, nicht dreissig Einzelfaelle. Die Kurven stehen als Tokens
in `:root`:

| Token | Wofuer |
|---|---|
| `--ease-out-quint` | alles, was hereinkommt (Screens, `.fu`, `.fi`) |
| `--ease-ios` | Bottom-Sheets und Wisch-Gesten (Einfahren, Zurueckschnappen) |
| `--ease-out-soft` | Feder mit kaum sichtbarem Ueberschwingen (Loslassen eines Knopfs, `.si`) |

- **Screenwechsel**: die Kinder jedes Screens (Kopf, Inhalt, Leisten)
  blenden ein und steigen 8 px auf, leicht gestaffelt; das Foto
  (`aria-hidden`) bleibt stehen. Die Regel steht unter `:where()`
  (Spezifitaet null) — eine eigene Animation gewinnt immer.
- **Nur `opacity` und die Einzel-Properties `translate`/`scale`**, nie
  `transform`, in Keyframes, die auf beliebige Elemente treffen: eine
  Animation ueberschreibt ein inline-`transform`, und viele Elemente
  positionieren sich damit (`translate(-50%,…)`, das Ziehen der Sheets).
  Endzustand `none`, nicht `translate(0)`: ein stehengebliebenes
  `translate`/`transform` macht das Element zum Bezugsrahmen fuer
  `position:fixed` darin.
- **`backwards` statt `both`**, wo das Element danach wieder seinen
  inline-Wert tragen muss (`.fi`, `.slide-up`, Screenwechsel).
- **Sheets** (`.slide-up`) fahren von ganz unten ein (0,56 s,
  `--ease-ios`). Vorher stand dort `var(--anim-base) ease` — zwei
  Zeitkurven im Shorthand machen die Deklaration ungueltig, die Sheets
  sprangen auf. Gleiches galt fuer `.slide-down`, `.slide-in-right`,
  `.press-pop`, `.nav-icon-active`, `.dot-pop`.
- **Druck auf Knoepfe**: hinein in 90 ms auf `scale(.965)`, zurueck mit
  der weichen Feder (420 ms). **Kein `filter`** dabei — auf einer
  Glasflaeche zwingt er die Unschaerfe dahinter neu zu rechnen. **Kein
  globales `will-change`** mehr: es legte fuer jeden Knopf eine eigene
  Grafik-Ebene an, hunderte auf langen Listen.
- Der Killswitch fuer `prefers-reduced-motion` bleibt unveraendert.

### Fonts

Three families plus the Times of the headlines, exposed as theme-independent
tokens (`--font-sans`, `--font-text`, `--font-display`, `--font-serif`) with
the JS mirrors `T.fontSans`, `T.fontText`, `T.fontDisplay`, `T.fontSerif`
plus the `.txt` / `.display` utility classes:

| Token | Family | Loading |
|---|---|---|
| `T.fontSans` = `T.fontText` | **Space Grotesk**, 300–700 | `@fontsource/space-grotesk`, imported in [src/main.jsx](src/main.jsx) |
| `T.fontDisplay` | Centauri | bundled from [src/fonts/](src/fonts/README.md) — **unicase** (lowercase renders as caps), German glyphs generated via [tools/extend-centauri.py](tools/extend-centauri.py) |
| `T.fontSerif` | Times New Roman | system font, never bundled |

- **Space Grotesk ist die einzige Textschrift.** Bis hierher teilten
  sich Inter (UI) und SF Pro (Vorspann, Kartentexte) die Arbeit; zwei
  Grotesken nebeneinander sahen aus wie ein Versehen. `--font-text`
  zeigt deshalb auf `--font-sans`, der Token bleibt nur, damit alte
  Aufrufer gelten.
- **Laufweite −4 %** (`--track: -0.04em`), und zwar **je Element aus
  seiner eigenen Groesse** (`:where(*)` in theme.js). Nur auf `body`
  gesetzt, wird `-0.04em` einmal zu −0,64 px und so vererbt — eine
  30-px-Zahl bekam dann −2 %. Die Regel hat Spezifitaet null: ein
  inline gesetztes `letterSpacing` gewinnt, und unter einem Element
  mit eigenem `letterSpacing` wird weitervererbt.
- **Die −4 % gelten nur fuer Space Grotesk.** Antiqua und Centauri
  holen sich ihre Laufweite per Attribut-Selektor zurueck
  (`[style*="--font-serif"]` → −0.011em, `[style*="--font-display"]`
  → 0) — `T.fontSerif` steht als `var(--font-serif)` im style-Attribut,
  daran haengt die Regel.
- **Gewicht 700 ist das Maximum.** Die vielen `fontWeight:800/900` im
  Code fallen auf 700 zurueck, ohne Fett-Attrappe.
- **Keine Kursive im Schnitt.** Kursive Standfirsts werden vom Browser
  schraeggestellt.
- Das **Turnier-PDF** bettet dieselbe Space Grotesk ein (eigene TTFs
  unter `src/fonts/pdf/`, weil jsPDF kein woff2 liest).

Bundled fonts are self-hosted via npm + Vite, never a CDN — the CSP in
`index.html` allows `font-src 'self' data:` only. Use the tokens instead of
hardcoding family names, same rule as for colors.

**Each family has one job** ("Sport meets Lifestyle" — the app should read
like a sports magazine, not like a settings dialog):

| Family | Used for | Never for |
|---|---|---|
| **Centauri** (`T.fontDisplay`) | Kickers/ressorts above a title, section labels, table column heads. Short words, generously letter-spaced (`letterSpacing` 1.6–3). | **Numbers** — the `0` is an empty rectangle and the `2` is barely distinguishable from a `Z`. Also anything longer than ~16 characters: at 15 px a line runs ~19 px per character, so it stops fitting 390 px screens. |
| **Times** (`T.fontSerif`) | **Headlines** — italic bold for screen titles (`ScreenHeader`) and section heads (`SectionRule`, via `HEAD_SERIF`), upright bold for card titles. | Body copy, labels, buttons, figures. |
| **Space Grotesk** (`T.fontSans`) | Everything else — body, sublines, buttons, inputs, all figures (with `fontVariantNumeric:'tabular-nums'`). | — |

**Libre Caslon (Regular, aufrecht) steht an genau einer Stelle: dem
Turniernamen auf der Live-Karte** (`T.fontCard`, gebuendelt aus
[src/fonts/caslon.css](src/fonts/caslon.css), OFL). Sie lief kurz
app-weit als Antiqua und ging wieder zurueck auf Times — sie ist eine
Auszeichnung fuer den Namen, keine Hausschrift. Erst stand sie dort
kursiv; **Turnier-Karten tragen keine Kursive** (Live-Karte, „Deine
Spiele" auf Home, Schnellstarts im Turnier-Bereich — auch deren
Unterzeilen sind aufrecht). Ein Schnitt, gemeldet fuer 100–900: ein
`fontWeight:700` wuerde sonst eine Fett-Attrappe erzeugen.

**Turniere in der Live-Liste** (`LiveTourneyCard`, Variante „Buehne"):

- **Laufend** ist eine grosse Karte: Format als Ressort (kein
  „läuft“-Punkt mehr — dass es laeuft, sagt schon der Abschnitt
  „Laufend & anstehend“ und der Weiter-Knopf), der Name gross in Caslon, darunter „Runde n" mit einem
  Segment **je Court der laufenden Runde** (orange = Ergebnis
  bestaetigt) — eine Rundenzahl gesamt gibt es nicht, die Courts
  schon. Unten die Spieler als `OrbStack` (vier Kugeln + „+n"), die
  Court-Zahl und „Weiter ›". Die Karte ist der Knopf; „Weiter" ist
  nur die Zusage.
- **Kein Timer auf der Karte**: die Rundenzeit tickt nur in
  `TournamentPlay`. Auf der Live-Liste stuende eine eingefrorene Zahl.
- **Beendet / Entwurf** sind schlanke Zeilen: Pokal bzw. Stift, Name,
  darunter „Sieger X · Datum" bzw. „Entwurf · Format · n Spieler".
- Match und Online-Turnier behalten ihre alte Karte samt Unterzeile.

**Leere Live-Liste**: Standfirst „Hier erscheinen deine laufenden
Matches und Turniere." und zwei gestrichelte Platzhalter in Kartenform
— „Neues Turnier" (startet wie der Hub direkt den Assistenten,
`onNewTourney`) und „Einzelnes Match". Vorher stand dort ein Satz in
der Antiqua als Fliesstext und ein Plus, das erst zwei Knoepfe
aufklappte.

**Spieler als Glaskugel** (`GlassOrb`, `OrbStack` in App.jsx) statt
farbiger Kreise — **farblos und ohne Glanz**: 7 % Weiss, Haarlinie,
weicher Schatten. Glanzpunkt und heller Saum sind raus — bei 30 px
las sich das als Plastikperle. **Sie steht still**:
eine Weile morphte ihre Kontur (`orbMorph`), das lenkte im Turnier vom
Spielstand ab und ist wieder raus. Darin
steht die **Nummer** des Spielers (`label`; `pNum(list,id)` = Stelle
in der Turnierliste — die id ist im Setup ein Zaehler mit Luecken),
auf der Live-Karte die Initiale. Ueberall im Turnier: Spielerliste im
Assistenten und im Formular, `MatchSlotGrid` (Court-Karte und
Teilnehmeransicht, `numOf`), Aufstellungs-Sheet, Namenswahl beim
Beitreten. Die eigene Kugel traegt `ring` (orange). Die
Spielerfarbe ist damit aus dem Turnier verschwunden (auch die
Farbkante der Tabelle ist raus).

**Assistent**:

- **Schritt 1** zeigt die Formate als **Kacheln** im Zweierraster
  (Modus-Glyph im Kreis oben, Plakette rechts, Name unten, Kurztext
  zweizeilig), die siebte ueber die volle Breite. Lange Namen
  („Team-Americano") stehen kleiner statt umzubrechen.
- **Schritt 2 und 3**: was per Plus dazukommt, fliegt von links ein
  (`useFlyIn`, `.fly-in`), was per Minus, × oder Wischen geht, fliegt
  nach rechts hinaus und klappt dabei zu (`useFlyOut`, `.fly-out`,
  `FLY_OUT_MS`). Geloescht wird erst nach der Animation; was beim
  Betreten des Schritts schon stand, fliegt nicht.
- **Schritt 6** (Wertung): hinter den beiden Karten ein Zeichen in
  der Sprache der Home-Deko (`WinModeDeco`, 26 % Weiss, gewaehlt
  42 %): Punkte als Punktmatrix „21", Siege als Haken aus drei Knoten.

Two shared components carry the pattern; prefer extending them over
re-inventing a header:

- `ScreenHeader({kicker,title,subtitle,rule,subtitleItalic})` — lettering
  (`ritmo-lettering.png`, as on Home) → ressort → headline in the Times
  italic of Home → orange hairline → italic standfirst. `rule={false}` drops the
  hairline where vertical space is tight (the running-tournament screen).
  `subtitleItalic={false}` drops the italic where the subline is not a
  standfirst but a **status row** — the running tournament's
  `Americano | Runde 4 | Bis 21:00 Uhr`. Italic belongs to prose; those
  are three separate readings with rules between them, not a sentence.
- `SectionRule({children,trailing})` — section label (Times italic, 25 px,
  since the Home redesign; Centauri before) plus a full-width
  hairline underneath. The hairline sits *below* the row on purpose: inline
  it collapsed to a stub whenever the label was long and a trailing action
  was present.

### Die soziale Schicht ist ausgebaut

Spielersuche, fremde Profile, Clubs samt Club-Chat und die
Follower-Listen sind **raus**. Was bleibt, ist das eigene Profil. Der
Grund war der Club-Chat: er lud beim Öffnen die ganze Liste plus
Unread-Zähler nach, und ein App-weiter Timer fragte alle 30 s
`totalUnreadCount()` — für einen Bereich, in dem nichts steht. Der
Rest hing daran: ohne fremde Profile gibt es niemanden zu folgen, und
ohne Folgen keine Follower-Zahl.

Entfernt wurden:

| Weg | Was dort war |
|---|---|
| Suche-Tab | Spieler, Clubs, Buchungsassistent — jetzt **nur** der Satz „Hier findest du bald einen Marketplace, Communities und Clubs." |
| RITMO Post | der Tab „Chats" (Club-Chat-Liste) samt Unread-Punkt auf der Home-Glocke |
| Profil | das Ressort „Community" (Follower / Folgt) |
| Match-Präferenzen | die Karte „Bevorzugte Spieler" — sie zog ihre Auswahl aus der Follower-Liste |
| Einstellungen | „Chat-Mitteilungen" und „Follower & Soziales" (Benachrichtigungen), das Ressort „Sichtbarkeit" (Privatsphäre) |
| [src/App.jsx](src/App.jsx) | `PlayerListItem`, `SocialScreen`, `PlayerSearch`, `PublicProfile`, `Clubs`, `ClubCreate`, `ClubDetail`, `ClubChat`, `FollowList` |
| [src/db.js](src/db.js) | der gesamte Social-Block (Suche, Follower, Clubs, Chat) — die Datei endet jetzt nach den Beta-Keys |

Vier Regeln, falls das jemand neu baut:

- **Kein toter Code als Vorlage.** Die Screens sind gelöscht, nicht
  auskommentiert oder hinter ein `false&&` gestellt. „Sauberes Remake"
  heißt neu bauen; ein Skelett, an dem man sich entlanghangelt, ist
  genau das, was hier nicht stehen soll.
- **Die Daten bleiben.** Die Flags im Profil (`private`, `hideDna`,
  `hideStats`, `hideMatches`) und in den Match-Präferenzen
  (`players`) stehen weiter im Datensatz. Es liest sie nur niemand
  mehr.
- **In der Datenbank fehlt noch der Nachzug.**
  [supabase/social-teardown.sql](supabase/social-teardown.sql) ist
  das Gegenstück zu `social-migration.sql` und wird von Hand im
  Supabase SQL Editor ausgeführt. Teil 1 (Policies) **eilt**: der
  anon-Key steht im ausgelieferten Bundle, und `public profile read`
  (`USING (is_public = TRUE)`) gibt den kompletten `data`-JSONB jedes
  nicht-privaten Profils an jeden heraus — solange es die
  Spielersuche gab, war das der Preis dafür, jetzt steht es nur noch
  offen. Teil 2 (`DROP TABLE`) steht auskommentiert da, weil er
  unwiderruflich ist.
- **Was auf eine gelöschte Sache zeigt, ist eine Lüge.** Ein Schalter
  „Andere können dich in der Spielersuche finden" ohne Spielersuche,
  ein Benachrichtigungs-Schalter für Club-Chats ohne Club-Chat, ein
  roter Punkt, der nie rot wird — deshalb gingen die mit raus und
  nicht erst beim Aufräumen.
- **Die Padel-Clubs in den Match-Präferenzen sind etwas anderes.** Das
  sind Spielorte auf einer Karte (`NEARBY_CLUBS`), kein Community-
  Feature, und sie bleiben.

### Auth — Supabase only

The `auth` object in [`src/auth.js`](src/auth.js) reads `window.supabase` (set up in `main.jsx`). If the client is missing, every method throws `SUPA_MISSING` immediately — there is no localStorage mock fallback. The single non-Supabase code path is the dev bypass: signing in as `ritmo` / `padelhaus` returns a synthetic test user without calling Supabase.

The tournament-sharing helpers in [src/db.js](src/db.js) target tables defined in [supabase/schema.sql](supabase/schema.sql) (`ritmo_sessions`, `ritmo_submissions`, `ritmo_profiles`, `ritmo_matches`). Row Level Security is enabled on the user-owned tables (`ritmo_profiles`, `ritmo_matches`) with `auth.uid() = user_id` policies; `ritmo_sessions` and `ritmo_submissions` are public on purpose (PIN-protected, no PII).

### Konto löschen — und wirklich aussperren

Drei Schichten, und nur eine davon liegt in Supabase.

**1. Löschen** (`supabase/functions/delete-account/index.ts`).
`auth.admin.deleteUser()` verlangt den Secret-Key (früher
`service_role`), und der darf nicht ins Bundle — also läuft der
Aufruf in einer Edge Function (`supabase functions deploy
delete-account`). **Die User-ID kommt nie aus dem Request**: die
Funktion liest sie aus dem JWT des Aufrufers (`getUser()` gegen den
Auth-Server, nicht nur dekodiert), sonst wäre ein Body mit fremder ID
eine Fernsteuerung für fremde Konten. Deshalb nimmt sie gar keinen
Body an. `ritmo_matches` und `ritmo_profiles` werden **vorher
ausdrücklich** gelöscht, obwohl sie per Fremdschlüssel an
`auth.users` hängen: ob dort `ON DELETE CASCADE` steht, weiß die
Funktion nicht, und ohne Cascade scheitert das Delete am
Fremdschlüssel.

**2. Aussperren geht nur halb.** Ein Supabase-Access-Token ist ein
stateless JWT und **lässt sich nicht widerrufen**. Das Löschen nimmt
dem Konto die Refresh-Tokens (die Session-Zeilen hängen per Cascade
an `auth.users`), neue Tokens gibt es also nicht mehr — das bereits
ausgestellte bleibt aber bis zu seinem `exp` gültig, per Default eine
Stunde. Der einzige Hebel ist die Ablaufzeit: Dashboard →
Authentication → Sessions → JWT expiry. Dasselbe gilt für
`auth.signOut()`, das in supabase-js v2 ohnehin im Default-Scope
`global` läuft (widerruft die Refresh-Tokens auf allen Geräten).

**3. Die App selbst war das eigentliche Loch.** `loggedIn` kommt aus
`ritmo_logged_in` in localStorage, der Splash fragt genau dieses
Flag, und beim Kaltstart hatte `getSession()` nur einen Zweig für
„Session da". Ein gelöschtes Konto benutzte die App also weiter, bis
der Client von sich aus einen Refresh versuchte — und ein von Hand
gesetztes Flag reichte ganz ohne Konto. Jetzt hat der Aufruf einen
else-Zweig, mit drei Bedingungen, damit niemand fälschlich
rausfliegt:

- **Nur online.** Offline lässt sich keine Session prüfen, und die
  App verspricht in der FAQ ausdrücklich, dass lokale Matches und
  Turniere ohne Netz laufen. Der Check holt das beim nächsten Start
  mit Netz nach.
- **Nur ohne Fehler.** Ein fehlgeschlagener Refresh (Funkloch mit
  `navigator.onLine === true`) liefert einen `error` — das ist kein
  Beweis, dass es die Session nicht mehr gibt.
- **Nur ohne Dev-Marker.** Der Test-User (`ritmo` / `padelhaus`) hat
  keine Supabase-Session und flöge sonst bei jedem Reload raus. Der
  Marker `ritmo_dev_user` wird **und** wird gelesen nur unter
  `import.meta.env.DEV` — in Production fällt beides beim Bundling
  weg, ein von Hand gesetzter Schlüssel nützt dort also nichts
  (nachgemessen: der Name steht in keinem dist-Chunk).

**Das Gerät wird mitgelöscht** (`wipeLocalData()` in utils.js, löscht
über den Präfix `ritmo_`, nicht über eine Liste — eine Liste vergisst
man beim nächsten neuen Schlüssel). RITMO ist local-first: Profil,
Turniere und Papierkorb liegen in localStorage, und auf dem Knopf
steht „alles wird unwiderruflich gelöscht". Danach ein harter Reload
statt einer Kette von Settern: in diesem Moment hängen zwei Dutzend
States an Daten, die es nicht mehr gibt, und jeder Persistenz-Effekt
würde seinen Schlüssel sofort neu schreiben.

### Input modes & ring/voice

`inputMode` (`smartphone` | `ring` | `presenter`) changes the `Match` screen's input. For `ring`/`presenter`, a single app-level `KeyCapture` component lives in `App()` and forwards keys via a ref (`matchKeyRef`) — this is deliberate: the capture must not unmount when `Match` re-renders (e.g. on `bigScreen` toggle), otherwise focus is lost mid-game.

`playRing(id)` (in [`src/audio.js`](src/audio.js)) generates short sound effects via Web Audio API (no audio files). `voiceOn`/`voiceBaseUrl` enables HTTP-loaded `.mp3` announcements keyed by event (e.g. `match-a.mp3`, `satz-b.mp3`, `game-a.mp3`) — see the `announce` callback in `Match` for the event taxonomy.

## Conventions specific to this codebase

- **Code is dense / golf-like on purpose** — short identifiers (`s`, `a`, `h`, `gA`, `pA`), inline ternaries, single-letter reducer types. Match the surrounding style rather than expanding for readability.
- **No TypeScript, no PropTypes** — props are documented by destructuring defaults.
- **Inline styles only.** There is no CSS file beyond the `<style>{CSS}</style>` block injected by `App()`. Component styling is JS objects passed to `style={...}`.
- **All copy is German.** UI labels, error messages, comments are written in German (the audience is the Padel community in DACH). Preserve language when editing strings.
- **Single-source-of-truth deploy URL**: in dev `BASE_PATH` is `/`; in GH Pages CI it is `/<repo>/`. `main.jsx` injects `window.__BASE__` so OAuth redirect URIs work in both.
- **No sensitive committing**: `.env.local` is gitignored — Supabase keys go there locally and in GitHub Actions secrets for CI.
- **Security defaults**:
  - User-supplied images are re-encoded as JPEG via canvas before persistence (strips EXIF/geo).
  - `lsGet` / `lsSet` swallow exceptions so quota errors / private mode don't crash the UI.
  - Auth input validation (email regex, password length ≥ 8) lives in `src/auth.js`, before the Supabase call.
  - RLS policies on user-owned tables enforce ownership server-side; never trust client-side filtering for privacy.
