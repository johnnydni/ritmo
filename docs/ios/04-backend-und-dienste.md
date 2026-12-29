# 04 · Backend und Dienste

Diese Datei beschreibt alles, was die Web-App über die reine UI hinaus tut:
Supabase (Datenbank, Auth, Realtime, Edge Function), die Live- und
Online-Turniere, OCR, PDF-Export, Audio, Eingabegeräte, Haptik, Teilen,
Kalender, Bild-Upload, Service Worker und Datenschutz. Zu jedem Punkt steht,
was auf iOS daraus wird.

Quellenangaben stehen als `src/datei:zeile` bzw. `supabase/…:zeile` und
beziehen sich auf den Stand, mit dem diese Doku eingecheckt wurde.

> **Wichtigster Satz vorab:** RITMO ist *local-first*. Matches, Turniere,
> Papierkorb, Einstellungen und das Profil liegen auf dem Gerät. Supabase
> braucht es nur für (1) das Konto, (2) den Profil-Sync, (3) das Match-Log
> für die Statistik, (4) Live-/Online-Turniere per PIN, (5) den Beta-Key bei
> der Registrierung und (6) den Cloud-Sync von DNA Cup und DNA Liga. Fällt
> Supabase aus, laufen Matches und lokale Turniere weiter.

---

## Inhalt

1. [Supabase: Projekt und Konfiguration](#1-supabase-projekt-und-konfiguration)
2. [Datenbank: Tabellen, Spalten, RLS](#2-datenbank-tabellen-spalten-rls)
3. [E-Mail-Templates](#3-e-mail-templates)
4. [Edge Function `delete-account`](#4-edge-function-delete-account)
5. [Auth](#5-auth)
6. [`src/db.js`: jede Funktion](#6-srcdbjs-jede-funktion)
7. [Live- und Online-Turniere](#7-live--und-online-turniere)
8. [OCR: Namen aus Screenshots](#8-ocr-namen-aus-screenshots)
9. [Turnier-PDF](#9-turnier-pdf)
10. [Audio: Timer-Töne, Platz-Ansagen, Sprachansage](#10-audio)
11. [Eingabemodi Ring/Presenter](#11-eingabemodi-ring-und-presenter)
12. [Haptik](#12-haptik)
13. [Wake Lock, Teilen, Kalender, Karten, Zwischenablage](#13-wake-lock-teilen-kalender-karten-zwischenablage)
14. [Bild-Upload-Pipeline](#14-bild-upload-pipeline)
15. [Service Worker, Kill-Switch, Beta-Pause, Beta-Keys](#15-service-worker-kill-switch-beta-pause-beta-keys)
16. [Datenschutz und Sicherheit, App-Store-Privacy-Labels](#16-datenschutz-und-sicherheit)
17. [Offene Punkte und Abweichungen von CLAUDE.md](#17-offene-punkte)

---

## 1. Supabase: Projekt und Konfiguration

### 1.1 So initialisiert die Web-App den Client

- `src/main.jsx:55-83`: `bootstrap()` liest `import.meta.env.VITE_SUPABASE_URL`
  und `VITE_SUPABASE_ANON_KEY`. Sind beide gesetzt, wird
  `@supabase/supabase-js` **dynamisch** importiert und
  `window.supabase = createClient(url, anonKey, {auth:{persistSession:true,
  autoRefreshToken:true, detectSessionInUrl:true}})` gesetzt.
- Fehlen die Werte, gibt es **keinen** Client (`main.jsx:73-75`, Log „No
  Supabase env vars — using mock auth“; den Mock gibt es in Wahrheit nicht
  mehr). Dann gilt:
  - `src/auth.js:50-53`: jede Auth-Methode wirft `SUPA_MISSING`
    („Authentifizierung nicht verfügbar. Bitte später erneut versuchen.“,
    `src/auth.js:15`).
  - `src/db.js:11-14`: jede DB-Funktion ist ein stilles No-op (gibt `null`,
    `[]` oder nichts zurück); nur die schreibenden Online-Funktionen werfen
    (siehe Abschnitt 6).
- In CI kommen URL und Key aus Repo-Secrets (`.github/workflows/deploy.yml`,
  siehe CLAUDE.md), lokal aus `.env.local` (gitignored).
- `detectSessionInUrl:true` ist der Grund, warum Mail-Links (Bestätigung,
  Passwort-Reset) im Web ohne eigenen Code funktionieren: supabase-js liest
  die Tokens aus der URL und feuert `SIGNED_IN` bzw. `PASSWORD_RECOVERY`.

### 1.2 Für iOS

- Paket: **supabase-swift** (Swift Package `https://github.com/supabase/supabase-swift`,
  Produkt `Supabase`).
- URL und anon-Key über eine **nicht eingecheckte** `Secrets.xcconfig`
  → `Info.plist` (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) →
  `Bundle.main.object(forInfoDictionaryKey:)`. **Niemals** echte Werte in
  Doku, Code oder Repo. Der `service_role`-/Secret-Key gehört nie in die App.
- Ein einziger Client für das App-Leben, z. B. in einem `@Observable`
  `Backend`-Objekt:

  ```swift
  let client = SupabaseClient(
      supabaseURL: URL(string: Config.supabaseURL)!,
      supabaseKey: Config.supabaseAnonKey,
      options: .init(auth: .init(
          redirectToURL: URL(string: "ritmo://auth-callback"),
          flowType: .pkce,
          autoRefreshToken: true)))
  ```
  Die Session speichert supabase-swift standardmäßig im **Keychain**
  (Web: localStorage-Schlüssel `sb-…`).
- Fehlt die Konfiguration (z. B. in einem Preview-Build), muss sich die App
  wie im Web verhalten: Auth-Screens zeigen `SUPA_MISSING`, alles Lokale
  läuft weiter, DB-Lesezugriffe liefern leer.
- **Netzwerkziele** der iOS-App (für ATS nichts Besonderes nötig, alles
  HTTPS/WSS): `https://<projekt>.supabase.co` (REST, Auth, Functions),
  `wss://<projekt>.supabase.co` (Realtime), `https://api.qrserver.com`
  (nur, wenn QR-Codes nicht lokal erzeugt werden — Empfehlung: lokal per
  CoreImage, siehe 7.10). Die Web-CSP listet genau diese Hosts
  (`index.html:29-40`).

---

## 2. Datenbank: Tabellen, Spalten, RLS

### 2.1 Wichtig: Das Hauptschema liegt nicht im Repo

`supabase/schema.sql` ist **gitignored** (`.gitignore:9`) und existiert im
Repo nicht, obwohl `src/db.js:8` und CLAUDE.md darauf verweisen. Im Repo
stehen nur `supabase/social-migration.sql` und `supabase/social-teardown.sql`.
Das Hauptschema unten ist deshalb **aus der Nutzung im Code rekonstruiert**
(Spalten, die geschrieben/gelesen werden; Fehlercodes, die erwartet werden;
Policies, auf die `social-teardown.sql` sich beruft). Vor dem Launch der
iOS-App: das echte Schema aus dem Supabase-Dashboard exportieren
(`supabase db dump --schema public`) und mit dieser Rekonstruktion
abgleichen.

### 2.2 Aktiv genutzte Tabellen

#### `ritmo_profiles` — das eigene Profil

| Spalte | Typ (rekonstruiert) | Herkunft |
|---|---|---|
| `user_id` | `uuid`, PK bzw. UNIQUE, FK → `auth.users(id)` | `upsert(…, {onConflict:'user_id'})` `src/db.js:55-61` |
| `data` | `jsonb` — das **komplette** Profilobjekt | `src/db.js:59`, gelesen `src/db.js:35,42` |
| `updated_at` | `timestamptz` | `src/db.js:60` |
| `display_name` | `text`, Cache aus `data->>'name'` (Trigger) | `supabase/social-migration.sql:31-33,35-48` |
| `is_public` | `boolean NOT NULL DEFAULT TRUE`, Cache aus `data->>'private'` | `supabase/social-migration.sql:33,40` |

- Trigger `trg_sync_profile_columns` (BEFORE INSERT OR UPDATE OF data) füllt
  `display_name = NULLIF(TRIM(data->>'name'),'')` und
  `is_public = NOT COALESCE((data->>'private')::boolean, FALSE)`
  (`supabase/social-migration.sql:35-48`). Indizes
  `ritmo_profiles_dn_idx (lower(display_name))`,
  `ritmo_profiles_public_idx (is_public)` (`:53-56`). Diese Spalten,
  Trigger und Indizes dienten nur der gelöschten Spielersuche; Teil 2 von
  `social-teardown.sql` entfernt sie (`supabase/social-teardown.sql:128-134`).
- Policies:
  - Hauptschema (rekonstruiert, laut CLAUDE.md und
    `social-teardown.sql:27-37`): Eigentümer-Policies mit
    `auth.uid() = user_id` für SELECT/INSERT/UPDATE (und vermutlich DELETE).
    Die Teardown-Datei verlangt vor Teil 1 ausdrücklich, dass mindestens eine
    Policy mit `qual ~ 'auth.uid()'` existiert.
  - `"public profile read"`: `FOR SELECT USING (is_public = TRUE)`
    (`supabase/social-migration.sql:61-63`). **Gibt den kompletten
    `data`-JSONB jedes nicht-privaten Profils an jeden mit anon-Key
    heraus** — siehe offene Punkte 17.
- Inhalt von `data`: das Profilobjekt aus `App()` (Startwert
  `src/App.jsx:23250-23268`: `name, playtomicLevel, estimatedLevel,
  yearsPlaying, frequencyPerWeek, playsTournaments, tournamentCount,
  matchesPlayed, winsCount, handPreference, courtSide, playStyle,
  strongestShot, quizAnswers{q1..q4}, styleType, avatar`) plus später
  gesetzte Felder (`onboarded` `src/App.jsx:23603-23605`, `statsResetAt`
  `src/App.jsx:23759`, `nickname`, `wallpaper`, `private`, `hideDna`,
  `hideStats`, `hideMatches` u. a.; volle Liste in 02-datenmodell.md).
  **`avatar` ist eine JPEG-DataURL (max. 256 px, `src/App.jsx:3360`) und
  landet damit im JSONB.**

#### `ritmo_matches` — Match-Log für die Statistik

| Spalte | Typ (rekonstruiert) | Herkunft |
|---|---|---|
| `id` | `uuid`/`bigint` PK (Default) | nicht im Code, vermutlich vorhanden |
| `user_id` | `uuid` FK → `auth.users(id)` | `src/db.js:89` |
| `format` | `text`: `'bo3'`, `'americano'`, `'tournament-<format>'` | `src/db.js:73,90`, `src/App.jsx:5794,14810` |
| `player_names` | `text[]` oder `jsonb` (Array von Strings) | `src/db.js:91` |
| `score_a`, `score_b` | `int`, nullable | `src/db.js:92-93` |
| `sets` | `jsonb`, nullable (Bo3: Array der Sätze) | `src/db.js:94` |
| `user_team` | `text` `'A'`/`'B'`/null | `src/db.js:95` |
| `user_won` | `boolean`, nullable | `src/db.js:96` |
| `tournament_id` | `text`, nullable (Turnier-`id` `'t-<ms>'` oder `createdAt`) | `src/db.js:97`, `src/App.jsx:14818` |
| `round_index` | `int`, nullable | `src/db.js:98` |
| `finished_at` | `timestamptz` (Client setzt `now`) | `src/db.js:99` |

- RLS (laut CLAUDE.md und `src/db.js:136-140`): `auth.uid() = user_id` für
  SELECT, INSERT, DELETE. Der Kommentar in `deleteMyMatches` sagt
  ausdrücklich, dass RLS dem Owner das DELETE erlaubt.
- Das lokale Feld `event` (Turniername bzw. „Single Match“) gibt es **nur im
  lokalen Log**, nicht in dieser Tabelle (`src/db.js:235` vs. `:88-100`;
  Kommentar `src/db.js:250`: „Supabase kennt keinen Turniernamen“).

#### `ritmo_sessions` — PIN-Sessions (Live/Online-Turnier, DNA Cup, DNA Liga)

| Spalte | Typ (rekonstruiert) | Herkunft |
|---|---|---|
| `pin` | `text`, **UNIQUE** (Insert-Kollision liefert `23505`) | `src/db.js:326-331` |
| `data` | `jsonb` — der komplette Session-Zustand | `src/db.js:328,346,364` |
| `updated_at` | `timestamptz` | `src/db.js:364` |
| `created_at` | vermutlich `timestamptz DEFAULT now()` | nicht im Code; `data.createdAt` steht im JSON (`src/db.js:321`) |

- **Öffentlich ohne Benutzerbindung** (CLAUDE.md: „public on purpose
  (PIN-protected, no PII)“). Es gibt keine `user_id`-Spalte. Lesen per
  `select('data').eq('pin',…)`, Schreiben per `update(…).eq('pin',…)`,
  Anlegen per `insert`. Die RLS-Policies müssen also anon SELECT, INSERT und
  UPDATE erlauben (rekonstruiert). Ein DELETE nutzt die App nie.
- **Realtime**: `ritmo_sessions` muss in der Publication
  `supabase_realtime` stehen, sonst kommen keine `postgres_changes`
  (`src/db.js:426-444`). Die DNA-Cup-Komponente pollt zusätzlich alle 5 s
  „falls Realtime für ritmo_sessions nicht aktiviert ist“
  (`src/App.jsx:19860-19873`).
- Es gibt **kein Aufräumen**: Sessions bleiben ewig liegen (auch beendete,
  `status:'ended'`, `src/db.js:574-582`).
- Arten von Zeilen, unterschieden am JSON:
  - Turnier-Session: `data.status` ∈ `lobby | playing | finished | ended`,
    `data.mode` ∈ `'online' | 'mirror'` (Abschnitt 7.2).
  - DNA Cup: `data.kind = 'dnacup'`, Zustand in `data.cup` (`src/db.js:446-508`).
  - DNA Liga: `data.kind = 'liga'`, Zustand in `data.liga` (`src/db.js:510-559`).

#### `ritmo_beta_keys` — Beta-Zugangsschlüssel (nur über RPC)

- Die Tabelle ist für Clients **nicht direkt erreichbar**; Zugriff nur über
  zwei `SECURITY DEFINER`-Funktionen (`src/db.js:680-695`):
  - `check_beta_key(p_code text) → boolean`: existiert der Key und ist noch
    nicht eingelöst (`src/db.js:705-713`).
  - `redeem_beta_key(p_code text, p_email text) → boolean`: verbraucht atomar;
    `false`, wenn zwischenzeitlich verbraucht (`src/db.js:718-729`).
- Spalten sind im Repo nirgends definiert. Sinnvolle Rekonstruktion:
  `code text PRIMARY KEY` (Großbuchstaben, Format laut Platzhalter
  `RITMO-XXXX-XXXX`, `src/App.jsx` Register-Eingabe), `redeemed_at
  timestamptz NULL`, `redeemed_email text NULL`, `created_at timestamptz`.
- Codes werden vor dem RPC mit `trim().toUpperCase()` normalisiert
  (`src/db.js:698-700`), E-Mail mit `trim().toLowerCase()` (`src/db.js:725`).

#### `ritmo_submissions` — Altlast

Wird nur vom unbenutzten `src/supabase.js:33-54` angesprochen (Spalten
`pin, court_id, score_a, score_b, updated_at`, Upsert auf `pin,court_id`).
Der aktive Flow legt Ergebnis-Einreichungen **im JSON der Session** ab
(`data.scoreSubmissions`, `src/db.js:588-604`). Für iOS: **nicht verwenden**.

### 2.3 Tabellen der ausgebauten sozialen Schicht

Angelegt von `supabase/social-migration.sql`, von der App nicht mehr
gelesen (`src/db.js:731-741`). Nur der Vollständigkeit halber, damit sie auf
iOS **nicht** wieder angefasst werden:

| Tabelle | Spalten | Policies |
|---|---|---|
| `ritmo_followers` | `follower_id, followee_id` (PK beide, FK auth.users CASCADE), `created_at`, CHECK ≠ | `public read USING(TRUE)`, self insert/delete (`:66-89`) |
| `ritmo_clubs` | `id uuid PK, owner_id, name, city, description, created_at, cover text` (Base64-JPEG), UNIQUE `owner_id` | public read, owner insert/update/delete (`:92-116,236-247`) |
| `ritmo_club_members` | `club_id, user_id` (PK), `role` (`member`/`admin`), `joined_at` | public read, self join/leave (`:119-138`) |
| `ritmo_bookable_matches` | `id, host_id, club_id, court_label, starts_at, duration_min (90), level_min, level_max numeric(4,2), format ('bo3'), total_slots (4), notes, created_at` | public read, host insert/update/delete (`:143-174`) |
| `ritmo_match_slots` | `match_id, slot_index` (PK), `user_id` (UNIQUE je Match), `joined_at` | public read, self join/leave (`:177-197`) |
| `ritmo_match_invites` | `id, match_id, from_user_id, to_user_id, status ('pending'/'accepted'/'declined'), created_at, responded_at` | Teilnehmer lesen, Sender insert/delete, Empfänger update (`:200-231`) |
| `ritmo_club_messages` | `id, club_id, user_id, body (1–2000 Zeichen), created_at` | nur Mitglieder lesen/schreiben (`supabase/social-migration.sql:253-288`) |
| `ritmo_chat_reads` | `user_id, club_id` (PK), `last_read_at` | `FOR ALL USING(auth.uid()=user_id)` (`:294-305`) |

### 2.4 Offener Datenbank-Nachzug: `social-teardown.sql`

Von Hand im Supabase SQL Editor auszuführen (`supabase/social-teardown.sql:9-10`):

1. **Vorher prüfen** (`:35-37`): `SELECT policyname, cmd, qual FROM
   pg_policies WHERE tablename='ritmo_profiles'` muss eine Policy mit
   `auth.uid()` liefern, sonst bricht der Profil-Sync nach Teil 1.
2. **Teil 1 — eilt** (`:55-102`): alle öffentlichen und sozialen Policies
   droppen, allen voran `"public profile read"`. RLS bleibt an; eine Tabelle
   mit RLS und ohne Policy ist für anon/authenticated dicht (`:89-92`).
   `ritmo_club_messages` aus `supabase_realtime` entfernen (`:97-102`).
3. **Teil 2 — unwiderruflich, auskommentiert** (`:114-134`): Backup ziehen,
   Zählabfrage (`:141-148`) laufen lassen, dann die acht Social-Tabellen
   droppen und `display_name`/`is_public` samt Trigger und Indizes von
   `ritmo_profiles` entfernen.

**Für den iOS-Launch Pflicht:** Teil 1 muss ausgeführt sein, bevor die
App-Store-Privacy-Angaben „Daten nicht öffentlich“ behaupten (Abschnitt 16).

### 2.5 Empfohlene DB-Verbesserungen für iOS (optional, aber empfohlen)

Die Web-App schreibt Sessions per *read-modify-write* aus dem Client
(Abschnitt 6.4). Mit einer zweiten Client-Plattform steigt die Gefahr
verlorener Updates (zwei Spieler treten im selben Moment bei → einer fehlt).
Vorschlag (muss mit dem Web abgestimmt werden, da beide dieselbe Tabelle
nutzen): Postgres-Funktionen `join_session(p_pin, p_name)`,
`submit_score(p_pin, p_sub jsonb)`, `confirm_ready(p_pin, p_pid)` mit
`SELECT … FOR UPDATE`. Bis dahin muss iOS exakt dasselbe JSON-Schema
schreiben wie das Web, sonst brechen gemischte Sessions.

---

## 3. E-Mail-Templates

Liegen unter `supabase/email-templates/` und werden **von Hand** ins
Dashboard kopiert (Authentication → Email Templates, Body im Source-Modus;
`supabase/email-templates/README.md`). Stil: dunkel `#0A0A0A`, Karte
`#141414`, Akzent `#FF7A1A`, kursive Hero-Headline, Text-Wortmarke
„RITMO ●“, tabellenbasiert, VML-Button für Outlook.

| Dashboard-Template | Datei | Betreff | Variablen |
|---|---|---|---|
| Confirm signup | `confirm-signup.html` | Bestätige deine E-Mail · RITMO | `{{ .ConfirmationURL }}`, `{{ .Email }}` |
| Invite user | `invite.html` | Du bist eingeladen · RITMO | `.ConfirmationURL`, `.Email` |
| Magic Link / OTP | `magic-link.html` | Dein Login-Link · RITMO | `.ConfirmationURL`, `.Token`, `.Email` |
| Change Email Address | `change-email.html` | Bestätige deine neue E-Mail · RITMO | `.ConfirmationURL`, `.Email`, `.NewEmail` |
| Reset Password | `reset-password.html` | Passwort zurücksetzen · RITMO | `.ConfirmationURL`, `.Token`, `.Email` |
| Reauthentication | `reauthentication.html` | Dein Bestätigungscode · RITMO | `.Token`, `.Email` |
| Security: Password/Email/Phone changed, Sign-in linked/removed, MFA added/removed | `security-*.html` (7 Dateien) | „Sicherheitshinweis: … · RITMO“ | `.Email`, `.SiteURL` |

**Für iOS:**
- `{{ .ConfirmationURL }}` führt auf den Supabase-Verify-Endpunkt, der dann
  auf die `redirect_to`-URL weiterleitet. Diese muss in Supabase unter
  Authentication → URL Configuration → **Redirect URLs** erlaubt sein. Für
  iOS kommen dazu: das Custom Scheme `ritmo://auth-callback` **oder** (besser)
  eine Universal-Link-URL `https://<domain>/auth/callback` mit
  `apple-app-site-association` (Abschnitt 5.9).
- Alternative ohne Deep Link: auf **OTP-Codes** umstellen (`{{ .Token }}` im
  Signup-/Reset-Template anzeigen, in der App `verifyOTP(email:token:type:)`).
  Das funktioniert auch, wenn die Mail auf einem anderen Gerät geöffnet wird.
- Web und iOS teilen dasselbe Supabase-Projekt und damit dieselben
  Templates. Wer den Link-Text ändert, muss an beide Plattformen denken.

---

## 4. Edge Function `delete-account`

Datei: `supabase/functions/delete-account/index.ts`. Deploy:
`supabase functions deploy delete-account` (`:4`). Aufrufer:
`auth.deleteAccount()` (`src/auth.js:122-136`).

### 4.1 Ablauf

```
Client (eingeloggt)                       Edge Function                      Supabase Auth/DB
      |  POST /functions/v1/delete-account     |                                    |
      |  Authorization: Bearer <access_token>  |                                    |
      |  (KEIN Body)                           |                                    |
      |--------------------------------------->|                                    |
      |                                        | OPTIONS? → 200 "ok" + CORS (:40)   |
      |                                        | Methode ≠ POST → 405 (:41)          |
      |                                        | env fehlt → 500 env_missing (:43-46)|
      |                                        | kein "Bearer " → 401 no_token (:48-49)
      |                                        | asUser.auth.getUser() ------------>|
      |                                        |<----------- user / Fehler ---------|
      |                                        | Fehler oder keine id               |
      |                                        |   → 401 invalid_token (:54-60)     |
      |                                        | admin (Secret-Key):                |
      |                                        |  DELETE ritmo_matches  WHERE uid ->|
      |                                        |  DELETE ritmo_profiles WHERE uid ->|
      |                                        |  Fehler ≠ 42P01 → 500 cleanup_failed (:68-76)
      |                                        |  auth.admin.deleteUser(uid) ------>|
      |                                        |  Fehler → 500 delete_failed (:84-85)
      |<--------------- 200 {ok:true} ---------| (:87)                              |
      | auth.signOut() (global)                |                                    |
      | wipeLocalData(); Reload                |                                    |
```

### 4.2 Sicherheitsregeln (bei jeder Änderung einhalten)

1. **Die User-ID kommt nie aus dem Request.** Sie wird aus dem JWT gelesen,
   und zwar per `getUser()` gegen den Auth-Server, nicht nur dekodiert
   (`:12-16,51-60`). Ein Token eines bereits gelöschten oder manipulierten
   Kontos fällt dort durch. Die Funktion nimmt deshalb **gar keinen Body**.
2. Der Secret-Key (`SUPABASE_SERVICE_ROLE_KEY`) steht nur in der
   Laufzeitumgebung der Funktion (`:45`), nie im Client.
3. Eigene Zeilen werden **vor** dem Konto gelöscht, obwohl sie per FK an
   `auth.users` hängen: ob dort `ON DELETE CASCADE` steht, weiß die Funktion
   nicht (`:18-22`). Eine fehlende Tabelle (`42P01`) bricht nicht ab, jeder
   andere Fehler schon, damit die App nicht „gelöscht“ meldet, während Daten
   noch da sind (`:70-75`).
4. Mit dem Konto fallen Sessions und Refresh-Tokens (Cascade). **Das bereits
   ausgestellte Access-Token bleibt bis `exp` gültig** (Default 1 h). Hebel:
   Dashboard → Authentication → Sessions → JWT expiry (`:78-83`,
   `src/auth.js:117-121`).
5. CORS: `Access-Control-Allow-Origin: *`, Header `authorization,
   x-client-info, apikey, content-type`, Methoden `POST, OPTIONS` (`:27-31`).
   Für iOS irrelevant, schadet aber nicht.

### 4.3 Was die Funktion nicht löscht

- `ritmo_sessions`-Zeilen, die der Nutzer als Host angelegt hat (keine
  `user_id`, also nicht zuordenbar). Sie enthalten Spielernamen.
- Einträge in den Social-Tabellen (fallen per CASCADE an `auth.users` weg,
  sofern die FKs so angelegt sind — laut Migration ja).
- `ritmo_beta_keys.redeemed_email` (falls vorhanden) — siehe offene Punkte.

### 4.4 Für iOS

```swift
struct DeleteResponse: Decodable { let ok: Bool?; let error: String? }
do {
    let r: DeleteResponse = try await client.functions.invoke(
        "delete-account", options: .init(method: .post))
    guard r.ok == true else { throw RitmoError.deleteFailed }
    try? await client.auth.signOut(scope: .global)
    LocalStore.wipeAll()          // siehe 5.8
    // App in den Zustand "frisch installiert" versetzen
} catch let FunctionsError.httpError(code, data) {
    let err = (try? JSONDecoder().decode(DeleteResponse.self, from: data))?.error
    // err == "invalid_token" → Text A, sonst Text B (siehe 5.8)
}
```

Apple verlangt die In-App-Kontolöschung (App Review Guideline 5.1.1(v)) —
die gibt es, sie muss auf iOS genauso erreichbar sein
(Einstellungen → Privatsphäre → „Konto und Daten löschen“).

---

## 5. Auth

### 5.1 Überblick der Methoden (`src/auth.js`)

| Methode | Supabase-Aufruf | Validierung | Rückgabe | Fehlertexte |
|---|---|---|---|---|
| `signUpWithEmail(email,password,phone)` `:60-77` | `auth.signUp({email,password,options:{emailRedirectTo: origin+base+'?verified=1', data:{phone}}})` | E-Mail getrimmt + klein, `EMAIL_RE`; `validatePassword`; `validatePhone` | `{needsVerification: !data.session, email}` | „Bitte gültige E-Mail eingeben“; Passwort-/Telefon-Texte unten; Supabase-`error.message` oder „Registrierung fehlgeschlagen“ |
| `signInWithEmail(email,password)` `:79-92` | `auth.signInWithPassword({email,password})` | E-Mail getrimmt + klein; beide nicht leer | Supabase `data` (`{user,session}`) | „Bitte alle Felder ausfüllen“; Supabase-Text oder „Anmeldung fehlgeschlagen“ |
| `resendVerification(email)` `:94-98` | `auth.resend({type:'signup',email})` | keine | `true` | Supabase-Text oder „Resend fehlgeschlagen“ |
| `confirmVerification()` `:100-103` | `auth.getSession()` | – | `!!session` | – (in App.jsx nicht benutzt) |
| `signOut()` `:105-107` | `auth.signOut()` (Default-Scope `global`) | – | – | schluckt Fehler |
| `deleteAccount()` `:122-136` | `functions.invoke('delete-account',{method:'POST'})`, danach `signOut()` | – | `true` | `invalid_token` → „Deine Sitzung ist abgelaufen. Bitte neu anmelden und erneut versuchen.“; sonst „Konto konnte nicht gelöscht werden. Bitte später erneut versuchen.“; `!data.ok` → „Konto konnte nicht gelöscht werden.“ |
| `requestPasswordReset(email)` `:138-146` | `auth.resetPasswordForEmail(e,{redirectTo: origin+base})` | E-Mail getrimmt + klein, `EMAIL_RE` | `true` | „Bitte gültige E-Mail eingeben“; Supabase-Text oder „Reset-Mail konnte nicht gesendet werden“ |
| `updatePassword(newPassword)` `:148-153` | `auth.updateUser({password})` | `validatePassword` | `true` | Passwort-Texte; Supabase-Text oder „Passwort konnte nicht aktualisiert werden“ |

### 5.2 Validierung

- **E-Mail** (`src/auth.js:17`): `^[^\s@]+@[^\s@]+\.[^\s@]+$`, vorher
  `trim().toLowerCase()`.
- **Passwort** (`src/auth.js:28-32`) — strenger, als CLAUDE.md sagt (dort
  „≥ 8“):
  1. Länge ≥ **10**, sonst „Passwort min. 10 Zeichen.“
  2. mindestens eine Ziffer `[0-9]`, sonst „Passwort muss mindestens eine
     Ziffer enthalten.“
  3. mindestens ein Buchstabe `[a-zA-Z]`, sonst „Passwort muss mindestens
     einen Buchstaben enthalten.“
  Beim Login wird das Passwort **nicht** validiert (nur „nicht leer“), damit
  Altkonten mit kürzerem Passwort sich anmelden können.
- **Telefon** (Pflichtfeld bei der Registrierung, nur Format, keine SMS):
  - In `Register` (`src/App.jsx:806-813`): Land aus `PHONE_COUNTRIES`
    (`src/App.jsx:485-489`: DE +49, AT +43, CH +41), Eingabe auf Ziffern
    reduziert, führende Nullen entfernt; 6–14 Ziffern, sonst „Bitte gültige
    Telefonnummer eingeben.“ → `fullPhone = dial + nat`.
  - In `auth.js` `validatePhone` (`src/auth.js:42-48`): Leerzeichen,
    `-`, `(`, `)` entfernt; leer → „Bitte Telefonnummer eingeben.“;
    Präfix nicht in `DIAL_CODES` (`['+49','+43','+41']`, `:35`) →
    „Bitte gültige Ländervorwahl wählen.“; nicht `^\+\d{8,16}$` →
    „Telefonnummer-Format ungültig.“
  - Gespeichert als **User-Metadatum** `phone` in `auth.users.raw_user_meta_data`
    (`src/auth.js:72`), nicht in `ritmo_profiles`.
- **Passwortwiederholung** (nur UI): `password !== password2` →
  „Passwörter stimmen nicht überein“ (`src/App.jsx:801-804`, `:1255`).

### 5.3 Login-Drosselung (`ritmo_login_throttle`)

Clientseitig, eskalierend, in localStorage (`src/App.jsx:454-483`):

- Zustand `{fails:number, lockUntil:ms}` unter `ritmo_login_throttle`.
- Jeder Fehlversuch: `fails += 1`. Ab `fails >= 3` Sperre
  `LOGIN_LOCK_TIERS[min(fails-3, 3)]` Minuten mit
  `LOGIN_LOCK_TIERS = [1,3,10,30]` → 3. Fehlversuch 1 min, 4. 3 min,
  5. 10 min, ab 6. jeweils 30 min (`:459,466-476`).
- Erfolgreicher Login → `{fails:0,lockUntil:0}` (`:478`, `:637`).
- UI (`Login`, `src/App.jsx:583-680`):
  - Während der Sperre: Knopf deaktiviert, Konturstil, Text
    „Gesperrt, {Rest}“; Countdown tickt alle 500 ms (`:596-603`).
  - Versuch während Sperre: „Zu viele Versuche — gesperrt für {Rest}.“ (`:631-634`)
  - Fehlversuch, der sperrt: „Zu viele Fehlversuche — gesperrt für {Rest}.“ (`:645`)
  - sonst: `{Supabase-Text}, noch {n} Versuch(e)` solange `3-fails > 0` (`:647-648`).
  - Restformat `fmtLockRemain` (`:479-483`): ≥ 60 s → `m:ss min`, sonst `Ns`.
  - Fehler lässt die Box schütteln (`shakeBox`, 0,42 s).
- Der Test-User-Bypass zählt mit (er wirft nicht, also kein Fehlversuch).
- **iOS:** gleiche Logik in `UserDefaults` (oder Keychain, damit ein
  Neuinstallieren die Sperre nicht trivial aufhebt — Web hebt sie per
  „Websitedaten löschen“ auch auf; es ist nur ein Abschreckungsmittel, die
  echte Drosselung macht Supabase serverseitig).

### 5.4 Registrierung mit Beta-Gate

```
Register: step 'key'                              Supabase
  Eingabe Beta-Key (Großbuchstaben, Platzhalter "Beta-Key (RITMO-XXXX-XXXX)")
  leer → "Bitte Beta-Key eingeben"
  checkBetaKey(code) -------------------------> rpc check_beta_key
     false → "Beta-Key ungültig oder bereits eingelöst"
     Fehler → error.message | "Beta-Key konnte nicht geprüft werden"
     true  → step 'form'  (Text: "Beta-Key bestätigt — leg jetzt dein Konto an.")
Register: step 'form'
  Passwort-Wiederholung, Telefon-Check (s. 5.2)
  checkBetaKey(betaKey) erneut ---------------> rpc check_beta_key
     false → zurück auf 'key', Felder leer,
             "Beta-Key wurde inzwischen anderweitig eingelöst — bitte neuen Key eingeben."
  auth.signUpWithEmail(email,pw,fullPhone) ---> auth.signUp (+ Bestätigungsmail)
  redeemBetaKey(betaKey,email) ---------------> rpc redeem_beta_key
     false/Fehler → nur console.warn, NICHT fatal (Konto existiert schon)
  needsVerification ? → onNeedsVerification(email) → Screen 'verify-email'
                    : → onSuccess() → loggedIn=true, onboarded=false → 'welcome'
```
Quellen: `src/App.jsx:755-848` (Kommentar zum Ablauf `:756-764`,
`tryCheckKey` `:783-798`, `tryRegister` `:800-848`), Routing
`src/App.jsx:23912-23922`.

Unter dem Formular stehen „Weiter mit Google“ / „Weiter mit Apple“ als
deaktivierte Knöpfe mit „bald“ (`AuthSoon`, `src/App.jsx:540-547`,
`:743-745`).

### 5.5 Mail-Bestätigung (`EmailVerification`) und Verified-Landing

**Warte-Screen** `EmailVerification` (`src/App.jsx:1066-1245`), Route
`verify-email`, E-Mail aus `pendingEmail` (persistiert als
`ritmo_pending_email`, `src/App.jsx:23243-23247`):

- Prüft alle **3 s** `getSession()` und hört auf `onAuthStateChange`
  (jedes Event mit Session außer `PASSWORD_RECOVERY`) (`:1081-1107`). Grund:
  klickt der Nutzer den Link im selben Browser, legt Supabase die Session im
  gemeinsamen Storage ab; der Poll deckt Nachbar-Tabs ab.
- Treffer → Zustand „bestätigt“ (grüner Haken), nach **1,4 s**
  `onVerified()` → `enterRef.current()` (`:1088-1093`, `src/App.jsx:23926-23930`).
- „Erneut senden“ mit **60 s Cooldown** (`RESEND_COOLDOWN`, `src/App.jsx:1064`,
  Countdown `:1074-1078`, `resend` `:1109-1116`). Begründung: Supabase
  drosselt Bestätigungsmails pro Adresse.
- Webmail-Knopf: `webmailFor(email)` (`src/App.jsx:1058`) mappt die Domain
  auf einen Webmailer (gmail.com, gmx.*, web.de, outlook/hotmail/live,
  yahoo, icloud/me/mac, t-online.de, posteo.de, mailbox.org;
  Tabelle `src/App.jsx:1036-1057`). **iOS:** stattdessen „Mail öffnen“ per
  `UIApplication.shared.open(URL(string:"message://")!)`, optional
  Gmail-App über `googlegmail://`.
- Links „Falsche E-Mail?“ → zurück zu Register, Anmelden → Login.

**Verified-Landing** (`VerifiedLanding`, `src/App.jsx:1323-…`): erscheint,
wenn die URL `?verified=1` trägt (Redirect aus `signUp`,
`src/auth.js:71`; State `verifyLanding` `src/App.jsx:23170-23174`). Der Splash
wird dann übersprungen (`src/App.jsx:23874`). Prüft einmal `getSession()`:
- mit Session: „Los geht's“ → URL-Parameter entfernen, `enter({fromSplash:true})`
  (lädt DB-Profil, routet nach `home` oder `welcome`);
- ohne Session (Link in anderem Browser geöffnet): Knopf führt zum Login
  (`src/App.jsx:24232-24246`). Solange die Landing sichtbar ist, routet der
  Auth-Listener nicht selbst (`verifyLandingRef`, `src/App.jsx:23402-23405`).

### 5.6 Session beim Kaltstart und der Auth-Listener

`src/App.jsx:23396-23497`, einmalig beim Mount (nur wenn `window.supabase` da ist):

1. `enter(opts)` (`:23398-23439`):
   - bricht ab, solange Verified-Landing sichtbar;
   - `setLoggedIn(true)`;
   - lädt `dbLoadProfile()`; wenn vorhanden: `setProfile({...p,...dbProfile})`
     und **onboarded aus der DB**: `dbProfile.onboarded === true` oder
     (Legacy) `styleType || playtomicLevel != null || estimatedLevel != null`;
   - korrigiert die Route nur, wenn der aktuelle Screen `login`, `register`,
     `verify-email` (außer während der Warte-Screen hält), `beta-landing`,
     `welcome`, `home` ist, oder `splash` mit `opts.fromSplash` → `home`
     bzw. `welcome`. Vom Splash wird **nicht** automatisch weitergeleitet —
     der Nutzer tippt.
2. **Kaltstart-Prüfung** `getSession()` (`:23468-23480`):
   - Session vorhanden → `currentUid` setzen, `enter()`.
   - sonst **nur dann ausloggen** (`setLoggedIn(false)`), wenn
     a) **kein `error`** zurückkam (ein fehlgeschlagener Refresh ist kein
        Beweis),
     b) **`navigator.onLine !== false`** (offline nie ausloggen — lokale
        Matches/Turniere müssen ohne Netz laufen),
     c) **kein Dev-Marker** `ritmo_dev_user` (nur unter `import.meta.env.DEV`
        gelesen; in Production fällt der Zweig beim Bundling weg).
   Ohne diesen Zweig blieb ein gelöschtes Konto in der App, und wer
   `ritmo_logged_in` von Hand setzte, brauchte gar kein Konto
   (Kommentar `:23446-23467`).
3. `onAuthStateChange` (`:23483-23495`):
   - immer `currentUid = session?.user?.id`;
   - `PASSWORD_RECOVERY` → Screen `password-recovery` (nicht `loggedIn` setzen);
   - `SIGNED_IN` → `enter()`;
   - `SIGNED_OUT` → `loggedIn = false`.

`loggedIn` selbst ist nur ein persistiertes Flag (`ritmo_logged_in`,
`src/App.jsx:23161,23590`); der Splash entscheidet danach, ob
`beta-landing`, `welcome` oder `home` kommt (`src/App.jsx:23874-23885`).

**Dev-Bypass** `ritmo` / `padelhaus`: nur `import.meta.env.DEV`
(`src/auth.js:86-88`), liefert `{user:{email:'ritmo@test.local',provider:'test'}}`.
Login setzt dann (nur DEV) `ritmo_dev_user=true`, `onboarded=true` und geht
nach `home` (`src/App.jsx:23891-23904`). **iOS:** nur in `#if DEBUG`
kompilieren, nie in Release/TestFlight.

### 5.7 Passwort vergessen / Recovery

- **Anstoß** an zwei Stellen, beide per `auth.requestPasswordReset(email)`:
  - Login-Screen, Inline-Flow „Passwort vergessen?“ (`src/App.jsx:605-627`).
  - Einstellungen → Sicherheit, „Reset-Link senden“ an die Konto-E-Mail
    (`SettingsSicherheit`, `src/App.jsx:17408-17447`). Flash:
    „Reset-Link an {email} gesendet. Schau in dein Postfach.“ Passwort ändern
    geht **bewusst nur über den Mail-Link** (`:17433-17437`), damit eine
    offene Session auf einem fremden Gerät das Passwort nicht still ändern
    kann.
- **Rückweg:** Link → `redirectTo = origin + base` → supabase-js erkennt den
  Recovery-Token (`detectSessionInUrl`) → Event `PASSWORD_RECOVERY` → Screen
  `PasswordRecovery` (`src/App.jsx:1248-1311`): zwei Felder (Platzhalter
  „Neues Passwort (mind. 10 Zeichen, 1 Ziffer)“, „Passwort bestätigen“),
  `auth.updatePassword(pw)`, danach `loggedIn=true`, Route `home`/`welcome`
  (`src/App.jsx:23932-23933`).
- Einstellungen → Sicherheit zeigt E-Mail und `last_sign_in_at` aus
  `auth.getUser()` (`src/App.jsx:17414-17426`) und bietet „Alle Sessions
  beenden“: `signOut({scope:'global'})`, `ritmo_skip_intro=false`, Flash,
  nach 1,5 s Reload (`:17449-17465`).

### 5.8 Logout und Konto löschen

- **Logout** (Einstellungen): `auth.signOut()` (Fehler geschluckt),
  `loggedIn=false`, `ritmo_skip_intro=false` (Splash wieder in voller Länge),
  Route `login` (`src/App.jsx:24033-24038`). **Lokale Daten bleiben**
  (Profil, Turniere, Papierkorb) — gewollt, local-first.
- **Konto löschen** (`SettingsKonto`, `src/App.jsx:17574-…`): Eingabe
  „LÖSCHEN“ (Vergleich `trim().toUpperCase()==='LÖSCHEN'`, `:17578`) schaltet
  den Knopf frei → `auth.deleteAccount()` → `onDeleted`:
  `wipeLocalData()` und **harter Reload** auf die Basis-URL
  (`src/App.jsx:24060-24074`). Fehler erscheinen in der Karte.
- `wipeLocalData()` (`src/utils.js:41-51`): löscht jeden localStorage-Schlüssel
  mit Präfix **`ritmo_`** (über den Präfix, nicht über eine Liste, damit kein
  neuer Schlüssel vergessen wird). Fremde Schlüssel (`sb-…` von Supabase)
  bleiben; die räumt `signOut` auf.
- **iOS-Entsprechung `LocalStore.wipeAll()`:**
  1. alle App-Dateien (SwiftData-Store bzw. JSON-Dateien im
     Application-Support-Verzeichnis) löschen,
  2. alle `UserDefaults`-Schlüssel mit Präfix `ritmo_` entfernen (oder die
     ganze Suite `removePersistentDomain(forName:)`),
  3. Keychain-Einträge der App (Supabase-Session übernimmt `signOut`),
  4. Caches (OCR-Modelle sind Systemteil, nichts zu tun),
  5. App-Zustand auf „frisch installiert“ zurücksetzen (Root-View neu
     aufbauen statt Neustart; Web macht Reload aus demselben Grund: zwei
     Dutzend Zustände hängen an Daten, die es nicht mehr gibt).

### 5.9 Mapping auf supabase-swift

| Web (`supabase-js`) | iOS (`supabase-swift`) |
|---|---|
| `auth.signUp({email,password,options:{emailRedirectTo,data:{phone}}})` | `try await client.auth.signUp(email:, password:, data: ["phone": .string(ph)], redirectTo: URL(string:"https://<domain>/auth/callback?verified=1"))` → `AuthResponse` (`.session == nil` ⇒ needsVerification) |
| `auth.signInWithPassword` | `try await client.auth.signIn(email:, password:)` |
| `auth.resend({type:'signup',email})` | `try await client.auth.resend(email:, type: .signup)` |
| `auth.getSession()` | `try await client.auth.session` (wirft ohne Session; **Fehlerart unterscheiden**: `AuthError.sessionMissing` ⇒ ausloggen, Netzwerkfehler ⇒ nicht ausloggen, siehe 5.6) |
| `onAuthStateChange` | `for await (event, session) in client.auth.authStateChanges { … }` (`.signedIn`, `.signedOut`, `.passwordRecovery`, `.initialSession`, `.tokenRefreshed`) |
| `auth.signOut()` / `{scope:'global'}` | `try await client.auth.signOut(scope: .global)` |
| `resetPasswordForEmail(e,{redirectTo})` | `try await client.auth.resetPasswordForEmail(e, redirectTo: URL(string:"https://<domain>/auth/callback"))` |
| `updateUser({password})` | `try await client.auth.update(user: UserAttributes(password: pw))` |
| `auth.getUser()` | `try await client.auth.user()` (`.email`, `.lastSignInAt`) |
| `functions.invoke('delete-account',{method:'POST'})` | `client.functions.invoke("delete-account", options: .init(method: .post))` |
| `rpc('check_beta_key',{p_code})` | `try await client.rpc("check_beta_key", params: ["p_code": code]).execute().value as Bool` |
| `detectSessionInUrl` | `.onOpenURL { url in Task { try await client.auth.session(from: url) } }` |

**Deep Links statt Redirect-URLs:**
- Empfehlung: **Universal Links** auf die bestehende Web-Domain
  (z. B. `https://<domain>/auth/callback`, `/?join=…`, `/?display=…`).
  `apple-app-site-association` unter `/.well-known/` der Domain ausliefern
  (GitHub Pages: Datei in `public/.well-known/` legen; Pages liefert sie mit
  `application/json` nur, wenn sie ohne Endung korrekt erkannt wird — ggf.
  per Custom Domain/Proxy prüfen). Vorteil: dieselbe Mail öffnet am iPhone
  mit App die App, ohne App die Web-App.
- Fallback: Custom Scheme `ritmo://`. Beide in Supabase → Redirect URLs
  eintragen.
- Die Web-Logik „`?verified=1` ⇒ Verified-Landing“ wird zu: Callback-URL mit
  `type=signup` bzw. Query `verified=1` ⇒ nach `session(from:)` die
  Bestätigt-Ansicht zeigen; `type=recovery` ⇒ Passwort-neu-Screen.
- `?join=PIN` und `?display=PIN` laufen über denselben URL-Handler
  (Abschnitt 7.9).

**Sign in with Apple:**
- Die Web-App zeigt Google und Apple nur als „bald“. **Guideline 4.8:**
  Sobald ein Drittanbieter-Login (Google) angeboten wird, muss auch ein
  gleichwertiger datenschutzfreundlicher Login (praktisch: Sign in with
  Apple) angeboten werden. Reines E-Mail/Passwort braucht ihn nicht.
- Umsetzung: `ASAuthorizationAppleIDProvider` → `identityToken` →
  `client.auth.signInWithIdToken(credentials: .init(provider: .apple,
  idToken: token, nonce: rawNonce))`; im Supabase-Dashboard den Apple-Provider
  mit Services-ID/Bundle-ID aktivieren.
- Achtung Beta-Gate: Apple-Login umgeht den Beta-Key-Schritt, wenn man ihn
  nicht davorschaltet. Und: Apple-Konten haben keine Telefonnummer — die
  Pflicht-Telefonnummer der Registrierung müsste dann entfallen oder nachgefragt
  werden (Entscheidung offen, siehe 17).

---

## 6. `src/db.js`: jede Funktion

Gemeinsame Helfer:
- `sb()` (`:11-14`): `window.supabase` oder `null` (wirft nicht).
- `currentUserId()` (`:16-23`): `auth.getUser()` → `user.id` oder `null`
  (Fehler geschluckt). **Achtung:** `getUser()` ist ein Netzaufruf an den
  Auth-Server; jede Profil-/Match-Funktion macht also zwei Requests. iOS:
  `client.auth.currentUser?.id` (lokal) genügt, RLS prüft serverseitig.

### 6.1 Profil

| Funktion | Query | Rückgabe | Fehler | Aufrufer |
|---|---|---|---|---|
| `loadProfile()` `:27-47` | `from('ritmo_profiles').select('data').eq('user_id',uid).maybeSingle()` | `data.data` oder `null` | `console.warn`, `null` | `enter()` `src/App.jsx:23409` |
| `saveProfile(profile)` `:49-66` | `upsert({user_id,data:profile,updated_at:now},{onConflict:'user_id'})` | – | `console.warn` | debounced **800 ms** nach jeder Profiländerung, nur wenn `loggedIn` (`src/App.jsx:23608-23614`) |

Konfliktregel: **letzter Schreiber gewinnt**, ganzes Objekt. Beim Login wird
das DB-Profil über das lokale gelegt (`{...lokal, ...db}`,
`src/App.jsx:23411`), danach schreibt der Debounce das zusammengeführte
Objekt zurück.

### 6.2 Match-Log und Statistik

| Funktion | Query/Verhalten | Rückgabe | Fehler |
|---|---|---|---|
| `logMatch(match)` `:82-105` | `insert` in `ritmo_matches` (Spalten s. 2.2), `finished_at = now` | – | `console.warn`; ohne Client/uid No-op |
| `loadMatchStats()` `:113-134` | `select('format,score_a,score_b,user_team,user_won,sets,finished_at,tournament_id').eq('user_id',uid).order('finished_at',{ascending:false}).limit(200)` → `computeStats` | Statistikobjekt oder `null` | `null` |
| `deleteMyMatches()` `:141-152` | `delete().eq('user_id',uid)` | – | `console.warn` |
| `logMatchLocal(match)` `:220-240` | hängt an `ritmo_matchlog` (localStorage) an: `format,user_won,sets,tournament_id,player_names,score_a,score_b,user_team,event,finished_at`; behält die **letzten 200** | – | still |
| `loadMatchStatsLocal()` `:241-246` | `computeStats` über das lokale Log (umgedreht: neueste zuerst) | Objekt oder `null` bei leerem Log | – |
| `loadMatchHistory()` `:252-269` | Supabase wie `loadMatchStats`, aber Spalten `format,player_names,score_a,score_b,sets,user_team,user_won,finished_at,tournament_id`; **nur wenn ≥ 1 Zeile**, sonst lokales Log (neueste zuerst) | Array | Fallback lokal |
| `clearMatchLog()` `:270-272` | `ritmo_matchlog` entfernen | – | still |

`computeStats(rows)` (`:154-206`), `rows` neueste zuerst:
- `matches = rows.length`; `wins` = `user_won===true`; `losses` = `===false`;
  `winRate = round(wins/total*100)` (0 bei 0).
- `formTrend`: die letzten 12, älteste→neueste, Sieg 5 / Niederlage 1 / sonst 3.
- `weeklyMatches`: 7 Fenster à 7 Tage rückwärts ab jetzt, Index 0 = ältestes;
  `weekDays = ['M','D','M','D','F','S','S']` (reine Beschriftung).
- `avgSets`: Mittel der `sets.length` über `format==='bo3'` mit Array, eine
  Nachkommastelle als **String** (`'0'` ohne Daten).
- Turnier-Erkennung: `tournament_id != null` **oder** `format` beginnt mit
  `'tournament-'`; `singleMatches = total - tournamentMatches`;
  `tournaments` = Anzahl verschiedener `tournament_id`.

**Wer loggt wann:**
- Single Match (`src/App.jsx:5785-5813`): beim Übergang `winner: null → Wert`
  (Ref verhindert Doppel-Log beim Wiederöffnen). `logMatch` +
  `logMatchLocal` mit `format: bo3|americano`, `player_names: cfg.players ||
  [nameA,nameB]`, `score_a/b` = Sätze (Bo3) bzw. Punkte (Americano),
  `user_team:'A'` (Konvention: Nutzer ist im Single immer Team A),
  `event:'Single Match'`; danach `onMatchLogged({userWon})`.
- Turnier (`src/App.jsx:14790-14835`): jeder Court mit `done && !logged`
  wird geloggt und `logged:true` markiert. Der Nutzer ist per Annahme
  **`players[0]`**; `user_team` = A/B je nach `t1/t2`, sonst `null`.
  `logMatch` immer; `logMatchLocal` und `onMatchLogged` nur, wenn der Nutzer
  in dem Match spielte. `tournament_id = tourney.id || createdAt`,
  `round_index`, `event = tourney.name`.
- `onMatchLogged` (`src/App.jsx:23823-23830`) zählt
  `profile.matchesPlayed` (+1) und `winsCount` (+1 bei Sieg) als Strings hoch
  — fließt ins Level-Estimate.
- „Spiele & Statistik zurücksetzen“ (`resetStats`, `src/App.jsx:23752-23760`):
  Scoreboards zurück, `clearMatchLog()`, `deleteMyMatches()`, danach
  `matchesPlayed=0, winsCount=0, statsResetAt=now`.
- Lesen: Profil-Statistik `dbLoadMatchStats() || dbLoadMatchStatsLocal() ||
  PROFILE_STATS_EMPTY` (`src/App.jsx:3216-3217`); Match-Verlauf
  `dbLoadMatchHistory()` (`src/App.jsx:3866`).

**iOS:** dasselbe Doppel-Logging (Server + lokal). Lokal als
`[MatchLogEntry]` (max. 200) im App-Speicher. `computeStats` als reine
Funktion in `RitmoCore` mit Tests.

### 6.3 PIN-Helfer

- `normPin(s)` (`:285-288`): `String(s).trim().toLowerCase()`; gültig nur
  `^[a-z0-9]{4,12}$`, sonst `null`. **Alles von außen** (URL-Parameter, QR,
  Eingabe beim Monitor) läuft hier durch, bevor es in einen Realtime-Filter
  oder Kanalnamen kommt.
- `genPin()` (`:290-299`, privat): 6 Zeichen aus
  `23456789abcdefghjkmnpqrstuvwxyz` (31 Zeichen, ohne 0/o/1/l/i) per
  `Math.random`. iOS: `SystemRandomNumberGenerator` (`.randomElement()`).

### 6.4 Online-Turnier (Tabelle `ritmo_sessions`)

Alle Mutationen außer `createOnlineTournament` sind **read-modify-write**:
`fetchOnlineTournament` → JSON ändern → `updateOnlineTournament` (ganzes
`data` überschreiben). Nicht atomar; gleichzeitige Schreiber können sich
gegenseitig überschreiben.

| Funktion | Verhalten | Rückgabe | Fehler |
|---|---|---|---|
| `createOnlineTournament(data)` `:306-337` | `sessionData = {...data, status: data.status||'lobby', participants: hostName ? [{id:'host',name:hostName,approved:true,isHost:true,joinedAt}] : [], createdAt}`; bis zu **5** Versuche `insert({pin:genPin(),data})`; bei `23505` neuer PIN | PIN | ohne Client: „Online-Modus nicht verfügbar.“; anderer Fehler: „Tournament konnte nicht erstellt werden.“; 5 Kollisionen: „Konnte keinen freien PIN finden, bitte erneut versuchen.“ |
| `fetchOnlineTournament(pin)` `:340-355` | `select('data').eq('pin',pin.toLowerCase()).maybeSingle()` | `data` oder `null` (auch bei Fehler) | still |
| `updateOnlineTournament(pin,data)` `:358-370` | `update({data,updated_at:now}).eq('pin',…)` | – | `console.warn` (wirft nicht!) |
| `joinOnlineTournament(pin,username)` `:377-405` | Name getrimmt; Session laden; `status` ≠ `lobby` und kein `allowLateJoin` → Fehler; Name (case-insensitiv) schon in `participants` → Fehler; neue id `'p_' + 8 Zeichen base36`; `approved = !!allowLateJoin`; anhängen und schreiben | participantId | „Online-Modus nicht verfügbar.“, „Bitte gib einen Namen ein.“, „Tournament nicht gefunden — PIN prüfen.“, „Dieses Tournament läuft bereits oder ist beendet.“, „Dieser Name ist schon vergeben.“ |
| `leaveOnlineTournament(pin,pid)` `:412-420` | entfernt Teilnehmer **und** seine `scoreSubmissions` (`submittedBy===pid`); idempotent | – | still |
| `subscribeToTournament(pin,onChange)` `:426-444` | `normPin`; Kanal `'ritmo-session-'+p`, `postgres_changes` `event:'*'`, `schema:'public'`, `table:'ritmo_sessions'`, `filter:'pin=eq.'+p`; ruft `onChange(payload.new.data)` | Cleanup-Funktion (`removeChannel`) | ungültige PIN/kein Client: No-op-Cleanup |
| `publishTournamentState(pin,ts)` `:567-571` | `data.tournamentState = ts` | – | still, wenn Session fehlt |
| `endOnlineTournament(pin)` `:578-582` | `data.status = 'ended'` (Zeile bleibt, Ergebnisse abrufbar) | – | still |
| `submitScore(pin,sub)` `:588-604` | entfernt frühere Einreichung desselben `submittedBy` für denselben `courtId`+`roundIndex`; hängt `{...sub, id:'sub_'+8, submittedAt}` an `scoreSubmissions` | Submission-id | „Tournament nicht gefunden.“ |
| `approveScore(pin,subId,a,b)` `:611-633` | setzt im `tournamentState.rounds[sub.roundIndex]` den Court `id===sub.courtId` auf `s1:a, s2:b, done:true`; entfernt die Submission | – | still |
| `rejectScore(pin,subId)` `:636-641` | entfernt die Submission | – | still |
| `sendReadyCheck(pin,roundIndex)` `:647-658` | `readyCheck = {roundIndex, requestedAt, confirmedBy:[]}` | – | still |
| `confirmReady(pin,pid)` `:661-670` | `pid` an `readyCheck.confirmedBy` anhängen (nicht doppelt) | – | still |
| `clearReadyCheck(pin)` `:673-678` | `readyCheck` aus `data` entfernen | – | still |

### 6.5 DNA Cup / DNA Liga Cloud-Sync

Gleiche Tabelle, Merge-Write-Muster („fetch fresh → Mutatoren anwenden →
zurückschreiben“, damit z. B. ein Court-Score nicht gegen einen gleichzeitigen
Check-in verliert; `src/db.js:446-453`):

| Funktion | Verhalten | Fehler |
|---|---|---|
| `createCupSync(cupState)` `:456-472` | `insert({pin, data:{kind:'dnacup', cup, createdAt}})`, 5 Versuche | „Cloud-Sync nicht verfügbar — keine Verbindung.“, „Cloud-Sync konnte nicht erstellt werden.“, „Kein freier Code gefunden — bitte erneut versuchen.“ |
| `fetchCupSync(pin)` `:475-478` | `data.cup`, wenn `kind==='dnacup'`, sonst `null` | – |
| `pushCupSync(pin,mutators)` `:485-501` | frisch lesen, `kind` prüfen, `cup = mutators.reduce`, `update` | wirft `SYNC_OFFLINE`, `SYNC_GONE` oder den Supabase-Fehler |
| `subscribeCupSync(pin,onChange)` `:504-508` | `subscribeToTournament`, filtert `kind==='dnacup'` | – |
| `createLigaSync` / `fetchLigaSync` / `pushLigaSync` / `subscribeLigaSync` `:514-559` | identisch mit `kind:'liga'`, Zustand `data.liga`; Fehlertext beim Anlegen „Liga konnte nicht erstellt werden.“ | wie oben |

Nutzung in App.jsx: lokale Änderungen sofort, Cloud **debounced 700 ms** in
einer Queue, Batches per `push*Sync`; bei Fehler zurück in die Queue.
Eingehend: Realtime + Poll alle **5 s** (Cup, `src/App.jsx:19860-19873`) bzw.
**6 s** (Liga, `src/App.jsx:20218-20226`); während eigene Änderungen warten,
wird statt zu pollen geflusht. Fremder Remote-Stand wird mit den noch
wartenden lokalen Mutatoren überlagert (`withPending`). Cup-Zustände ohne
`v===1` werden verworfen (`src/App.jsx:19821`). Codes lokal unter
`ritmo_dnacup_sync` / `ritmo_liga_sync`. Details zu Cup/Liga-Inhalten:
06b-screens-turnier.md.

### 6.6 Beta-Keys

`checkBetaKey(code)` und `redeemBetaKey(code,email)` siehe 2.2 und 5.4.
Beide **werfen** ohne Client („Verbindung nicht verfügbar.“), damit die
Registrierung nicht still am Gate vorbeirutscht (`src/db.js:702-707`). Leerer
Code: „Bitte Beta-Key eingeben.“ Supabase-Fehler: `error.message` bzw.
„Beta-Key-Prüfung fehlgeschlagen.“ / „Beta-Key konnte nicht eingelöst werden.“

---

## 7. Live- und Online-Turniere

### 7.1 Zwei Wege in dieselbe Maschine

| | **Live teilen** (Mirror) | **Online-Turnier** (Lobby) |
|---|---|---|
| Start | laufendes lokales Turnier → Werkzeug-Fach „Live teilen“ | Konfigurator, Modus „online“ → Start |
| `data.mode` | `'mirror'` | `'online'` |
| Anfangsstatus | `'playing'` | `'lobby'` |
| `allowLateJoin` | `true` (Beitritt jederzeit, sofort `approved`) | nicht gesetzt (Beitritt nur in der Lobby, Host gibt frei) |
| Spielerliste | steht beim Host (`tournamentState.players`), Spieler wählen sich aus | entsteht aus den freigegebenen Teilnehmern |
| Quelle | `src/App.jsx:14761-14777` | `src/App.jsx:10884-10900`, Lobby `11020-11283` |

In beiden Fällen bekommt das lokale Turnier `onlinePin` und `isHost:true`,
und ab dann läuft **dieselbe** Host-Maschinerie in `TournamentPlay`
(Publish-Loop, Score-Anfragen, Ready-Check; `src/App.jsx:14698-14786`).

### 7.2 Das Session-JSON (`ritmo_sessions.data`)

```jsonc
{
  // Kopf (createOnlineTournament)
  "name": "Dienstag",             // nur Mirror
  "format": "americano",          // Formatschlüssel, s. 03-spiellogik
  "winMode": "points",            // points | wins | position
  "numCourts": 3,
  "roundDurationMin": 12,
  "hostName": "Dirk",             // nur Online (Lobby)
  "mode": "mirror",               // mirror | online
  "status": "playing",            // lobby | playing | finished(ungenutzt) | ended
  "allowLateJoin": true,          // nur Mirror
  "createdAt": "2026-…Z",

  // Teilnehmer (Handys, die per PIN beigetreten sind)
  "participants": [
    {"id":"host","name":"Dirk","approved":true,"isHost":true,"joinedAt":"…"}, // nur Online
    {"id":"p_k3j9x2ab","name":"Anna","approved":true,"isHost":false,"joinedAt":"…"}
  ],

  // Turnierstand vom Host (pubTourney(tourney)), s. 7.4
  "tournamentState": { "players":[…], "rounds":[…], "current":2, "timerSecsLeft":431,
                       "timerRunning":true, "nextPreview":{"forRound":2,"round":{…}}, … },

  // Ergebnis-Einreichungen der Spieler
  "scoreSubmissions": [
    {"id":"sub_8f2k1m0q","roundIndex":2,"courtId":"…","scoreA":14,"scoreB":7,
     "submittedBy":"p_k3j9x2ab","submitterName":"Anna","submittedAt":"…"}
  ],

  // Bereitschaftsabfrage
  "readyCheck": {"roundIndex":2,"requestedAt":"…","confirmedBy":["p_k3j9x2ab"]}
}
```

**Für iOS:** als `Codable`-Struct mit optionalen Feldern abbilden und
**unbekannte Felder erhalten** (z. B. `[String: AnyJSON]`-Rest oder das ganze
JSON als `AnyJSON` halten und nur gezielt ändern). Sonst löscht ein iOS-Host
beim Read-modify-write Felder, die ein neueres Web-Frontend gesetzt hat.

### 7.3 Online-Turnier mit Lobby (Sequenz)

```
Host (Konfigurator, Modus online)        ritmo_sessions                 Spieler-Handy
 createOnlineTournament({format,winMode,numCourts,roundDurationMin,
   hostName: profile.name||'Host', mode:'online'}) --insert--> status 'lobby'
 → Screen 'online-lobby' (PIN groß, QR, Teilnehmerliste)
 fetch + subscribe(pin) <---------------- Realtime ----------------
                                                            JoinTournament:
                                                            PIN eingeben/scannen
                                          <--- fetch ------ lookupPin
                                                            (keine Spielerliste → Freitext 'name')
                                          <--- RMW -------- joinOnlineTournament(pin,name)
                                                             approved:false → Status 'waiting'
 Realtime: neuer Teilnehmer (pending) <---
 Freigeben/Ablehnen/Entfernen:
 updateOnlineTournament(participants') --> 
                                          ---- Realtime --> me.approved → 'approved'
                                                             me fehlt → 'rejected'
 "Turnier starten" (≥ 4 freigegebene; Team-Formate gerade Zahl):
   players = approved.map((p,i)=>({id:i,name,color:PCOLS[i%len],sessionParticipantId:p.id}))
   r0 = genRound(format, players, {leaderboard, maxCourts:numCourts, meetLog})
   tourneyState = {players,format,winMode,numCourts,roundDurationMin,rounds:[r0],
                   current:0,finished:false,timerSecsLeft:min*60,timerRunning:false,
                   timerFinished:false,onlinePin:pin,isHost:true}
   update({...session,status:'playing',tournamentState}) -->
   startTourney(tourneyState) → TournamentPlay (Host-Maschinerie, 7.5)
                                          ---- Realtime --> status 'playing' → TournamentParticipantView
```
Quellen: Lobby `src/App.jsx:11020-11124` (Laden/Abo `:11026-11032`,
Freigabe `:11063-11075`, `canStart` `:11078`, Start `:11079-11124`; der
Host-Teilnehmer zählt bei `approved` mit), Routing `src/App.jsx:24089-24097`,
Join `src/App.jsx:12595-12700`.

Fehlertexte Lobby-Start: „Zu wenige Teams für dieses Format.“ oder
`e.message` bzw. „Start fehlgeschlagen.“. Konfigurator: „Konnte Tournament
nicht erstellen.“

### 7.4 Live teilen (Mirror) und der Publish-Loop

```
Host: TournamentPlay → Werkzeug "Live teilen" (openLiveShare)
  LiveShareSheet öffnet sofort; falls noch keine Session:
  createOnlineTournament({name,format,winMode,numCourts,roundDurationMin,
                          mode:'mirror',status:'playing',allowLateJoin:true}) --> insert
  publishTournamentState(pin, pubTourney(tourney))                            --> RMW
  tourney.onlinePin = pin, tourney.isHost = true
  Fehler → "Live-Session konnte nicht erstellt werden — Internetverbindung prüfen."

  Publish-Loop (useEffect auf [isOnline, tourney]):
    jede Änderung am Turnierobjekt → setTimeout 500 ms → publishTournamentState
    (Debounce: neue Änderung innerhalb 500 ms verwirft den alten Timer)
    Der Rundentimer ändert timerSecsLeft jede Sekunde → effektiv 1 Publish/s,
    solange die Uhr läuft.

  Abo (nur lesend, gegen Feedback-Schleife):
    fetch + subscribe → nur scoreSubmissions, readyCheck, participants übernehmen,
    NIE tournamentState zurücklesen.

  Turnier beenden (endTournament):
    finished=true, timerRunning=false lokal
    SOFORT publishTournamentState(pin, pubTourney({...tourney,finished:true,timerRunning:false}))
    (der verzögerte Loop hängt an TournamentPlay und wäre mit dem Screenwechsel weg)
    → Endstand

  Live beenden (endLiveShare, Knopf im Sheet mit Rückfrage):
    onlinePin/isHost vom Turnier lösen (Loop stoppt), endOnlineTournament(pin) → status 'ended'
```
Quellen: `src/App.jsx:14698-14786` (Abo `:14709-14725`, Loop `:14727-14734`,
`openLiveShare` `:14761-14777`, `endLiveShare` `:14781-14786`), Timer
`src/App.jsx:14901-14921`, `endTournament` `src/App.jsx:15029-15036`.

**`pubTourney`** (`src/App.jsx:2382`): `t.teams` → nur `{name}` je Team, die
**Teamfotos werden entfernt** (20–30 kB, der Stand geht im Sekundentakt raus).
Sonst wird das **komplette Turnierobjekt** gesendet — inklusive `cover`
(kann eine eigene JPEG-DataURL bis 800 px sein, siehe offene Punkte),
`courtNames`, `courtLayout`, `nextPreview`, `onlinePin`, `isHost`.

**iOS-Empfehlung für den Publish-Loop:**
- Nicht an `objectWillChange` jeder Kleinigkeit hängen, sondern explizit:
  `publish()` mit 500-ms-Debounce (`Task.sleep` + Cancel), dazu ein
  1-s-Tick, solange die Uhr läuft.
- `pubTourney`-Entsprechung: Teamfotos **und** eigene Cover-Fotos entfernen
  (nur mitgelieferte Motivnamen senden).
- Beim App-Wechsel in den Hintergrund den letzten Stand sofort senden; der
  Timer hält im Web, wenn der Host-Tab schläft — auf iOS ebenso (keine
  Hintergrundausführung nötig; die Anzeige extrapoliert max. 3 s).
- **Sofort senden** bei: Turnier beenden, Rundenwechsel, Ergebnis
  bestätigen (nicht auf den Debounce warten).

### 7.5 Host-Seite während des Turniers

- **Score-Anfragen** (nur `isOnline`): Karte „Score-Anfragen (n)“ mit den
  Einreichungen der laufenden Runde (`src/App.jsx:15330-15342`), je Zeile
  `PendingSubmissionRow` (`src/App.jsx:12993-…`): Teams, eingereichter
  Stand (editierbar), „Übernehmen“ → `approveScore` **und** sofort lokal
  `s1/s2/done` setzen (`onApprove`, `src/App.jsx:14737-14749`), „Ablehnen“ →
  `rejectScore`.
- **Ready-Check** (`ReadyCheckHostCard`, `src/App.jsx:13060-…`):
  ohne aktiven Check „Vor Rundenstart Bereitschaft der Spieler abfragen?“ +
  Knopf → `sendReadyCheck(pin, current)`; aktiv: `confirmedBy.length` von
  `approved && !isHost` Teilnehmern; alle bereit, wenn ≥ total und total > 0;
  „Beenden“ → `clearReadyCheck`.
- `LiveShareSheet` (`src/App.jsx:14481-…`): zwei Reiter, „Handy“ (QR auf
  `?join=PIN`, PIN groß) und „Bildschirm“ (Link `?display=PIN`, Kopieren /
  Öffnen); unten „Live beenden“ mit Rückfrage.

### 7.6 Beitreten (`JoinTournament`)

Statusautomat (`src/App.jsx:12595-12760`):

```
input ──(PIN ≥ 4 Zeichen)──> lookup ──fetch──┬─ nicht gefunden → input "Turnier nicht gefunden — PIN prüfen."
                                             ├─ status≠lobby && !allowLateJoin → input
                                             │     "Dieses Turnier läuft bereits oder ist beendet."
                                             ├─ tournamentState.players vorhanden → pick (RosterNamePicker)
                                             └─ sonst → name (Freitext, vorbelegt mit profile.name)
pick/name ──doJoin──> joining ──joinOnlineTournament──┬─ ok → waiting (+ onJoin → ritmo_joined)
                                                      └─ Fehler → zurück nach pick bzw. name (nicht input)
waiting/approved/playing: subscribe(pin):
     ich fehle in participants → rejected
     data.status==='ended'    → ended
     data.status==='playing'  → playing (TournamentParticipantView)
     sonst                    → approved | waiting
Verlassen (mit Rückfrage): leaveOnlineTournament, onLeave (ritmo_joined löschen), → input
```

- **Wiederherstellen:** der Beitritt `{pin, participantId, name}` liegt in
  `ritmo_joined` (`src/App.jsx:23185-23189`) und erscheint in der Live-Liste;
  `JoinTournament` startet dann direkt in `waiting`, das Abo korrigiert den
  Status (`src/App.jsx:12596-12602`).
- **`RosterNamePicker`** (`src/App.jsx:12210-…`): listet
  `tournamentState.players`; Suchfeld ab > 8 Namen (enthält-Suche,
  case-insensitiv); Namen, die schon ein Teilnehmer trägt (`taken`, kleingeschrieben
  getrimmt, `src/App.jsx:12667-12668`), sind deaktiviert. Auswahl tritt mit dem
  Namen **wörtlich** bei. „Mein Name steht nicht dabei“ → Freitext.
- **Namensabgleich** in der Teilnehmeransicht (`src/App.jsx:11378-11384`):
  Spieler gehört mir, wenn `player.sessionParticipantId === participantId`
  (Lobby-Turniere) **oder** `player.name.toLowerCase() === myName.toLowerCase()`
  (Mirror). Deshalb ist die Auswahl aus der Liste wichtig: ein getipptes
  „Chris“ fand den Spieler „Christian“ nie.
- **QR-Scanner** (`QRScannerModal`, `src/App.jsx:11738-…`): `qr-scanner`
  (lazy), Rückkamera, `extractPinFromScan` (`src/App.jsx:11815-11823`): ist der
  Text eine URL mit `join`-Parameter → `normPin(join)`, sonst `normPin(text)`.
  Kamerafehler: „Kamera nicht verfügbar“ + Meldung.
- **„Als Bildschirm-Anzeige öffnen“** (`startMonitor`, `src/App.jsx:12718-12726`):
  PIN prüfen (`normPin`, Existenz), dann Navigation auf `?display=PIN`.
- PIN-Feld: Kleinbuchstaben, `maxLength 8`, Platzhalter „z.B. j3k7p2“.

**iOS:** QR per `VisionKit.DataScannerViewController` (iOS 16+, `.barcode(symbologies:[.qr])`)
oder `AVCaptureMetadataOutput`. `NSCameraUsageDescription` nötig
(„RITMO braucht die Kamera, um den QR-Code eines Turniers zu scannen.“).

### 7.7 Teilnehmeransicht (`TournamentParticipantView`)

Datenfluss: **nur** das Session-JSON aus dem Abo (`session` Prop), nichts
wird lokal gerechnet außer Tabelle/Anzeige (`src/App.jsx:11369-…`).

- `ts = session.tournamentState`, `round = ts.rounds[ts.current]`.
- Mein Court = Court, in dessen `t1`/`t2` ein „ich“-Spieler steht.
- **Danach** (`nextInfo`, `src/App.jsx:11396-11414`): nächste Runde aus
  `ts.rounds[current+1]` oder `ts.nextPreview` (nur wenn
  `forRound === current`). Fehlt sie:
  - Format in `PREVIEWABLE_FORMATS` (`americano, teamamericano, mixicano`,
    `src/App.jsx:14621`) → „Die nächste Runde wird ausgelost, sobald diese
    hier abgerechnet ist.“
  - sonst → „In diesem Format richten sich die Paarungen nach der Tabelle —
    sie stehen erst am Rundenende fest.“
  - in der Vorschau nicht dabei → „Die Auslosung setzt dich diesmal aus — wer
    am wenigsten pausiert hat, kommt zuerst wieder dran.“
- Zwei-Seiten-Pager `MatchPager` (`src/App.jsx:12502-…`): Jetzt / Danach (siehe 06b).
- **Ergebnis einreichen:** Eingabe zweier Zahlen (ungültig: „Bitte zwei
  gültige Zahlen eingeben.“) oder Vollbild-Zähler `ParticipantScoreSheet`
  (Tippen = +1 bis 99, „−“, „Ergebnis einreichen (a:b)“,
  `src/App.jsx:11299-11367`) → `submitScore(pin,{roundIndex,courtId,scoreA,
  scoreB,submittedBy:participantId,submitterName:myName})`. Eigene offene
  Einreichung wird angezeigt; `court.done` (vom Host übernommen) zeigt den
  bestätigten Stand. Fehler: „Senden fehlgeschlagen.“
- **Ready-Check:** aktiv, wenn `readyCheck.roundIndex === current`;
  „Bereit“ → `confirmReady` (gegen Doppeltipp per Ref gesperrt,
  `src/App.jsx:11461-11471`).
- **Ende:** `ts.finished` → Endstand-Layout mit
  `calcLeaderboard(...).sort(lbCompare(winMode))` (`src/App.jsx:11476-…`);
  `status==='ended'` → eigener Zustand im Join-Screen.

### 7.8 Bildschirm-Anzeige `?display=PIN` (`TournamentDisplay`)

`src/App.jsx:11852-12200`. Ohne Konto, ohne Splash: `App()` gibt bei
`displayPin` (aus `normPin(URLSearchParams.get('display'))`,
`src/App.jsx:23194-23196`) per früher Rückgabe nur die Anzeige aus
(`src/App.jsx:23837-23840`). Der Parameter bleibt in der URL.

```
Anzeige                                   ritmo_sessions                  Host
 pull() = fetchOnlineTournament(pin) ----->                                
   1. Mal null  → "kein Turnier"
   später null  → letzter Stand bleibt, lost=true ("Verbindung wird gesucht …")
 subscribe(pin) <---------- Realtime bei jedem Publish -------------------- publish (≤1/s)
 setInterval(pull, 20 000 ms)
 visibilitychange→visible: pull()
 window 'online': pull()      window 'offline': lost=true
 Wake Lock 'screen' (bei jedem visibilitychange neu)
```
- **Uhr-Extrapolation** (`src/App.jsx:11910-11920`): bei jeder Änderung von
  `timerSecsLeft`, `timerRunning` oder `current` wird
  `{left: timerSecsLeft ?? roundDurationMin*60, at: now}` gemerkt. Ein
  500-ms-Tick rechnet `left - min(3, floor((now-at)/1000))`, solange
  `timerRunning`, min. 0. **Höchstens 3 s** über den letzten Stand hinaus:
  schläft das Host-Telefon, bleibt die Uhr stehen statt davonzulaufen.
- **Jetzt/Danach-Wechsel:** `DSP_NOW_MS = 14000`, `DSP_NEXT_MS = 7000`, nur
  wenn `nextPreview.forRound === current` und nicht `finished`; Rundenwechsel
  setzt auf „Jetzt“ (`src/App.jsx:11852,11924-11932`).
- **Tabelle:** aus den Runden **vor** der laufenden (`rounds.slice(0,cur)`,
  am Ende alle), sortiert; seitenweise alle `DSP_PAGE_MS = 8000`, Zeilenzahl
  per `ResizeObserver` gemessen, Zeilenhöhe `u(66)` (`src/App.jsx:11938-11953`).
- **Skalierung:** Einheiten eines 1920×1080-Bilds;
  `k = hochkant ? w/1080 : min(w/1920, h/1080)`, hochkant wenn `h > w*1.05`
  (`src/App.jsx:11892-11895`).
- Mauszeiger/Vollbild-Knopf nach 3 s ausblenden, Taste `F` = Vollbild
  (`src/App.jsx:11897-11907`).
- QR (300×300) auf `?join=PIN` (`src/App.jsx:11955,12153`); `live = status !== 'ended'`.

**iOS:** Die Anzeige ist für Fernseher/Beamer gedacht. Optionen:
1. Web-Link weiter teilen (der Fernseher-Browser braucht keine App) — **Pflicht**,
   weil Smart-TVs keine iOS-App haben. Die iOS-App erzeugt also weiter den
   Web-Link `https://<domain>/?display=PIN`.
2. Zusätzlich nativ: **zweiter Bildschirm über AirPlay/HDMI**
   (`UIWindowScene` mit `role == .windowExternalDisplayNonInteractive`,
   SwiftUI-View `TournamentDisplayView` darin), gespeist direkt aus dem
   lokalen Turnier — dann ohne Netz und ohne 3-s-Regel.
3. Universal Link `?display=PIN` auf einem iPad öffnet die Anzeige als
   eigenen Screen (gleiche Logik wie Web: Realtime + Poll 20 s +
   Extrapolation, `isIdleTimerDisabled = true`).

### 7.9 Links `?join=` und `?display=`

- **`?join=PIN`** (`src/App.jsx:23198-23211`): beim Kaltstart gelesen,
  `normPin`, sofort per `history.replaceState` aus der URL entfernt. Nach dem
  Splash geht es **ohne Login** direkt zum Beitreten (`nav('remote')`,
  `src/App.jsx:23876-23879`) — Auth-Pflicht wäre Reibung für eingeladene
  Spieler. Erzeugt wird der Link als `location.origin + __BASE__ + '?join=' + pin`
  (Lobby `:11037-11043`, LiveShareSheet `:14487-14488`, Anzeige `:11955`).
- **`?display=PIN`**: siehe 7.8; Link aus dem LiveShareSheet.
- **iOS:** Universal Links auf genau diese URLs (Pfad `/` mit Query). Im
  `onOpenURL`-Handler: `join` → Beitreten-Screen mit vorbelegtem PIN (auch
  ohne Konto), `display` → Anzeige-Screen. Geteilt wird **immer die
  Web-URL**, damit Empfänger ohne App im Browser landen.

### 7.10 QR-Codes

Web: externer Dienst `https://api.qrserver.com/v1/create-qr-code/?data=<url-encodiert>&size=220x220&bgcolor=ffffff&color=000000&margin=8`
(Lobby `src/App.jsx:11044`, LiveShareSheet `:14493`; Anzeige 300×300,
`margin=6`, `:12153`). Dabei geht die Join-URL samt PIN an einen Drittanbieter.

**iOS:** lokal erzeugen, kein Netz, kein Dritter:
```swift
let f = CIFilter.qrCodeGenerator()
f.message = Data(url.absoluteString.utf8); f.correctionLevel = "M"
let img = f.outputImage!.transformed(by: .init(scaleX: 10, y: 10))
// schwarz auf weiß, ruhiger Rand (≈ margin 8 bei 220 px)
```

### 7.11 Sicherheit der Sessions

- Jeder mit anon-Key (steht in jedem Bundle) kann jede Session lesen und
  überschreiben, wenn er den PIN kennt oder rät. PIN-Raum 31⁶ ≈ 8,9·10⁸.
  Inhalt: Spielernamen, Ergebnisse, ggf. Cover-Foto. Keine E-Mails,
  keine IDs von Konten.
- iOS ändert daran nichts; Verbesserungen gehören ins Backend (RPCs,
  Ablaufdatum für Sessions, Host-Token). Siehe offene Punkte.

---

## 8. OCR: Namen aus Screenshots

Datei `src/ocr.js`. Aufrufer: `PlayerScanSheet` (`src/App.jsx:7888-…`).

### 8.1 Ablauf im Web

1. Dateiauswahl im **Aufrufer** (Nutzergeste nötig), max. **6 Bilder**
   (`src/App.jsx:7905`).
2. Je Bild: `processImageUpload(file, 2200)` (Magic Bytes, JPEG-Neukodierung,
   EXIF weg; `src/App.jsx:7914`).
3. `readNamesFromImage(img, {existing, onProgress})` (`src/ocr.js:169-178`):
   - Tesseract-Worker einmal je Sitzung (`getWorker`, `:34-60`), Sprache
     `'deu'`, OEM 1 (LSTM), Core mit oder ohne WASM-SIMD (`hasSimd`, `:22-28`),
     Sprachdaten gzip aus `<base>tesseract/lang`. Fortschritt: Phase
     `'scan'` bei „recognizing text“, sonst `'load'`.
   - Zeilen mit **Konfidenz < 55** verwerfen (`:174-176`), Rest per `\n`
     verbinden → `namesFromText(lines, existing)`.
   - `existing` wächst über alle Bilder mit (`known`), damit Dubletten über
     Bilder hinweg fallen.
4. `releaseOcr()` (`:63-67`) beim Schließen: Worker beenden, WASM-Speicher frei.

### 8.2 `lineToName(raw)` — exakt (`src/ocr.js:107-149`)

Schritte in dieser Reihenfolge:

1. `String(raw)`, NBSP (`\u00a0`) → Leerzeichen.
2. Emojis/Piktogramme → Leerzeichen. Regex `EMOJI` (`:93`):
   `[\p{Extended_Pictographic}\u{1F000}-\u{1FAFF}\u{FE0F}\u{20E3}\u{2190}-\u{21FF}\u{2600}-\u{27BF}]` (global, Unicode).
3. Telefonnummern/Zahlenblöcke: `\+?\d[\d\s/()-]{5,}\d` → Leerzeichen.
4. Uhrzeiten: `\b\d{1,2}[:.]\d{2}(\s*(uhr|am|pm))?\b` (i) → Leerzeichen.
5. Datum: `\b\d{1,2}\.\d{1,2}\.(\d{2,4})?\b` → Leerzeichen.
6. Preise: `\b\d+([.,]\d+)?\s*(€|eur|euro)\b` (i) → Leerzeichen.
7. Marker am Zeilenanfang entfernen: `^[\s>«»"„“”'’•·*\-–—~|]+`.
8. Aufzählung am Anfang entfernen: `^\d{1,2}\s*[.)\]]\s*`.
9. Klammerinhalte: `\([^)]*\)` → Leerzeichen.
10. Mehrfach-Leerzeichen zusammenfassen, trimmen; leer → `null`.
11. Tokenweise (Split an Whitespace):
    - Token beschneiden: vorne alles außer Buchstaben
      (`[A-Za-zÀ-ÖØ-öø-ÿ]`), hinten alles außer Buchstaben und `.'’-`.
    - leer → überspringen; enthält Ziffer → überspringen;
    - in `NOISE` (kleingeschrieben; Liste `:77-91`) → `dropped++`, überspringen;
    - kein Namens-Token (`^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’.-]*$`) → überspringen;
    - sonst behalten.
12. Verwerfen (`null`), wenn: 0 oder > 3 behaltene Tokens; `dropped > kept`;
    nicht jedes Token beginnt groß **oder** ist eine Partikel (`PARTICLES`:
    van, von, de, del, della, di, da, das, dos, der, den, ter, ten, le, la,
    du, of, ibn — `:97-98`); alle Tokens < 2 Buchstaben.
13. Normalisieren: Partikel klein, sonst erster Buchstabe groß (Rest unverändert),
    mit Leerzeichen verbunden.
14. Verwerfen, wenn Länge < 2 oder > 28, oder **kein Vokal**
    (`[aeiouäöüyAEIOUÄÖÜY]`).
15. Ergebnis zurückgeben.

`NOISE` (`:77-91`, vollständig): du, you, ich, me, heute, gestern, morgen,
online, offline, zuletzt, montag, dienstag, mittwoch, donnerstag, freitag,
samstag, sonntag, mo, di, mi, do, fr, sa, so, uhr, min, std, stunde, stunden,
padel, tennis, court, courts, platz, plätze, halle, club, center, buchung,
buchungen, booking, reservierung, termin, level, match, matches, spiel,
spiele, spieler, teilnehmer, mitglieder, gruppe, team, teams, turnier,
americano, mexicano, whatsapp, telegram, nachricht, nachrichten, info,
gruppeninfo, admin, administrator, gesamt, summe, preis, eur, euro, bezahlt,
offen, anfrage, warteliste, zusagen, absagen, zugesagt, abgesagt,
vielleicht, anwesend, fehlt, übersicht, uebersicht, platzbuchung,
bestätigt, bestaetigt, zurück, zurueck, weiter, abbrechen, speichern,
einstellungen, suche, alle, neu, name, vorname, nachname, gast, gäste,
gaeste, punkte.

Beispiele (Testfälle für iOS):

| Eingabe | Ausgabe |
|---|---|
| `2. Johannes Bauer   Level 3.5` | `Johannes Bauer` |
| `Padel Center Hamburg` | `null` (2 Rauschwörter > 1 behalten) |
| `bin dabei` | `null` (klein) |
| `Lisa van Dijk 👍` | `Lisa van Dijk` |
| `+49 170 1234567` | `null` |
| `18:30 Uhr` | `null` |
| `Mxyz` | `null` (kein Vokal) |
| `~ Anna (Gast)` | `Anna` |

### 8.3 `namesFromText(text, existing)` (`src/ocr.js:153-165`)

Zeilen an `\r?\n` trennen, je Zeile `lineToName`, Dubletten
(kleingeschrieben) gegen `existing` und gegeneinander verwerfen,
Reihenfolge erhalten.

### 8.4 iOS-Ersatz: Vision

```swift
let req = VNRecognizeTextRequest()
req.recognitionLevel = .accurate
req.recognitionLanguages = ["de-DE", "en-US"]
req.usesLanguageCorrection = false   // Namen nicht "korrigieren"
let handler = VNImageRequestHandler(cgImage: cg, options: [:])
try handler.perform([req])
let lines = (req.results ?? []).compactMap { obs -> String? in
    guard let c = obs.topCandidates(1).first, c.confidence >= 0.55 else { return nil }
    return c.string
}
// Reihenfolge: nach boundingBox.minY absteigend (oben zuerst), dann minX
let names = NameExtractor.namesFromText(lines.joined(separator: "\n"), existing: existing)
```
- `lineToName`/`namesFromText` 1:1 als reine Swift-Funktionen in `RitmoCore`
  (mit den Testfällen oben). Regex mit `Regex`/`NSRegularExpression`;
  `\p{Extended_Pictographic}` geht in NSRegularExpression; alternativ
  `Character.isEmoji`-Prüfung über `unicodeScalars.properties.isExtendedPictographic`.
- Vision-Konfidenz ist 0…1 (Tesseract 0…100) → Schwelle **0.55**.
- Bildauswahl per `PhotosPicker` (max. 6, `selectionBehavior: .ordered`),
  kein Upload, keine Berechtigung nötig (PhotosPicker läuft out-of-process).
- Kein Download, kein Worker, kein Freigeben nötig; läuft offline.
- Datenschutz-Satz im Sheet bleibt („läuft komplett auf dem Gerät“).

---

## 9. Turnier-PDF

Datei `src/tourneyPdf.js`. Aufrufer: Endstand (`src/App.jsx:15719`), Live-Liste
(`src/App.jsx:16100-16106`).

### 9.1 Seitenaufbau und Maße (alles in mm, A4 210 × 297)

Konstanten (`:43-50`): Rand `M=16`, Inhaltsbreite `CW=178`, Fußreserve
`FOOT=16`. Farben (RGB):

| Name | RGB | Verwendung |
|---|---|---|
| `BG` | 8,8,10 | Seitengrund (jede Seite vollflächig) |
| `T1` | 255,255,255 | Haupttext |
| `T2` | 196,196,202 | Sekundär |
| `T3` | 128,128,136 | Tertiär |
| `T4` | 84,84,90 | Fußzeile, leere Stände |
| `GLASSF`/`GLASSL` | 21,21,25 / 62,62,68 | Kachel-Füllung / Haarlinie |
| `SEP` | 40,40,45 | Trennlinien |
| `O` | 255,122,26 | Orange (Akzent) |
| `BLUE` | 64,156,255 | Pausen-Bonus |
| `MEDALS` | 212,175,55 / 192,192,200 / 196,132,80 | Platz 1–3 |

Inhalt (Reihenfolge):

1. **Titelbild-Band** (optional, `:162-175`): Höhe `BH=118`, Bild per Canvas
   auf 1240 px Breite im Bandformat zugeschnitten (wie `object-fit:cover`,
   vertikaler Anker 35 %), JPEG 0,82; darüber `BG` mit Deckkraft 0,42, unten
   56 mm in 28 Streifen von 1/28 bis 1 Deckkraft in den Grund ausgeblendet.
2. **Kopf:** Wortmarke `ritmo-lettering.png` bei (16, 12), Breite 42 mm,
   Höhe 42·120/720 = 7 mm (sonst „RITMO“ fett 15 pt bei y 19). Rechts das
   Datum (`createdAt`, „dd. MMMM yyyy“, de-DE), 8,5 pt `T3`, y 17,5.
3. y=36: Ressort **„ENDSTAND“** (Centauri, 8 pt, orange, Laufweite 0,9 mm —
   nur ein Wort, weil Centauri keinen Mittelpunkt hat und jsPDF an einem
   fehlenden Glyph abbricht). Darunter Turniername (Times fett-kursiv 22 pt,
   max. 2 Zeilen à 8,6 mm). Statuszeile 9,5 pt `T2`:
   „{Format}   |   {n} Spieler   |   {r} Runde(n)   |   {m} Match(es)“
   (`m` = bestätigte Courts). Orange Linie 12 mm, 0,5 Stärke.
4. **Sieger** (`:196-226`): +18 mm Ressort „SIEGER“ (9 pt); Name + orangem
   Punkt, Größe nach Länge 64/52/40/32 pt (≤6/≤9/≤13/sonst), schrumpft in
   2-pt-Schritten bis 22, bis er in `CW` passt. Bei King of the Court
   (`winMode:'position'`) ist der Sieger das Paar „A & B“ (`posMate`).
   Spruch `winLine(tourney.id ?? name, winner)` 11 pt `T2`, Zeilen 5,4 mm.
   Drei **Glaskacheln** (Abstand 4, Höhe 23, Radius 4): Punkte, Siege,
   Matches; Zahl in Space Grotesk Light 28 pt, die der Wertung orange
   (Punkte bzw. Siege; bei Position keine), Label fett 8,5 pt.
5. **Tabelle** (`:229-256`): Abschnittskopf (Times fett-kursiv 17 pt,
   Haarlinie 3,6 mm darunter, +11 mm). Zeilenhöhe `RH=13.2`:
   Platz (Light 17 pt, 1–3 Medaillenfarbe), Name fett 11 pt (gekürzt mit „…“),
   darunter „{S} S  ·  {N} N  ·  {P} P“ 7,8 pt; rechts die Wertung (Light 21 pt,
   bei Position 13 pt; Führender orange) und darunter Einheit bzw.
   „inkl. +{bonus} Pause“ in Blau. Wertung bei Position: Court-Name des
   letzten Matches bzw. „–“; Einheit „King Court – Sieg/Niederlage“, „Sieg“,
   „Niederlage“ oder „noch kein Match“. Haarlinien zwischen den Zeilen ab
   Namensspalte. Legende „S Siege · N Niederlagen · P Pausen“ 7,5 pt `T4`.
   Seitenumbruch mit Kopf „Tabelle (Fortsetzung)“.
6. **Rundenverlauf** (`:259-309`): je Runde „Runde n“ (Times fett 13 pt),
   rechts ggf. „{k} Match(es) ohne Ergebnis“; Haarlinie. Je Court eine Zeile
   (7 mm): Court-Name (7,5 pt, max. 22 mm, „ · 1v1“ bei Einzel), Team A
   rechtsbündig vor der Mitte, Stand „s1 : s2“ orange (offen „– : –“ in
   `T4`), Team B linksbündig dahinter; Siegerteam fett/weiß. Pausenzeile
   „Pause: Namen“ und rechts der Bonus `+n` in Blau (`roundPauseBonus`). Kopf
   + erste Zeile werden zusammengehalten (keine Waisen). Fortsetzungskopf
   „Rundenverlauf (Fortsetzung)“.
7. **Fußzeile** jeder Seite (`:312-319`): Haarlinie bei y 285,5; links
   „RITMO   ·   {Turniername}“, rechts „Seite i von N“, 7,5 pt `T4`.

### 9.2 Schriften

- Space Grotesk Light/Regular/Bold als TTF (`src/fonts/pdf/`), Centauri TTF.
  Regular **und** Bold müssen laden, sonst Helvetica (`:103-108`).
- Times (eingebaut, nur WinAnsi): Überschriften. Ein Name läuft nur in Times,
  wenn `serifOk` (`^[\x20-\x7E\xA0-\xFF–—‘-„…]*$`, `:54`), sonst Space Grotesk fett.
- Scheitert eine Schrift oder das Logo, entsteht das PDF trotzdem.

### 9.3 Dateiname und Ausgabe

`RITMO-{Name}-{dd-mm-yyyy}.pdf`; Name: Umlaute → ae/oe/ue/ss, alles außer
`A-Za-z0-9` → `-`, Ränder gestutzt, max. 48 Zeichen, leer → „Turnier“
(`:325-330`). Ausgabe: `navigator.canShare({files})` → `navigator.share`,
Abbruch = `'cancelled'`, sonst Download (`:335-356`).

### 9.4 iOS-Ersatz

- `UIGraphicsPDFRenderer(bounds: CGRect(x:0,y:0,width:595.28,height:841.89))`
  (A4 in pt; **1 mm = 2,834645 pt**, Schriftgrößen in pt bleiben gleich).
  Zeichnen mit Core Graphics + `NSAttributedString.draw(at:)` bzw.
  `CTFramesetter` für umbrechende Absätze.
- Alle Maße aus 9.1 übernehmen (mm × 2,8346).
- Schriften: Space Grotesk und Centauri als App-Fonts registrieren
  (`UIAppFonts` in Info.plist); eingebettet werden sie vom PDF-Renderer
  automatisch. **Die WinAnsi-Krücke entfällt**: „Times New Roman“ (System)
  kann Latin Extended — `serifOk` braucht es auf iOS nicht; Centauri-Glyphen
  trotzdem prüfen (nur Versalwörter ohne „·“).
- Verlaufsmaske des Covers: echter `CGGradient` in einer Maske (statt der
  28 Streifen) ist auf iOS möglich und sauberer.
- Teilen: Datei in `FileManager.default.temporaryDirectory` schreiben,
  `ShareLink(item: url)` bzw. `UIActivityViewController`. PDFKit braucht es
  nur für eine Vorschau (`PDFView`), optional.
- Die Tabelle **muss** mit derselben Logik entstehen wie im Endstand
  (`calcLeaderboard` + `lbCompare`, siehe 03-spiellogik.md).

---

## 10. Audio

### 10.1 Architektur im Web

Ein geteilter `AudioContext` fürs App-Leben (`src/audio.js:35-50`). iOS-Web
startet ihn `suspended`; `unlockAudio()` (`:90-106`) wird beim **ersten**
`pointerdown`/`touchstart`/`keydown` aufgerufen (`src/App.jsx:23331-23346`),
spielt einen stummen 1-Sample-Buffer (22 050 Hz) und lädt die MP3-Töne vor.
Datei-Töne werden dekodiert und als `AudioBufferSource` gespielt (`:73-79`,
Start +20 ms), weil `<audio>.play()` aus `setInterval` auf iOS blockiert wird.

### 10.2 `RINGS` — Timer-Töne (`src/audio.js:25-33`)

| id | Label | Beschreibung | Quelle |
|---|---|---|---|
| `ritmo` | RITMO | Original RITMO Timer-Ton, Standard | `public/assets/sounds/ritmo-timer.mp3` |
| `dramatic` | Dramatisch | Dramatischer Countdown | `public/assets/sounds/dramatic-timer.mp3` |
| `chime` | Glocke | Warmes Glockenspiel, aufsteigend | Synthese |
| `beacon` | Signal | Modernes Doppel-Signal | Synthese |
| `fanfare` | Fanfare | Sportliche Fanfare zum Rundenende | Synthese |

`playRing(id)` (`:287-298`): unbekannte id → `RINGS[0]` (`ritmo`). Gespeichert
unter `ritmo_ring`; alte ids fallen beim Laden auf `ritmo`
(`src/App.jsx:23295`). Gespielt wird beim Ablauf des Turnier-Timers
(`src/App.jsx:14913`) und des Americano-Timers im Match.

**Synthese** (`synth`, `:109-149`): Start `t0 = now + 0.03 s`, Master-Gain 0,9.
`note(f, start, dur, vol, type, harm)`:
- Oszillator `type` mit Frequenz `f`; Gain-Hüllkurve:
  `0.0001` bei `s` → **exponentiell** auf `vol` bei `s+0.02` →
  exponentiell auf `0.0008` bei `s+dur`; Stopp bei `s+dur+0.05`.
- Wenn `harm > 0`: zweiter Sinus bei `2f`, Hüllkurve `0.0001` → `vol·harm`
  bei `s+0.02` → `0.0008` bei `s+0.8·dur`, Stopp `s+dur+0.05`.

| id | Noten (f Hz, start s, dur s, vol, type, harm) |
|---|---|
| `fanfare` | (392, 0.00, 0.18, 0.55, triangle, 0.30) · (523, 0.17, 0.18, 0.55, triangle, 0.30) · (659, 0.34, 0.22, 0.60, triangle, 0.35) · (784, 0.55, 0.70, 0.62, triangle, 0.40) |
| `beacon` | zweimal im Abstand 0.46 s: (988, b+0.00, 0.14, 0.52, sine, 0.22) · (1319, b+0.15, 0.20, 0.52, sine, 0.22) |
| `chime` | i = 0…3, f ∈ {523, 659, 784, 1047}: (f, i·0.16, 0.95−i·0.07, 0.5, sine, 0.5) |

### 10.3 `CUES` — Platz-Ansagen (`src/audio.js:164-270`)

Knopf „Ansagen“ im Werkzeug-Fach → `SoundCueSheet` (`src/App.jsx:14401-…`):
Tipp → `buzz(14)`, `unlockAudio()`, `playCue(id)`, Knopf leuchtet 900 ms.

| id | Label | Beschreibung |
|---|---|---|
| `start` | Rundenstart! | Orgel-Fanfare wie im Ballpark. |
| `last` | Letzter Ball! | Doppelter Air-Horn-Stoß. |
| `end` | Runde aus! | Tiefes Tor-Horn aus der Eishalle. |

Master-Gain je Cue `CUE_GAIN = {start:1.55, last:0.85, end:0.58}` (Pegelausgleich,
gemessen RMS 0,11 vs. 0,34; `:186`). `t0 = now + 0.03`.

**Orgel** `organ(f, start, dur, vol)` (`:198-214`): Bus-Gain `0.0001` →
exp. `vol` bei `s+0.012` → gehalten bis `s+0.80·dur` → exp. `0.0008` bei
`s+dur`. Partiale (Sinus) `[Vielfaches, Amplitude]`:
`[1,1.0] [2,0.62] [3,0.42] [4,0.30] [6,0.20] [8,0.13]`, je Partial-Gain
`amp·0.34`, Stopp `s+dur+0.06`.

**Horn** `airhorn(f, start, dur, vol, drive)` (`:220-248`): Kette
Oszillatoren → WaveShaper (Kurve `driveCurve(drive)`, Oversample `2x`) →
Biquad-Tiefpass (`freq = min(6200, 9f)`, `Q = 3.2`) → Bus-Gain → Master.
Bus-Hüllkurve `0.0001` → exp. `vol` bei `s+0.03` → gehalten bis `s+0.86·dur`
→ exp. `0.0008` bei `s+dur`. Fünf **Sägezähne** `[Vielfaches, Amp]`:
`[0.994,0.34] [1.0,0.36] [1.007,0.34] [1.5,0.20] [2.0,0.13]`; Frequenz
startet bei `0.70·Ziel` und gleitet exponentiell in **75 ms** aufs Ziel
(der „Luft-steht“-Rutsch). Stopp `s+dur+0.06`.
`driveCurve(a)` (`:173-180`): 1024 Stützstellen, `x ∈ [-1,1)`,
`y = (1+a)·x / (1 + a·|x|)`.

| id | Aufrufe |
|---|---|
| `start` | organ(392, 0.00, 0.15, 0.42) · organ(392, 0.15, 0.15, 0.42) · organ(523, 0.30, 0.15, 0.46) · organ(659, 0.44, 0.15, 0.46) · organ(784, 0.58, 0.62, 0.52) — G G C E G |
| `last` | airhorn(415, 0.00, 0.26, 0.44, 7) · airhorn(415, 0.34, 0.34, 0.46, 7) |
| `end` | airhorn(155, 0.00, 1.45, 0.50, 9) · airhorn(233, 0.05, 1.40, 0.30, 9) |

### 10.4 Sprachansage (Voice)

`announce(key)` im Match-Screen (`src/App.jsx:5586-5608`): spielt
`{voiceBaseUrl ohne Endslash}/{key}.mp3` per `new Audio`, Lautstärke 0,9;
eine laufende Ansage wird vorher gestoppt (die neueste gewinnt). Nur wenn
`voiceOn` **und** `voiceBaseUrl` gesetzt. Fehler nur in der Konsole.

Ereignis-Taxonomie (`src/App.jsx:5610-5648`), **nur Best-of-3**, Priorität
Match > Satz > Spiel > Punkt, je Zustandswechsel genau eine Ansage:

| Ereignis | Schlüssel |
|---|---|
| Matchgewinn | `match-a`, `match-b` |
| Satzgewinn (Sätze-Array wächst) | `satz-a`, `satz-b` (aus `sets[last].w`) |
| Spielgewinn (`gA`/`gB` steigt, auch Tiebreak-Ende) | `spiel-a`, `spiel-b` |
| im Tiebreak | keine Punktansage |
| Punkt, beide ≥ 40 und gleich | `golden-point` (wenn Golden Point aktiv: `goldenPointAfter >= 0` und `deuces > goldenPointAfter`), sonst `einstand` |
| Punkt, beide ≥ 40, ungleich | `vorteil-a`, `vorteil-b` |
| sonst | `s-{A}-{B}` mit A,B ∈ {`0`,`15`,`30`,`40`} (16 Kombinationen, z. B. `s-15-0`, `s-40-30`; `s-40-40` kommt nie vor) |

Achtung: Der Schalter „Sprachansage“ steht in Einstellungen → Steuerung
(`src/App.jsx:16911-16928`), aber **es gibt keine UI, um `voiceBaseUrl`
(`ritmo_voice_url`) zu setzen** (`src/App.jsx:23298`, nur State) — die
Ansage ist im Web faktisch tot. Siehe offene Punkte.

### 10.5 iOS-Ersatz

- `AVAudioSession`: Kategorie `.playback`, Option `.mixWithOthers` (oder
  `.duckOthers` für Ansagen), damit der Ton auch bei Stummschalter kommt
  (Timer ist ein Signal, keine Musik — Entscheidung im Team).
- **Kein Unlock nötig** (das war ein Web-Problem).
- Synthese: Hüllkurven exakt nachrechnen. Eine Web-Audio-
  `exponentialRampToValueAtTime(v1, t1)` von `(v0, t0)` ist
  `g(t) = v0 · (v1/v0)^((t−t0)/(t1−t0))`. Empfehlung: **beim App-Start
  offline in `AVAudioPCMBuffer` rendern** (48 kHz, Mono, Float32) — Summe aus
  Oszillatoren (Sinus/Dreieck/Sägezahn), Hüllkurve, Sättigung
  `(1+a)x/(1+a|x|)`, Biquad-Tiefpass (RBJ-Formeln, Q 3,2) — und mit
  `AVAudioPlayerNode` an einer `AVAudioEngine` abspielen. Alternativ die
  Töne einmal aus dem Web rendern und als `.caf` beilegen (deterministisch,
  einfacher; Klang muss dann nicht nachprogrammiert werden).
- MP3-Töne: `ritmo-timer.mp3` und `dramatic-timer.mp3` aus
  `public/assets/sounds/` ins Bundle; `AVAudioPlayer` oder in den Engine-Graph.
- **Neu und wichtig auf iOS:** Läuft der Rundentimer ab, während das Telefon
  gesperrt ist, hört man im Web nichts. Nativ: beim Timerstart eine lokale
  Benachrichtigung `UNTimeIntervalNotificationTrigger` mit eigenem Ton
  (`UNNotificationSound(named:)`, Datei ≤ 30 s, `.caf/.wav/.aiff` im Bundle)
  planen, bei Pause/Reset zurückziehen. Erfordert
  Benachrichtigungs-Erlaubnis. Optional Live Activity mit Countdown.
- Voice: `AVPlayer(url:)` mit derselben Schlüssel-Taxonomie; besser die
  Ansagen ins Bundle legen (`voice/de/{key}.m4a`) statt einer Basis-URL.
  Alternative: `AVSpeechSynthesizer` mit deutschen Texten („Fünfzehn null“,
  „Einstand“, „Vorteil Team A“, …).

---

## 11. Eingabemodi Ring und Presenter

`inputMode` ∈ `smartphone | presenter | ring` (`ritmo_input`,
`src/App.jsx:23296`); `watch` und `flic` sind als „Bald verfügbar“
deaktiviert (`src/App.jsx:16823-16829`).

### 11.1 KeyCapture im Web (`src/App.jsx:16410-16490`)

- Eine Instanz auf App-Ebene, aktiv nur auf dem Match-Screen mit `ring`
  oder `presenter` (`src/App.jsx:23857-23859`); Tasten gehen über
  `matchKeyRef` an den Match-Screen. Sie darf nicht unmounten (sonst verliert
  iOS den Fokus mitten im Spiel).
- `keydown`-Listener am Dokument (Capture-Phase), ignoriert echte Eingabefelder.
- Unsichtbares 4×4-px-Input mit Deckkraft 0,01 hält den Fokus, weil iOS-Safari
  Bluetooth-Tastaturereignisse nur an fokussierte, „sichtbare“ Inputs gibt;
  Refokus bei `pointerdown`, `touchend`, `visibilitychange`, `focus`,
  Event `ritmo-refocus-key` und alle 150 ms.

### 11.2 Tastenbelegung (`handleHWKey`, `src/App.jsx:5687-5755`)

**Smart Ring** (Bluetooth-Ring sendet Zifferntasten):

| Taste | Aktion |
|---|---|
| `2` | Punkt Team A |
| `4` | Punkt Team B |
| `1` | letzten Punkt zurück, Hinweis „↩ Rückgängig“ |
| Leertaste | Spiel zurücksetzen (Hinweis „↺ Zurückgesetzt, Leertaste erneut für Rückgängig“); erneut **innerhalb 1,5 s** → Reset rückgängig („↺ Reset rückgängig gemacht“) |

**Presenter** (PageUp/PageDown), Doppelklick-Fenster `D = 380 ms`:

| Geste | Aktion |
|---|---|
| PageUp einmal | nach 380 ms Punkt Team A |
| PageUp doppelt | letzten Punkt zurück („↩ Rückgängig“) |
| PageDown einmal | nach 380 ms Punkt Team B |
| PageDown doppelt | Spiel zurücksetzen („↺ Spiel zurückgesetzt“) |

Eine Taste der Gegenrichtung bricht den wartenden Einzelklick ab. Hinweise
stehen 1,4 s. Einstellungen zeigen einen Tastentester (`InputTester`).

### 11.3 iOS

- **Hardware-Tastatur/Bluetooth-HID** (Ringe und Presenter melden sich als
  Tastatur): SwiftUI `.onKeyPress(keys:phases:)` (iOS 17) auf der
  fokussierten Match-View (`.focusable()` + `@FocusState`), oder robuster
  **`GCKeyboard.coalesced?.keyboardInput?.keyChangedHandler`**
  (GameController-Framework) — funktioniert unabhängig vom Fokus, solange die
  App im Vordergrund ist. Tasten: `.keyboard2`, `.keyboard4`, `.keyboard1`,
  `.spacebar`, `.pageUp`, `.pageDown`.
- Die Fokus-Krücke (unsichtbares Input, 150-ms-Refokus) entfällt.
- Sperrbildschirm: kein Tastenempfang — beim Match `isIdleTimerDisabled`
  setzen (Abschnitt 13).
- Doppelklick-Logik und 1,5-s-Reset-Undo identisch in einem kleinen
  `KeyGestureInterpreter` (testbar).
- Watch/Flic bleiben „bald“. Später: watchOS-Companion via `WatchConnectivity`;
  Flic über dessen iOS-SDK.

---

## 12. Haptik

`buzz(pattern)` (`src/utils.js:148-150`) ruft `navigator.vibrate`; **iOS-Safari
ignoriert das**, im Web spürten iPhone-Nutzer also nie etwas. Auf iOS kommt
Haptik damit neu hinzu — sparsam abbilden.

Vorkommen (Zählung über `src/App.jsx`): `buzz(6)` ×99 (Standard-Tipp),
`buzz(8)` ×34, `buzz(5)` ×12, `buzz(10)` ×11, `buzz(14)` ×7, `buzz(4)` ×5,
`buzz(18)` ×5, `buzz(3)` ×4 (Regler-Ticks, Tab-Wechsel), `buzz(12)` ×4
(Punkt im Match `src/App.jsx:5580`), dazu Muster `[8,40,8]` (Rückgängig,
`:5680`), `[30,40,30]` (Fehler/falsche PIN, `:18026`), `[20,40,20]` und
`[20,50,20]` (Bestätigung/Reset im DNA Cup, `:18234`, `:18478`).

Vorschlag Mapping:

| Web | iOS |
|---|---|
| 3–5 ms (Ticks, Regler je Wert, Skala) | `UISelectionFeedbackGenerator().selectionChanged()` bzw. SwiftUI `.sensoryFeedback(.selection, trigger:)` |
| 6–10 ms (Tipp, Knopf) | `UIImpactFeedbackGenerator(style: .light)` / `.sensoryFeedback(.impact(weight:.light))` |
| 12–14 ms (Punkt, Ansage) | `.impact(style: .medium)` |
| 18 ms (deutlicher Zustandswechsel, z. B. Wisch über Löschschwelle) | `.impact(style: .rigid)` |
| `[8,40,8]` Rückgängig | zwei `.light`-Impulse im Abstand 40 ms (oder `.sensoryFeedback(.decrease)`) |
| `[30,40,30]` Fehler | `UINotificationFeedbackGenerator().notificationOccurred(.error)` |
| `[20,40,20]`, `[20,50,20]` | `.notificationOccurred(.success)` bzw. `.warning` beim Zurücksetzen |

Benachrichtigungs-Einstellung `notify.vibration` (`ritmo_notify`,
`src/App.jsx:23314-23320`) existiert als Schalter; die Web-App wertet ihn für
`buzz` nicht aus. Auf iOS sinnvoll: Haptik global abschaltbar über diesen
Schalter.

---

## 13. Wake Lock, Teilen, Kalender, Karten, Zwischenablage

| Funktion | Web | iOS |
|---|---|---|
| Bildschirm wach | `navigator.wakeLock.request('screen')` nur in der Bildschirm-Anzeige, bei jedem `visibilitychange` neu (`src/App.jsx:11880-11888`) | `UIApplication.shared.isIdleTimerDisabled = true` in Anzeige; empfohlen zusätzlich im Match (Ring/Presenter) und im laufenden Turnier; beim Verlassen zurücksetzen |
| Text teilen | `navigator.share({title,text})`, sonst Zwischenablage + `alert('In die Zwischenablage kopiert!')` (`src/App.jsx:16109-16115`); Textaufbau `shareTourney` `:16116-…` | `ShareLink(item: text, subject:)` |
| PDF teilen | `navigator.share({files})`, sonst Download (`src/tourneyPdf.js:335-356`) | `ShareLink(item: pdfURL)` |
| Kalender | `.ics`-Blob als Download `ritmo-event-{date}.ics` (`src/App.jsx:4871-4879`), Inhalt `eventIcs` (`src/events.js:60-77`) | **EventKitUI**: `EKEventEditViewController` mit vorbefülltem `EKEvent` (Titel „RITMO {format}“, Ort `venue`, Notiz = Unterzeile, Start/Ende in **Ortszeit**, `timeZone = nil` = „floating“ wie im .ics) — braucht ab iOS 17 nur Write-Only-Zugriff (`NSCalendarsWriteOnlyAccessUsageDescription`); alternativ .ics-Datei per ShareLink |
| Route | `window.open('https://www.google.com/maps/search/?api=1&query=' + encode(maps||venue))` (`src/events.js:54-55`, `src/App.jsx:4910`) | Apple Maps: `MKMapItem` per `MKLocalSearch(naturalLanguageQuery)` → `openInMaps()`, oder `maps://?q=…`; Google-Maps-URL als Option |
| PIN/Link kopieren | `navigator.clipboard.writeText`, Fallback `execCommand('copy')` bzw. `prompt` (`src/App.jsx:11047-11061`, `:14489-14491`) | `UIPasteboard.general.string = …` + Haptik + „Kopiert ✓“ 1,6 s |

**`.ics`-Format** (`src/events.js:60-77`): Zeilen mit `\r\n`;
`BEGIN:VCALENDAR`, `VERSION:2.0`, `PRODID:-//RITMO//Events//DE`,
`BEGIN:VEVENT`, `UID:{id}@ritmo`, `DTSTAMP`, `DTSTART`, `DTEND` (alle
`yyyyMMdd'T'HHmm'00'` ohne Zeitzone), `SUMMARY:RITMO {format|Event}`,
`DESCRIPTION:{format | mode | venue}`, `LOCATION:{venue}`; Escape von `\ ; ,`
und Zeilenumbrüchen. Events selbst: `EVENTS` von Hand gepflegt
(`src/events.js:17-21`), gezeigt werden nur kommende (`upcomingEvents`,
`eventEnd >= now`, sortiert nach Start; `:38-41`); Datum/Zeit immer
Ortszeit (`at()`, `:28-32`). Auf iOS: dieselbe Liste als JSON im Bundle,
später per Remote-Config aktualisierbar (siehe 15.4).

---

## 14. Bild-Upload-Pipeline

### 14.1 Web (`src/utils.js:84-176`)

```
Datei ──validateImageFile──> readImageAsDataUrl ──resizeImage(maxDim)──> data:image/jpeg;base64,…
```
1. `validateImageFile(file)` (`:108-116`):
   - leer/keine Datei → „Keine Datei ausgewählt.“ / „Die Datei ist leer.“
   - > **10 MB** (`MAX_IMAGE_BYTES`) → „Bild zu groß — maximal 10 MB.“
   - erste 16 Bytes gegen **Magic Bytes** (`IMAGE_MAGIC`, `:100-105`):
     JPEG `FF D8 FF`; PNG `89 50 4E 47 0D 0A 1A 0A`; GIF `47 49 46 38`;
     WebP `52 49 46 46 ?? ?? ?? ?? 57 45 42 50`. Sonst „Nur echte JPEG-, PNG-,
     WebP- oder GIF-Bilder sind erlaubt.“ (SVG, PDF, Executables scheitern.)
2. `resizeImage(dataUrl, maxDim)` (`:155-176`):
   - 0×0 → „Ungültige Bilddaten.“; Fläche > **32 MP** (`MAX_IMAGE_PIXELS`,
     Dekompressionsbomben) → „Bild-Auflösung zu groß.“; Ladefehler → „Bild
     konnte nicht geladen werden.“
   - `ratio = min(1, maxDim / max(w,h))`, gerundete Zielgröße, Canvas,
     **`toDataURL('image/jpeg', 0.82)`** → EXIF/GPS und eingebettete Payloads
     sind weg; das Original wird nie gespeichert.
3. Lese-Guards: `safeImageSrc` (`:134-142`) lässt nur `https://`, `/…` und
   `data:image/(jpeg|png|webp);base64,` durch; `coverSrc` (`:235-239`) nur
   mitgelieferte Motive (`COVERS`) oder JPEG-DataURLs; `teamPhotoSrc`
   (`src/App.jsx:2357`) nur JPEG-DataURLs.

Maximalgrößen je Verwendung:

| Verwendung | maxDim | Quelle |
|---|---|---|
| Profilbild (`profile.avatar`, geht in `ritmo_profiles.data`) | 256 | `src/App.jsx:3360` |
| OCR-Eingabe (nur temporär) | 2200 | `src/App.jsx:7914` |
| Turnier-Titelbild (`COVER_MAX`) | 800 | `src/utils.js:234`, `src/App.jsx:8848` |
| Teamfoto (`TEAM_PHOTO_MAX`) | 320 | `src/App.jsx:2356`, `:8921` |
| Spielerfoto (DNA Cup) | 160 | `src/App.jsx:18194` |

### 14.2 iOS

- Auswahl per `PhotosPicker` (keine Fotomediathek-Berechtigung nötig) oder
  Kamera (`NSCameraUsageDescription`).
- Pipeline: `Data` → Größe ≤ 10 MB prüfen → Magic Bytes prüfen (gleiche
  Tabelle, zusätzlich HEIC `....ftypheic`/`ftypheix`/`ftypmif1` erlauben, da
  iPhone-Fotos HEIC sind) → `CGImageSourceCreateThumbnailAtIndex` mit
  `kCGImageSourceThumbnailMaxPixelSize = maxDim`,
  `kCGImageSourceCreateThumbnailWithTransform = true` (dekodiert speicherschonend,
  wendet die EXIF-Ausrichtung an, schützt vor Pixelbomben) → Pixelzahl
  der Quelle vorher aus den Properties lesen (> 32 MP ablehnen) →
  `UIImage(cgImage:).jpegData(compressionQuality: 0.82)` (neu kodiert, **ohne
  Metadaten**).
- Speichern als Datei im App-Container (nicht als Base64 in JSON) und nur
  beim Sync/Teilen in eine JPEG-DataURL wandeln, wo das Web-Format es
  verlangt (`profile.avatar`, `tourney.cover`, `teams[k].photo`) — sonst sind
  Web und iOS nicht austauschbar.

---

## 15. Service Worker, Kill-Switch, Beta-Pause, Beta-Keys

### 15.1 Was es im Web gibt

- **Service Worker** `public/sw.js` (Cache `ritmo-v7`, `:30`): Navigation
  network-first mit `cache:'no-cache'`, Same-Origin-Assets cache-first,
  Cross-Origin (Supabase) und Nicht-GET nie angefasst, Range-Anfragen nie aus
  dem Cache (Safari-Video), `activate` löscht fremde Caches und lädt Fenster
  neu (`:32-83`). Registriert mit `updateViaCache:'none'`, Update-Check bei
  `visibilitychange` (`src/main.jsx:90-105`).
- **Kill-Switch** `shutdown/` (`sw.js` ohne fetch-Handler, `kill.js` meldet
  Worker ab und löscht Caches, `index.html`/`404.html` = Danke-Seite),
  aktiviert über die Repo-Variable `APP_OFFLINE` und den Workflow
  `shutdown.yml` (CLAUDE.md „App abschalten“).
- **Beta-Pause** `APP_PAUSED` (`src/App.jsx:200`, derzeit `false`): nach dem
  Splash nur `BetaPause` (`src/App.jsx:202-…`, frühe Rückgabe `:23842`).
- **Beta-Landing** (`BetaLanding`, `src/App.jsx:244-…`) vor dem Login.
- **Beta-Keys** bei der Registrierung (5.4).

### 15.2 Was auf iOS entfällt

- Service Worker, Cache-Namen, `fitStandaloneHeight` (`src/main.jsx:34-52`),
  Range-Anfragen-Ausnahme, Kill-Switch-Seiten — alles Web-spezifisch. Die
  App ist mit dem Bundle offline-fähig.
- `window.__BASE__`/`BASE_PATH`.

### 15.3 Was es stattdessen braucht

| Web-Mechanismus | Zweck | iOS-Ersatz |
|---|---|---|
| `APP_PAUSED` + Deploy | App für alle sperren | **Remote-Config** (z. B. Tabelle `ritmo_app_config` mit anon-Leserecht oder eine statische JSON auf der Domain): `{paused:bool, pauseTitle, pauseText}` beim Start und bei `scenePhase == .active` lesen; zuletzt gelesenen Wert cachen (offline: letzter Stand) |
| Cache-Bump erzwingt neue Version | Altversionen loswerden | **Force-Update**: `minSupportedVersion` in derselben Remote-Config; ist `CFBundleShortVersionString` kleiner → Sperrbildschirm mit App-Store-Link (`itms-apps://apps.apple.com/app/id<ID>`) |
| Kill-Switch | App endgültig abschalten | `paused:true` mit Abschiedstext; App aus dem Verkauf nehmen (App Store Connect). Installierte Apps lassen sich nicht löschen — wie im Web gilt: lokale Daten bleiben, Netzfunktionen enden |
| Beta-Key-Gate | geschlossene Beta | **TestFlight** (interne/externe Tester) für die Beta; das Beta-Key-Gate in der App nur, wenn es auch im App Store bleiben soll. Achtung App Review: eine im Store frei ladbare App, die ohne Einladungscode **nicht registrierbar** ist, braucht einen Demo-Zugang für Apple (App Review Information → Demo-Account) |
| `whatsNew`-Merker | Newsletter nach Update | gleich: `ritmo_whatsnew` → `UserDefaults`, Bilder im Bundle |
| `EVENTS` in `events.js` | Termine pflegen | JSON im Bundle + optional aus Remote-Config |

---

## 16. Datenschutz und Sicherheit

### 16.1 Was lokal bleibt (verlässt das Gerät nie)

- Alle `ritmo_*`-Schlüssel (Web: localStorage) außer dem, was unten als
  „zum Server“ steht: Turniere samt Spielernamen, Fotos, Covers; Papierkorb;
  Schnellstarts; Spielerverlauf (`ritmo_player_history`); Match-Scoreboards;
  lokales Match-Log; Level-Log; Einstellungen; Login-Drosselung;
  Simulator/Taktik-Board-Zustände (Liste der Schlüssel in 02-datenmodell.md).
- Screenshots für OCR (Verarbeitung auf dem Gerät,
  `src/legal.js:89`).
- Datenschutztext dazu: `src/legal.js:88-89`.

### 16.2 Was zum Server geht

| Daten | Ziel | Wann | Personenbezug |
|---|---|---|---|
| E-Mail, Passwort (gehasht von Supabase), Telefonnummer (User-Metadatum) | Supabase Auth | Registrierung/Login | ja, mit Konto verknüpft |
| Profil-JSON inkl. Name, Spitzname, Level, Quiz-Antworten, Spielstil, Händigkeit, Seite, **Profilbild (256 px)**, Hintergrund, Privatsphäre-Flags | `ritmo_profiles` | debounced bei jeder Änderung, wenn eingeloggt | ja |
| Match-Log: Format, **Namen aller Mitspieler**, Ergebnisse, Sätze, Team, Sieg, Turnier-id, Runde, Zeit | `ritmo_matches` | jedes beendete Match/Turnier-Match, wenn eingeloggt | ja (Nutzer + Namen Dritter) |
| Live-/Online-Turnier: Turnierstand mit **Spielernamen**, Teamnamen, Ergebnissen, ggf. **Cover-Foto**; Teilnehmernamen | `ritmo_sessions` (öffentlich, PIN) | solange geteilt, bis zu 1×/s | Namen Dritter, nicht mit Konto verknüpft |
| Beta-Key + E-Mail | RPC `redeem_beta_key` | Registrierung | ja |
| Join-URL mit PIN | `api.qrserver.com` (Web) | beim Anzeigen eines QR | nein (iOS: lokal erzeugen → entfällt) |
| Sprachansage-MP3-Abruf | frei konfigurierte Basis-URL | nur wenn gesetzt | IP |
| DNA Cup / Liga Zustand | `ritmo_sessions` | bei Cloud-Sync | Namen/Fotos Dritter |

Keine Analyse, kein Tracking, keine Werbung, keine Cookies zu solchen Zwecken
(`src/legal.js:88`).

### 16.3 App-Store-Privacy-Labels (Vorschlag, mit Team und Datenschutzerklärung abgleichen)

„Data Linked to You“ (für App-Funktionalität, **kein** Tracking):

| Kategorie (App Store Connect) | Typ | Zweck |
|---|---|---|
| Contact Info | Email Address | App Functionality (Konto) |
| Contact Info | Phone Number | App Functionality (bei Registrierung erhoben; Zweck prüfen — wird sie gebraucht? siehe 17) |
| Contact Info | Name | App Functionality (Profilname) |
| User Content | Photos or Videos | App Functionality (Profilbild im Profil-Sync) |
| User Content | Other User Content | App Functionality (Match-Ergebnisse, Turniere, Mitspielernamen) |
| Identifiers | User ID | App Functionality (Supabase-User-ID) |
| Usage Data / Other Data | Gameplay Content | App Functionality (Match-Log/Statistik) |

„Data Not Linked to You“: Live-Turnier-Daten (`ritmo_sessions`) — Namen,
Ergebnisse, ggf. Foto.

„Tracking“: **Nein** (kein ATT-Dialog nötig).

Weitere Pflichten:
- **Privacy Manifest** `PrivacyInfo.xcprivacy`: `NSPrivacyTracking = false`,
  gesammelte Datentypen wie oben, **Required-Reason-APIs**: `UserDefaults`
  (Grund `CA92.1`), Datei-Zeitstempel falls genutzt (`C617.1`),
  `systemBootTime`/Speicherplatz nur falls genutzt. supabase-swift bringt ein
  eigenes Manifest mit (prüfen).
- Usage-Descriptions: `NSCameraUsageDescription` (QR, Foto),
  `NSCalendarsWriteOnlyAccessUsageDescription` (Event in Kalender),
  ggf. `NSPhotoLibraryAddUsageDescription` (nur wenn PDF/Bild in Fotos
  gespeichert wird), Benachrichtigungen (Timer) per Laufzeitabfrage.
- In-App-Kontolöschung (vorhanden, 5.8), Datenschutzerklärung als URL in App
  Store Connect und in der App (`SettingsRechtliches`, `src/legal.js`).
- Vor Launch: `social-teardown.sql` Teil 1 ausführen (sonst ist jedes
  nicht-private Profil inkl. Foto öffentlich lesbar und das Label „nicht
  öffentlich“ falsch).

### 16.4 Sicherheitsregeln, die iOS übernimmt

- Keine Secrets im Bundle außer dem anon-Key (der ist öffentlich gedacht;
  Schutz macht RLS).
- User-Bilder immer neu kodieren (14.2), nie Originale speichern.
- Alles von außen kommende (URL, QR, Eingabe) vor Netz/Filter durch `normPin`.
- Lese-Guards für Bild-Quellen aus gespeicherten Daten (`safeImageSrc`,
  `coverSrc`, `teamPhotoSrc`) — auf iOS: nur bekannte Asset-Namen oder
  JPEG-Daten akzeptieren, keine beliebigen URLs laden.
- Dev-Bypass nur `#if DEBUG`.
- Offline nie ausloggen; nur bei sicherem „Session existiert nicht“ (5.6).

---

## 17. Offene Punkte

Abweichungen zwischen Code und CLAUDE.md sowie Entscheidungen, die vor bzw.
mit der iOS-App getroffen werden sollten:

1. **`supabase/schema.sql` fehlt im Repo** (gitignored, `.gitignore:9`). Das
   Hauptschema (`ritmo_profiles`, `ritmo_matches`, `ritmo_sessions`,
   `ritmo_beta_keys`, RPCs, RLS, Realtime-Publication) ist hier nur
   rekonstruiert. Echten Dump ziehen und einchecken (ohne Daten).
2. **Passwortregel:** CLAUDE.md sagt „≥ 8“, der Code verlangt ≥ 10 Zeichen,
   eine Ziffer, einen Buchstaben (`src/auth.js:28-32`). iOS folgt dem Code.
   Supabase-Dashboard-Mindestlänge passend einstellen.
3. **`social-teardown.sql` Teil 1 ausführen** — `"public profile read"` gibt
   jedes nicht-private Profil (inkl. Foto) an jeden mit anon-Key heraus.
4. **Cover-Foto im Live-Stand:** `pubTourney` entfernt Teamfotos, aber nicht
   ein eigenes `tourney.cover` (JPEG-DataURL bis 800 px), das dann bis zu 1×/s
   gesendet wird (`src/App.jsx:2382`). Empfehlung: Web und iOS strippen
   eigene Covers.
5. **Sessions sind öffentlich schreibbar und werden nie gelöscht.** Optionen:
   Ablauf (z. B. Cron-Job löscht `updated_at < now() - 30 days`), Host-Token
   im JSON + RPCs, die nur mit Token schreiben. Auch die Konto-Löschung
   erreicht diese Zeilen nicht.
6. **Race Conditions** bei Beitritt/Einreichung/Ready-Check
   (read-modify-write, 6.4). Mit iOS-Host und Web-Teilnehmern gemeinsam
   lösen (RPCs mit Zeilensperre).
7. **Telefonnummer** ist Pflicht bei der Registrierung, wird aber nirgends
   verwendet (nur `user_metadata`). Für Datenminimierung/Privacy-Label klären,
   ob sie bleibt — spätestens mit Sign in with Apple.
8. **Sign in with Apple / Google:** nur „bald“-Knöpfe. Bei Google Pflicht
   für Apple (Guideline 4.8). Beta-Gate und Telefonpflicht müssen dann
   neu gedacht werden.
9. **Sprachansage ohne Einstellmöglichkeit:** `voiceBaseUrl` hat keine UI;
   der Schalter „Sprachansage“ bewirkt im Web nichts. Entscheiden: Ansagen
   ins iOS-Bundle (empfohlen) oder Funktion vorerst ausblenden.
10. **Turnier-Logging nimmt `players[0]` als Nutzer an**
    (`src/App.jsx:14796`). Bei Turnieren, in denen der Nutzer nicht Spieler 1
    ist, werden falsche Siege gezählt. iOS sollte den Nutzer explizit
    markieren (z. B. „Das bin ich“ in der Spielerliste) — mit Web abstimmen.
11. **`ritmo_matches.tournament_id`** ist mal `'t-<ms>'`, mal eine Zahl
    (`createdAt`) — Spaltentyp im echten Schema prüfen (text empfohlen).
12. **`notify.vibration`** wird nicht ausgewertet (12); auf iOS anbinden.
13. **Beta-Keys im App Store:** Demo-Zugang für App Review oder Gate nur in
    TestFlight. Was mit `redeemed_email` bei Kontolöschung passiert, ist offen
    (DSGVO: mitlöschen oder anonymisieren — die Edge Function tut es nicht).
14. **Realtime-Publication** für `ritmo_sessions` muss aktiv sein; die Web-App
    fängt fehlendes Realtime nur bei Cup/Liga (Poll) und der Anzeige (20 s)
    ab, nicht beim Beitreten/Host. iOS sollte überall einen Poll-Fallback
    (z. B. 10 s) haben.
15. **Universal Links auf GitHub Pages:** `apple-app-site-association` muss
    unter `/.well-known/` mit korrektem Content-Type ausgeliefert werden;
    mit eigener Domain klären (siehe `setup.txt` im Repo für DNS/Supabase-URL).
