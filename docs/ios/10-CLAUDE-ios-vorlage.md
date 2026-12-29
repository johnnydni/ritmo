# Vorlage: CLAUDE.md für das iOS-Projekt

Den Block unten als `CLAUDE.md` ins Wurzelverzeichnis des Xcode-Projekts
legen und anpassen (Pfad zum Web-Repo, Mindestversion).

---

```markdown
# CLAUDE.md – RITMO iOS

Native Neuauflage der RITMO-Web-App (Padel: Turniere, Single Match,
Profil, Bibel) in SwiftUI. Die Web-App ist die Referenz; ihre
Dokumentation liegt unter `../ritmo/docs/ios/` (README zuerst lesen).

## Befehle

- Bauen: `xcodebuild -scheme Ritmo -destination 'platform=iOS Simulator,name=iPhone 16' build`
- Tests: `xcodebuild -scheme Ritmo -destination 'platform=iOS Simulator,name=iPhone 16' test`
- Nur Logik: `swift test --package-path Packages/RitmoCore`

## Regeln

- **Referenz ist die Doku**, nicht die eigene Vorstellung: Texte,
  Maße, Farben und Abläufe stehen in docs/ios/05–08. Bei Widerspruch
  gilt der Web-Code (`../ritmo/src`).
- **Alle Texte auf Deutsch**, in `Localizable.xcstrings`.
- **RitmoCore bleibt UI-frei** (kein SwiftUI/UIKit-Import). Neue Logik
  zuerst dort, mit Test. Paarungen und Wertung müssen die Testfälle aus
  docs/ios/03-spiellogik.md bestehen — gleiche Ergebnisse wie das Web,
  sonst laufen gemischte Live-Sessions auseinander.
- **Zufall injizieren** (`inout some RandomNumberGenerator`), nie im
  Sortier-Vergleicher würfeln.
- **Daten tolerant lesen**: jedes neue Feld optional mit Vorgabe;
  Normalisierer bei jedem Laden. Alte Datensätze dürfen nie abstürzen.
- **Design-Tokens statt Literale**: Farben aus `Color.ritmo.*`, Schriften
  aus `Font.ritmo.*`, Abstände aus `Spacing`. Orange = Marke/weiter,
  Rot = Abbruch, Blau = nachsehen, Gelb = zurück.
- **Schriften**: Space Grotesk für alles inkl. Zahlen
  (`.monospacedDigit()`), Centauri nur kurze Versal-Ressorts (nie Zahlen),
  Times kursiv fett für Überschriften.
- **Keine Geheimnisse einchecken**: Supabase-Werte nur in
  `Config/Secrets.xcconfig` (gitignored). Kein service_role-Key in der App.
- **Barrierefreiheit**: jedes Bedienelement mit `accessibilityLabel`;
  Reduced Motion respektieren; Dynamic Type über `@ScaledMetric`.
- Nach jeder Phase (docs/ios/09) bauen, Tests laufen lassen, Screenshot
  im Simulator prüfen (390 × 844 pt Messlatte), diese Datei aktualisieren,
  wenn sich Verhalten ändert.
- Kein Commit/Push ohne Auftrag.

## Architektur (Kurz)

- `RitmoApp` → `AppPhase` (splash, auth, onboarding, main) → `TabView`
  (Home, Profil, Live, Bibel, Suche) mit je eigenem `NavigationStack`.
- Stores (`@Observable`): Profile, Tournament, Match, Settings, Session,
  Trash, QuickStarts — persistiert als JSON in Application Support.
- Services: Supabase (Auth, Profil-Sync, Live-Sessions), OCR (Vision),
  PDF, Audio, Haptik.
```
