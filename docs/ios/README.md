# RITMO für iOS: Dokumentation zum Neuaufbau

Mit diesen Dokumenten wird die Web-App RITMO (React-PWA, dieses Repo) als
**native iOS-App in SwiftUI** neu aufgelegt. Leser ist Claude Code in Xcode.
Die Dateien sind so geschrieben, dass der Web-Code dabei **nicht** offen
sein muss. Wo es um Feinheiten geht, nennen sie trotzdem die Quelle als
`src/datei:zeile`. Diese Angaben beziehen sich auf den Stand des
Commits, mit dem diese Doku eingecheckt wurde.

## Reihenfolge zum Lesen

| Datei | Inhalt | Wann man sie braucht |
|---|---|---|
| [01-architektur.md](01-architektur.md) | Aufbau der Web-App, Zustand, Navigation, Speicher, Zuordnung Web → iOS | zuerst |
| [02-datenmodell.md](02-datenmodell.md) | jedes Datenobjekt mit allen Feldern, alle `ritmo_*`-Schlüssel, Swift-Modelle | vor dem ersten Code |
| [03-spiellogik.md](03-spiellogik.md) | Zählweise (Best-of-3, Americano), alle Turnierformate, Paarungen, Wertung, Testfälle | Kern-Modul `RitmoCore` |
| [04-backend-und-dienste.md](04-backend-und-dienste.md) | Supabase (Auth, Tabellen, RLS, Edge Function), Live-Turniere, OCR, PDF, Audio, Eingabegeräte | Netz und Dienste |
| [05-design-system.md](05-design-system.md) | Farben, Schriften, Raster, Glas/Liquid Glass, Bewegung, Icons, Assets | vor dem ersten Screen |
| [07-komponenten.md](07-komponenten.md) | jede wiederverwendbare UI-Komponente mit Maßen, Zuständen, Gesten, SwiftUI-Vorschlag | beim Bauen der Screens |
| [06a-screens-app.md](06a-screens-app.md) | Navigationskarte und alle Screens außer Turnier und Bibel | je Screen |
| [06b-screens-turnier.md](06b-screens-turnier.md) | der Turnierbereich, Screen für Screen (das Herz der App) | je Screen |
| [08-inhalte-und-bibel.md](08-inhalte-und-bibel.md) | Regelwerk, Journey, Spielstile, Quiz, FAQ, Rechtstexte, Szenen; Export der Inhalte als JSON | Bibel und Inhalte |
| [09-ios-umsetzungsplan.md](09-ios-umsetzungsplan.md) | Projektstruktur, Phasen, Abnahmekriterien, Fallstricke, was entfällt | Planung |
| [10-CLAUDE-ios-vorlage.md](10-CLAUDE-ios-vorlage.md) | Vorlage für die `CLAUDE.md` des neuen Xcode-Projekts | beim Anlegen des Projekts |

Dazu kommen:
- [content/](content/): die Inhalte als JSON, erzeugt von [tools/export-content.mjs](tools/export-content.mjs).
- Die `CLAUDE.md` im Wurzelverzeichnis dieses Repos. Dort stehen viele Designentscheidungen **mit Begründung**. Die Begründungen sind wichtig: Sie verhindern, dass ein verworfener Entwurf auf iOS wiederkommt.

## So arbeitet man damit in Xcode

1. Neues Xcode-Projekt anlegen: iOS App, SwiftUI, Swift 6, Ziel iOS 17 oder neuer. Liquid Glass gibt es ab iOS 26, mit Rückfall für ältere Versionen (siehe 05).
2. Dieses Repo daneben klonen, oder nur `docs/ios/` und `public/assets/` ins Projekt kopieren.
3. [10-CLAUDE-ios-vorlage.md](10-CLAUDE-ios-vorlage.md) als `CLAUDE.md` ins Projekt legen.
4. Claude Code Phase für Phase nach [09-ios-umsetzungsplan.md](09-ios-umsetzungsplan.md) arbeiten lassen. Jede Phase hat Abnahmekriterien.
5. Zuerst `RitmoCore` (reine Logik) mit den Testfällen aus 03 bauen, erst dann UI.

## Grundsätze, die für die iOS-App gelten

- **Alle Texte bleiben Deutsch.** Zielgruppe ist die Padel-Community in DACH. Die Copy steht wörtlich in 06a/06b/08. Für eine spätere Übersetzung alles in einen String Catalog (`Localizable.xcstrings`) legen.
- **Local-first.** Matches und Turniere laufen ohne Konto und ohne Netz. Supabase braucht es nur für Konto, Profil-Sync und Live-Turniere.
- **Gleiche Logik wie im Web.** Paarungen und Wertung müssen dieselben Ergebnisse liefern, sonst laufen gemischte Live-Sessions (Web-Teilnehmer, iOS-Host) auseinander. Die Testfälle in 03 sind verbindlich.
- **Keine Geheimnisse ins Repo.** Supabase-URL und anon-Key kommen aus einer `.xcconfig`, die nicht eingecheckt wird. Der Secret-/service_role-Key gehört nie in die App.
