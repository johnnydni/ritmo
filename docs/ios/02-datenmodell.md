# 02 · Datenmodell

Diese Datei beschreibt **jedes Datenobjekt**, das die Web-App speichert oder
zwischen ihren Teilen herumreicht: alle Felder mit Typ, Vorgabe, optionalen
und veralteten Feldern, Normalisierung und Migration. Dazu kommt jeder
`ritmo_*`-Schlüssel im `localStorage`: wer ihn schreibt, wer ihn liest und
in welchem Format.

Am Ende steht ein Vorschlag für die Swift-Modelle (Codable-Structs, Enums)
und eine Liste der Felder, die für Abwärtskompatibilität und Import bleiben
müssen.

Quellen stehen als `src/datei:zeile`. Die Spiellogik, die auf diesen Daten
rechnet (Paarungen, Wertung, Zählweise), steht in
[03-spiellogik.md](03-spiellogik.md).

---

## 0. Grundregeln der Persistenz im Web

| Regel | Bedeutung für iOS |
|---|---|
| Alles liegt als **JSON-String** in `localStorage`, Schlüssel mit Präfix `ritmo_`. `lsGet(k,d)` parst und gibt bei Fehler oder leerem Wert `d` zurück; `lsSet(k,v)` schreibt `JSON.stringify(v)` und schluckt jede Ausnahme (`src/utils.js:16`, `src/utils.js:25`). | Ein Store pro Schlüssel. Lesefehler fallen still auf die Vorgabe zurück, Schreibfehler stürzen nie ab. |
| `lsGet` prüft auf `v ?` → ein gespeicherter Leerstring `""` ist kein gültiges JSON. Ein JSON-Wert `false`, `0`, `null` wird korrekt geparst, weil der **String** `"false"` wahr ist. | Beim Import: Werte sind JSON, nicht Rohstrings. |
| Fast jeder State hat einen eigenen Schreib-Effekt in `App()` (`src/App.jsx:23568`–`23595`). Geschrieben wird bei **jeder** Änderung, ohne Entprellung. | Auf iOS genügt Schreiben bei Änderung plus beim Wechsel in den Hintergrund (`scenePhase`). |
| `JSON.stringify` lässt Felder mit `undefined` **weg** und schreibt Löcher in Arrays als `null`. | Optionale Felder können fehlen; Arrays wie `courtNames` können `null`-Einträge haben. |
| Zeitstempel sind **Millisekunden seit 1970** als Zahl (`Date.now()`), nur einige Felder sind ISO-Strings (`finished_at`, `createdAt` im Cup, `joinedAt`). Die Tabelle unten nennt je Feld, welches. | In Swift `Int64` (ms) bzw. `String` (ISO) speichern, nicht `Date` mit Standard-Strategie, sonst passt ein Import nicht. |
| Ganze Zahlen und Kommazahlen sind in JS dasselbe (`number`). | Punkte, Spieler-IDs, Court-Indizes: `Int`. Level: `Double`. |
| **Konto löschen** löscht jeden Schlüssel mit Präfix `ritmo_` (`wipeLocalData`, `src/utils.js:41`). Fremde Schlüssel (z. B. Supabase `sb-…`) bleiben. | Auf iOS: alle eigenen Stores löschen, Keychain-Session über Supabase abmelden. |
| **Daten-Export** (Einstellungen → Privatsphäre → „Meine Daten exportieren“, `src/App.jsx:17195`) schreibt eine Datei `ritmo-export-JJJJ-MM-TT.json` mit `{exportedAt (ISO), app:'RITMO Padel', profile, localStorage:{<jeder ritmo_*-Schlüssel>: <geparster Wert, sonst Rohstring>}}`. | **Das ist das Importformat** für „Daten aus der Web-App übernehmen“. Siehe Abschnitt 14. |

---

## 1. Übersicht aller `ritmo_*`-Schlüssel

Spalte „Typ“ ist der JSON-Typ des gespeicherten Werts. „Schreiber“ und
„Leser“ nennen die Stelle im Code.

| Schlüssel | Typ | Vorgabe beim Lesen | Schreiber | Leser | Abschnitt |
|---|---|---|---|---|---|
| `ritmo_logged_in` | bool | `false` | Effekt `src/App.jsx:23590` | `src/App.jsx:23161` | 2 |
| `ritmo_onboarded` | bool | `false` | `src/App.jsx:23591` | `src/App.jsx:23162` | 2 |
| `ritmo_rules_read` | bool | `false` | `src/App.jsx:23592` | `src/App.jsx:23163` | 2 |
| `ritmo_journey_read` | bool | `false` | `src/App.jsx:23593` | `src/App.jsx:23164` | 2 |
| `ritmo_welcome_seen` | bool | `false` | `src/App.jsx:23594` | `src/App.jsx:23165` | 2 |
| `ritmo_skip_intro` | bool | `false` | Splash-Schalter `src/App.jsx:323`; Abmelden setzt `false` (`src/App.jsx:17456`, `src/App.jsx:24036`) | `src/App.jsx:318` | 2 |
| `ritmo_dev_user` | bool | `false` | nur Dev-Build, Login als Testnutzer `src/App.jsx:23902` | nur Dev-Build `src/App.jsx:23476` | 2 |
| `ritmo_login_throttle` | object | `{fails:0,lockUntil:0}` | `recordLoginFail`, `clearLoginThrottle` `src/App.jsx:465`–`477` | `readLoginThrottle` `src/App.jsx:461` | 2 |
| `ritmo_pending_email` | string | `''` | `src/App.jsx:23244` (leer → Schlüssel entfernt) | `src/App.jsx:23243` | 2 |
| `ritmo_profile` | object | Standardprofil | `src/App.jsx:23595` | `src/App.jsx:23251` | 3 |
| `ritmo_level_log` | array | `[]` | `pushLevel` `src/utils.js:219` | `readLevelLog` `src/utils.js:215` | 4 |
| `ritmo_matchlog` | array | `[]` | `logMatchLocal` `src/db.js:220` | `readMatchLog`, `loadMatchStatsLocal`, `loadMatchHistory` `src/db.js:241`–`268` | 5 |
| `ritmo_cfg` | object | `{nameA:'Team A',nameB:'Team B',format:'bo3',amLimit:21}` | `src/App.jsx:23568` | `src/App.jsx:23269` | 6 |
| `ritmo_bo3` | object | `B0` | `src/App.jsx:23569` | `src/App.jsx:23270` | 6 |
| `ritmo_am` | object | `A0` | `src/App.jsx:23570` | `src/App.jsx:23271` | 6 |
| `ritmo_tourneys` | array | `[]` (mit Migration) | `src/App.jsx:23571`–`23574` (leer → entfernt) | `src/App.jsx:23275`; `meetLogFor` `src/App.jsx:9803` | 7 |
| `ritmo_tourney` | object | – | **veraltet**, wird nur gelesen (Migration) und bei jedem Schreiben gelöscht | `src/App.jsx:23278` | 7.9 |
| `ritmo_trash` | array | `[]` | `src/App.jsx:23576`–`23578` (leer → entfernt) | `src/App.jsx:23286` | 8 |
| `ritmo_quickstarts` | array | 4 Standardkarten | `src/App.jsx:23583` | `src/App.jsx:23224` | 9 |
| `ritmo_player_history` | array of string | `[]` | `startLocal` `src/App.jsx:10156` | `src/App.jsx:9960` | 10 |
| `ritmo_joined` | object \| fehlt | `null` | `src/App.jsx:23185`–`23188` (null → entfernt) | `src/App.jsx:23184` | 11 |
| `ritmo_whatsnew` | array of string | siehe 12 | `src/App.jsx:23584` | `src/App.jsx:23230` | 12 |
| `ritmo_ring` | string | `'ritmo'` | `src/App.jsx:23585` | `src/App.jsx:23295` | 12 |
| `ritmo_input` | string | `'smartphone'` | `src/App.jsx:23586` | `src/App.jsx:23296` | 12 |
| `ritmo_voice` | bool | `false` | `src/App.jsx:23587` | `src/App.jsx:23297` | 12 |
| `ritmo_voice_url` | string | `''` | `src/App.jsx:23588` | `src/App.jsx:23298` | 12 |
| `ritmo_theme` | string | – | `src/App.jsx:23589`, schreibt immer `'glass'` | **niemand** | 12 |
| `ritmo_tablet` | bool | `false` | `src/App.jsx:23307` | `src/App.jsx:23306` | 12 |
| `ritmo_notify` | object | 5 × `true` | `src/App.jsx:23318` | `src/App.jsx:23311` | 12 |
| `ritmo_rules3d` | bool | `true` | `setRules3d` `src/App.jsx:21550` | `getRules3d` `src/App.jsx:21549` | 12 |
| `ritmo_sim_teams` | object | `defaultTeams(myStyle)` | `src/App.jsx:22106` | `src/App.jsx:22076` | 12 |
| `ritmo_tactics` | object | `{}` | `src/App.jsx:20891`, `20906` | `src/App.jsx:20868` | 12 |
| `ritmo_tactics_wx` | string | `'sun'` | `src/App.jsx:20898` | `src/App.jsx:20866` | 12 |
| `ritmo_tactics_play` | string | `'globo'` | `src/App.jsx:20899` | `src/App.jsx:20867` | 12 |
| `ritmo_tactics_hint` | bool | `false` | `src/App.jsx:20978` | `src/App.jsx:20871` | 12 |
| `ritmo_dnacup_state` | object | `initialCupState()` | `src/App.jsx:19794` | `src/App.jsx:19790` | 13.2 |
| `ritmo_dnacup_sync` | object \| null | `null` | `src/App.jsx:19817` | `src/App.jsx:19810` | 13.2 |
| `ritmo_dnacup_court` | number | `1` | `src/App.jsx:19142` | `src/App.jsx:19139` | 13.2 |
| `ritmo_liga_state` | object \| null | `null` | `src/App.jsx:20185` | `src/App.jsx:20174` | 13.1 |
| `ritmo_liga_sync` | object \| null | `null` | `src/App.jsx:20184` | `src/App.jsx:20173` | 13.1 |

**Nicht gespeichert** (lebt nur im Speicher und ist nach einem Neustart weg):
`currentTourneyId` (welches Turnier offen ist, `src/App.jsx:23287`), der
Timer des Single Match (nur `timerMin` steht in `ritmo_cfg`), die Rückgängig-
Info nach Löschen (5 s), die Vorbelegung eines Schnellstarts
(`setupPreset`), `scr`/`activeTab`.

Namen mit `ritmo_` gibt es auch als **Supabase-Tabellen**: `ritmo_profiles`,
`ritmo_matches`, `ritmo_sessions`, `ritmo_submissions`, `ritmo_beta_keys`.
Das sind keine `localStorage`-Schlüssel. Sie stehen in
[04-backend-und-dienste.md](04-backend-und-dienste.md); ihre JSON-Inhalte
(Profil, Match-Zeile, Session-Daten) sind hier in Abschnitt 3, 5 und 11
beschrieben.

---

## 2. Merker und Anmeldung

### 2.1 Bool-Merker

| Schlüssel | Bedeutung | Wird `true` | Wird `false` |
|---|---|---|---|
| `ritmo_logged_in` | eingeloggt (lokaler Merker, siehe Auth in 04) | Login/Registrierung erfolgreich | Abmelden; Kaltstart ohne gültige Supabase-Session, aber nur online, ohne Fehler und ohne Dev-Marker (`src/App.jsx:23474`–`23480`) |
| `ritmo_onboarded` | Onboarding (`Welcome`) erledigt | Ende des Onboardings; DB-Profil mit `onboarded===true` oder mit `styleType`/Level | DB-Profil vorhanden, aber nicht onboarded |
| `ritmo_rules_read` | Regelwerk-Landing gesehen, `nav('rules')` springt direkt ins Inhaltsverzeichnis | Weiter auf der Landing | nie |
| `ritmo_journey_read` | dasselbe für die Journey | Weiter auf der Landing | nie |
| `ritmo_welcome_seen` | Hinweis beim ersten Start gesehen | Schließen des Hinweises | nie |
| `ritmo_skip_intro` | Splash ohne Video, Balken in 0,7 s | Schalter „Skip Intro“ | Schalter, **Abmelden** |
| `ritmo_dev_user` | Testnutzer `ritmo`/`padelhaus` ist angemeldet. Existiert **nur im Dev-Build** (`import.meta.env.DEV`). | Dev-Login | nie |

`onboarded` steht außerdem im Profil (`profile.onboarded`); ein Effekt
spiegelt den React-State ins Profil (`src/App.jsx:23605`), damit der
Profil-Sync zur DB ihn mitnimmt.

### 2.2 `ritmo_login_throttle`

```json
{ "fails": 4, "lockUntil": 1767008400000 }
```

| Feld | Typ | Bedeutung |
|---|---|---|
| `fails` | Int | Fehlversuche in Folge |
| `lockUntil` | Int (ms) | gesperrt bis; `0` = nicht gesperrt |

Lesen: kein Objekt → `{fails:0,lockUntil:0}`; fehlende Felder → `0`.
Fehlversuch (`src/App.jsx:465`): `fails += 1`. Ab `fails >= 3` gilt
`tier = min(fails − 3, 3)` und `lockUntil = jetzt + [1,3,10,30][tier] Minuten`.
Erfolg schreibt `{fails:0,lockUntil:0}`. Anzeige der Restzeit: `m:ss min` ab
einer Minute, sonst `Ns`.

### 2.3 `ritmo_pending_email`

Die E-Mail-Adresse nach der Registrierung, solange die Bestätigungs-Mail
aussteht (Screen „Bestätige deine E-Mail“). Leerstring → Schlüssel wird
**entfernt**, nicht als `""` geschrieben (`src/App.jsx:23246`).

---

## 3. Profil (`ritmo_profile`, Supabase `ritmo_profiles.data`)

Ein Objekt, lokal in `ritmo_profile`, bei Anmeldung zusätzlich als JSONB in
`ritmo_profiles.data` (eine Zeile je `user_id`, Upsert, Entprellung 800 ms,
`src/App.jsx:23610`). Beim Login wird das DB-Profil **über** das lokale
gelegt: `{...lokal, ...db}` (`src/App.jsx:23408`).

### 3.1 Vorgabe beim allerersten Start (`src/App.jsx:23251`)

```json
{
  "name": "", "playtomicLevel": null, "estimatedLevel": null,
  "yearsPlaying": null, "frequencyPerWeek": null,
  "playsTournaments": null, "tournamentCount": null,
  "matchesPlayed": "", "winsCount": "",
  "handPreference": null, "courtSide": null, "playStyle": null,
  "strongestShot": null,
  "quizAnswers": { "q1": null, "q2": null, "q3": null, "q4": null },
  "styleType": null, "avatar": null
}
```

Die Vorgabe wird nur genommen, wenn `ritmo_profile` fehlt. Ein gespeichertes
Profil wird **nicht** mit der Vorgabe zusammengeführt: fehlende Felder
bleiben fehlend. Alle Leser rechnen damit (`p.x ?? …`, `p.x || …`).

### 3.2 Alle Felder

| Feld | Typ | Werte / Format | Gesetzt von | Gelesen von |
|---|---|---|---|---|
| `name` | String | frei, Vorname | Onboarding, „Profil bearbeiten“ | überall (`displayName`: `nickname` vor `name`, sonst `'Spieler'`, `src/App.jsx:450`) |
| `nickname` | String? | frei | „Profil bearbeiten“ (`src/App.jsx:4046`) | `displayName` |
| `bio` | String? | max. **200** Zeichen, getrimmt (`src/App.jsx:3935`) | Profil „Über mich“ | Profil |
| `avatar` | String? | JPEG-DataURL, max. **256 px** Kante (`processImageUpload(file,256)`, `src/App.jsx:3360`) oder `null` | Profilbild-Menü | Profil, Tab-Leiste |
| `wallpaper` | String? | eine Hintergrund-ID: `foto` (Vorgabe), `glut`, `nightcourt`, `rasen`, `abendrot`, `graphit`, `sand`, `flutlicht` (`src/wallpapers.js:13`). Unbekannt → `foto` (`wallpaperById`). | `WallpaperSheet` | `ProfileBackdrop` |
| `playtomicLevel` | Double? | `0.00`…`7.00`, zwei Nachkommastellen; Eingabe startet bei 2,50 | Onboarding / Einstellungen „Level“ | `profileLevel` |
| `estimatedLevel` | Double? | von Hand gesetzt, geklemmt `0.30`…`7.00` | Einstellungen „Level“ | `profileLevel` |
| `yearsPlaying` | String? | `lt6m` \| `6-12m` \| `1-2y` \| `2-5y` \| `5y+` | Onboarding | `estimateLevel` |
| `frequencyPerWeek` | String? | `rare` \| `1x` \| `2x` \| `3x+` | Onboarding | `estimateLevel` |
| `playsTournaments` | String? | `never` \| `occasional` \| `regular`. Auf `never` gesetzt, wird `tournamentCount` zu `'0'` (`src/App.jsx:1563`). | Onboarding | `estimateLevel` |
| `tournamentCount` | String? | `'0'` \| `'1-3'` \| `'4-10'` \| `'10+'` | Onboarding | `estimateLevel` |
| `matchesPlayed` | String \| Int | **gemischt**: Onboarding speichert Zahl oder `''` (`src/App.jsx:1593`); jedes geloggte Match speichert `String(n)` (`src/App.jsx:23828`); Statistik-Reset speichert `0` (Zahl). | Onboarding, `onMatchLogged`, `resetStats` | `estimateLevel` (`parseInt`), Effekte als Auslöser |
| `winsCount` | String \| Int | wie `matchesPlayed`; Onboarding klemmt auf `0…matchesPlayed` | wie oben | wie oben |
| `statsResetAt` | Int (ms)? | Zeitpunkt des letzten Statistik-Resets | `resetStats` `src/App.jsx:23759` | nur als Auslöser für Neuladen der Statistik |
| `handPreference` | String? | `right` \| `left` | Profil bearbeiten | Profil („Rechtshänder“/„Linkshänder“) |
| `courtSide` | String? | `left` \| `right` \| `any` | Profil bearbeiten | Profil |
| `strongestShot` | String? | `smash` \| `volley` \| `bandeja` \| `vibora` \| `drive` \| `globo` | Onboarding | Profil |
| `playStyle` | null | im Standardprofil, **wird nirgends gesetzt oder gelesen** | – | – |
| `quizAnswers` | Object | `{q1,q2,q3,q4}`, je `'a'`…`'g'` oder `null` | Spielstil-Quiz | `computeStyle(s)` |
| `styleType` | String? | Spielstil-ID: `chico`, `toro`, `individuoso`, `muro`, `fantasma`, `motor`, `hysterica` | Quiz: `computeStyles(qa).primary` (`src/App.jsx:2108`) | Profil, Spektrum, Simulator |
| `styleType2` | String? | Zweitstil (`computeStyles(qa).secondary`) oder `null` | Quiz | RITMO-DNA-Seite (`src/App.jsx:3623`) |
| `onboarded` | Bool? | Spiegel von `ritmo_onboarded` | Effekt `src/App.jsx:23605` | Login-Merge (`src/App.jsx:23412`) |
| `matchPrefs` | Object? | siehe 3.3 | Match-Präferenzen | Match-Präferenzen |
| `private`, `hideDna`, `hideStats`, `hideMatches` | Bool? | **veraltet** (soziale Schicht ausgebaut). Stehen in alten Datensätzen, werden nicht mehr gelesen. | – | – |
| `style` | – | wird nur in der ruhenden Liga gelesen (`profile?.style`, `src/App.jsx:20384`), aber **nirgends geschrieben**. Fehler im Web-Code; gemeint ist `styleType`. | – | Liga |

**RITMO-Level** (`profileLevel`, `src/App.jsx:3224`):
`playtomicLevel ?? estimatedLevel ?? estimateLevel(profile)`. Die
Schätzung steht in 03, Abschnitt 9.

**Login-Merge** (`src/App.jsx:23406`–`23420`): Gibt es ein DB-Profil, gilt
onboarded, wenn `db.onboarded === true` **oder** `db.styleType` gesetzt
**oder** `db.playtomicLevel != null` **oder** `db.estimatedLevel != null`.
Sonst wird `onboarded` auf `false` gesetzt.

### 3.3 `profile.matchPrefs`

Vorgabe (`src/App.jsx:4238`), immer als `{...DEFAULTS, ...gespeichert}` gelesen:

```json
{ "styles": [], "players": [], "location": "", "days": [], "from": "18:00", "to": "20:00" }
```

| Feld | Typ | Werte |
|---|---|---|
| `styles` | [String] | Spielstil-IDs, Mehrfachauswahl (Umschalten) |
| `players` | [String] | **veraltet**, war die Auswahl aus der Follower-Liste. Bleibt im Datensatz, keine UI mehr. |
| `location` | String | Name eines Clubs aus `NEARBY_CLUBS` (`src/App.jsx:4108`): `Padel Haus Großmehring`, `Padel Arena Ingolstadt`, `Munich Padel Club`, … oder `''` |
| `days` | [String] | aus `['Mo','Di','Mi','Do','Fr','Sa','So']` |
| `from`, `to` | String | `HH:MM` |

### 3.4 Profil-Kennzahlen (abgeleitet, nicht gespeichert)

`useProfileStats` (`src/App.jsx:3212`) holt `loadMatchStats()` (Supabase,
letzte 200 Zeilen) und fällt auf `loadMatchStatsLocal()` (lokales Log) und
dann auf `PROFILE_STATS_EMPTY` zurück. Neu geladen wird, wenn sich
`matchesPlayed` oder `statsResetAt` ändert. Format und Rechnung:
Abschnitt 5.3.

---

## 4. Level-Verlauf (`ritmo_level_log`)

```json
[ { "t": 1766000000000, "v": 2.67 }, { "t": 1767000000000, "v": 2.73 } ]
```

| Feld | Typ | Bedeutung |
|---|---|---|
| `t` | Int (ms) | Zeitpunkt der Änderung |
| `v` | Double | Level, auf **2 Nachkommastellen** gerundet (`Math.round(v*100)/100`) |

- Geschrieben von `pushLevel(v)` (`src/utils.js:219`), ausgelöst vom Effekt
  `useEffect(()=>{ if(loggedIn) pushLevel(curLevel) },[curLevel,loggedIn])`
  (`src/App.jsx:23599`). Nur eingeloggt.
- `pushLevel` tut nichts, wenn `v` keine endliche Zahl ist oder wenn
  `|letzter.v − v| < 0.005`.
- Höchstens **400** Einträge, die ältesten fallen weg (`slice(-400)`).
- Lesen (`readLevelLog`, `src/utils.js:215`): kein Array → `[]`; Einträge
  ohne numerisches `t` und `v` werden verworfen.
- Gebraucht nur vom Diagramm `LevelChart` (siehe 03, Abschnitt 9.3).

---

## 5. Match-Log

### 5.1 Lokal: `ritmo_matchlog`

Jedes fertig geloggte Match (Single Match oder bestätigter Turnier-Court)
wird lokal angehängt (`logMatchLocal`, `src/db.js:220`). Höchstens **200**
Einträge (`slice(-200)`), ältester zuerst gespeichert.

```json
{
  "format": "bo3",
  "user_won": true,
  "sets": [ { "gA": 6, "gB": 4, "w": "A" }, { "gA": 7, "gB": 6, "w": "A" } ],
  "tournament_id": null,
  "player_names": ["Anna", "Ben", "Cleo", "Dirk"],
  "score_a": 2, "score_b": 0,
  "user_team": "A",
  "event": "Single Match",
  "finished_at": "2026-12-29T19:42:11.123Z"
}
```

| Feld | Typ | Werte |
|---|---|---|
| `format` | String | `bo3` \| `americano` (Single Match) \| `tournament-<format>` (z. B. `tournament-mexicano`) |
| `user_won` | Bool? | `true`/`false`; `null`, wenn unbekannt |
| `sets` | [Set]? | nur `bo3`: die Sätze `{gA,gB,w}` aus dem Reducer; sonst `null` |
| `tournament_id` | String \| Int? | Turnier-`id`, ersatzweise `createdAt`; sonst `null` |
| `player_names` | [String]? | Team A zuerst, dann Team B. Single Match: `cfg.players` (4 Namen) oder `[nameA,nameB]`. Turnier: `[...t1, ...t2]` als Namen (`''`, wenn unbekannt). |
| `score_a`, `score_b` | Int? | Bo3: gewonnene Sätze; Americano/Turnier: Punkte |
| `user_team` | `'A'` \| `'B'` \| null | Single Match immer `'A'`. Turnier: Team von `players[0]`. |
| `event` | String? | `'Single Match'` oder Turniername (oder `null`) |
| `finished_at` | String (ISO) | Zeitpunkt des Loggens |

Ältere Einträge (vor dem Profil-Umbau) haben nur `format`, `user_won`,
`sets`, `tournament_id`, `finished_at`. Leser müssen das aushalten.

**Wann geloggt wird:**

- **Single Match** (`src/App.jsx:5788`–`5813`): bei der Änderung des Siegers von
  `null` auf einen Wert. Beim Öffnen eines schon entschiedenen Matches wird
  nicht erneut geloggt (Merker startet mit dem aktuellen Sieger).
  `user_won = (winner === 'A')`; ein Americano-`'draw'` zählt also als
  Niederlage.
- **Turnier** (`src/App.jsx:14795`–`14833`): jeder Court mit `done:true` und
  ohne `logged:true` wird geloggt und mit `logged:true` markiert. Lokal
  (und im Profil-Zähler) nur, wenn `players[0]` in diesem Match spielt.
  Supabase bekommt jede Partie, mit `user_team:null`, wenn der Nutzer nicht
  spielte.
- Nach jedem lokal geloggten Match erhöht `onMatchLogged`
  (`src/App.jsx:23823`) `profile.matchesPlayed` um 1 und bei Sieg
  `profile.winsCount` um 1, beides als **String** gespeichert.

### 5.2 Supabase-Zeile `ritmo_matches`

Dieselben Felder plus `user_id` und `round_index` (Rundenindex im Turnier),
**ohne** `event` (`logMatch`, `src/db.js:82`). `player_names` ist dort nie
`null`, sondern `[]`. Gelesen werden die letzten 200 Zeilen, neueste zuerst.

### 5.3 Abgeleitete Statistik (`computeStats`, `src/db.js:150`)

Eingabe: Zeilen, **neueste zuerst** (lokal: Log umgedreht).

| Ausgabe | Rechnung |
|---|---|
| `matches` | Zahl der Zeilen |
| `wins` / `losses` | Zeilen mit `user_won === true` / `=== false` |
| `winRate` | `round(wins / matches × 100)`, `0` ohne Zeilen |
| `formTrend` | die jüngsten 12, ältester zuerst: Sieg `5`, Niederlage `1`, sonst `3` |
| `weeklyMatches` | 7 Zähler, Index 6 = laufende Woche: `w = floor((jetzt − finished_at) / 7 Tage)`, `0 ≤ w < 7` zählt auf `weeks[6 − w]` |
| `weekDays` | fest `['M','D','M','D','F','S','S']` |
| `avgSets` | Durchschnitt `sets.length` über `format==='bo3'` mit Array, als String mit **einer** Nachkommastelle (`toFixed(1)`), sonst `'0'` |
| `tournamentMatches` | Zeilen mit `tournament_id != null` **oder** `format` beginnt mit `tournament-` |
| `singleMatches` | `matches − tournamentMatches` |
| `tournaments` | Zahl verschiedener `tournament_id` (ohne `null`) |

Leerer Zustand `PROFILE_STATS_EMPTY` (`src/App.jsx:3209`):
`{matches:0,wins:0,losses:0,winRate:0,formTrend:[],weeklyMatches:[0,0,0,0,0,0,0],weekDays:[…],avgSets:'0',singleMatches:0,tournamentMatches:0,tournaments:0}`.
Das Profil zeigt `matches`, `winRate %` als „Siege“ und `tournaments`.

### 5.4 Normalisierte Verlaufszeile (`normMatch`, `src/App.jsx:3806`)

Für die Liste im Match-Verlauf wird jede Zeile umgeformt:

```
names  = player_names ohne null-Einträge
half   = floor(names.count / 2);  a = names[0..<half], b = names[half...]
ub     = (user_team == 'B')
single = !(format beginnt mit 'tournament-') && tournament_id == nil
sets   = sets nicht leer ? sets.map{ ub ? [gB,gA] : [gA,gB] } : nil
→ { at: finished_at in ms (0 ohne Datum), won: user_won, single, sets,
    mine: (ub ? b : a) ohne Leerstrings, opp: (ub ? a : b) ohne Leerstrings,
    sm: ub ? score_b : score_a, so: ub ? score_a : score_b,
    event: event ?? (single ? 'Single Match' : FORMAT_SHORT[format ohne Präfix] ?? 'Turnier') }
```

`FORMAT_SHORT` (`src/App.jsx:3804`): `americano` Americano, `mexicano`
Mexicano, `teamamericano` Team-Americano, `teammexicano` Team-Mexicano,
`mixicano` Mixicano, `kingofcourt` King of the Court, `knockout` K.-o.

Serie im Verlauf: von der neuesten Zeile mit `won != null` an, gleiche
Ergebnisse am Stück zählen; Anzeige `S3` (grün) bzw. `N2` (rot).

### 5.5 Statistik zurücksetzen (`resetStats`, `src/App.jsx:23754`)

Löscht `ritmo_matchlog`, die eigenen `ritmo_matches`-Zeilen in Supabase
(`deleteMyMatches`), setzt `matchesPlayed:0`, `winsCount:0` und
`statsResetAt: Date.now()`. Das Level-Log bleibt.

---

## 6. Single Match: Einstellungen und Spielstand

### 6.1 `ritmo_cfg`

```json
{ "nameA": "Team A", "nameB": "Team B", "format": "bo3", "amLimit": 21,
  "players": ["Anna", "Ben", "Cleo", "Dirk"], "goldenPointAfter": null, "timerMin": 10 }
```

| Feld | Typ | Vorgabe | Werte / Bedeutung |
|---|---|---|---|
| `nameA`, `nameB` | String | `'Team A'`, `'Team B'` | Teamnamen. Das Setup schreibt `"<Spieler 1> & <Spieler 2>"` bzw. `"<Spieler 3> & <Spieler 4>"` (leere Namen → `Spieler N`). |
| `format` | String | `'bo3'` | `'bo3'` (Sätze) \| `'americano'` (Punkte) |
| `amLimit` | Int | `21` | Americano-Ziel: `21` oder `0` (= ohne Limit). Andere Werte sind möglich, die UI bietet nur diese zwei (`src/App.jsx:5478`). |
| `players` | [String]? | fehlt | 4 Namen: Index 0+1 = Team A (Index 0 = du), 2+3 = Team B |
| `goldenPointAfter` | Int? | fehlt = `null` | `null` = aus (klassischer Vorteil); `0` = Golden Point beim ersten Einstand; `1` = beim zweiten; `2` = beim dritten |
| `timerMin` | Int? | `10` | Minuten des Americano-Timers im Match |

„Match starten“ im Setup (`src/App.jsx:5341`) **ersetzt** das ganze Objekt
durch `{players, nameA, nameB, format, amLimit, goldenPointAfter}`; `timerMin`
fällt dabei weg und wird vom Match-Screen wieder ergänzt
(`setCfg(c=>({...c,timerMin}))`, `src/App.jsx:5540`). Die Golden-Point-
Auswahl bietet `Aus` (`null`), `Sofort` (`0`), `2. Einstand` (`1`),
`3. Einstand` (`2`) (`GP_OPTS`, `src/App.jsx:5346`). Im Setup ist Slot 0
mit dem Profilnamen vorbelegt, die übrigen mit `Spieler 2…4`; gespeicherte
`players` werden nur übernommen, wenn es genau 4 sind.

Fehlende Felder gelten mit `?? Vorgabe`. Der Match-Screen gibt dem
Bo3-Reducer **nie** ein `cfg` mit; es gelten immer die Standardregeln
(`DEFCFG`).

### 6.2 `ritmo_bo3` (Best-of-3-Zustand)

Vollständiger Reducer-Zustand, wie in 03, Abschnitt 1 beschrieben:

```json
{ "pA":2, "pB":1, "gA":3, "gB":2, "sA":1, "sB":0, "tb":false, "tA":0, "tB":0,
  "winner":null, "sets":[{"gA":6,"gB":4,"w":"A"}], "deuces":0, "matchTb":false,
  "hist":[ { …gleiche Felder ohne hist…, "_t":"A" }, … ] }
```

| Feld | Typ | Bedeutung |
|---|---|---|
| `pA`,`pB` | Int | Punkte im laufenden Game (0,1,2,3,4… → „0/15/30/40“) |
| `gA`,`gB` | Int | Games im laufenden Satz |
| `sA`,`sB` | Int | gewonnene Sätze |
| `tb` | Bool | Satz-Tiebreak läuft |
| `tA`,`tB` | Int | Tiebreak-Punkte (auch Match-Tiebreak) |
| `winner` | `'A'`\|`'B'`\|null | Matchsieger |
| `sets` | [{gA,gB,w}] | abgeschlossene Sätze, `w` = `'A'`\|`'B'` |
| `deuces` | Int | Einstände im laufenden Game |
| `matchTb` | Bool | Match-Tiebreak (nur `noDecider`) |
| `cfg` | Object? | nur bei `makeBo3(cfg)`; im Match-Screen nie gesetzt |
| `hist` | [Snapshot] | Undo-Stapel: jeder Snapshot = voller Zustand **ohne** `hist`, plus `_t` (`'A'`/`'B'`, wer den Punkt bekam). Nach Undo trägt der Zustand das Feld `_t` weiter mit. **Unbegrenzt** lang. |

### 6.3 `ritmo_am` (Americano-Zustand)

```json
{ "pA": 12, "pB": 7, "winner": null, "limit": 21,
  "hist": [ { "pA": 0, "pB": 0, "winner": null, "_t": "A" }, … ] }
```

| Feld | Typ | Bedeutung |
|---|---|---|
| `pA`,`pB` | Int | Punkte |
| `winner` | `'A'`\|`'B'`\|`'draw'`\|null | Sieger; `'draw'` bei Gleichstand am Limit oder bei Zeitablauf |
| `limit` | Int | Punkte **gesamt** (beide Teams zusammen); `≤ 0` = ohne Limit. Kann nach einem Undo **fehlen** (siehe 03, 2.3). |
| `hist` | [{pA,pB,winner:null,_t}] | Undo-Stapel, unbegrenzt |

### 6.4 „Live“-Erkennung

`hasMatch` (`src/App.jsx:23624`): ein Single Match gilt als laufend, wenn
irgendeines von `bo3.gA/gB/pA/pB/sA/sB`, `am.pA/pB` größer 0 ist oder einer
der beiden `hist`-Stapel Einträge hat.

---

## 7. Turnier (`ritmo_tourneys`)

`ritmo_tourneys` ist ein **Array von Turnier-Objekten**, neuestes zuerst
(neue und gestartete werden vorne eingefügt, `src/App.jsx:23642`). Leeres
Array → Schlüssel wird entfernt (`src/App.jsx:23572`).

### 7.1 Turnier-Objekt: alle Felder

Ein laufendes Turnier nach `startLocal` (`src/App.jsx:10151`) und
`startTourney` (`src/App.jsx:23639`):

```json
{
  "id": "t-1766999000000",
  "createdAt": 1766999000000,
  "name": "Dienstagsrunde",
  "cover": "home-bg.jpg",
  "startTime": "18:00", "endTime": "21:00", "roundPrio": "variety",
  "players": [
    { "id": 0, "name": "Anna", "color": "#FF7A1A", "group": "A" },
    { "id": 1, "name": "Ben",  "color": "#0A84FF", "group": "B", "adjPts": 3 }
  ],
  "format": "americano", "winMode": "points",
  "pauseMode": "mean", "pausePts": 10,
  "mixed": false,
  "numCourts": 2, "courtNames": [null, "Center"], "courtSingles": [false, true],
  "courtLayout": [ { "x": 0, "y": 0, "vert": false }, { "x": 1, "y": 0, "vert": true } ],
  "roundDurationMin": 12,
  "rounds": [ { "courts": [ … ], "sitOut": [ 7 ] } ],
  "current": 0, "finished": false,
  "timerSecsLeft": 720, "timerRunning": false, "timerFinished": false,
  "nextPreview": { "forRound": 0, "round": { "courts": [ … ], "sitOut": [ … ] } }
}
```

| Feld | Typ | Pflicht | Vorgabe / Werte | Bemerkung |
|---|---|---|---|---|
| `id` | String | ja | `'t-' + Date.now()` (`src/App.jsx:23640`) | Bei Migration auch erzeugt. Eindeutig in der Liste. |
| `createdAt` | Int (ms) | ja | `Date.now()` beim ersten Speichern | Sortierschlüssel für das Turnier-Gedächtnis |
| `name` | String | ja | `'Turnier ' + Datum de-DE` (z. B. `Turnier 29.12.2026`); Entwurf `'Entwurf ' + Datum`; Migration `'Turnier'` | |
| `cover` | String? | nein | Dateiname aus `COVERS` (`journeyhero.jpeg`, `home-bg.jpg`, `regelwerkhero.jpeg`, `splash-intro-poster.jpg`) **oder** JPEG-DataURL (max. 800 px) **oder** `null` | Beim Anzeigen durch `coverSrc` gefiltert (03, 12.4) |
| `startTime`, `endTime` | String | nein | `'HH:MM'` oder `''` | nur für den Rundenzeit-Vorschlag und die Kopfzeile („Bis 21:00 Uhr“) |
| `roundPrio` | String | nein | `'variety'` (Vorgabe) \| `'length'` | Vorschlags-Priorität |
| `teams` | [{name,photo}]? | nein | nur bei Team-Formaten (`teamamericano`, `teammexicano`, `knockout`); sonst **fehlt** das Feld | Abschnitt 7.5 |
| `players` | [Player] | ja | mind. 4 beim Start | Abschnitt 7.2 |
| `format` | String | ja | `americano` \| `mexicano` \| `teamamericano` \| `teammexicano` \| `mixicano` \| `kingofcourt` \| `knockout`. Fehlt (alte Datensätze) → `americano`. | |
| `winMode` | String | ja | `points` \| `wins` \| `position`. King of the Court speichert immer `position`. Fehlt → `points`. | Online-KotC kann `points` tragen (Lobby übernimmt `session.winMode`). |
| `pauseMode` | String? | nein | `mean` (Vorgabe, auch wenn fehlt) \| `fixed` \| `none` | |
| `pausePts` | Int? | nein | Vorgabe im Setup `10` | nur bei `fixed` wirksam |
| `mixed` | Bool? | nein | nur `americano`/`kingofcourt` können `true` sein; gespeichert als `MIXED_FORMATS.includes(format) && mixed` | |
| `groupMode` | String? | nein | nur bei `mixicano`: `gender` \| `ab`. Fehlt bei Mixicano → gilt als `ab` (alte Turniere). Bei anderen Formaten fehlt das Feld (JSON lässt `undefined` weg). | |
| `kingCourt` | Int? | nein | nur bei `kingofcourt`: Court-Index des King Court, geklemmt auf `0…numCourts−1`; Vorgabe `0` | |
| `numCourts` | Int | ja | Vorgabe `1`, UI-Maximum `20` | Courts sind frei wählbar; zu viele bleiben leer (Generator kappt). |
| `courtNames` | [String?] | nein | **dünnes** Array: Index i = eigener Name für Court i, sonst `null`/fehlt. Je Name max. **10** Zeichen (`clampName`). | Anzeige `courtLabel(names,i)` = getrimmter Name oder `Court i+1` |
| `courtSingles` | [Bool?] | nein | Index i = `true` → Court i ist ein Einzel (1 gegen 1). Beim Start nur bei `americano` ohne Mixed oder `mexicano` übernommen, sonst `[]`. Entwürfe speichern das rohe Array. | |
| `courtLayout` | [{x,y,vert}]? | nein | Anordnung der Courts im 4 × 5-Raster, je Court ein Eintrag; gespeichert normalisiert und kompaktiert. Fehlt/`null` → Standard. | Abschnitt 7.6 |
| `roundDurationMin` | Int | ja | Vorgabe `10` | Minuten je Runde |
| `rounds` | [Round] | ja | Entwurf `[]`, sonst ≥ 1 | Abschnitt 7.3 |
| `current` | Int | ja | Index der laufenden Runde | `rounds[current]` ist die laufende Runde |
| `finished` | Bool | ja | `false` | `true` = Endstand. „Turnier bearbeiten“ im Endstand setzt wieder `false`. |
| `timerSecsLeft` | Int | ja | `roundDurationMin × 60` | Restsekunden der Rundenuhr |
| `timerRunning` | Bool | ja | `false` | |
| `timerFinished` | Bool | ja | `false` | Zeit abgelaufen (Ton gespielt) |
| `nextPreview` | {forRound:Int, round:Round}? \| null | nein | nur bei `americano`, `teamamericano`, `mixicano` | Die schon gezogene nächste Runde; gilt nur, wenn `forRound == current`. Nach `nextRound` `null`. |
| `draft` | Bool? | nein | `true` nur bei Entwürfen | Entwurf: `rounds:[]`, `current:0`, `finished:false`, **keine** Timer-Felder |
| `onlinePin` | String? | nein | PIN der Live-/Online-Session | Turnier wird live gespiegelt |
| `isHost` | Bool? | nein | `true` mit `onlinePin` | |
| `mode` | String? | nein | nur im Setup-Zustand (`'lokal'`/`'online'`), in gespeicherten Turnieren normalerweise nicht vorhanden | |
| `courtEmojis` | [String]? | nein | **veraltet**. Alte Turniere tragen es, niemand liest es. | |

**Online-Turnier** (aus der Lobby gestartet, `src/App.jsx:11084`–`11111`) trägt
nur `players`, `format`, `winMode` (`session.winMode || 'points'`),
`numCourts`, `roundDurationMin`, `rounds`, `current`, `finished`,
`timerSecsLeft` (`(roundDurationMin || 10) × 60`), `timerRunning`,
`timerFinished`, `onlinePin`, `isHost:true`. `startTourney` ergänzt `id`,
`name` (`Turnier <Datum>`) und `createdAt`. Kein `pauseMode` → `mean`.

### 7.2 Spieler (`tourney.players[i]`)

```json
{ "id": 4, "name": "Anna", "color": "#BF5AF2", "group": "A", "style": "toro",
  "adjPts": 3, "adjWins": 0, "sessionParticipantId": "p_k3j2h1ab" }
```

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `id` | Int ≥ 0 | ja | **Nur innerhalb dieses Turniers** gültig. Im Setup ein Zähler (`nextId = max(id)+1`, `src/App.jsx:9972`); hat Lücken nach Löschen. Online: Listenposition `0…n−1`. |
| `name` | String | ja | max. **10** Zeichen (`NAME_MAX`, `src/App.jsx:8429`); Platzhalter `Spieler N`. Erster Buchstabe wird groß gesetzt. |
| `color` | String | ja | `PCOLS[id % 12]` (`src/tournament.js:33`). Wird in der UI kaum noch gezeigt, bleibt aber im Datensatz. |
| `group` | `'A'`\|`'B'`? | nein | Mixed/Mixicano: `A` = Dame bzw. Gruppe A, `B` = Herr bzw. Gruppe B. Fehlt → wird als `A` gelesen. Bei Mixed-Formaten bekommen Spieler ohne Gruppe abwechselnd `A`,`B` nach Listenposition. |
| `style` | String? | nein | Spielstil-ID je Spieler (für das Match-Tier); `null` = keiner |
| `adjPts` | Int? | nein | Korrektur der Punkte durch den Host (Abschnitt 03, 7.7) |
| `adjWins` | Int? | nein | Korrektur der Siege |
| `sessionParticipantId` | String? | nein | Online: ID des Teilnehmers (`host` oder `p_…`) |

**Spielernummer** in der UI (`pNum(list,id)`) = Position in `players` + 1,
**nicht** `id + 1`.

**Feste Teams** bei Team-Formaten: aus der Reihenfolge der Liste, Paare
`(players[0],players[1])`, `(players[2],players[3])`, … Team k = Positionen
`2k` und `2k+1`.

### 7.3 Runde (`tourney.rounds[r]`)

```json
{
  "courts": [
    { "id": "c0", "t1": [0, 3], "t2": [1, 2], "s1": 14, "s2": 7, "done": true, "logged": true },
    { "id": "c1", "t1": [4], "t2": [5], "s1": null, "s2": null, "done": false, "single": true }
  ],
  "sitOut": [6, 7]
}
```

| Feld | Typ | Bedeutung |
|---|---|---|
| `courts` | [Court] | in **Court-Reihenfolge**: `courts[i]` spielt auf Court i (Name `courtNames[i]`) |
| `sitOut` | [Int] | Spieler-IDs, die diese Runde aussetzen. Bei K.-o. immer `[]`. |
| `koAdvanced` | [[Int,Int]]? | nur K.-o.: Teams, die in der laufenden Bracket-Runde schon weiter sind (Freilose, Sieger früherer Wellen) |
| `koQueue` | [[[Int,Int],[Int,Int]]]? | nur K.-o.: Paarungen dieser Bracket-Runde, die noch auf einen Court warten |
| `koPhase` | String? | nur K.-o.: `Finale`, `Halbfinale`, `Viertelfinale`, `Achtelfinale` oder `K.-o.-Runde (n Teams)` |
| `koIdle` | [Int]? | nur K.-o.: Spieler-IDs, die diese Welle nicht spielen (zur Anzeige „Wartet (K.-o.)“) |

### 7.4 Court / Partie (`round.courts[i]`)

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `id` | String | ja | `'c' + Index` (`c0`, `c1`, …). Bei King of the Court nach dem Umlegen auf echte Courts ebenfalls `c<Court-Index>`. Online-Ergebnisse adressieren den Court über diese ID. |
| `t1`, `t2` | [Int] | ja | Spieler-IDs, je 2 (Einzel: je 1) |
| `s1`, `s2` | Int? | ja | Punkte von Team 1 / Team 2. `null` = noch nichts eingetragen. Beim Bestätigen wird `null` zu `0`. Eingabe 0…40 (Regler). |
| `done` | Bool | ja | bestätigt; nur bestätigte Partien zählen in der Wertung |
| `single` | Bool? | nein | `true` = Einzel-Court (1 gegen 1) |
| `lvl` | Int? | nein | nur King of the Court: Leiter-Stufe dieser Partie (0 = King Court). Fehlt in alten Turnieren → Stufe = Court-Index. |
| `logged` | Bool? | nein | schon ins Match-Log geschrieben (verhindert Doppel-Logging) |

### 7.5 Teams (`tourney.teams[k]`)

```json
[ { "name": "Die Wand", "photo": "data:image/jpeg;base64,…" }, { "name": "", "photo": null } ]
```

- Genau ein Eintrag je Team (`ceil(players.count / 2)`), **je Paar-Position**,
  nicht je Spieler. Tauscht man Spieler zwischen Teams, bleibt der Name beim
  Team (`teamsOut`, `src/App.jsx:10089`).
- `name`: getrimmt, max. **22** Zeichen (`TEAM_NAME_MAX`), `''` = kein Name.
- `photo`: JPEG-DataURL, max. **320 px**, sonst `null` (`teamPhotoSrc`
  lässt nur `data:image/jpeg;base64,` durch, `src/App.jsx:2357`).
- Anzeige über `teamInfo(t, playerId)` (`src/App.jsx:2359`):
  `{k, name: name || "Anna & Ben", named, players: "Anna & Ben", photo, ids, initials: "AB"}`.
- In Live-Sessions wird `photo` entfernt (`pubTourney`, `src/App.jsx:2387`):
  `teams = teams.map{ {name: $0.name ?? ''} }`.

### 7.6 Court-Anordnung (`tourney.courtLayout`)

`[{x:Int, y:Int, vert:Bool}]`, je Court ein Eintrag, Raster 4 Spalten × 5
Zeilen (`x` 0…3, `y` 0…4). `vert` = Court liegt hochkant. Wird **bei jeder
Benutzung** normalisiert (`normLayout`) und kompaktiert (`compactLayout`); die
Regeln stehen in 03, Abschnitt 11.

### 7.7 Lebenszyklus und Schreibstellen

| Aktion | Code | Wirkung auf `ritmo_tourneys` |
|---|---|---|
| Start (Konfigurator/Assistent) | `startLocal` `src/App.jsx:10151` → `startTourney` `src/App.jsx:23639` | Objekt mit Runde 0 vorne einfügen; gleiche `id` (aus Entwurf) wird ersetzt |
| Entwurf speichern | `saveTourneyDraft` `src/App.jsx:23653` | `{...t, draft:true, finished:false, rounds:[], current:0}` vorne einfügen |
| Entwurf öffnen und starten | `startLocal` mit `id`/`createdAt` des Entwurfs | ersetzt den Entwurf, `draft` fällt weg |
| Ergebnis eintragen | `updateScore` `src/App.jsx:14836` | `rounds[current].courts[i].s1/s2` |
| Bestätigen / wieder öffnen | `confirmCourt` `src/App.jsx:14846` | `done` umschalten; beim Bestätigen `s1 ?? 0`, `s2 ?? 0` |
| Aufstellung ändern | `assignPlayer` `src/App.jsx:14868` | Spieler tauschen, `sitOut` neu ableiten |
| Nächste Runde | `nextRound` `src/App.jsx:14975` | Runde anhängen, `current+1`, `nextPreview:null`, Timer zurück |
| Beenden | `endTournament` `src/App.jsx:15029` | `finished:true`, `timerRunning:false` |
| Punkte korrigieren | `withPoints` `src/App.jsx:13241` | `players[i].adjPts`/`adjWins` |
| Bearbeiten | `saveTourneyEdit` `src/App.jsx:23677` | Felder übernehmen, ggf. laufende Runde neu ziehen |
| Live teilen | `openLiveShare` `src/App.jsx:14760` | `onlinePin`, `isHost:true` |
| Live beenden | `endLiveShare` `src/App.jsx:14781` | `onlinePin`, `isHost` entfernen |
| Löschen | `deleteTourney` `src/App.jsx:23780` | aus der Liste in den Papierkorb |
| Alle löschen | `deleteAllLive` `src/App.jsx:23797` | alle Turniere in den Papierkorb, Single Match zurückgesetzt |

`saveTourneyEdit` übernimmt genau diese Felder: `players`, `format`,
`winMode`, `numCourts`, `roundDurationMin`, `courtNames`, `courtSingles`,
`courtLayout`, `name` (leer → alter Name), `cover` (nur wenn im Update
vorhanden, auch `null`), `teams` (nur wenn vorhanden), `pauseMode` und
`pausePts` (`??` alter Wert), `startTime`, `endTime`, `roundPrio`, `mixed`,
`groupMode`, `kingCourt`. Die Logik für den Geltungsbereich steht in 03,
Abschnitt 8.4.

### 7.8 Turnier-Gedächtnis (abgeleitet, nicht gespeichert)

Es gibt keinen eigenen Schlüssel dafür. `meetLogFor(excludeId)`
(`src/App.jsx:9803`) liest `ritmo_tourneys` und baut:

```
liste = ritmo_tourneys
  .filter{ $0.id != excludeId && $0.draft != true && rounds ist nicht leer }
  .sorted{ createdAt absteigend }    // fehlendes createdAt = 0
  .prefix(6)                          // MEET_LOG_MAX
  .map{ {id, pairs: meetLogEntry(players, rounds)} }
```

`pairs` ist `{ "anna|ben": [partnerAnzahl, gegnerAnzahl] }` mit
kleingeschriebenen, getrimmten, alphabetisch sortierten Namen. Details in
03, Abschnitt 3.3.

### 7.9 Migration vom alten Einzelschlüssel `ritmo_tourney`

`src/App.jsx:23275`–`23283`:

```
wenn ritmo_tourneys ein Array ist → nehmen
sonst wenn ritmo_tourney existiert →
    [ {...alt, id: alt.id ?? 't-' + jetzt, name: alt.name ?? 'Turnier', createdAt: alt.createdAt ?? jetzt} ]
sonst → []
```

Beim nächsten Schreiben wird `ritmo_tourney` **immer** gelöscht.

### 7.10 Veraltete und fehlende Felder, die Leser aushalten müssen

| Fall | Behandlung im Web |
|---|---|
| kein `format` | `americano` |
| kein `winMode` | `points` (z. B. `t.winMode||'points'`) |
| kein `pauseMode` | `mean` |
| kein `pausePts` | `0` in der Wertung (`Number(undefined)||0`), `10` im Setup |
| Mixicano ohne `groupMode` | `ab` |
| kein `kingCourt` | `0` |
| Court ohne `lvl` | Stufe = Court-Index (`m.lvl ?? ci`) |
| kein `courtLayout` | Standard-Anordnung |
| kein `teams` | Teams heißen „Anna & Ben“, kein Foto |
| kein `cover` | kein Titelbild |
| kein `nextPreview` | wird gezogen, sobald die Runde läuft |
| Spieler ohne `group` | `A` |
| `courtEmojis` vorhanden | ignorieren, aber nicht löschen |

---

## 8. Papierkorb (`ritmo_trash`)

Array von Turnier-Objekten, jedes mit zusätzlichem Feld:

| Feld | Typ | Bedeutung |
|---|---|---|
| `deletedAt` | Int (ms) | Zeitpunkt des Löschens |

- **Aufräumen** (`purgeTrash`, `src/utils.js:193`) beim Laden **und** vor
  jedem Schreiben: behalten wird, was `id != null` hat, ein numerisches
  `deletedAt` und `deletedAt > jetzt − 7 Tage` (`TRASH_DAYS = 7`). Sortiert
  nach `deletedAt` absteigend, höchstens **30** (`TRASH_MAX`).
- **Restzeit** (`trashDaysLeft`, `src/utils.js:203`):
  `max(0, ceil((deletedAt + 7 Tage − jetzt) / 1 Tag))`.
- **In den Papierkorb** (`toTrash`, `src/App.jsx:23764`):
  `purgeTrash([{...t, deletedAt: jetzt}, ...trash ohne gleiche id])`.
- **Zurückholen** (`restoreTrash`, `src/App.jsx:23766`): `deletedAt`
  entfernen, Turnier vorne in `ritmo_tourneys` einfügen (gleiche `id`
  ersetzt), aus dem Papierkorb nehmen.
- **Endgültig löschen**: einzeln (`purgeOne`) oder „Papierkorb leeren“
  (mit 5-s-Rückgängig, `src/App.jsx:23774`).
- Leeres Array → Schlüssel entfernt.

---

## 9. Schnellstarts (`ritmo_quickstarts`)

```json
[ { "id": "americano12", "label": "Americano", "format": "americano",
    "players": 12, "courts": 3, "winMode": "points", "roundDurationMin": 12 } ]
```

| Feld | Typ | Normalisierung (`normQuickStart`, `src/tournament.js:928`) |
|---|---|---|
| `id` | String | vorhanden behalten, sonst `'qs-' + Date.now().toString(36) + '-' + Index` |
| `label` | String | `String(label ‖ FORMATS[format].name)`, auf **24** Zeichen gekürzt |
| `format` | String | unbekannt → `americano` |
| `players` | Int | `round(Number(x) ‖ 8)`, geklemmt **4…32** |
| `courts` | Int | `round(Number(x) ‖ 1)`, geklemmt `1…max(1, floor(players/4))` |
| `winMode` | String | `'wins'` bleibt, alles andere → `'points'` |
| `roundDurationMin` | Int | `round(Number(x) ‖ 12)`, geklemmt **1…60** |

- Liste (`normQuickStarts`, `src/tournament.js:942`): kein Array → die 4
  Standardkarten; sonst `filter(Boolean)`, höchstens **12** (`QS_MAX`), jede
  normalisiert. Läuft beim Laden **und** bei jedem Speichern
  (`saveQuickStart`, `src/App.jsx:23235`).
- **Leere Liste wird gespeichert**: `[]` heißt „ich will keine
  Schnellstarts“. Nur ein fehlender Schlüssel bringt die Standardkarten.
- Standardkarten (`DEFAULT_QUICK_STARTS`, `src/tournament.js:902`):

| id | label | format | players | courts | winMode | roundDurationMin |
|---|---|---|---|---|---|---|
| `americano12` | Americano | americano | 12 | 3 | points | 12 |
| `mixicano8` | Mixicano | mixicano | 8 | 2 | points | 12 |
| `wettkampf8` | Wettkampf | mexicano | 8 | 2 | wins | 14 |
| `feierabend4` | Feierabend | americano | 4 | 1 | points | 15 |

- Abgeleitet: Unterzeile (`quickStartSub`) und Vorbelegung des
  Konfigurators (`quickStartPreset`), siehe 03, Abschnitt 12.1.

---

## 10. Namensverlauf (`ritmo_player_history`)

Array von Strings, neueste zuerst, höchstens **24**. Gepflegt bei jedem
lokalen Start (`src/App.jsx:10153`):

```
aktuelle = players.map{ name.trim() }.filter{ nicht leer && nicht /^Spieler \d+$/i }
neu      = Array(OrderedSet(aktuelle + alteListe)).prefix(24)   // erste Vorkommen gewinnen
```

Gelesen im Assistenten als Schnellauswahl („Zuletzt dabei“). Beim Übernehmen
wird der Name per `shortenName` gekürzt (03, 12.3).

---

## 11. Online-Sessions

### 11.1 `ritmo_joined` (beigetretene Session)

```json
{ "pin": "k7m2xq", "participantId": "p_k3j2h1ab", "name": "Anna" }
```

Gesetzt beim Beitreten (`JoinTournament`), `null` beim Verlassen →
Schlüssel entfernt. Damit findet die Teilnehmeransicht nach einem Neustart
zurück.

### 11.2 Session-Daten (`ritmo_sessions.data`, JSONB, nur Supabase)

Für das Verständnis der Modelle; Ablauf und Rechte stehen in 04.

```json
{
  "name": "Dienstagsrunde", "format": "americano", "winMode": "points",
  "numCourts": 2, "roundDurationMin": 12, "hostName": "Dirk",
  "mode": "mirror", "status": "playing", "allowLateJoin": true,
  "createdAt": "2026-12-29T18:00:00.000Z",
  "participants": [ { "id": "host", "name": "Dirk", "approved": true, "isHost": true, "joinedAt": "…" },
                    { "id": "p_k3j2h1ab", "name": "Anna", "approved": true, "isHost": false, "joinedAt": "…" } ],
  "tournamentState": { …Turnier-Objekt ohne Teamfotos… },
  "scoreSubmissions": [ { "roundIndex": 0, "courtId": "c1", "scoreA": 14, "scoreB": 7,
                          "submittedBy": "p_k3j2h1ab", "submitterName": "Anna",
                          "id": "sub_a8f3k2m1", "submittedAt": "…" } ],
  "readyCheck": { "roundIndex": 1, "requestedAt": "…", "confirmedBy": ["p_k3j2h1ab"] }
}
```

| Feld | Werte |
|---|---|
| `mode` | `online` (Lobby, Teilnehmer melden sich an) \| `mirror` („Live teilen“ eines lokalen Turniers) |
| `status` | `lobby` \| `playing` \| `finished` \| `ended` (Host hat Live beendet) |
| `allowLateJoin` | `true` bei `mirror`: Beitritt auch während `playing`, sofort `approved` |
| `participants[].id` | `host` oder `p_` + 8 Zeichen aus `[0-9a-z]` |
| PIN | 6 Zeichen aus `23456789abcdefghjkmnpqrstuvwxyz`; gültig ist `/^[a-z0-9]{4,12}$/` nach Kleinschreibung (`normPin`, `src/db.js:285`) |
| `tournamentState` | das Turnier-Objekt aus Abschnitt 7 (über `pubTourney`, also ohne Teamfotos) |

Doppelte Namen beim Beitreten werden ohne Rücksicht auf Groß-/Kleinschreibung
abgelehnt (`src/db.js:394`).

---

## 12. Einstellungen und Kleinkram

| Schlüssel | Format | Vorgabe | Validierung / Bedeutung |
|---|---|---|---|
| `ritmo_ring` | String | `'ritmo'` | muss eine ID aus `RINGS` sein (`ritmo`, `dramatic`, `chime`, `beacon`, `fanfare`, …, `src/audio.js:27`), sonst `'ritmo'`. Ton bei Rundenende/Timerablauf. |
| `ritmo_input` | String | `'smartphone'` | `smartphone` \| `ring` \| `presenter` (Eingabe im Single Match) |
| `ritmo_voice` | Bool | `false` | Sprachansagen an |
| `ritmo_voice_url` | String | `''` | Basis-URL der Ansage-MP3s |
| `ritmo_theme` | String | – | wird immer als `'glass'` geschrieben und nie gelesen. Auf iOS weglassen. |
| `ritmo_tablet` | Bool | `false` | Tablet-Modus: größeres Scoreboard |
| `ritmo_notify` | Object | `{matchReminder:true, tournamentAlerts:true, sound:true, vibration:true, redDot:true}` | fünf Schalter unter Einstellungen → Benachrichtigungen. Nicht zusammengeführt: ein altes Objekt mit weniger Feldern bleibt so. |
| `ritmo_rules3d` | Bool | `true` | 3D-Fassung der Regelwerk-Szenen; jeder Wert außer `false` gilt als an |
| `ritmo_sim_teams` | `{bottom:[a,b], top:[c,d]}` | `defaultTeams(profile.styleType)` (03, 10.4) | gültig nur, wenn beide Arrays genau 2 **verschiedene**, bekannte Spielstil-IDs enthalten; sonst Vorgabe |
| `ritmo_tactics` | `{<playId>: [Schritt]}` | `{}` | eigene Änderungen am Taktik-Board je Spielzug. Schritt = `{label, p:[[x,z]×4], b:[x,y,z], h}` (Meter, Netz bei z = 0). Board derzeit ausgeblendet. |
| `ritmo_tactics_wx` | String | `'sun'` | `sun` \| `rain` \| `night` \| `fog` \| `snow` |
| `ritmo_tactics_play` | String | `'globo'` | ID des gewählten Spielzugs |
| `ritmo_tactics_hint` | Bool | `false` | Hinweis „so bedienst du das Board“ schon gesehen |
| `ritmo_whatsnew` | [String] | siehe unten | IDs der gesehenen Newsletter-Ausgaben (`RELEASES[].id`, z. B. `2026-09-schnellstarts`) |

**`ritmo_whatsnew` beim Lesen** (`src/App.jsx:23230`): ist es ein Array →
nehmen. Sonst: gibt es schon ein `ritmo_profile` → `[]` (alles ungesehen);
gibt es keins (allererster Start) → alle aktuellen Release-IDs (still
abgehakt). Die nächste ungesehene Ausgabe ist die **letzte** in `RELEASES`,
deren `id` fehlt und die Folien hat (`unseenRelease`, `src/whatsNew.js:66`).

---

## 13. Ruhende Bereiche: Liga und DNA-Cup

Beide Screens existieren, sind aber derzeit nicht erreichbar (Liga: keine
Navigation dorthin; DNA-Cup: Hub-Karte hinter `false&&`). Die Daten sind der
Vollständigkeit halber beschrieben, damit ein Import sie nicht verliert. Ein
Nachbau auf iOS ist **nicht** Teil der ersten Version.

### 13.1 Liga (`ritmo_liga_state`, `ritmo_liga_sync`)

`ritmo_liga_sync`: `{pin:String, admin:Bool}` oder `null`.

`ritmo_liga_state` (`initialLigaState`, `src/liga.js:40`):

```json
{ "v": 1, "name": "RITMO DNA Liga", "clubId": null, "createdAt": null,
  "phase": "anmeldung", "week": 1,
  "participants": [ { "id": "p_x7k2m1", "userId": "uuid", "name": "Anna", "style": "toro" } ],
  "teams": [ { "id": "t_a1b2c3", "name": "", "p": ["p_x7k2m1", "p_…"], "group": "A" } ],
  "matches": [ { "id": "gAw1s1", "phase": "gruppe", "group": "A", "week": 1, "court": 1,
                 "time": "19:00", "t1": "t_…", "t2": "t_…", "s1": null, "s2": null,
                 "status": "offen", "reportedBy": null } ] }
```

| Feld | Werte |
|---|---|
| `phase` | `anmeldung` \| `gruppe` \| `viertel` \| `halb` \| `finale` \| `planung` |
| IDs | Präfix + `_` + 6 Zeichen aus `[0-9a-z]` (`rid`) |
| `teams[].group` | `A`…`D` oder `null` |
| `matches[].status` | `offen` \| `eingetragen` \| `bestaetigt` \| `streit`; nur `bestaetigt` zählt |
| Match-IDs | Gruppe `g<G>w<Woche>s<Slot>`, Viertelfinale `vf1…vf4` (mit `seed:"A1 vs B2"`), Halbfinale `hf1`,`hf2`, Finale `fin1`, Spiel um Platz 3 `platz3` (mit `title`) |
| `time` | `19:00` \| `20:15` |

Sync über `ritmo_sessions` mit `data = {kind:'liga', liga, createdAt}`.

### 13.2 DNA-Cup (`ritmo_dnacup_state`, `ritmo_dnacup_sync`, `ritmo_dnacup_court`)

- `ritmo_dnacup_sync`: `{pin}` oder `null`. Fester Admin-PIN `CUP_PIN = '1862'`.
- `ritmo_dnacup_court`: `1` \| `2` \| `3` (welcher Court dieses Tablet ist).
- `ritmo_dnacup_state` (`initialCupState`, `src/dnaCup.js:66`), gelesen nur
  wenn `v === 1`; beim Schreiben wird `createdAt` (ISO) gestempelt, falls leer:

```json
{ "v": 1, "createdAt": "2026-…", "phase": "gruppe", "activeRound": 1,
  "players": [ { "num": 1, "name": "", "style": null, "adj": 0, "inAt": null, "photo": null } ],
  "matches": [ { "id": "g1c1", "phase": "gruppe", "round": 1, "court": 1,
                 "t1": [1, 5], "t2": [2, 6], "s1": null, "s2": null, "done": false } ],
  "alert": null, "locks": { "1": false, "2": false, "3": false },
  "timer": { "sec": 600, "startedAt": null, "left": null } }
```

| Feld | Werte |
|---|---|
| `players` | genau 22, `num` 1…22 ist die Identität; `inAt` = Check-in (ms, fehlt in alten Ständen); `photo` kleines JPEG |
| `phase` | `gruppe` \| `ko` \| `hf` \| `finals` |
| `matches[].phase` | `gruppe` \| `ko` \| `courage-hf` \| `hf` \| `finals`; ab HF `bo3:true`, Finals mit `title` |
| `alert` | `{id,label,icon,ts}` oder `null`; Vorlagen in `CUP_ALERTS` |
| `timer` | `sec` = Dauer; läuft, wenn `startedAt` (ms) gesetzt; pausiert, wenn `left` gesetzt |

Sync über `ritmo_sessions` mit `data = {kind:'dnacup', cup, createdAt}`.

---

## 14. Objekte, die zwischen Komponenten wandern (nicht gespeichert)

### 14.1 Tabellenzeile (`calcLeaderboard`, `src/tournament.js:782`)

| Feld | Typ | Bedeutung |
|---|---|---|
| `id`, `name`, `color`, `sessionParticipantId` | | vom Spieler übernommen |
| `pts` | Int | echte Punkte aus bestätigten Partien |
| `wins`, `losses`, `played` | Int | Siege, Niederlagen (Unentschieden zählt als Niederlage), gespielte Partien |
| `sitOut` | Int | Pausen |
| `bonusPts`, `bonusWins` | Int | Pausen-Ausgleich |
| `adjPts`, `adjWins` | Int | Host-Korrektur (vom Spieler) |
| `totalPts` | Int | `pts + bonusPts + adjPts` |
| `totalWins` | Int | `wins + bonusWins + adjWins` |
| `posRound`, `posVal`, `posLvl`, `posCourt`, `posWon`, `posMate` | Int/Bool/Int? | nur `winMode === 'position'` (King of the Court) |

### 14.2 Rundenabschluss-Info (`roundEndInfo`, `src/App.jsx:15020`)

`{roundNo: current+1, breakdown: roundMeanBreakdown(round) | null (nur bei points), pauseMode, pausePts (?? 0), names: [Name der Pausierenden]}`.
Erscheint vor „Nächste Runde“, wenn jemand pausiert.

### 14.3 Rundenzeit-Vorschlag, Pausenstatistik

Siehe 03, Abschnitt 8.5 (`suggest`, `pauseStats`).

### 14.4 Vorbelegung aus einem Schnellstart (`quickStartPreset`)

`{name, format, winMode, numCourts, roundDurationMin, players:[{id, name, color, group?}]}` (03, 12.1).

### 14.5 Teilnehmer-Bezug in der Live-Ansicht

Ein Teilnehmer wird einem Spieler zugeordnet über
`player.sessionParticipantId == participantId`, sonst über
`player.name.lowercased() == teilnehmerName.lowercased()`.

---

## 15. Empfohlenes Swift-Modell

### 15.1 Grundsätze

1. **Codable, Wertetypen, `Sendable`.** Ein Struct je Objekt oben.
2. **Feldnamen exakt wie im JSON** (camelCase passt schon). Ausnahmen
   (`snake_case` im Match-Log) über `CodingKeys`.
3. **Tolerant dekodieren.** Jedes Feld, das in alten Daten fehlen kann, ist
   optional oder hat einen Vorgabewert in `init(from:)`. Ein kaputtes
   Einzelobjekt darf nicht die ganze Liste verwerfen: Listen mit einem
   `LossyArray`-Wrapper dekodieren, der fehlerhafte Elemente überspringt.
4. **Unbekannte Felder erhalten.** Turnier und Profil bekommen ein
   `extras: [String: JSONValue]` mit allen nicht modellierten Schlüsseln.
   So überlebt ein Export → Import → Export alte Felder (`courtEmojis`,
   `hideDna`, …).
5. **Gemischte Typen** (`matchesPlayed` als String oder Zahl,
   `tournament_id` als String oder Zahl) über kleine Enums mit eigenem
   Decoder, die beim Schreiben das Web-Format beibehalten.
6. **Zeitstempel als `Int64` (ms)** bzw. `String` (ISO), wie im Web.
7. **IDs**: Spieler-ID `Int`, Turnier-ID `String`, Court-ID `String`.

### 15.2 Hilfstypen

```swift
/// Beliebiger JSON-Wert, um unbekannte Felder verlustfrei durchzureichen.
public enum JSONValue: Codable, Hashable, Sendable {
    case null, bool(Bool), number(Double), string(String)
    case array([JSONValue]), object([String: JSONValue])
    // init(from:) / encode(to:) per singleValueContainer: null → bool → Double → String → Array → Dictionary
}

/// String oder Zahl (z. B. profile.matchesPlayed, matchlog.tournament_id).
public enum StringOrInt: Codable, Hashable, Sendable {
    case string(String), int(Int)
    public var intValue: Int { switch self { case .int(let i): i; case .string(let s): Int(s.trimmingCharacters(in: .whitespaces).prefix { $0.isNumber || $0 == "-" }) ?? 0 } }
}

/// Dekodiert ein Array und überspringt Elemente, die nicht passen.
@propertyWrapper public struct LossyArray<T: Codable & Sendable>: Codable, Sendable {
    public var wrappedValue: [T]
    // init(from:): unkeyedContainer, je Element try? decode(T.self), bei Fehler decode(JSONValue.self) und verwerfen
}

public enum Team: String, Codable, Sendable { case A, B }
```

Hinweis zu `StringOrInt.intValue`: JS `parseInt("12abc")` liefert `12`,
`parseInt("")` liefert `NaN` (→ `0`). Die Hilfsfunktion oben bildet das nach
(führende Ziffern).

### 15.3 Enums

```swift
public enum TournamentFormat: String, Codable, CaseIterable, Sendable {
    case americano, mexicano, teamamericano, teammexicano, mixicano, kingofcourt, knockout
    // Unbekannt → .americano (eigener init(from:))
}
public enum WinMode: String, Codable, Sendable { case points, wins, position }      // unbekannt/fehlt → .points
public enum PauseMode: String, Codable, Sendable { case mean, fixed, none }         // fehlt → .mean
public enum GroupMode: String, Codable, Sendable { case gender, ab }
public enum PlayerGroup: String, Codable, Sendable { case A, B }                    // fehlt → .A beim Lesen
public enum RoundPrio: String, Codable, Sendable { case variety, length }
public enum MatchFormat: String, Codable, Sendable { case bo3, americano }
public enum InputMode: String, Codable, Sendable { case smartphone, ring, presenter }
public enum StyleID: String, Codable, CaseIterable, Sendable {
    case chico, toro, individuoso, muro, fantasma, motor, hysterica                 // Reihenfolge = STYLE_ORDER
}
public enum AmWinner: String, Codable, Sendable { case A, B, draw }
```

### 15.4 Turnier

```swift
public struct Player: Codable, Hashable, Sendable {
    public var id: Int
    public var name: String
    public var color: String                  // "#RRGGBB"
    public var group: PlayerGroup?            // nil = A
    public var style: StyleID?
    public var adjPts: Int?
    public var adjWins: Int?
    public var sessionParticipantId: String?
}

public struct Court: Codable, Hashable, Sendable {
    public var id: String                     // "c0", "c1", …
    public var t1: [Int]
    public var t2: [Int]
    public var s1: Int?                        // null = nichts eingetragen; JSON muss null schreiben
    public var s2: Int?
    public var done: Bool
    public var single: Bool?
    public var lvl: Int?
    public var logged: Bool?
}

public struct Round: Codable, Hashable, Sendable {
    public var courts: [Court]
    public var sitOut: [Int]                  // fehlt → []
    public var koAdvanced: [[Int]]?
    public var koQueue: [[[Int]]]?
    public var koPhase: String?
    public var koIdle: [Int]?
}

public struct NextPreview: Codable, Hashable, Sendable {
    public var forRound: Int
    public var round: Round
}

public struct TeamMeta: Codable, Hashable, Sendable {
    public var name: String                   // "" = kein Name
    public var photo: String?                 // JPEG-DataURL
}

public struct CourtSpot: Codable, Hashable, Sendable {
    public var x: Int, y: Int
    public var vert: Bool
}

public struct Tournament: Codable, Identifiable, Sendable {
    public var id: String
    public var createdAt: Int64
    public var name: String
    public var cover: String?
    public var startTime: String?             // "HH:MM" oder ""
    public var endTime: String?
    public var roundPrio: RoundPrio?
    public var teams: [TeamMeta]?
    public var players: [Player]
    public var format: TournamentFormat       // fehlt → .americano
    public var winMode: WinMode               // fehlt → .points
    public var pauseMode: PauseMode?          // nil = .mean
    public var pausePts: Int?
    public var mixed: Bool?
    public var groupMode: GroupMode?
    public var kingCourt: Int?
    public var numCourts: Int
    public var courtNames: [String?]?         // dünn, null-Einträge erlaubt
    public var courtSingles: [Bool?]?
    public var courtLayout: [CourtSpot]?
    public var roundDurationMin: Int
    public var rounds: [Round]
    public var current: Int
    public var finished: Bool
    public var timerSecsLeft: Int?            // fehlt bei Entwürfen
    public var timerRunning: Bool?
    public var timerFinished: Bool?
    public var nextPreview: NextPreview?      // null und fehlend gleich behandeln
    public var draft: Bool?
    public var onlinePin: String?
    public var isHost: Bool?
    public var extras: [String: JSONValue] = [:]   // courtEmojis, mode, … unverändert durchreichen

    // Abgeleitete Werte (nicht kodiert):
    public var effectivePauseMode: PauseMode { pauseMode ?? .mean }
    public var effectiveGroupMode: GroupMode { groupMode ?? .ab }      // nur bei .mixicano relevant
    public var effectiveKingCourt: Int { min(max(0, kingCourt ?? 0), max(0, numCourts - 1)) }
    public var isTeamFormat: Bool { [.teamamericano, .teammexicano, .knockout].contains(format) }
}

public struct TrashedTournament: Codable, Sendable {
    public var tournament: Tournament          // flach kodiert: alle Turnierfelder + deletedAt
    public var deletedAt: Int64
}
```

`TrashedTournament` muss **flach** kodiert werden (ein Objekt mit allen
Turnierfeldern plus `deletedAt`), nicht verschachtelt: so liegt es im Web.

### 15.5 Single Match

```swift
public struct SetScore: Codable, Hashable, Sendable { public var gA: Int; public var gB: Int; public var w: Team }

public struct Bo3Config: Codable, Hashable, Sendable {
    public var setsToWin = 2, gamesPerSet = 6, tbAt = 6, tbPoints = 7
    public var noDecider = false
}

public struct Bo3Snapshot: Codable, Hashable, Sendable {   // Bo3State ohne hist, plus _t
    // gleiche Felder wie Bo3State außer hist
    public var t: Team?                                      // CodingKey "_t"
}

public struct Bo3State: Codable, Hashable, Sendable {
    public var pA = 0, pB = 0, gA = 0, gB = 0, sA = 0, sB = 0
    public var tb = false
    public var tA = 0, tB = 0
    public var winner: Team? = nil
    public var sets: [SetScore] = []
    public var deuces = 0
    public var matchTb = false
    public var cfg: Bo3Config? = nil
    public var hist: [Bo3Snapshot] = []
    public var lastT: Team? = nil                            // "_t", bleibt nach Undo stehen
}

public struct AmHistEntry: Codable, Hashable, Sendable { public var pA: Int; public var pB: Int; public var winner: AmWinner?; public var t: Team? /* "_t" */ }

public struct AmState: Codable, Hashable, Sendable {
    public var pA = 0, pB = 0
    public var winner: AmWinner? = nil
    public var limit: Int? = 21                               // kann nach Undo fehlen → beim Lesen 21
    public var hist: [AmHistEntry] = []
    public var lastT: Team? = nil
}

public struct MatchConfig: Codable, Sendable {
    public var nameA = "Team A", nameB = "Team B"
    public var format: MatchFormat = .bo3
    public var amLimit = 21
    public var players: [String]? = nil
    public var goldenPointAfter: Int? = nil
    public var timerMin: Int? = nil
}
```

### 15.6 Profil, Logs, Einstellungen

```swift
public struct QuizAnswers: Codable, Hashable, Sendable { public var q1, q2, q3, q4: String? }

public struct MatchPrefs: Codable, Hashable, Sendable {
    public var styles: [String] = [], players: [String] = []
    public var location = "", days: [String] = []
    public var from = "18:00", to = "20:00"
}

public struct Profile: Codable, Sendable {
    public var name: String = ""
    public var nickname: String?
    public var bio: String?
    public var avatar: String?
    public var wallpaper: String?
    public var playtomicLevel: Double?
    public var estimatedLevel: Double?
    public var yearsPlaying: String?
    public var frequencyPerWeek: String?
    public var playsTournaments: String?
    public var tournamentCount: String?
    public var matchesPlayed: StringOrInt?
    public var winsCount: StringOrInt?
    public var statsResetAt: Int64?
    public var handPreference: String?
    public var courtSide: String?
    public var strongestShot: String?
    public var playStyle: JSONValue?          // immer null, nur durchreichen
    public var quizAnswers: QuizAnswers?
    public var styleType: StyleID?
    public var styleType2: StyleID?
    public var onboarded: Bool?
    public var matchPrefs: MatchPrefs?
    public var extras: [String: JSONValue] = [:]   // private, hideDna, hideStats, hideMatches, …
}

public struct LevelLogEntry: Codable, Hashable, Sendable { public var t: Int64; public var v: Double }

public struct MatchLogEntry: Codable, Sendable {
    public var format: String
    public var userWon: Bool?                  // "user_won"
    public var sets: [SetScore]?
    public var tournamentId: StringOrInt?      // "tournament_id"
    public var playerNames: [String?]?         // "player_names"
    public var scoreA: Int?                    // "score_a"
    public var scoreB: Int?                    // "score_b"
    public var userTeam: Team?                 // "user_team"
    public var event: String?
    public var finishedAt: String?             // "finished_at", ISO
}

public struct QuickStart: Codable, Identifiable, Hashable, Sendable {
    public var id: String, label: String
    public var format: TournamentFormat
    public var players: Int, courts: Int
    public var winMode: WinMode               // nur .points / .wins
    public var roundDurationMin: Int
}

public struct JoinedSession: Codable, Sendable { public var pin: String; public var participantId: String; public var name: String }
public struct LoginThrottle: Codable, Sendable { public var fails = 0; public var lockUntil: Int64 = 0 }
public struct NotifySettings: Codable, Sendable { public var matchReminder = true, tournamentAlerts = true, sound = true, vibration = true, redDot = true }
public struct SimTeams: Codable, Sendable { public var bottom: [StyleID]; public var top: [StyleID] }
```

### 15.7 Speicherung auf iOS

| Web-Schlüssel | iOS-Ort | Hinweis |
|---|---|---|
| Bool-Merker, `ritmo_ring`, `ritmo_input`, `ritmo_voice*`, `ritmo_tablet`, `ritmo_rules3d`, `ritmo_skip_intro` | `@AppStorage` / `UserDefaults` | gleiche Schlüsselnamen verwenden, das erleichtert Import und Support |
| `ritmo_profile`, `ritmo_tourneys`, `ritmo_trash`, `ritmo_quickstarts`, `ritmo_matchlog`, `ritmo_level_log`, `ritmo_cfg`, `ritmo_bo3`, `ritmo_am`, `ritmo_notify`, `ritmo_player_history`, `ritmo_whatsnew`, `ritmo_joined` | je eine JSON-Datei in Application Support (`<schlüssel>.json`), atomar geschrieben | die Strukturen sind 1:1 die Web-JSONs |
| `ritmo_login_throttle` | Keychain oder `UserDefaults` | nur Abschreckung |
| `ritmo_pending_email` | `UserDefaults` | |
| `ritmo_dev_user` | entfällt | nur Debug-Builds, wenn überhaupt |
| `ritmo_theme` | entfällt | |
| `ritmo_tactics*`, `ritmo_sim_teams` | `UserDefaults` (klein) bzw. Datei | Taktik-Board ist ausgeblendet |
| `ritmo_liga_*`, `ritmo_dnacup_*` | beim Import als Rohdaten (`JSONValue`) aufheben, nicht nachbauen | ruhend |

Supabase-Session: Keychain über das Supabase-Swift-SDK, nicht
`UserDefaults`.

---

## 16. Abwärtskompatibilität und Import

### 16.1 Felder, die erhalten bleiben müssen

Diese Felder müssen gelesen **und** beim Schreiben unverändert wieder
ausgegeben werden, weil Web-Clients (Teilnehmer, Bildschirm-Anzeige) dieselben
Daten lesen oder weil ein späterer Export sie wieder braucht:

- **Turnier**: alle Felder aus 7.1, auch `color`, `courtNames` mit
  `null`-Einträgen, `courtSingles`, `lvl`, `logged`, `ko*`, `nextPreview`.
  Eine iOS-Host-Session schreibt `tournamentState` in Supabase, und die
  Web-Teilnehmeransicht liest daraus `players`, `rounds`, `current`,
  `courtNames`, `winMode`, `pauseMode`, `pausePts`, `nextPreview`,
  `timerSecsLeft`, `timerRunning`, `finished`, `teams` (nur `name`).
- **Court-ID-Format `c<Index>`**: Online-Ergebnisse (`scoreSubmissions`)
  adressieren den Court darüber.
- **`s1`/`s2` als `null`** (nicht weglassen): das Web unterscheidet „nichts
  eingetragen“ (`null`) von `0`.
- **Spieler-IDs als ganze Zahlen**, Teilnehmer-IDs als Strings.
- **Profil**: `quizAnswers`, `styleType`, `styleType2`, `playtomicLevel`,
  `estimatedLevel`, die Onboarding-Antworten, `matchesPlayed`/`winsCount`
  (als String schreiben, wie das Web nach jedem Match), `onboarded`,
  `wallpaper`, `matchPrefs` inklusive `players`, die veralteten
  `private`/`hideDna`/`hideStats`/`hideMatches` über `extras`. Das Profil
  liegt auch in Supabase; ein Web-Client liest es nach dem Login.
- **Match-Log-Zeile** in Supabase: genau die Spalten aus 5.2.

### 16.2 Felder, die gelesen, aber nicht mehr erzeugt werden

`courtEmojis`, `playStyle`, `private`, `hideDna`, `hideStats`,
`hideMatches`, `matchPrefs.players`, `ritmo_tourney` (Migration),
`ritmo_theme`, Turnier ohne `pauseMode`/`groupMode`/`kingCourt`/`lvl`/
`teams`/`courtLayout`.

### 16.3 Ablauf „Daten aus der Web-App übernehmen“

1. Datei wählen (`.json` aus „Meine Daten exportieren“).
2. Wurzel prüfen: Objekt mit `app == "RITMO Padel"` und `localStorage`
   (Objekt). Sonst abbrechen mit „Diese Datei ist kein RITMO-Export.“
3. Je Schlüssel dekodieren (tolerant, siehe 15.1). Ein Schlüssel, der nicht
   passt, wird übersprungen und gemeldet; die anderen gehen trotzdem durch.
4. Zusammenführen statt überschreiben:
   - `ritmo_tourneys`: nach `id` vereinigen; bei gleicher `id` gewinnt der
     Eintrag mit mehr Runden, bei Gleichstand der importierte.
   - `ritmo_trash`: vereinigen, dann `purgeTrash` (alte Einträge fallen raus).
   - `ritmo_matchlog`: vereinigen, nach `finished_at` sortieren, Dubletten
     (gleiche `finished_at` + `format` + `score_a/b`) entfernen, letzte 200.
   - `ritmo_level_log`: vereinigen, nach `t` sortieren, letzte 400.
   - `ritmo_quickstarts`: importierte Liste übernehmen, wenn lokal noch die
     Standardkarten stehen; sonst nach `id` vereinigen; danach
     `normQuickStarts`.
   - `ritmo_profile`: Felder des Imports nur dort setzen, wo lokal `nil`
     steht (lokale Eingaben gewinnen), außer der Nutzer wählt „Profil
     ersetzen“.
   - `ritmo_player_history`: vereinigen (importierte zuerst), letzte 24.
   - Einstellungen: übernehmen.
   - `ritmo_logged_in`, `ritmo_dev_user`, `ritmo_login_throttle`,
     `ritmo_pending_email`, `ritmo_joined`: **nicht** übernehmen
     (gerätegebunden).
5. Nach dem Import `normLayout`/`normQuickStarts`/`purgeTrash` laufen
   lassen, wie das Web es bei jeder Benutzung tut.
