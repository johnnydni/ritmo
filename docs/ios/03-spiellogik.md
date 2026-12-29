# 03 · Spiellogik

Diese Datei beschreibt **alle reine Logik** der App so genau, dass sie sich
ohne den Web-Code nachbauen lässt: Zählweise im Single Match (Best-of-3,
Americano), alle sieben Turnierformate mit Paarung, Pausen und Wertung, den
Optimierer, King of the Court mit wählbarem King Court, K.-o., Level-
Schätzung, Spielstil-Auswertung, Court-Raster, Schnellstarts und die
kleinen Hilfsfunktionen.

Am Ende stehen **Testfälle** (Eingabe → erwartete Ausgabe). Sie wurden mit
dem echten Web-Code unter Node ausgeführt; die Ergebnisse sind die
Sollwerte für `RitmoCore`.

Die Datenformate (Turnier, Runde, Court, Spieler …) stehen in
[02-datenmodell.md](02-datenmodell.md). Quellen hier als `src/datei:zeile`.

> **Wichtig für die Kompatibilität:** Ein iOS-Host und Web-Teilnehmer lesen
> dieselbe Live-Session. Paarungen müssen nicht bitgleich sein (sie sind
> zufällig), aber **Wertung, Pausen-Ausgleich, Reihenfolge der Tabelle und
> die Struktur der Runden** müssen exakt so gerechnet werden wie hier.

---

## 0. JavaScript-Eigenheiten, die man beim Nachbau treffen muss

| JS-Verhalten | Wo es zählt | Swift-Umsetzung |
|---|---|---|
| `Math.round(x)` rundet `.5` **nach oben** (Richtung +∞): `Math.round(2.5)=3`, `Math.round(-2.5)=-2`. | `pausePts`, Schnellstart-Normalisierung, Level-Schätzung, `pushLevel`, Statistik | `(x + 0.5).rounded(.down)`, **nicht** `x.rounded()` (das rundet −2,5 zu −3). |
| `Math.ceil` | Pausen-Mittelwert, Restzeit im Papierkorb | `.rounded(.up)` |
| `Array.prototype.sort` ist **stabil**. Bei Gleichstand bleibt die Eingabereihenfolge. | jede Tabelle, Mexicano-Rang, Stilauswertung | Swift `sort` ist **nicht** garantiert stabil. Immer mit Index als letztem Kriterium sortieren (`enumerated()`), oder eine stabile Sortierung schreiben. |
| `Object.values(stats)` liefert Ganzzahl-Schlüssel **aufsteigend numerisch**. `calcLeaderboard` baut `stats` mit der Spieler-ID als Schlüssel. | Reihenfolge der Tabelle bei völligem Gleichstand = **aufsteigende Spieler-ID**, nicht Listenreihenfolge | Die Rohliste von `calcLeaderboard` nach `id` aufsteigend ausgeben, dann stabil sortieren. |
| `a ?? b` ersetzt nur `null`/`undefined`, `a \|\| b` auch `0`, `''`, `false`. | überall; die Tabelle nennt jeweils, welches gemeint ist | Swift `??` entspricht JS `??`. Für `\|\|` explizit prüfen. |
| Vergleich mit `null`: `null > 3` ist `false`, `5 > null` ist `true` (`null` wird zu 0). | `calcLeaderboard` vergleicht `m.s1 > m.s2` ohne `??` | Vor dem Vergleich `s1 ?? 0`, `s2 ?? 0`. Ergebnis identisch, weil nur bestätigte Partien zählen und Bestätigen `null` zu `0` macht. |
| `Number(x) \|\| d` | Schnellstarts, `pausePts` | `Double(x)` mit Rückfall; `0` und `NaN` → `d`. |
| `Math.random()` | Optimierer, Pausen-Gleichstand, Leiter-Jitter | **injizierbar** machen (`inout some RandomNumberGenerator`), damit Tests deterministisch laufen. |
| `str.charCodeAt(i)` = UTF-16-Codeeinheit | `winLine` | über `str.utf16` iterieren, nicht über `unicodeScalars`. |
| `x >>> 0` | `winLine` | `UInt32` mit `&*` und `&+`. |

---

## 1. Best-of-3 (`bo3R`, `src/game.js:89`)

### 1.1 Konstanten und Anfangszustand

```
DEFCFG = { setsToWin: 2, gamesPerSet: 6, tbAt: 6, tbPoints: 7, noDecider: false }   // src/game.js:32
B0     = { pA:0, pB:0, gA:0, gB:0, sA:0, sB:0, tb:false, tA:0, tB:0,
           winner:null, sets:[], hist:[], deuces:0, matchTb:false }                   // src/game.js:34
makeBo3(cfg) = { ...B0, cfg: { ...DEFCFG, ...cfg } }                                    // src/game.js:40
PL = ['0','15','30','40']
```

Ohne `s.cfg` gilt `DEFCFG`. Der Single-Match-Screen setzt nie ein `cfg`; die
anderen Regeln (`noDecider`, kurze Sätze) gibt es nur im Reducer und in den
Tests.

### 1.2 Aktionen

| Aktion | Felder | Wirkung |
|---|---|---|
| `_R` | `s` | Zustand komplett ersetzen (Wiederherstellen nach „Reset rückgängig“) |
| `UNDO` | – | leerer `hist` → Zustand unverändert (dasselbe Objekt). Sonst: letzter Snapshot wird Zustand, `hist` ohne letzten Eintrag. |
| `RESET` | `cfg?` | `cfg` gesetzt → `makeBo3(cfg)`, sonst `B0` |
| `PT` | `t` (`'A'`/`'B'`), `goldenPointAfter?` | Punkt für Team `t` |

Reihenfolge der Prüfung in `bo3R`: `_R`, `UNDO`, `RESET`, dann **wenn
`winner` gesetzt → Zustand unverändert zurück** (kein Snapshot), dann
Snapshot anlegen, dann `PT`. Unbekannte Aktion → Zustand unverändert.

**Snapshot**: `{...s ohne hist, _t: a.t}` wird an `hist` angehängt. Jeder
neue Zustand trägt `hist: h` (den verlängerten Stapel). Nach `UNDO` steht
das Feld `_t` des Snapshots im Zustand und bleibt dort stehen.

### 1.3 `PT` im Detail

```
c = s.cfg ?? DEFCFG

// 1. Match-Tiebreak (nur noDecider, nach 1:1 Sätzen und gleichen Games)
if s.matchTb:
    P  = c.tbPoints || 7
    nA = s.tA + (t=='A' ? 1 : 0);  nB = s.tB + (t=='B' ? 1 : 0)
    w  = (nA >= P && nA - nB >= 2) ? 'A' : (nB >= P && nB - nA >= 2) ? 'B' : nil
    return { ...s, tA:nA, tB:nB, winner:w, hist:h }

// 2. Satz-Tiebreak
if s.tb:
    P, nA, nB, w wie oben
    if w:
        fA = s.gA + (w=='A' ? 1 : 0);  fB = s.gB + (w=='B' ? 1 : 0)
        return { ...finishSet({...s, tA:nA, tB:nB}, fA, fB), hist:h }
    return { ...s, tA:nA, tB:nB, hist:h }

// 3. Normaler Punkt
pA = s.pA + (t=='A'?1:0);  pB = s.pB + (t=='B'?1:0)
wasDeuce   = s.pA >= 3 && s.pB >= 3 && s.pA == s.pB
newIsDeuce = pA >= 3 && pB >= 3 && pA == pB
deuces = s.deuces ?? 0;  if newIsDeuce && !wasDeuce { deuces += 1 }
gpActive = a.goldenPointAfter != nil && a.goldenPointAfter >= 0 && deuces > a.goldenPointAfter
gw = nil
if pA >= 3 && pB >= 3:
    if gpActive && wasDeuce:  gw = pA > pB ? 'A' : (pB > pA ? 'B' : nil)
    else:                     gw = pA - pB >= 2 ? 'A' : (pB - pA >= 2 ? 'B' : nil)
else if pA >= 4: gw = 'A'
else if pB >= 4: gw = 'B'
if gw: return { ...wG(s, gw), hist:h }
return { ...s, pA, pB, deuces, hist:h }
```

**Golden Point**: `goldenPointAfter = 0` → beim ersten Einstand (3:3) ist
`deuces = 1 > 0`, der nächste Punkt entscheidet. `= 1` → erst ab dem zweiten
Einstand (4:4). `= 2` → ab dem dritten. `nil` → nie (klassischer Vorteil).
Der Punkt, der den Einstand **herstellt**, entscheidet nie (dort ist
`wasDeuce` noch falsch).

### 1.4 Game gewonnen (`wG`, `src/game.js:79`)

```
G = c.gamesPerSet;  TB = c.tbAt
nA = s.gA + (t=='A'?1:0);  nB = s.gB + (t=='B'?1:0)
aSet = (nA >= G && nA - nB >= 2) || nA == G + 1
bSet = (nB >= G && nB - nA >= 2) || nB == G + 1
if aSet || bSet:       return finishSet(s, nA, nB)
if nA == TB && nB == TB: return { ...s, pA:0, pB:0, gA:nA, gB:nB, tb:true,  deuces:0 }
return                        { ...s, pA:0, pB:0, gA:nA, gB:nB,           deuces:0 }
```

Damit: 6:4, 7:5 gewinnen den Satz; bei 6:6 beginnt der Tiebreak; der
Tiebreak-Sieger bekommt ein Game dazu (7:6).

### 1.5 Satz beendet (`finishSet`, `src/game.js:54`)

```
w   = nA > nB ? 'A' : 'B'
sA  = s.sA + (w=='A'?1:0);  sB = s.sB + (w=='B'?1:0)
sets = s.sets + [{gA:nA, gB:nB, w}]
winner = nil;  matchTb = false
if c.noDecider:
    if sets.count >= 2:
        if sA > sB: winner = 'A'
        elif sB > sA: winner = 'B'
        else:  tgA = Σ sets.gA;  tgB = Σ sets.gB
               if tgA > tgB: winner = 'A'
               elif tgB > tgA: winner = 'B'
               else: matchTb = true
else:
    winner = sA >= c.setsToWin ? 'A' : (sB >= c.setsToWin ? 'B' : nil)
return { ...s, pA:0, pB:0, gA:0, gB:0, tb:false, tA:0, tB:0, deuces:0, sA, sB, sets, winner, matchTb }
```

### 1.6 Anzeige der Punkte (`ptD`, `src/game.js:44`)

```
ptD(a, b, gpFlag):
  if a < 3 || b < 3:   return [PL[min(a,3)], PL[min(b,3)]]
  if a == b:           return gpFlag ? ['Golden Point','Golden Point'] : ['Einstand','Einstand']
  return a > b ? ['Vorteil','—'] : ['—','Vorteil']
```

Der Match-Screen ruft `ptD(pA, pB, gpAct)` mit
`gpAct = goldenPointAfter != nil && goldenPointAfter >= 0 && deuces > goldenPointAfter`
(`src/App.jsx:5777`). Im Tiebreak zeigt er stattdessen `String(tA)` und
`String(tB)`.

Hinweis: Mit `a < 3 || b < 3` und `a ≥ 4` gibt es den Fall nicht, weil das
Game dann schon gewonnen ist.

### 1.7 Aufschlag (`src/App.jsx:5815`–`5833`)

```
totalCompletedGames = gA + gB + Σ sets (gA + gB)
baseServer = totalCompletedGames % 2 == 0 ? 'A' : 'B'      // Team A schlägt zuerst auf
servingTeam = baseServer
if tb:
    tp = tA + tB
    if tp >= 1:
        pair = floor((tp - 1) / 2)
        servingTeam = pair % 2 == 0 ? other(baseServer) : baseServer
pointsInCurrent = tb ? (tA + tB) : (pA + pB)
isDeuce = pointsInCurrent % 2 == 0          // true = Aufschlag von rechts (Einstandsseite)
```

Tiebreak: Punkt 0 schlägt `baseServer` auf, Punkte 1–2 der Gegner, 3–4
wieder `baseServer`, usw. Die Anzeige sagt „Aufschlag rechts“ bei
`isDeuce`, sonst „links“.

### 1.8 Match-Ende und Logging

Der Sieger ist `winner`. Beim Wechsel `nil → 'A'|'B'` wird geloggt
(02, Abschnitt 5.1) mit `score_a = sA`, `score_b = sB`, `sets`,
`user_won = winner == 'A'`.

---

## 2. Americano im Single Match (`amR`, `src/game.js:146`)

### 2.1 Zustand

```
A0 = { pA:0, pB:0, winner:null, limit:21, hist:[] }
makeAm(limit) = { ...A0, limit: limit ?? 21 }
```

`limit` ist die Zahl der Punkte **beider Teams zusammen** („Split 21“). Das
Spiel endet, sobald `pA + pB >= limit`. `limit <= 0` = ohne Limit.

### 2.2 Aktionen

```
_R:      return a.s
UNDO:    hist leer → s; sonst { ...hist.last, hist: hist.dropLast() }
RESET:   { ...A0, limit: a.limit ?? 21 }
TIME_UP: if s.winner → s
         if s.pA == s.pB → { ...s, winner:'draw' }
         → { ...s, winner: s.pA > s.pB ? 'A' : 'B' }       // kein Snapshot
(sonst) if s.winner → s
h = s.hist + [{ pA:s.pA, pB:s.pB, winner:null, _t:a.t }]
PT:      pA = s.pA + (t=='A'?1:0);  pB = s.pB + (t=='B'?1:0)
         lim = a.limit != nil ? a.limit : (s.limit ?? 21)
         winner = nil
         if lim > 0 && pA + pB >= lim: winner = pA > pB ? 'A' : (pB > pA ? 'B' : 'draw')
         return { ...s, pA, pB, winner, limit:lim, hist:h }
(sonst)  return s
```

Der Match-Screen schickt bei jedem Punkt `limit: cfg.amLimit ?? 21` mit
(`src/App.jsx:5581`); das Limit aus dem Setup gewinnt also immer über den
gespeicherten Zustand.

### 2.3 Eigenheiten

- **UNDO verliert `limit`**: Der Snapshot speichert nur `{pA,pB,winner,_t}`.
  Nach einem Undo hat der Zustand kein `limit`-Feld. Der nächste `PT` setzt
  es wieder (aus der Aktion bzw. `?? 21`). Beim Nachbau: `limit` optional
  lassen und beim Lesen `?? 21`.
- **`TIME_UP`** kommt vom Timer im Match-Screen, sobald er abläuft
  (`src/App.jsx:5557`). Er wird auch im Bo3-Modus an `amR` geschickt und ist
  dort wirkungslos für die Anzeige.
- Status-Zeile: „Noch N von L Punkten“ mit `N = L − (pA + pB)`.

### 2.4 Timer im Single Match

Minuten `timerMin` (Vorgabe 10). Läuft im 1-s-Takt herunter; bei
`secsLeft <= 1` → `0`, angehalten, `timerFinished`, Ton (`playRing`),
`TIME_UP`. Zurücksetzen stellt `timerMin × 60` her. Der Timer wird nicht
gespeichert.

### 2.5 Eingabegeräte (Kurzfassung, Details in 04)

- **Ring** (`inputMode === 'ring'`): Taste `2` → Punkt A, `4` → Punkt B,
  `1` → Undo, Leertaste → Reset; Leertaste innerhalb von **1,5 s** nach einem
  Reset macht den Reset rückgängig (`_R` mit dem gesicherten Zustand).
- **Presenter**: `PageUp` → Punkt A, `PageDown` → Punkt B, jeweils nach
  **380 ms** Wartezeit. Zweimal `PageUp` innerhalb von 380 ms → Undo statt
  Punkt; zweimal `PageDown` → Reset statt Punkt. Eine Taste der anderen
  Richtung bricht die wartende ab.

---

## 3. Turnier-Grundbausteine (`src/tournament.js`)

### 3.1 Konstanten

```
PCOLS = ['#FF7A1A','#0A84FF','#30D158','#BF5AF2','#FF375F','#FFD60A',
         '#64D2FF','#5E5CE6','#FF9500','#AC8E68','#32D74B','#5AC8FA']    // src/tournament.js:33
MEET_LOG_MAX = 6
W_PARTNER = 60,  W_OPP = 8,  W_MEET = 1,  W_MATCH = 40                   // src/tournament.js:174
W_PRIOR   = 0.3, PRIOR_CAP = 2                                           // src/tournament.js:175
anneal: starts = 20, passes = 8, Verbesserung nur bei Ersparnis > 1e-9
```

Die Reihenfolge von `PCOLS` ist relevant, weil Spieler
`color = PCOLS[id % 12]` bekommen.

### 3.2 Courts planen (`planCourts`, `src/tournament.js:52`)

```
planCourts(n, maxCourts, singles) -> [cap]
  lim = maxCourts || ceil(n / 2)          // maxCourts nil/0 → ceil(n/2)
  caps = []; used = 0
  for i in 0..<lim:
      cap = singles[i] == true ? 2 : 4
      if used + cap > n: break             // ACHTUNG: break, nicht continue
      caps.append(cap); used += cap
  return caps
```

Weil die Schleife beim ersten Court abbricht, der nicht mehr passt, können
Spieler pausieren, obwohl ein späterer Einzel-Court frei wäre: 5 Spieler mit
`singles = [true,false]` → nur ein Einzel-Court, **3 pausieren**. So rechnet
das Web; der Nachbau muss es genauso tun.

### 3.3 Begegnungen zählen

```
pairKey(a, b) = "\(min(a,b))_\(max(a,b))"                                 // src/tournament.js:68

meetCounts(history) -> (partner:[key:Int], opp:[key:Int])                 // src/tournament.js:70
  für jede Runde r, jeden Court m in r.courts (auch nicht bestätigte!):
      if m.t1.count > 1: partner[pairKey(t1[0],t1[1])] += 1
      if m.t2.count > 1: partner[pairKey(t2[0],t2[1])] += 1
      für a in t1, b in t2: opp[pairKey(a,b)] += 1
```

Einzel-Courts liefern also nur ein Gegner-Paar.

**Turnier-Gedächtnis** (über Turniere hinweg, nach Namen):

```
meetName(n) = String(n || '').trim().lowercased()                        // src/tournament.js:98

meetLogEntry(players, rounds) -> ["a|b": [partner, opp]]                  // src/tournament.js:100
  nm = [id: meetName(name)]
  bump(a, b, i): na = nm[a], nb = nm[b]
                 if na leer || nb leer || na == nb: return
                 k = na < nb ? "\(na)|\(nb)" : "\(nb)|\(na)"        // String-Vergleich (UTF-16-Codeeinheiten)
                 pairs[k][i] += 1   (Anfang [0,0])
  für jede Runde, jeden Court: Partner wie oben mit i=0, Gegner mit i=1

pushMeetLog(log, id, pairs)                                               // src/tournament.js:118
  pairs leer → log (oder [])
  → (log ohne Einträge mit gleicher id) + [{id, pairs}], die letzten 6

priorFromLog(players, log) -> (partner, opp)                             // src/tournament.js:126
  log leer → leere Maps
  byName = [meetName: id], erster Spieler mit diesem Namen gewinnt, leere Namen ignorieren
  byName.count < 2 → leere Maps
  für jeden Eintrag e, jedes (k, v) in e.pairs:
      i = k.firstIndex('|'); fehlt → überspringen
      a = byName[k[..<i]], b = byName[k[i+1...]]
      fehlt einer oder a == b → überspringen
      if v[0] > 0: partner[pairKey(a,b)] += v[0]
      if v[1] > 0: opp[pairKey(a,b)]     += v[1]
```

`pushMeetLog` ist exportiert, wird in der App aber nicht benutzt: das Log
entsteht jedes Mal frisch aus den gespeicherten Turnieren (`meetLogFor`,
02 Abschnitt 7.8).

### 3.4 Kosten (`meetCost`, `src/tournament.js:177`)

```
p = partner[k] ?? 0,  o = opp[k] ?? 0                // aus der laufenden Historie
cap(v) = min(v ?? 0, 2)                               // PRIOR_CAP
pp = prior.partner[k],  po = prior.opp[k]            // aus den letzten 6 Turnieren

partnerCost(k) = 60·p + 1·(p + o) + 0.3·(2·cap(pp) + cap(po))
oppCost(k)     =  8·o + 1·(p + o) + 0.3·(cap(pp) + cap(po))
```

Die Gewichte sind eine **Rangfolge**: erst keine Partner-Wiederholung, dann
keine Gegner-Wiederholung, dann Begegnungen gleichmäßig streuen. Das
Gedächtnis wiegt höchstens `0.3 × (2·2 + 2) = 1.8` und kann daher keine
Wiederholung im laufenden Turnier „kaufen“ (die kleinste Stufe kostet 1 je
Begegnung, aber eine Partner-Wiederholung 61).

Mit `ids` rechnet die Web-Fassung die Kosten einmal in eine n×n-Tabelle vor
(reine Optimierung, gleiches Ergebnis). Für Paare außerhalb der Tabelle wird
direkt gerechnet.

### 3.5 Der Optimierer (`anneal`, `src/tournament.js:227`)

Mehrstart-Bergabstieg auf einer **Sitzordnung** `items` (Liste von
Spieler-IDs bzw. Teams). `cells` sind Gruppen von Sitzplätzen, die zusammen
einen Court bilden; jeder Platz liegt in höchstens einer Gruppe.
`blocks` begrenzt, welche Plätze miteinander tauschen dürfen.

```
anneal(items, cells, cellCost, starts=20, passes=8, blocks=nil):
  n = items.count
  owner = [-1] * n;  für (ci, c) in cells: für k in c (0 ≤ k < n): owner[k] = ci
  bl = (blocks ?? [[0, n]]).filter{ hi - lo > 1 }
  best = nil; bestC = +∞
  for a in 0..<starts:
      s = items
      für [lo,hi] in bl: s[lo..<hi] = shuffle(s[lo..<hi])     // NIE mit der unveränderten Liste starten
      cc[c] = cellCost(s, cells[c]) für alle c;  cur = Σ cc
      pass = 0
      while pass < passes && cur > 0:
          moved = false
          für [lo,hi] in bl, i in lo..<hi-1, j in i+1..<hi:
              ci = owner[i], cj = owner[j]
              if ci < 0 && cj < 0: continue
              one = (cj < 0 || cj == ci)
              before = (ci < 0 ? 0 : cc[ci]) + (one ? 0 : cc[cj])
              swap(s[i], s[j])
              nci = ci < 0 ? 0 : cellCost(s, cells[ci])
              ncj = one ? 0 : cellCost(s, cells[cj])
              if nci + ncj < before - 1e-9:
                  if ci >= 0: cc[ci] = nci
                  if !one:    cc[cj] = ncj
                  cur += nci + ncj - before; moved = true
              else: swap(s[i], s[j])                         // zurück
          if !moved: break
          pass += 1
      if cur < bestC: bestC = cur; best = s
      if bestC <= 0: break
  return best ?? items
```

Hinweise:
- `shuffle` ist Fisher-Yates (`src/tournament.js:35`):
  `for i from n-1 down to 1: j = floor(random()·(i+1)); swap(a[i], a[j])`.
- Wenn `ci < 0` und `cj >= 0` (Platz `i` ohne Court, `j` auf einem Court),
  wird `one = false`, `before = cc[cj]`, `nci = 0`. Das ist so gewollt.
- Abbruch, sobald eine Aufstellung mit Kosten 0 gefunden ist.
- Laufzeit: bei 24 Spielern im Web unter 1 ms je Runde (gemessen 0,1 ms
  unter Node). Ziel auf iOS: < 50 ms auf einem iPhone 12.

### 3.6 Sitzordnung → Courts (`src/tournament.js:275`–`306`)

```
SPLIT_FREE(g) = ([g0, g1], [g2, g3])      // Americano, KotC Runde 1
SPLIT_RANK(g) = ([g0, g3], [g1, g2])      // Mexicano: 1+4 gegen 2+3

seatsToCourts(seats, caps, split):
  p = 0
  für (ci, cap) in caps:
      if cap == 2: Court(id:"c\(ci)", t1:[seats[p]], t2:[seats[p+1]], s1:nil, s2:nil, done:false, single:true); p += 2
      else:        (t1, t2) = split(seats[p..<p+4]); Court(id:"c\(ci)", t1, t2, s1:nil, s2:nil, done:false); p += 4

seatCells(caps) = Gruppen aufeinanderfolgender Plätze: [0,1,2,3], [4,5], [6,7,8,9] …

seatCellCost(split, mc)(s, cell):
  if cell.count == 2: return mc.opp(s[cell0], s[cell1])
  (t1, t2) = split(cell.map{ s[$0] })
  return mc.partner(t1[0],t1[1]) + mc.partner(t2[0],t2[1]) + Σ_{a∈t1, b∈t2} mc.opp(a,b)
```

Ein **neuer Court** hat immer `s1:nil, s2:nil, done:false`; Einzel-Courts
zusätzlich `single:true`.

### 3.7 Faire Pause (`pickSitOut`, `src/tournament.js:308`)

```
sitCount(history, id) = Anzahl Runden r mit r.sitOut enthält id
pickSitOut(ids, history, numSit):
  numSit <= 0 → []
  ids.map{ (id, c: sitCount(id), r: random()) }
     .sorted{ c aufsteigend, dann r aufsteigend }
     .prefix(numSit).map{ id }
```

Wer am wenigsten pausiert hat, pausiert als Nächstes; Gleichstand
entscheidet der Zufall. Ergebnis (gemessen): 10 Spieler, 2 Courts,
10 Runden → jeder pausiert genau 2-mal.

---

## 4. Die Generatoren je Format

Alle liefern eine **Runde** `{courts:[Court], sitOut:[Int]}` (K.-o. mit
Zusatzfeldern). Courts stehen in Court-Reihenfolge, `id = "c<Index>"`.

### 4.1 Americano (`genAmericanoRound`, `src/tournament.js:314`)

```
genAmericanoRound(ids, history, maxCourts, singles, prior):
  mc     = meetCost(history, prior, ids)
  caps   = planCourts(ids.count, maxCourts, singles)
  numSit = ids.count - Σ caps
  sitOut = pickSitOut(ids, history, numSit)
  playing = ids ohne sitOut (Reihenfolge von ids)
  seats  = anneal(playing, seatCells(caps), seatCellCost(SPLIT_FREE, mc))
  return { courts: seatsToCourts(seats, caps, SPLIT_FREE), sitOut }
```

Gemessen (30 simulierte Turniere, 8 Spieler, 2 Courts, 7 Runden): **0
Partner-Wiederholungen**, höchstens 3 Begegnungen als Gegner. 12 Spieler, 3
Courts, 11 Runden (20 Läufe): insgesamt 12 Partner-Wiederholungen,
höchstens 4-mal derselbe Gegner.

### 4.2 Mexicano (`genMexicanoRound`, `src/tournament.js:333`)

```
genMexicanoRound(ids, leaderboard, maxCourts, history, singles, prior):
  mc, caps, numSit wie Americano
  sitOut  = pickSitOut(ids, history, numSit)       // faire Pause, NICHT nach Tabellenplatz
  playing = ids ohne sitOut
  rank[id] = Position von id in leaderboard (der Aufrufer sortiert sie schon!)
  val(id)  = leaderboard-Eintrag x vorhanden ? "\(x.totalPts ?? x.pts ?? 0)/\(x.totalWins ?? x.wins ?? 0)" : "-"
  ranked  = playing stabil sortiert nach rank (fehlt → 1e9)
  blocks  = maximale Läufe in ranked mit gleichem val, nur Läufe mit Länge > 1, als [lo, hi)
  seats   = blocks leer ? ranked : anneal(ranked, seatCells(caps), seatCellCost(SPLIT_RANK, mc), blocks)
  return { courts: seatsToCourts(seats, caps, SPLIT_RANK), sitOut }
```

- Die Paarung **1+4 gegen 2+3** je vier Nachbarn ist fest. Der Optimierer
  darf nur innerhalb von Gleichständen tauschen (gleiche `totalPts` **und**
  `totalWins`). Runde 1 ist ein einziger Gleichstand.
- Auf Einzel-Courts spielen zwei Tabellennachbarn gegeneinander.
- Der Aufrufer übergibt die Tabelle **sortiert mit `lbCompare(winMode)`**
  (Abschnitt 6.4). Beim Start (Runde 1) ist sie unsortiert (alle 0).

### 4.3 Formatkatalog (`FORMATS`, `src/tournament.js:375`)

| Schlüssel | name | team | groups | online | Kurztext (`short`) |
|---|---|---|---|---|---|
| `americano` | Americano | – | – | ja | Zufällige Partner, jede Runde neu gemischt. |
| `mexicano` | Mexicano | – | – | ja | Paarungen nach Tabellenstand (1+4 vs 2+3). |
| `teamamericano` | Team-Americano | ja | – | ja | Feste Partner, rotierende Gegner ohne Wiederholung. |
| `teammexicano` | Team-Mexicano | ja | – | ja | Feste Partner, Gegner nach Tabellenstand (1. vs 2.). |
| `mixicano` | Mixicano | – | ja | **nein** | Mixed: jedes Team = 1× Gruppe A + 1× Gruppe B. |
| `kingofcourt` | King of the Court | – | – | ja | Sieger steigen auf, Verlierer ab — wer am Ende den King Court gewinnt, siegt. |
| `knockout` | K.-o.-Turnier | ja | – | ja | Feste Teams — wer verliert, ist raus. Bis zum Finale. |

`team` = feste Paare aus der Listenreihenfolge (gerade Spielerzahl nötig).
`groups` = Spieler brauchen Gruppe A/B. `online` = in Online-Lobbys wählbar.
Die Kurzregeln (`FORMAT_RULES`, Paare aus Überschrift und Text) stehen
wörtlich in [content/formats.json](content/formats.json).

**Mixed-Formate**: `MIXED_FORMATS = ['americano','kingofcourt']`
(`src/App.jsx:9055`). `isMixedFmt(format, mixed) = FORMATS[format].groups || (format ∈ MIXED_FORMATS && mixed)`.
Bei Mixicano sind die Gruppen Damen/Herren, wenn `groupMode != 'ab'`; bei
Mixed Americano und Mixed KotC immer Damen/Herren (`grpGender`).

### 4.4 Feste Teams: Hilfen (`src/tournament.js:438`–`446`)

```
fixedTeams(ids) = [[ids0,ids1], [ids2,ids3], …]   // ein überzähliger letzter Spieler fällt weg
teamKey(t)      = "\(min(t0,t1))_\(max(t0,t1))"
duelCells(n)    = [[0,1],[2,3],…] für i+1 < n
matchKey(a, b)  = [teamKey(a), teamKey(b)].sorted().joined("|")
winnerOf(m)     = (m.s2 ?? 0) > (m.s1 ?? 0) ? m.t2 : m.t1     // Gleichstand → t1 gewinnt
loserOf(m)      = (m.s2 ?? 0) > (m.s1 ?? 0) ? m.t1 : m.t2
```

### 4.5 Team-Americano (`genTeamAmericanoRound`, `src/tournament.js:461`)

```
mc = meetCost(history, prior, ids)
teams = fixedTeams(ids)
cap = floor(teams.count / 2)
numCourts = max(1, maxCourts ? min(maxCourts, cap) : cap)
numSit = teams.count - numCourts·2
played[matchKey(t1,t2)] = Anzahl in der Historie (alle Courts)
bySit = teams.map{ (t, c: sitCount(history, t[0]), r: random()) }.sorted{ c, dann r }   // Team-Pause über Mitglied 0
sitTeams = numSit > 0 ? bySit.prefix(numSit).map{t} : []
active = teams ohne sitTeams (Reihenfolge von teams)
duel(a, b) = 40·played[matchKey(a,b)] + Σ_{x∈a, y∈b} mc.opp(x, y)
order = anneal(active, duelCells(active.count), { s, c in duel(s[c0], s[c1]) })
courts = für i in stride(0, order.count-1, 2): Court(id:"c\(i/2)", t1: order[i], t2: order[i+1], …)
return { courts, sitOut: sitTeams.flatMap{$0} }
```

Gemessen (20 Läufe, 12 Spieler = 6 Teams, 3 Courts, 9 Runden):
**Matchup-Abdeckung 100 %**, die häufigste Begegnung im Schnitt 2,05-mal
(2,0 ist das rechnerische Minimum).

Bei ungerader Teamzahl pausiert ein ganzes Team; 3 Teams → 1 Court, 1 Team
pausiert.

### 4.6 Team-Mexicano (`genTeamMexicanoRound`, `src/tournament.js:493`)

```
teams, cap, numCourts, numSit, sitTeams wie Team-Americano
rankOf(id) = Index in leaderboard, fehlt → leaderboard.count
scored = (teams ohne sitTeams).map{ (t, score: rankOf(t0) + rankOf(t1)) }.stabilSortiert{ score }
ranked = scored.map{ t }
played, duel wie Team-Americano
blocks = Läufe in scored mit gleichem score, Länge > 1
order  = blocks leer ? ranked : anneal(ranked, duelCells(ranked.count), duel, blocks)
courts = (order[0] gegen order[1]), (order[2] gegen order[3]), …
```

1. gegen 2. auf Court 1, 3. gegen 4. auf Court 2.

### 4.7 Mixicano (`genMixicanoRound`, `src/tournament.js:537`)

```
mc = meetCost(history, prior, players.ids)
A = Spieler mit group != 'B' (fehlende Gruppe = A);  B = Spieler mit group == 'B'
cap = floor(min(A.count, B.count) / 2)
numCourts = max(1, maxCourts ? min(maxCourts, cap) : cap)
perGroup = numCourts · 2
pick(ids): numSit = ids.count - perGroup
           numSit <= 0 → (act: ids, sit: [])
           ranked = ids.map{(id, c: sitCount, r: random())}.sorted{c, r}
           → (act: ranked[numSit...], sit: ranked[..<numSit])
pa = pick(A), pb = pick(B);  sitOut = pa.sit + pb.sit
m = min(pa.act.count, pb.act.count)
seats = pa.act.prefix(m) + pb.act.prefix(m)          // erst alle A, dann alle B
teamAt(s, i) = [s[i], s[m+i]]                         // Team i = (A_i, B_i)
cells = für i in stride(0, m-1, 2): [i, i+1, m+i, m+i+1]
cellCost(s, c): t1 = [s[c0], s[c2]], t2 = [s[c1], s[c3]]
                partner(t1) + partner(t2) + Σ opp(a∈t1, b∈t2)
best = anneal(seats, cells, cellCost, blocks: [[0,m],[m,2m]])
courts = für i in stride(0, m-1, 2): Court(id:"c\(i/2)", t1: teamAt(best,i), t2: teamAt(best,i+1))
return { courts, sitOut }
```

Jedes Team besteht aus einer Person aus A und einer aus B. Eigenheit: Sind
weniger als 2 je Gruppe da, entsteht ein leerer Court-Satz und ein Spieler
steht weder auf einem Court noch in `sitOut` (5 A / 1 B → `courts: []`,
`sitOut` = 3 aus A). Die UI verhindert den Start (mindestens 2 je Gruppe).

**Mixed Americano** (`format == 'americano' && mixed`) läuft über genau
diesen Generator.

### 4.8 King of the Court (`genKingOfCourtRound`, `src/tournament.js:586`)

**Regel (vom Nutzer bestätigt):** Sieger steigen einen Court auf, Verlierer
einen ab; **auf jedem Court, auch auf dem King Court und dem untersten,
wechselt jeder den Partner**. Der Code tut das schon (siehe unten, „Cross-
Split“). Der Nutzer hat angekündigt, den Modus später zu überarbeiten; diese
Datei beschreibt den **aktuellen** Stand.

Die Generatoren rechnen in **Leiter-Stufen** (Stufe 0 = Thron). Welcher echte
Court der King Court ist, entscheidet erst `placeOnCourts` (4.10).

```
genKingOfCourtRound(ids, history, maxCourts, prior):
  maxByPlayers = floor(ids.count / 4)
  numCourts = max(1, maxCourts ? min(maxCourts, maxByPlayers) : maxByPlayers)
  numSit = ids.count - numCourts·4
  sitOut = pickSitOut(ids, history, numSit)          // faire Pause, unabhängig von der Leiter
  playing = ids ohne sitOut
  last = history.last
  if last == nil || last.courts leer:                 // Runde 1
      caps = [4] * numCourts
      seats = anneal(playing, seatCells(caps), seatCellCost(SPLIT_FREE, meetCost(history, prior, ids)))
      return { courts: seatsToCourts(seats, caps, SPLIT_FREE), sitOut }
  // ab Runde 2: Leiter aus der letzten Runde
  pos = [:]
  für (ci, m) in last.courts:
      l = m.lvl ?? ci
      für id in winnerOf(m): pos[id] = max(0, 2·l − 1)
      für id in loserOf(m):  pos[id] = 2·l + 2
  BOTTOM = 2·numCourts + 4                            // wer zuletzt pausierte
  jitter[id] = random() je Spieler, EINMAL gezogen
  ladder = playing.sorted{ (pos[a] ?? BOTTOM, jitter[a]) < (pos[b] ?? BOTTOM, jitter[b]) }
  courts = []
  für i in stride(0, ladder.count − 3, 4):           // solange i < ladder.count − 3
      g = ladder[i..<i+4]
      courts.append(Court(id:"c\(i/4)", t1: [g0, g2], t2: [g1, g3], s1:nil, s2:nil, done:false))
  return { courts, sitOut }
```

**Was die Rangwerte bewirken.** Für Stufe l:

| Herkunft | Rangwert |
|---|---|
| Sieger Stufe 0 | 0 |
| Sieger Stufe 1 | 1 |
| Verlierer Stufe 0 | 2 |
| Sieger Stufe 2 | 3 |
| Verlierer Stufe 1 | 4 |
| Sieger Stufe 3 | 5 |
| Verlierer Stufe 2 | 6 |
| … | … |
| Verlierer der untersten Stufe (n−1) | 2n |
| letzte Runde pausiert | 2n + 4 |

In Viererblöcken ergibt das: Stufe 0 = Sieger 0 + Sieger 1; Stufe 1 =
Verlierer 0 + Sieger 2; Stufe 2 = Verlierer 1 + Sieger 3; … unterste Stufe =
Verlierer der vorletzten + Verlierer der untersten. Der Sieger des King
Court bleibt oben, der Verlierer des untersten Court bleibt unten.

**Partnerwechsel (Cross-Split).** Im Block `[g0,g1,g2,g3]` stehen die zwei,
die gemeinsam ankommen, nebeneinander (gleicher Rangwert). Teams `[g0,g2]`
gegen `[g1,g3]` trennen jedes Paar benachbarter Plätze. Weil Spieler mit
gleichem Rangwert immer benachbart sind, **behält niemand seinen Partner
aus der Vorrunde** (außer zwei, die beide pausiert hatten, landen zufällig
in einem Team – sie waren aber keine Partner).

**Gleichstand** in einer Partie: `t1` gilt als Sieger. Die UI-Regel sagt
deshalb „Jedes Match braucht einen Sieger — bei Gleichstand Golden Point
spielen.“

**Pausen**: Wer pausiert, steigt danach ganz unten ein (`BOTTOM`). Die Wahl,
wer pausiert, ist die faire Rotation aus 3.7 und hängt nicht von der Leiter
ab.

**Vom Betreiber bestätigt** (Dezember 2026): genau diese Regel gilt —
Siegerteam einen Court hoch, Verliererteam einen runter, am Rand bleibt,
wer nicht weiter kann, und auf jedem Court werden die Partner gewechselt.

### 4.9 King of the Court, Mixed (`genKingOfCourtMixedRound`, `src/tournament.js:636`)

```
A, B wie Mixicano
cap = floor(min(A.count, B.count) / 2)
numCourts = max(1, maxCourts ? min(maxCourts, cap) : cap)
last = history.last
if last == nil || last.courts leer: return genMixicanoRound(players, history, numCourts, prior)
sitA = pickSitOut(A, history, A.count − numCourts·2)
sitB = pickSitOut(B, history, B.count − numCourts·2)
pos wie 4.8 (aus last, l = m.lvl ?? ci)
BOTTOM = 2·numCourts + 4
ladder(ids) = ids.sorted{ (pos ?? BOTTOM, jitter) }      // jitter je Aufruf neu, einmal je Spieler
la = ladder(A ohne sitA), lb = ladder(B ohne sitB)
für i in 0..<numCourts:
    a = la[2i..<2i+2], b = lb[2i..<2i+2]
    if a.count < 2 || b.count < 2: break
    Court(id:"c\(i)", t1: [a0, b1], t2: [a1, b0], …)
return { courts, sitOut: sitA + sitB }
```

Zwei getrennte Leitern (Damen, Herren) in **Zweierblöcken**; auf jedem
Court zwei aus jeder Leiter. Die zwei, die zusammen gewonnen haben, spielen
danach gegeneinander: `[A0,B1]` gegen `[A1,B0]`.

### 4.10 King Court wählen (`kingOrder`, `placeOnCourts`, `src/tournament.js:670`)

```
kingOrder(n, kingCourt):
  k = min(max(0, Int(kingCourt)), max(0, n − 1))      // JS: kingCourt|0 → Ganzzahl, NaN → 0
  return [k] + (0..<n).filter{ $0 != k }

placeOnCourts(r, kingCourt):
  r.courts leer → r
  order = kingOrder(r.courts.count, kingCourt)
  out = Array(r.courts.count)
  für (l, m) in r.courts:   ci = order[l];  out[ci] = { ...m, id:"c\(ci)", lvl: l }
  return { ...r, courts: out }
```

Stufe l landet auf Court `order[l]`. Beispiel: 4 Courts, King Court = Index
2 → Stufen 0,1,2,3 auf Courts 2,0,1,3. Die Runde steht danach in
Court-Reihenfolge; jede Partie trägt `lvl`. Der nächste Leiterschritt liest
`m.lvl ?? ci` (alte Turniere ohne `lvl` laufen weiter).

`placeOnCourts` läuft auch in Runde 1 (KotC und Mixed KotC).

### 4.11 K.-o. (`genKnockoutRound`, `src/tournament.js:692`)

Single Elimination mit festen Teams (Setzliste = Listenreihenfolge).

```
seedTeams = fixedTeams(ids)
seedIdx[teamKey(t)] = Index in seedTeams
bySeed(list) = list stabil sortiert nach seedIdx (fehlt → 99)
pairFirstLast(alive): a = alive; pairs = []
                      while a.count > 1: pairs.append([a.removeFirst(), a.removeLast()])
phaseOf(n) = n==2 ? "Finale" : n==4 ? "Halbfinale" : n==8 ? "Viertelfinale"
           : n==16 ? "Achtelfinale" : "K.-o.-Runde (\(n) Teams)"
C = max(1, maxCourts || 1)
last = history.last
if last == nil:                                    // Bracket-Runde 1
    size  = 2^ceil(log2(max(2, seedTeams.count)))
    byes  = size − seedTeams.count
    advanced = seedTeams.prefix(byes)              // Freilose für die Topgesetzten
    pairs = pairFirstLast(seedTeams.dropFirst(byes))
    phase = phaseOf(seedTeams.count)               // Teamzahl, nicht Bracket-Größe!
    if pairs leer: return nil                      // < 2 Teams
else:
    queue = last.koQueue ?? []
    advanced = (last.koAdvanced ?? []) + last.courts.map(winnerOf)
    if queue nicht leer:                           // Bracket-Runde läuft noch
        pairs = queue;  phase = last.koPhase
    else:
        alive = bySeed(advanced)
        if alive.count <= 1: return nil            // Sieger steht fest → Turnier beenden
        pairs = pairFirstLast(alive);  advanced = [];  phase = phaseOf(alive.count)
wave    = pairs.prefix(C)
koQueue = pairs.dropFirst(C)
courts  = wave.enumerated().map{ Court(id:"c\($0)", t1: $1[0], t2: $1[1], s1:nil, s2:nil, done:false) }
koIdle  = eindeutig( advanced.flatten() + koQueue.flatten(2) )   // erste Vorkommen, Reihenfolge erhalten
return { courts, sitOut: [], koAdvanced: advanced, koQueue, koPhase: phase, koIdle }
```

- **Freilose** nur in der ersten Bracket-Runde, an die Topgesetzten.
- **Neu-Setzen** in jeder Runde: Erster gegen Letzter der Überlebenden (nach
  Setzliste).
- **Wellen**: Mehr Partien als Courts → die Bracket-Runde wird in Wellen zu
  je `C` Partien gespielt; der Rest wartet in `koQueue`.
- Ausgeschiedene und Wartende stehen **nicht** in `sitOut` (sonst bekämen
  sie Pausen-Boni). Angezeigt werden Wartende über `koIdle`.
- `nil` → `nextRound` beendet das Turnier.
- Gleichstand: `t1` kommt weiter.

### 4.12 Dispatcher (`genRound`, `src/tournament.js:742`)

```
genRound(format, players, history=[], leaderboard=[], maxCourts=nil, singles=[], meetLog=nil, mixed=false, kingCourt=0):
  objs = players (rohe IDs werden zu {id})
  ids  = objs.map{ id }
  prior = meetLog != nil ? priorFromLog(objs, meetLog) : nil
  switch format:
    'mexicano'      → genMexicanoRound(ids, leaderboard, maxCourts, history, singles, prior)
    'teamamericano' → genTeamAmericanoRound(ids, history, maxCourts, prior)
    'teammexicano'  → genTeamMexicanoRound(ids, leaderboard, maxCourts, history, prior)
    'mixicano'      → genMixicanoRound(objs, history, maxCourts, prior)
    'kingofcourt'   → placeOnCourts(mixed ? genKingOfCourtMixedRound(objs, …) : genKingOfCourtRound(ids, …), kingCourt)
    'knockout'      → genKnockoutRound(ids, history, maxCourts)          // kein prior
    sonst           → mixed ? genMixicanoRound(objs, history, maxCourts, prior)
                            : genAmericanoRound(ids, history, maxCourts, singles, prior)
```

Einzel-Courts (`singles`) wirken nur bei Americano (ohne Mixed) und
Mexicano. Die App übergibt `singles` beim Start nur für diese beiden
Formate, `courtSingles` des Turniers aber bei jedem späteren Aufruf; die
anderen Generatoren ignorieren das Argument.

---

## 5. Turnierablauf in der App

### 5.1 Startbedingungen (`canStart`, `src/App.jsx:10148`)

```
teamOk   = !FORMATS[format].team || players.count % 2 == 0
grpA     = Spieler mit group != 'B';  grpB = Spieler mit group == 'B'
groupsOk = !isMixedFmt(format, mixed) || (grpA >= 2 && grpB >= 2)
canStart = players.count >= 4 && teamOk && groupsOk
```

Online-Lobby: `approved.count >= 4 && (!team || approved.count % 2 == 0)`
(`src/App.jsx:11079`).

Weitere Setup-Regeln:
- Spielerzahl im Zähler 4…32, Teams 2…16; „Minus“ nimmt den letzten.
- Neuer Spieler: `id = nextId++` (Start `max(id)+1`), Name `Spieler <Anzahl+1>`,
  `color = PCOLS[id % 12]`.
- Bei Mixed-Formaten bekommen Spieler ohne Gruppe `index % 2 == 1 ? 'B' : 'A'`.
- Courts frei 1…20; überzählige Courts bleiben leer.
- `winMode` beim Start: `format == 'kingofcourt' ? 'position' : winMode`
  (`effWin`, `src/App.jsx:9835`). Gespeicherte `position` wird beim Wechsel
  auf ein anderes Format zu `points`.
- `kingCourt` beim Speichern: `min(kingCourt ?? 0, max(0, numCourts − 1))`.

### 5.2 Runde 0

`startLocal` (`src/App.jsx:10151`):

```
lb = calcLeaderboard(players, [], effWin, pauseMode, pausePts)    // unsortiert, alle 0
r0 = genRound(format, players, leaderboard: lb, maxCourts: numCourts, singles,
              meetLog: meetLogFor(saved?.id), mixed, groupMode, kingCourt)
```

### 5.3 Vorschau auf die nächste Runde (`src/App.jsx:14952`)

```
PREVIEWABLE_FORMATS = { americano, teamamericano, mixicano }
wenn Format vorschaubar, nicht beendet, laufende Runde existiert und
     nextPreview?.forRound != current:
    pv = genRound(format, players, history: rounds /* inkl. laufender Runde */,
                  maxCourts: numCourts, singles: courtSingles,
                  meetLog: meetLogFor(id), mixed, kingCourt)        // ohne leaderboard
    nextPreview = pv ? { forRound: current, round: pv } : nil
```

Die laufende Runde zählt in der Historie mit, obwohl ihre Ergebnisse noch
fehlen: `meetCounts` zählt alle Courts. Bei Mexicano, Team-Mexicano, KotC
und K.-o. gibt es keine Vorschau („steht noch nicht fest“).

### 5.4 Nächste Runde (`nextRound`, `src/App.jsx:14975`)

```
pre = nextPreview?.forRound == current ? nextPreview.round : nil
newR = pre ?? {
    lb = calcLeaderboard(players, rounds /* alle, inkl. laufender */, winMode, pauseMode, pausePts)
    sortedLb = lb.stableSorted(by: lbCompare(winMode))
    return genRound(format, players, history: rounds, leaderboard: sortedLb, maxCourts: numCourts,
                    singles: courtSingles, meetLog: meetLogFor(id), mixed, kingCourt)
}
if newR == nil: endTournament(); return
rounds.append(newR); current += 1; nextPreview = nil
timerSecsLeft = roundDurationMin·60; timerRunning = false; timerFinished = false
```

Der Knopf „Nächste Runde“ erscheint erst, wenn **alle** Courts der
laufenden Runde bestätigt sind (`allDone`). Pausiert jemand, kommt vorher
die Rundenabschluss-Info (02, 14.2).

### 5.5 Ergebnisse eintragen und bestätigen

```
updateScore(courtId, field, val): rounds[current].courts[id].field = val       // field = s1 | s2
confirmCourt(courtId):
    court.done = !court.done
    wenn vorher nicht done (also beim Bestätigen): s1 = s1 ?? 0;  s2 = s2 ?? 0
```

Eingabe über zwei Regler 0…40 (`PT_MAX = max(scoreMax, 40)`). Ein Regler
genügt zum Bestätigen, der andere zählt als 0.

### 5.6 Aufstellung ändern (`assignPlayer`, `src/App.jsx:14868`)

```
assignPlayer(courtId, teamKey /* 't1'|'t2' */, idx, newPid):
  nur in rounds[current]
  oldPid = court[teamKey][idx];  if oldPid == newPid: nichts
  src = erste Stelle (Court, Team, Index), an der newPid steht (t1 vor t2, Courts in Reihenfolge)
  court[teamKey][idx] = newPid
  if src: src = oldPid        // Tausch; sonst wandert oldPid in die Pause
  sitOut = players.ids.filter{ nicht auf einem Court }     // in Listenreihenfolge neu abgeleitet
```

### 5.7 Rundenuhr

```
Tick (1 s, nur wenn timerRunning && !finished):
    if timerSecsLeft <= 1: timerSecsLeft = 0; timerRunning = false; timerFinished = true; Ton
    else: timerSecsLeft −= 1
toggleTimer: if timerFinished || timerSecsLeft <= 0:
                 timerSecsLeft = roundDurationMin·60; timerRunning = true; timerFinished = false
             else timerRunning.toggle()
resetTimer:  timerSecsLeft = roundDurationMin·60; timerRunning = false; timerFinished = false
Anzeige:     "\(s/60):\(String(s%60).padded(2))"     // z. B. 9:05
```

Auf iOS die Uhr **nicht** per Sekunden-Timer herunterzählen, sondern über
ein Zielzeitpunkt-Datum (läuft im Hintergrund weiter); gespeichert wird
trotzdem `timerSecsLeft`, damit Web-Teilnehmer es lesen können.

### 5.8 Beenden und Wiedereröffnen

- `endTournament`: `finished = true`, `timerRunning = false`; ist das Turnier
  live, wird der Stand sofort veröffentlicht.
- Im Endstand „Turnier bearbeiten“: `finished = false`, zurück in die letzte
  Runde.
- Die Tabelle rechnet laufend mit `rounds[0..<current]` (nur abgeschlossene
  Runden), beendet mit allen Runden (`src/App.jsx:15056`).

### 5.9 Turnier bearbeiten: Geltungsbereich (`saveTourneyEdit`, `src/App.jsx:23677`)

Felder übernehmen (02, 7.7), dann:

```
scope == 'next' (Vorgabe): laufende Runde bleibt; die Änderungen wirken ab der nächsten
scope == 'current':
    prevRounds = rounds[0..<current]
    lb = calcLeaderboard(players, prevRounds, winMode, pauseMode, pausePts).stableSorted(lbCompare)
    newR = genRound(format, players, history: prevRounds, leaderboard: lb, maxCourts: numCourts,
                    singles: courtSingles, meetLog: meetLogFor(id), mixed, kingCourt)
    newR != nil → rounds = prevRounds + [newR]; timerSecsLeft = (roundDurationMin || 10)·60;
                  timerRunning = false; timerFinished = false
    newR == nil → rounds = prevRounds; finished = true; timerRunning = false
```

`nextPreview` wird dabei nicht zurückgesetzt. Weil sie nur gilt, wenn
`forRound == current`, und `current` gleich bleibt, würde bei Scope
`next` die alte Vorschau verwendet. **Auf iOS beim Bearbeiten
`nextPreview = nil` setzen**, damit die neuen Einstellungen greifen (Abweichung
vom Web zugunsten der Korrektheit; Web-Teilnehmer sehen dann die neu
gezogene Vorschau).

### 5.10 Rundenzeit-Vorschlag (`suggest`, `src/App.jsx:10025`)

```
parseHM(s): /^(\d{1,2}):(\d{2})$/ auf s.trim(); h > 23 || mi > 59 → nil; → h·60 + mi
windowMin = (a, b gültig) ? (d = b − a; d <= 0 ? d + 1440 : d) : nil       // Mitternacht; gleich → 1440
ROT = 3
PRIO = roundPrio == 'length' ? (TARGET 18, MIN 14, MAX 30) : (TARGET 10, MIN 8, MAX 16)
suggest = nil wenn Online-Modus, kein Fenster oder < 4 Spieler
P = players.count
C = max(1, min(numCourts, floor(P/4)));  perRound = 4·C;  sitOut = P − perRound
rounds = max(1, jsRound(windowMin / (TARGET + ROT)))
roundTime = floor(windowMin / rounds) − ROT
while roundTime < MIN && rounds > 1: rounds −= 1; roundTime = floor(windowMin / rounds) − ROT
while roundTime > MAX:
    r = rounds + 1; rt = floor(windowMin / r) − ROT
    if rt < MIN: break
    rounds = r; roundTime = rt
roundTime = max(1, roundTime)
gamesEach = jsRound(rounds · perRound / P)
→ { rounds, roundTime, gamesEach, courts: C, sitOut, rotation: ROT }
```

Der Vorschlag wird erst mit dem Knopf „Empfehlung“ übernommen (setzt
`roundDurationMin = roundTime`).

**Pausen je Spieler** (`pauseStats`, `src/App.jsx:10057`):

```
< 4 Spieler → nil
C wie oben; sitOut = P − 4·C
sitOut <= 0 → { sitOut: 0, pauses: 0, rounds: nil }
kein Fenster → { sitOut, pauses: nil, rounds: nil }
rounds = max(1, floor(windowMin / ((roundDur || 1) + 3)))
→ { sitOut, rounds, pauses: jsRound(rounds · sitOut / P) }
```

---

## 6. Wertung (`calcLeaderboard`, `src/tournament.js:782`)

### 6.1 Signatur und Startwerte

```
calcLeaderboard(players, rounds, winMode = 'points', pauseMode = 'mean', pausePts = 0) -> [Row]
stats[id] = { id, name, color, sessionParticipantId,
              pts:0, wins:0, losses:0, played:0, sitOut:0, bonusPts:0, bonusWins:0,
              adjPts: p.adjPts || 0, adjWins: p.adjWins || 0 }
```

### 6.2 Phase 1: echte Ergebnisse und Pausen

```
für jede Runde:
    für jeden Court m mit m.done:
        für pid in m.t1 (nur bekannte Spieler):
            pts += m.s1 ?? 0
            if (s1 ?? 0) > (s2 ?? 0): wins += 1  else: losses += 1     // Unentschieden = Niederlage für beide
            played += 1
        für pid in m.t2: analog mit s2 / s1
    für pid in round.sitOut (bekannt): sitOut += 1
```

Pausen zählen in **jeder** Runde, die übergeben wird, auch wenn dort noch
nichts bestätigt ist.

### 6.3 Phase 2: Pausen-Ausgleich (Boni getrennt gehalten)

Reihenfolge der Fälle (die erste passende gilt):

| Bedingung | Wirkung |
|---|---|
| `winMode == 'position'` | nichts (King of the Court) |
| `pauseMode == 'none'` | nichts; Pausen werden nur gezählt |
| `pauseMode == 'fixed'` | `per = max(0, jsRound(Number(pausePts) ‖ 0))`; wenn `per > 0`: `bonusPts = sitOut × per` für **jeden** Spieler. Gilt auch bei `winMode == 'wins'` (dort sind Punkte das zweite Kriterium). Braucht keine bestätigten Ergebnisse. |
| `winMode == 'points'` (also `mean`) | je Runde mit Pausierenden: `scores` = für jeden **bestätigten** Court je Spieler in t1 einmal `s1 ?? 0`, je Spieler in t2 einmal `s2 ?? 0`. Leer → Runde überspringen. Sonst `bonus = ceil(Σ scores / scores.count)` für jeden Pausierenden dieser Runde (`bonusPts += bonus`). |
| sonst (`wins` + `mean`) | Rangfolge aller Zeilen nach `wins` absteigend, dann `pts` absteigend (stabil, Eingabe = aufsteigende ID). `lowerStart = ceil(n/2)`. Jeder ab dieser Position mit `sitOut > 0` bekommt `bonusWins = sitOut` (gesetzt, nicht addiert). |

Danach für alle:

```
totalPts  = pts  + bonusPts  + adjPts
totalWins = wins + bonusWins + adjWins
```

Ist `winMode == 'position'`, folgt `courtPositions` (6.5). Zurückgegeben
wird `Object.values(stats)`, also **nach Spieler-ID aufsteigend**.

### 6.4 Sortierung (`lbCompare`, `src/tournament.js:881`)

```
position: (b.posRound ?? −1) − (a.posRound ?? −1)       // spätere Runde zuerst
          || (a.posVal ?? 99) − (b.posVal ?? 99)        // kleiner = besser
          || b.totalPts − a.totalPts
wins:     b.totalWins − a.totalWins || b.totalPts − a.totalPts
points:   b.totalPts − a.totalPts   || b.totalWins − a.totalWins
```

Stabil sortieren; bei völligem Gleichstand bleibt die aufsteigende ID. Jede
Tabelle der App (laufend, Endstand, Teilnehmer, Bildschirm, PDF, Text,
Mexicano-Auslosung) sortiert mit diesem Vergleicher.

### 6.5 Wertung nach Position (`courtPositions`, `src/tournament.js:868`)

```
für (ri, round) in rounds, (ci, m) in round.courts mit m.done:
    l = m.lvl ?? ci;  w = winnerOf(m);  lo = loserOf(m)
    für (team, won) in [(w, true), (lo, false)], (k, id) in team:
        posRound = ri; posVal = 2·l + (won ? 0 : 1); posLvl = l; posCourt = ci
        posWon = won;  posMate = team[1 − k]
```

Später geschriebene Werte überschreiben frühere: es zählt die **letzte
bestätigte Partie** jedes Spielers. Reihenfolge der Tabelle: Sieger King
Court, Verlierer King Court, Sieger Stufe 1, Verlierer Stufe 1, …; wer in
der letzten Runde pausierte (älteres `posRound`), steht darunter; wer nie
gespielt hat (`posRound` fehlt), ganz unten.

### 6.6 Anzeige der Wertung

`lbShow(t, p)` (`src/App.jsx:8410`):

| winMode | Wert | Einheit | Bonus |
|---|---|---|---|
| `position` | `p.posLvl == nil ? '–' : courtLabel(courtNames, posCourt)` (klein) | `posLvl == nil ? 'noch kein Match' : (posLvl == 0 ? 'King Court · ' : '') + (posWon ? 'Sieg' : 'Niederlage')` | 0 |
| `wins` | `totalWins` | `Siege` | `bonusWins` |
| sonst | `totalPts` | `Punkte` | `bonusPts` |

`courtLabel(names, i)` = getrimmter `names[i]`, sonst `Court \(i+1)`.

**Siegername** (`winnerName(t, w)`, `src/App.jsx:8418`): Team-Format →
Teamname (`teamInfo`); `position` mit `posMate` → `"\(w.name) & \(mate.name)"`;
sonst `w.name`. Der Sieger ist die erste Zeile der sortierten Tabelle (bei
Team-Formaten die erste Zeile von `teamRows`).

**Team-Tabelle** (`teamRows(t, lb)`, `src/App.jsx:2370`): sortierte Zeilen
durchgehen, je Team nur die **erste** (besser platzierte) Zeile behalten, mit
`team: teamInfo(t, id)`.

### 6.7 Punkte korrigieren (`withPoints`, `src/App.jsx:13241`)

```
lb = calcLeaderboard(players, finished ? rounds : rounds[0..<current], winMode, pauseMode, pausePts)
e  = Zeile von playerId
winMode == 'wins' ? player.adjWins = newTotal − (e.wins + e.bonusWins)
                  : player.adjPts  = newTotal − (e.pts  + e.bonusPts)
```

Eingabe im Dialog: `parseInt`, ungültig → alter Wert, negativ → 0. Bei
Team-Formaten wird die Korrektur für beide Partner gesetzt. Bei `position`
gibt es keine Korrektur.

### 6.8 Pausen-Ausgleich einer Runde (Anzeige)

```
roundMeanBreakdown(round):                                      // src/tournament.js:971
  parts = für jeden bestätigten Court: t1 nicht leer → (score: s1 ?? 0, n: t1.count);
                                         t2 nicht leer → (score: s2 ?? 0, n: t2.count)
  parts leer → nil
  sum = Σ score·n;  count = Σ n;  mean = sum / count
  → { parts, sum, count, mean, bonus: ceil(mean) }
roundMeanBonus(round) = roundMeanBreakdown(round)?.bonus

roundPauseBonus(t, r):                                          // src/tournament.js:1021
  mode = t.pauseMode || 'mean'
  'none'  → nil
  'fixed' → max(0, jsRound(Number(t.pausePts) ‖ 0)), 0 → nil
  t.winMode == 'wins' → nil
  sonst   → roundMeanBonus(r)
```

Eigenheit: `roundPauseBonus` liefert bei `winMode == 'position'` mit
`mean` einen Wert, obwohl die Wertung dort keinen Bonus gibt. Die
Anzeige blendet den Pausen-Block bei King of the Court ohnehin aus.

---

## 7. Spruch zum Sieg (`winLine`, `src/tournament.js:1009`)

```
WIN_LINES = [
  'Wer nicht gewinnt, verliert.',
  'Ehre dem Sieger.',
  'Die Maschine hat gewonnen. Bitte Padelöl nachfüllen.',
  'Die erste Runde an der Bar geht auf {n}.',
  'Glas gezittert, Ball getroffen, Pokal geholt.',
  'Bandeja, Víbora, Sieg. Genau in dieser Reihenfolge.',
  'Die anderen haben auch schön gespielt. Ehrlich.',
  'Gegner sortiert, Pokal poliert.',
  'Wer {n} schlagen will, muss früher aufstehen.',
  'Kein Lob zu hoch, kein Ball zu weit.',
  'Por tres, por cuatro, por favor.',
  'Offiziell bestätigt: kein Zufall.',
  'Schweiß, Glas, Glorie.',
  'Heute zu stark für die Wand. Und für alle anderen.',
]
winLine(seed, name):
  s = String(seed ?? '')
  h: UInt32 = 0
  für c in s.utf16: h = h &* 31 &+ UInt32(c)
  return WIN_LINES[Int(h % 14)].replacingFirst("{n}", with: name.isEmpty ? "der Sieger" : name)
```

`seed` ist die Turnier-`id`. JS `replace` mit String ersetzt nur das erste
`{n}`. `name` leer oder `nil` → `der Sieger`.

---

## 8. Hilfen rund um Namen, Teams und Bilder

| Funktion | Regel | Quelle |
|---|---|---|
| `clampName(s)` | `String(s ?? '').prefix(10)` (beim Tippen) | `src/App.jsx:8431` |
| `courtLabel(names, i)` | getrimmter `names[i]`, sonst `Court \(i+1)` | `src/App.jsx:8443` |
| `shortenName(s)` | `t = trim(s)`; `t.count <= 10` → `t`; sonst erstes Wort (`split(/\s+/)`), falls ≤ 10, sonst die ersten 10 Zeichen des ersten Worts. „Ben Schneider“ → „Ben“. | `src/App.jsx:8435` |
| erster Buchstabe groß | `s.first.uppercased() + s.dropFirst()` beim Umbenennen | `src/App.jsx:10107` |
| `pNum(list, id)` | Position + 1 | – |
| `teamInfo(t, id)` | Team-Format? Position i des Spielers, `k = i >> 1`, Spieler `2k`, `2k+1`; `name = teams[k].name.trim()` oder `"A & B"`; `initials` = je erster Buchstabe groß | `src/App.jsx:2359` |
| `teamPhotoSrc(p)` | nur `^data:image/jpeg;base64,` (ohne Groß/Klein) | `src/App.jsx:2357` |
| `coverSrc(c)` | Name aus `COVERS` → `<Basis>assets/<Name>`; JPEG-DataURL → unverändert; sonst `nil` | `src/utils.js:235` |
| `getInitials(name)` | leer → `''`; ein Wort → dessen erster Buchstabe groß; mehrere → erster Buchstabe des ersten und des letzten Worts, groß (`'anna maria schulz'` → `AS`) | `src/utils.js:64` |
| Namensübernahme aus Scan | zuerst Platzhalter (`/^Spieler\s*\d+$/i` oder leer) füllen, dann neue Spieler anhängen; jeder Name durch `shortenName` | `src/App.jsx:10115` |

Bilder (Avatar 256 px, Titelbild 800 px, Teamfoto 320 px, Scan 2200 px,
Cup-Foto 160 px): Magic Bytes prüfen (JPEG, PNG, GIF, WebP, HEIC), höchstens
10 MB Datei und 32 MP Fläche, auf Canvas neu kodieren als **JPEG Qualität
0,82**, längste Kante auf das Maß (`src/utils.js:96`–`186`). Auf iOS:
`UIImage` → skalieren → `jpegData(compressionQuality: 0.82)`; EXIF fällt
dabei weg.

---

## 9. Level

### 9.1 Stufen (`src/levels.js:22`–`52`)

| Bereich | Tier | Label | Farbe |
|---|---|---|---|
| `< 2` | L1 | Beginner | `#7F8C8D` |
| `2 … < 3` | L2 | Fortgeschritten | `#16A085` |
| `3 … < 4` | L3 | Kompetitiv | `#27AE60` |
| `4 … < 5` | L4 | Expert | `#2980B9` |
| `5 … < 6` | L5 | Master | `#C0392B` |
| `6 … < 7` | L6 | Elite | `#8E44AD` |
| `≥ 7` | L7 | Ikone | `#F39C12` |
| `nil` | `''` | `''` | `#7F8C8D` |

### 9.2 Schätzung (`estimateLevel`, `src/levels.js:55`)

```
estimateLevel(p):
  if p.yearsPlaying leer || p.frequencyPerWeek leer: return nil
  score = 0.5
  score += [lt6m:0, '6-12m':0.20, '1-2y':0.45, '2-5y':0.75, '5y+':1.00][yearsPlaying] ?? 0
  score += [rare:0, '1x':0.10, '2x':0.22, '3x+':0.38][frequencyPerWeek] ?? 0
  score += [never:0, occasional:0.30, regular:0.60][playsTournaments] ?? 0
  if playsTournaments gesetzt && != 'never':
      score += ['0':0, '1-3':0.15, '4-10':0.40, '10+':0.75][tournamentCount] ?? 0
  m = max(0, parseInt(matchesPlayed) || 0)
  score += m >= 100 ? 0.90 : m >= 61 ? 0.70 : m >= 31 ? 0.55 : m >= 11 ? 0.35 : m >= 1 ? 0.15 : 0
  if m > 0:
      w = min(m, 50) / 50
      wins = max(0, min(m, parseInt(winsCount) || 0))
      rate = wins / m
      ws = rate >= 0.80 ? 1.80 : rate >= 0.60 ? 1.30 : rate >= 0.40 ? 0.80 : rate >= 0.20 ? 0.40 : 0
      score += ws · w
  raw = min(7.00, max(0.30, score))
  return jsRound(raw / 0.03) · 0.03
```

Das Ergebnis ist eine Gleitkommazahl mit Rundungsrest (z. B.
`5.9399999999999995`). Angezeigt wird mit zwei Nachkommastellen und Komma
(`fmtDec`: `v.toFixed(2).replace('.', ',')`, `nil` → `—`).

**Profil-Level** = `playtomicLevel ?? estimatedLevel ?? estimateLevel(profile)`.
Da jedes geloggte Match `matchesPlayed`/`winsCount` erhöht, bewegt sich die
Schätzung mit dem Spielen, solange kein Level von Hand gesetzt ist.

### 9.3 Level-Diagramm (`LevelChart`, `src/App.jsx:3696`)

```
wk = 12 (Schalter reihum 3 → 6 → 12 Wochen)
from = jetzt − wk·7 Tage
all = log.sorted{ t }
before = letzter Eintrag mit t < from
pts = []
if before: pts.append((from, before.v))
pts += Einträge mit t >= from
if cur != nil && (pts leer || |pts.last.v − cur| >= 0.005): pts.append((jetzt, cur))
if pts.count == 1: pts.insert((from, pts[0].v), at: 0)
pts leer → Hinweis „Sobald du ein RITMO Level hast, siehst du hier, wie es sich entwickelt.“
Achse: lo0 = min v, hi0 = max v, mid = (lo0+hi0)/2, span = max(0.3, hi0 − lo0 + 0.1)
       lo = floor((mid − span/2)·10)/10,  top = ceil((mid + span/2)·10)/10
```

---

## 10. Spielstile

### 10.1 Auswertung des Quiz (`src/padelStyles.js:389`–`416`)

Vier Fragen (`q1`…`q4`), Antworten `a`…`g`. Zuordnung:
`a → chico, b → toro, c → individuoso, d → muro, e → fantasma, f → motor, g → hysterica`.

```
counts = [a:0, b:0, c:0, d:0, e:0, f:0, g:0]
für v in qa.values: if v ist ein Schlüssel von counts: counts[v] += 1
computeStyle(qa):  qa nil → nil;  max == 0 → nil
                   Gewinner = erster Buchstabe in Reihenfolge a…g mit der höchsten Zahl
computeStyles(qa): ranked = Buchstaben mit count > 0, stabil absteigend nach count (Reihenfolge a…g)
                   → (primary: MAP[ranked[0]], secondary: MAP[ranked[1]])
```

Bei Gleichstand gewinnt also der frühere Buchstabe. `STYLE_ORDER` (Anzeige)
ist `chico, toro, individuoso, muro, fantasma, motor, hysterica`. Die
Inhalte der Stile stehen in [content/styles.json](content/styles.json).

### 10.2 Empfohlene Partner (aus `STYLE_GUIDE[x].mit.partners`)

| Stil | empfohlene Partner |
|---|---|
| chico | toro, fantasma |
| toro | muro, chico |
| individuoso | motor, toro |
| muro | toro, hysterica |
| fantasma | muro, chico |
| motor | individuoso, toro |
| hysterica | muro, individuoso |

`arePartners(a, b)` ist **ungerichtet**: `a != b` und (b in a.partners oder
a in b.partners).

### 10.3 Match-Tier (`computeMatchTier`, `src/padelStyles.js:458`)

```
teamChem(a, b) = a == b ? 0 : arePartners(a, b) ? 2 : 1
computeMatchTier(t1, t2):
  alle vier Stile gesetzt und bekannt? sonst nil
  sum = teamChem(t1[0], t1[1]) + teamChem(t2[0], t2[1])        // 0…4
  tier = sum >= 4 ? S : sum == 3 ? A : sum == 2 ? B : sum == 1 ? C : X
```

| Tier | label | sub | stars | color |
|---|---|---|---|---|
| S | S-Tier | Elite Synergy | 5 | `#1A8754` |
| A | A-Tier | Starke Chemie | 4 | `#3498DB` |
| B | B-Tier | Solides Match | 3 | `#F39C12` |
| C | C-Tier | Reibungs-Match | 2 | `#E67E22` |
| X | X-Tier | Chaos Mode | 1 | `#9B59B6` |

Chemie-Matrix (Zeile/Spalte in `STYLE_ORDER`, 0 = gleich, 2 = Partner,
1 = sonst):

```
             chi tor ind mur fan mot hys
chico         0   2   1   1   2   1   1
toro          2   0   2   2   1   2   1
individuoso   1   2   0   1   1   2   2
muro          1   2   1   0   2   1   2
fantasma      2   1   1   2   0   1   1
motor         1   2   2   1   1   0   1
hysterica     1   1   2   2   1   1   0
```

### 10.4 Startteams des Simulators (`defaultTeams`, `src/stylePlays.js:176`)

```
a = my, falls gültiger Stil, sonst 'toro'
b = STYLE_GUIDE[a].mit.partners[0][0], falls != a; sonst nächster Stil in STYLE_ORDER nach a
top = die ersten zwei aus [muro, motor, fantasma, toro, chico], die weder a noch b sind
→ { bottom: [a, b], top }
```

---

## 11. Court-Raster (`src/courtLayout.js`)

```
CL_COLS = 4, CL_ROWS = 5                         // 20 Felder = maxCourts
inGrid(x, y) = Ganzzahlen, 0 ≤ x < 4, 0 ≤ y < 5
key(x, y) = y·4 + x

defaultLayout(n) = (0..<max(0,n)).map{ (x: $0 % 4, y: $0 / 4, vert: false) }

normLayout(layout, n):
  out = [nil] * max(0, n); used = Set()
  für (i, p) in (layout als Array oder []).prefix(n):
      if p == nil || !inGrid(p.x, p.y) || used.contains(key): continue
      used.insert(key); out[i] = (p.x, p.y, vert: p.vert == true)
  scan = 0
  für i where out[i] == nil:
      while scan < 20 && used.contains(scan): scan += 1
      s = min(scan, 19); used.insert(s)
      out[i] = (s % 4, s / 4, false)
  return out

layoutBounds(layout) = (cols: min(max(1, max x + 1), 4), rows: min(max(1, max y + 1), 5))

moveTo(layout, i, x, y):
  !inGrid(x, y) || layout[i] fehlt → layout unverändert
  j = Index eines anderen Courts auf (x, y)
  if j: layout[j] = alte Position von i            // Tausch
  layout[i] = (x, y)

rotateCourt(layout, i) = layout mit vert von i umgeschaltet

compactLayout(layout):
  leer → layout
  minX, minY; beide 0 → unverändert
  sonst alle um (minX, minY) verschieben
```

Die App benutzt immer `compactLayout(normLayout(courtLayout, numCourts))`
und speichert nach einem Zug `compactLayout(moveTo(…))`.

Hinweis: `inGrid` prüft `Number.isInteger`; ein String `"1"` aus einem
kaputten Datensatz gilt als ungültig und wird neu einsortiert.

---

## 12. Schnellstarts, Papierkorb, Level-Log

### 12.1 Schnellstarts (`src/tournament.js:902`–`969`)

Normalisierung siehe 02, Abschnitt 9.

```
quickStartSub(q, short = false):
  q nil → ''
  base = "\(q.players) Spieler · \(q.courts) Court\(q.courts == 1 ? '' : 's')"
  return short ? base : "\(base) · \(q.roundDurationMin) min"

quickStartPreset(q):
  q nil → nil
  n = normQuickStart(q); groups = FORMATS[n.format].groups
  → { name: n.label, format: n.format, winMode: n.winMode, numCourts: n.courts,
      roundDurationMin: n.roundDurationMin,
      players: (0..<n.players).map{ i in { id: i, name: "Spieler \(i+1)", color: PCOLS[i % 12],
                                         group: groups ? (i % 2 == 1 ? 'B' : 'A') : (fehlt) } } }
```

Speichern einer Karte (`saveQuickStart(old, next)`, `src/App.jsx:23235`):
mit `old` an seiner Stelle ersetzen (die `id` bleibt), sonst anhängen und
auf 12 kappen; danach `normQuickStarts`.

### 12.2 Papierkorb

`purgeTrash`, `trashDaysLeft`, `toTrash`, `restoreTrash`: 02, Abschnitt 8.

### 12.3 Level-Log

`pushLevel`, `readLevelLog`: 02, Abschnitt 4.

---

## 13. Ruhende Bereiche (Liga, DNA-Cup)

Nicht Teil der ersten iOS-Version. Die Logik ist hier knapp, aber
vollständig festgehalten, damit sie bei Bedarf nachgebaut werden kann.

### 13.1 Liga (`src/liga.js`)

- `ligaAddParticipant`: gleiche `userId` → unverändert; Name getrimmt, leer →
  `Spieler`.
- `ligaRemoveParticipant`: aus Teilnehmern und aus allen Teams entfernen.
- `ligaFormTeams`: Paare 1+2, 3+4, … aus der Anmeldereihenfolge, höchstens
  16 Teams, `group: nil`.
- `ligaAssignGroups`: Team i → Gruppe `['A','B','C','D'][i % 4]`.
- `genGroupMatches`: je Gruppe mit mindestens 4 Teams Round Robin
  `RR4 = [[(0,1),(2,3)], [(0,2),(1,3)], [(0,3),(1,2)]]`; Woche w = Runde w
  (1…3), Court = Gruppenindex + 1, Slot 1 `19:00`, Slot 2 `20:15`; `phase` →
  `gruppe`, `week` → 1.
- Nur `status == 'bestaetigt'` zählt.
- `ligaGroupTable(g)`: je Team `w, l, played, gf, ga`; Unentschieden zählt
  für niemanden als Sieg oder Niederlage; Sortierung Siege ↓, Differenz
  `gf − ga` ↓, `gf` ↓; `rank = Index + 1`.
- `ligaDnaBoard`: je Teilnehmer Punkte = Spiele des eigenen Teams, Siege,
  Partien, Tier-Bonus (Sterne des Match-Tiers an jeden Spieler des
  Siegerteams) über **alle** Phasen; `total = pts + tierBonus`; Sortierung
  `total` ↓, `wins` ↓.
- `genViertelfinale`: `QF_PAIRS = [A1–B2, C1–D2, B1–A2, D1–C2]`, Courts 1–4,
  alle `19:00`, `seed: "A1 vs B2"`; `phase` → `viertel`.
- `genNextKoRound`: nur wenn alle Spiele der aktuellen Phase bestätigt sind;
  `viertel → halb` (2 Spiele `hf1`,`hf2`), `halb → finale` (`fin1` plus
  `platz3` aus den Verlierern der beiden Halbfinals, Court 2). Sieger
  paarweise in Reihenfolge (`ws[2i]` gegen `ws[2i+1]`). Court
  `count == 1 ? 1 : (i % 4) + 1`. Sonst `nil`.
- Ergebnis melden → `eingetragen` + `reportedBy`; bestätigen →
  `bestaetigt`; widersprechen → `streit`.
- `ligaTeamLabel`: Teamname oder Vornamen „Anna & Ben“, unbekannt `—`.
- `ligaMyOpenAction`: zuerst ein vom Gegner gemeldetes Ergebnis
  (`eingetragen`, `reportedBy != ich`) → bestätigen; sonst das erste offene
  Spiel → melden; sonst `nil`.

### 13.2 DNA-Cup (`src/dnaCup.js`)

- 22 Spieler, fester Spielplan `CUP_SPIELPLAN` (6 Runden × 3 Courts,
  Spielernummern):

```
R1: [1,5]v[2,6]   [3,7]v[4,8]    [9,12]v[10,11]
R2: [1,14]v[13,17] [12,19]v[15,16] [18,22]v[20,21]
R3: [2,9]v[3,13]  [7,18]v[11,15]  [5,22]v[14,19]
R4: [1,9]v[4,20]  [6,21]v[8,15]   [10,22]v[16,17]
R5: [5,16]v[7,9]  [1,18]v[3,12]   [11,21]v[17,19]
R6: [4,22]v[6,13] [5,17]v[15,20]  [2,14]v[8,10]
```

- `cupLeaderboard`: nur Gruppenspiele mit `done`; Punkte = Teamspiele für
  beide Partner, Sieg bei `s1 > s2`; Tier-Bonus = Sterne an die Sieger;
  `total = pts + tierBonus + adj`; Sortierung `total` ↓, `wins` ↓, `num` ↑;
  `rank` 1…22.
- `genCupKO`: Rang 3+14 v 4+13 (Court 1), 5+12 v 6+11 (Court 2), 7+10 v 8+9
  (Court 3).
- `genCupCourageHF`: 15+22 v 16+21, 17+20 v 18+19 (beide Court 3).
- `genCupHF`: erst wenn `ko1…ko3` fertig. Jedes KO-Siegerteam wird nach Rang
  geteilt (A = besser platziert, B = Partner). HF1: Rang 1 + KO1-A gegen
  KO2-A + KO3-A (Court 1); HF2: Rang 2 + KO1-B gegen KO2-B + KO3-B (Court 2);
  beide `bo3:true`.
- `genCupFinals`: erst wenn `hf1`, `hf2`, `chf1`, `chf2` fertig. Grande
  Finale (Sieger HF1 gegen Sieger HF2, Court 1), Spiel um Platz 3
  (Verlierer, Court 2), Courage-Finale (Sieger der Courage-HF, Court 3),
  alle `bo3:true` mit `title`.
- `cupPlayerLabel(state, num, short)`: kein Spieler oder kein Name → `P7`;
  sonst `P7 - Max Muster` bzw. mit `short` nur Vorname `P7 - Max`.
- `cupDuplicateNums`: Menge doppelt vergebener Nummern.

---

## 14. Testfälle

Alle Werte wurden mit dem Web-Code unter Node erzeugt. Notation: `P(A)` =
`{type:'PT', t:'A'}`, `G(A)` = vier Punkte für A (ein Game zu null).
Zustände ohne `hist` dargestellt.

### 14.1 Best-of-3

| # | Eingabe | Erwartet |
|---|---|---|
| B1 | `B0` + `P(A)`×4 | `gA:1`, alles andere 0, `deuces:0` |
| B2 | `B0` + `A,A,A,B,B,B` | `pA:3,pB:3,deuces:1`; `ptD(3,3,false)` = `['Einstand','Einstand']` |
| B3 | B2 + `P(A)` | `pA:4,pB:3`; `ptD` = `['Vorteil','—']` |
| B4 | B3 + `P(B)` | `pA:4,pB:4,deuces:2` |
| B5 | B4 + `P(A)`,`P(A)` | Game A: `gA:1, pA:0, pB:0, deuces:0` |
| B6 | `B0` + `A,A,A,B,B,B` mit `goldenPointAfter:0` | `deuces:1`; `ptD(3,3,true)` = `['Golden Point','Golden Point']` |
| B7 | B6 + `P(B)` mit `goldenPointAfter:0` | Game B: `gB:1, pA:0, pB:0` |
| B8 | `goldenPointAfter:1`: `A,A,A,B,B,B,A,B` | `pA:4,pB:4,deuces:2`, kein Game |
| B9 | B8 + `P(A)` (gp 1) | Game A: `gA:1` |
| B10 | Games `A,B,A,B,A,B,A,B,A,A` | `sets:[{gA:6,gB:4,w:'A'}], sA:1, gA:0, gB:0` |
| B11 | Games abwechselnd bis 6:6 | `gA:6, gB:6, tb:true` |
| B12 | B11 + 6× (`A`,`B`) | `tA:6, tB:6, tb:true` |
| B13 | B12 + `A`,`A` | `sets:[{gA:7,gB:6,w:'A'}], sA:1, tb:false, tA:0, tB:0` |
| B14 | Games `A,B`×5 + `A,A` | `sets:[{gA:7,gB:5,w:'A'}]` |
| B15 | 12 Games für A | `winner:'A', sA:2, sets:[{6,0,A},{6,0,A}]` |
| B16 | B15 + `P(B)` | Zustand unverändert |
| B17 | `B0` + `A`,`B`, dann `UNDO` | `pA:1, pB:0, _t:'B'`, `hist.count == 1` |
| B18 | `UNDO` auf `B0` | dasselbe Objekt `B0` |
| B19 | `makeBo3({noDecider:true})`, Games `A,B,A,B,A,B,A,B,A,A` dann `B`×6 | Sätze `{6,4,A},{0,6,B}`, `sA:1,sB:1`, Gesamtgames 6:10 → `winner:'B'` |
| B20 | `noDecider`, Games `A`×6 dann `B`×6 | `matchTb:true, winner:null` |
| B21 | B20 + 6× (`A`,`B`) | `tA:6, tB:6, matchTb:true` |
| B22 | B21 + `B`,`B` | `tA:6, tB:8, winner:'B'` |
| B23 | `makeBo3({setsToWin:1,gamesPerSet:4,tbAt:4,tbPoints:7})`, Games `A,B`×4 | `gA:4, gB:4, tb:true` |
| B24 | gleiches cfg, Games `A,A,A,B,A` | `winner:'A', sets:[{4,1,A}]` |
| B25 | gleiches cfg, Games `A,B,A,B,A,B,A,A` | `winner:'A', sets:[{5,3,A}]` (5 = G+1) |
| B26 | Snapshot nach `B0`+`P(A)` | `hist = [{pA:0,pB:0,gA:0,gB:0,sA:0,sB:0,tb:false,tA:0,tB:0,winner:null,sets:[],deuces:0,matchTb:false,_t:'A'}]` |
| B27 | `ptD(0,0)`, `ptD(3,1)`, `ptD(4,4)`, `ptD(5,4)`, `ptD(4,5)` | `['0','0']`, `['40','15']`, `['Einstand','Einstand']`, `['Vorteil','—']`, `['—','Vorteil']` |

### 14.2 Americano (Single Match)

| # | Eingabe | Erwartet |
|---|---|---|
| A1 | `makeAm(21)` + 18×`P(A)` + 3×`P(B)` | `pA:18, pB:3, winner:'A', limit:21` |
| A2 | `makeAm(4)` + `A,B,A,B` | `winner:'draw', limit:4` |
| A3 | `makeAm(0)` + 50×`P(A)` | `pA:50, winner:null, limit:0` |
| A4 | `makeAm(21)` + `A,A,B` + `TIME_UP` | `winner:'A'` |
| A5 | `makeAm(21)` + `A,B` + `TIME_UP` | `winner:'draw'` |
| A6 | `makeAm(21)` + `P(A)` + `{PT, t:'B', limit:2}` | `pA:1, pB:1, winner:'draw', limit:2` |
| A7 | `makeAm(21)` + `A,B` + `UNDO` | `{pA:1, pB:0, winner:null, _t:'B'}` **ohne `limit`**, `hist.count == 1` |
| A8 | A7 + `RESET` / `{RESET, limit:0}` | `{pA:0,pB:0,winner:null,limit:21,hist:[]}` / `limit:0` |
| A9 | Snapshot nach `makeAm(21)` + `P(A)` | `hist = [{pA:0,pB:0,winner:null,_t:'A'}]` |

### 14.3 Wertung (`calcLeaderboard`)

Gemeinsame Eingabe: Spieler `P1…P6` mit IDs 0…5.

```
r1 = { courts:[{id:'c0', t1:[0,1], t2:[2,3], s1:15, s2:6, done:true}], sitOut:[4,5] }
r2 = { courts:[{id:'c0', t1:[4,0], t2:[5,2], s1:10, s2:11, done:true}], sitOut:[1,3] }
```

| # | Aufruf | Erwartete Reihenfolge (IDs) und Werte |
|---|---|---|
| L1 | `points`, `mean` | Bonus r1 = `ceil(42/4)` = 11 für 4,5; Bonus r2 = `ceil(42/4)` = 11 für 1,3. `totalPts`: 1→26, 0→25, 5→22, 4→21, 2→17, 3→17. Sortiert: **1, 0, 5, 4, 2, 3** |
| L2 | `points`, `fixed`, `7` | Sortiert: **0, 1, 5, 2, 4, 3** |
| L3 | `points`, `none` | Sortiert: **0, 2, 1, 5, 4, 3** |
| L4 | `wins`, `mean` | `bonusWins = 1` für 3, 4, 5 (untere Hälfte, je eine Pause). Sortiert: **5, 0, 2, 1, 4, 3** |
| L5 | `wins`, `fixed`, `5` | `bonusPts = 5` je Pause. Sortiert: **0, 1, 2, 5, 4, 3** |
| L6 | Spieler 0 mit `adjPts:5, adjWins:-1`, nur r1, `points`, `none` | Spieler 0: `pts 15, wins 1, adjPts 5, adjWins -1` → `totalPts 20`, `totalWins 0` |
| L7 | eine Partie 7:7 bestätigt | alle vier: `wins:0, losses:1` |
| L8 | 4 Spieler, keine Partie, `sitOut:[0,3]`, `wins`, `mean` | `bonusWins`: 0→0, 1→0, 2→0, 3→1 (untere Hälfte = IDs 2, 3 bei Gleichstand in ID-Reihenfolge) |
| L9 | 2 Spieler, `sitOut:[0]`, `points`, `fixed`, `pausePts` = `2.5` / `-3` / `"7"` | `bonusPts` = 3 / 0 / 7 |

> Zu L6: `totalPts = pts + bonusPts + adjPts`,
> `totalWins = wins + bonusWins + adjWins`, **ohne** Klemmung auf ≥ 0
> (ein Spieler ohne Sieg mit `adjWins:-1` hat `totalWins = -1`).

**Pausen-Rechenweg:**

| # | Eingabe | Erwartet |
|---|---|---|
| M1 | `roundMeanBreakdown(r1)` | `{parts:[{score:15,n:2},{score:6,n:2}], sum:42, count:4, mean:10.5, bonus:11}` |
| M2 | Runde ohne bestätigte Partie | `nil` |
| M3 | Courts `{t1:[0,1],t2:[2,3],s1:null,s2:9,done}`, `{t1:[4],t2:[5],s1:3,s2:4,done}` | `parts:[{0,2},{9,2},{3,1},{4,1}], sum:25, count:6, mean:4.1667, bonus:5` |
| M4 | `roundPauseBonus({pauseMode:'mean',winMode:'points'}, r1)` | `11` |
| M5 | `roundPauseBonus({pauseMode:'mean',winMode:'wins'}, r1)` | `nil` |
| M6 | `roundPauseBonus({pauseMode:'fixed',pausePts:7.6}, r1)` | `8` |
| M7 | `roundPauseBonus({pauseMode:'fixed',pausePts:0}, r1)` | `nil` |
| M8 | `roundPauseBonus({pauseMode:'none'}, r1)` | `nil` |
| M9 | `roundPauseBonus({}, r1)` | `11` |

**Wertung nach Position:**

| # | Eingabe | Erwartet |
|---|---|---|
| K1 | 8 Spieler; Runde: `c0 lvl 0: [0,1] v [2,3] 5:3`, `c1 lvl 1: [4,5] v [6,7] 2:6`, `position` | Sortiert: **0, 1** (`posVal 0`), **2, 3** (`1`), **6, 7** (`2`), **4, 5** (`3`); `posMate` von 0 = 1 |
| K2 | 10 Spieler; R1: `c0 lvl0 [0,1]v[2,3] 6:2`, `c1 lvl1 [4,5]v[6,7] 1:6`, Pause `[8,9]`; R2: `c0 lvl0 [0,6]v[1,7] 6:4`, `c1 lvl1 [2,8]v[3,9] 2:6`, Pause `[4,5]` | `[id, posRound, posVal, posMate, totalPts]`: `[0,1,0,6,12]`, `[6,1,0,0,12]`, `[1,1,1,7,10]`, `[7,1,1,1,10]`, `[3,1,2,9,8]`, `[9,1,2,3,6]`, `[2,1,3,8,4]`, `[8,1,3,2,2]`, `[4,0,3,5,1]`, `[5,0,3,4,1]` |

### 14.4 Turnier-Hilfen

| # | Eingabe | Erwartet |
|---|---|---|
| H1 | `meetCost` nach r1, r2 (oben): `partner(0,1)`, `opp(0,1)`, `partner(0,2)`, `opp(0,3)`, `partner(0,3)` | `62`, `10`, `62`, `18`, `2` |
| H2 | ohne Historie, `prior.partner[0_1] = 5` (gekappt auf 2), `prior.opp` leer: `partner(0,1)`, `opp(0,1)` | `1.2` (= 0.3·2·2), `0.6` (= 0.3·2) |
| H3 | `meetCounts` mit Einzel-Court `{t1:[4], t2:[5]}` | nur `opp[4_5] = 1`, kein Partner-Eintrag |
| H4 | `meetLogEntry` für Spieler `' Anna '`,`'ben'`,`'x'`,`'y'` (IDs 0–3), ein Court `[0,1] v [2,3]` | `{"anna|ben":[1,0], "x|y":[1,0], "anna|x":[0,1], "anna|y":[0,1], "ben|x":[0,1], "ben|y":[0,1]}` |
| H5 | `pushMeetLog(log, 'x', pairs)` zweimal mit gleicher id | Länge 1 |
| H6 | `priorFromLog([{id:5,name:' p1 '},{id:9,name:'P3'}], [{pairs:{'p1|p3':[0,1]}}])` | `partner` leer, `opp[5_9] = 1` |
| H7 | `fixedTeams([0,1,2,3,4])` | `[[0,1],[2,3]]` |
| H8 | `kingOrder(4,0)`, `(4,2)`, `(3,9)`, `(1,0)`, `(4,-1)` | `[0,1,2,3]`, `[2,0,1,3]`, `[2,0,1]`, `[0]`, `[0,1,2,3]` |
| H9 | `planCourts` über `genRound('americano', 5 Spieler, maxCourts 2, singles [true,false])` | 1 Court (Einzel), **3 pausieren** |
| H10 | `genRound('americano', 3 Spieler, maxCourts 1)` | `{courts:[], sitOut:[0,1,2]}` |
| H11 | `genRound('americano', 7 Spieler, maxCourts 3, singles [false,true,true])` | Court-Größen `[4,2]`, `single` `[false,true]`, 1 pausiert |
| H12 | `genRound('americano', 6 Spieler, maxCourts 3, singles [true,false,true])` | Größen `[2,4]`, IDs `c0`,`c1`, 0 pausieren |
| H13 | `genRound('americano', 9 Spieler, maxCourts nil)` | 2 Courts, 1 pausiert |

### 14.5 Generatoren (deterministische Teile und Invarianten)

| # | Eingabe | Erwartet |
|---|---|---|
| G1 | `teammexicano`, 8 Spieler, Tabelle in ID-Reihenfolge 0…7 mit verschiedenen Punkten, 2 Courts | `[[0,1] v [2,3]], [[4,5] v [6,7]]` |
| G2 | `teammexicano`, Tabelle `6,7,0,1,4,5,2,3` (verschiedene Punkte) | `[[6,7] v [0,1]], [[4,5] v [2,3]]` |
| G3 | `mexicano`, 8 Spieler, Tabelle `3,1,7,5,0,2,6,4` (verschiedene Punkte), 2 Courts | `[[3,5] v [1,7]], [[0,4] v [2,6]]` |
| G4 | `mexicano`, 4 Spieler, Punkte 5/3/3/1 für IDs 0/1/2/3 | `t1 = [0,3]`, `t2` = `[1,2]` oder `[2,1]` (Gleichstand frei; gemessen `[2,1]`) |
| G5 | `mexicano`, 6 Spieler, Tabelle 0…5 verschieden, 2 Courts, `singles [false,true]` | `[[0,3] v [1,2]]`, Einzel `[4] v [5]` |
| G6 | `mexicano`, 6 Spieler, 1 Court, Historie mit `sitOut:[4,5]` | `sitOut` ist eine 2er-Teilmenge von `{0,1,2,3}` (faire Pause, nicht Tabellenende) |
| G7 | `teamamericano`, 10 Spieler (5 Teams), 2 Courts | 2 Courts, ein Team pausiert (2 Spieler-IDs in `sitOut`) |
| G8 | `teamamericano`, 6 Spieler (3 Teams), `maxCourts 5` | 1 Court, 1 Team pausiert |
| G9 | `mixicano`, 8 Spieler (0–3 A, 4–7 B), 2 Courts | jedes Team genau 1 aus A und 1 aus B |
| G10 | Mixed Americano, 5 A + 2 B, `maxCourts 3` | 1 Court, 3 aus A pausieren |
| G11 | `mixicano`, 5 A + 1 B | `courts: []`, `sitOut` = 3 aus A (Eigenheit, siehe 4.7) |
| G12 | `kingofcourt`, 12 Spieler, 3 Courts. Vorrunde: `c0 lvl0 [0,1]v[2,3] 6:2`, `c1 lvl1 [4,5]v[6,7] 1:6`, `c2 lvl2 [8,9]v[10,11] 6:6` | Stufe 0 (`c0`): Spieler {0,1,6,7}, jedes Team genau einer aus {0,1} und einer aus {6,7}. Stufe 1 (`c1`): {2,3,8,9}, je einer aus {2,3} und {8,9}. Stufe 2 (`c2`): {4,5,10,11}, je einer aus {4,5} und {10,11}. Gleichstand 6:6 → 8,9 als Sieger. Gemessen: `c0 [0,7] v [1,6]`, `c1 [2,8] v [3,9]`, `c2 [4,11] v [5,10]` |
| G13 | wie G12 mit `kingCourt:2` | Stufe 0 auf `c2` (`lvl:0`), Stufe 1 auf `c0` (`lvl:1`), Stufe 2 auf `c1` (`lvl:2`); die Spielermengen je Stufe wie in G12 |
| G14 | Vorrunde wie G12, aber Courts in anderer Reihenfolge mit `lvl` (`c0 lvl1`, `c1 lvl2`, `c2 lvl0`), `kingCourt:2` | dieselbe Zuordnung von Spielermengen zu Courts wie G13 (Leiter liest `lvl`, nicht den Index) |
| G15 | `kingofcourt`, 10 Spieler, 2 Courts. Vorrunde `c0 lvl0 [0,1]v[2,3] 6:2`, `c1 lvl1 [4,5]v[6,7] 1:6`, Pause `[8,9]` | `sitOut` = 2 Spieler aus `{0…7}` (faire Pause); 8 und 9 spielen auf der untersten Stufe (`BOTTOM`) |
| G16 | `kingofcourt`, 8 Spieler, Runde 1, `kingCourt:1` | `c0` trägt `lvl:1`, `c1` trägt `lvl:0` |
| G17 | Mixed KotC, 8 Spieler (gerade IDs A, ungerade B), Vorrunde `c0 lvl0 [0,1]v[2,3] 6:1`, `c1 lvl1 [4,5]v[6,7] 2:6` | Stufe 0: Damen {0,6}, Herren {1,7}, Teams `[A0,B1]` v `[A1,B0]`; gemessen `c0 [0,7] v [6,1]`, `c1 [2,5] v [4,3]` |
| G18 | `knockout`, 10 Spieler (5 Teams), `maxCourts 1`, jede Partie 6:3 für t1 | siehe Ablauf unten |
| G19 | `knockout`, 16 Spieler (8 Teams), `maxCourts 4` | `[0,1]v[14,15]`, `[2,3]v[12,13]`, `[4,5]v[10,11]`, `[6,7]v[8,9]`, `Viertelfinale` |
| G20 | `knockout`, 2 Spieler (1 Team) | `nil` |
| G21 | `knockout`, 6 Spieler (3 Teams), `maxCourts 2` | Court `[2,3] v [4,5]`, `koAdvanced [[0,1]]`, `K.-o.-Runde (3 Teams)`, `koIdle [0,1]` |
| G22 | `knockout`, 8 Spieler (4 Teams), `maxCourts 2` | `c0 [0,1] v [6,7]`, `c1 [2,3] v [4,5]`, `Halbfinale`, `koAdvanced []`, `koQueue []`, `koIdle []` |
| G23 | `knockout`, 12 Spieler (6 Teams), `maxCourts 3` | `[4,5] v [10,11]`, `[6,7] v [8,9]`, `koAdvanced [[0,1],[2,3]]`, `K.-o.-Runde (6 Teams)`, `koIdle [0,1,2,3]` |
| G24 | `knockout`, Historie = Finale `[0,1] v [2,3]` 5:5 bestätigt, `koQueue []` | `nil` (Gleichstand → t1 weiter, ein Team übrig) |

**G18, K.-o. mit 5 Teams auf einem Court:**

| Runde | Courts | `koAdvanced` | `koQueue` | `koPhase` | `koIdle` |
|---|---|---|---|---|---|
| 0 | `[6,7] v [8,9]` | `[[0,1],[2,3],[4,5]]` | `[]` | `K.-o.-Runde (5 Teams)` | `[0,1,2,3,4,5]` |
| 1 | `[0,1] v [6,7]` | `[]` | `[[[2,3],[4,5]]]` | `Halbfinale` | `[2,3,4,5]` |
| 2 | `[2,3] v [4,5]` | `[[0,1]]` | `[]` | `Halbfinale` | `[0,1]` |
| 3 | `[0,1] v [2,3]` | `[]` | `[]` | `Finale` | `[]` |
| 4 | – | – | – | – | `nil` (Turnier endet) |

**Monte-Carlo-Kennzahlen** (Abnahme, mit echtem Zufall):

| # | Aufbau | Soll |
|---|---|---|
| MC1 | Americano, 8 Spieler, 2 Courts, 7 Runden, 30 Läufe | 0 Partner-Wiederholungen in allen Läufen |
| MC2 | Team-Americano, 12 Spieler, 3 Courts, 9 Runden, 20 Läufe | Matchup-Abdeckung 100 %, häufigste Begegnung im Schnitt ≤ 2,1 |
| MC3 | Americano, 10 Spieler, 2 Courts, 10 Runden | jeder pausiert genau 2-mal |
| MC4 | KotC, beliebig, ab Runde 2 | niemand spielt mit dem Partner der Vorrunde (außer beide pausierten) |
| MC5 | Americano, 24 Spieler, 6 Courts | eine Runde < 50 ms auf iPhone 12 |

### 14.6 Schnellstarts, Spruch, Layout, Level, Stile, Papierkorb

| # | Eingabe | Erwartet |
|---|---|---|
| Q1 | `normQuickStarts(nil)` | die 4 Standardkarten (Tabelle 02, 9) |
| Q2 | `normQuickStart({label:'Ein sehr sehr langer Name…', format:'gibtsnicht', players:99, courts:99})` | `label 'Ein sehr sehr langer Nam'` (24 Zeichen), `americano`, `players 32`, `courts 8`, `points`, `12` |
| Q3 | `normQuickStart({players:'10.5', courts:'9', roundDurationMin:0, winMode:'position', format:'knockout'}, 3)` | `label 'K.-o.-Turnier'`, `players 11`, `courts 2`, `winMode 'points'`, `roundDurationMin 12`, `id` beginnt mit `qs-` und endet auf `-3` |
| Q4 | `quickStartSub({players:8,courts:1,roundDurationMin:12})` | `8 Spieler · 1 Court · 12 min` |
| Q5 | `quickStartSub({players:8,courts:2,…}, true)` | `8 Spieler · 2 Courts` |
| Q6 | `quickStartSub(nil)` | `''` |
| Q7 | `quickStartPreset({format:'mixicano', players:4, courts:1})` | Gruppen `A,B,A,B`, Farben `#FF7A1A,#0A84FF,#30D158,#BF5AF2`, Namen `Spieler 1…4` |
| Q8 | `quickStartPreset({format:'teamamericano', players:4, courts:1})` | `name 'Team-Americano'`, Spieler **ohne** `group` |
| W1 | `winLine('t-1700000000000', 'Anna')` | `Bandeja, Víbora, Sieg. Genau in dieser Reihenfolge.` |
| W2 | `winLine('abc', 'Anna')` | `Die anderen haben auch schön gespielt. Ehrlich.` |
| W3 | `winLine('', 'Anna')`, `winLine(nil, 'Anna')` | `Wer nicht gewinnt, verliert.` |
| W4 | `winLine('Turnier', 'Anna')` | `Kein Lob zu hoch, kein Ball zu weit.` |
| W5 | `winLine('x')` (ohne Name) | `Wer der Sieger schlagen will, muss früher aufstehen.` |
| C1 | `defaultLayout(6)` | `(0,0),(1,0),(2,0),(3,0),(0,1),(1,1)`, alle `vert:false` |
| C2 | `normLayout([{0,0},{0,0},{9,1},nil,{1,0,vert:1}], 6)` | `(0,0,f),(2,0,f),(3,0,f),(0,1,f),(1,0,t),(1,1,f)` |
| C3 | `normLayout('x', 2)` | `(0,0),(1,0)` |
| C4 | `normLayout([{x:'1',y:0}], 1)` | `(0,0)` (String gilt als ungültig) |
| C5 | `moveTo(defaultLayout(3), 0, 1, 0)` | Tausch: `(1,0),(0,0),(2,0)` |
| C6 | `moveTo(defaultLayout(3), 0, 3, 4)` | `(3,4),(1,0),(2,0)` |
| C7 | `moveTo(l, 0, 4, 0)` | unverändert (außerhalb) |
| C8 | `rotateCourt(defaultLayout(3), 1)` | Court 1 `vert:true` |
| C9 | `compactLayout([(1,2,f),(3,2,t)])` | `(0,0,f),(2,0,t)` |
| C10 | `layoutBounds(defaultLayout(6))`, `layoutBounds([])` | `(4,2)`, `(1,1)` |
| E1 | `estimateLevel({})` | `nil` |
| E2 | `{yearsPlaying:'lt6m', frequencyPerWeek:'rare'}` | `0.51` · L1 Beginner |
| E3 | `{'1-2y','2x', occasional, '1-3', matches '20', wins '10'}` | `2.28` · L2 Fortgeschritten |
| E4 | `{'5y+','3x+', regular, '10+', matches 150, wins 130}` | `5.94` (exakt `5.9399999999999995`) · L5 Master |
| E5 | `{'2-5y','1x', never, '10+', '', ''}` | `1.35` (`1.3499999999999999`) · L1 (tournamentCount zählt nicht bei `never`) |
| E6 | `{'6-12m','1x', matches '5', wins '9'}` | `1.14` · L1 (wins auf 5 geklemmt, Quote 1,0 → 1.8 × 5/50) |
| E7 | Grenzen `getLevelTier`: `nil, 0, 1.99, 2, 3.5, 4.99, 5, 6.999, 7` | `'', L1, L1, L2, L3, L4, L5, L6, L7` |
| S1 | `computeStyle({q1:'b',q2:'c',q3:'b',q4:'c'})` | `toro` (Gleichstand b/c → früherer Buchstabe) |
| S2 | `computeStyle({q1:'g',q2:'a',q3:nil,q4:nil})` | `chico` |
| S3 | `computeStyle({})`, `computeStyle(nil)` | `nil`, `nil` |
| S4 | `computeStyle({q1:'f',q2:'f',q3:'d',q4:'z'})` | `motor` (`z` wird ignoriert) |
| S5 | `computeStyles({q1:'b',q2:'c',q3:'b',q4:'c'})` | `primary toro, secondary individuoso` |
| S6 | `computeStyles({q1..q4:'e'})` | `primary fantasma, secondary nil` |
| S7 | `computeMatchTier(['toro','muro'], ['chico','toro'])` | S-Tier (2 + 2) |
| S8 | `computeMatchTier(['toro','toro'], ['muro','muro'])` | X-Tier (0 + 0) |
| S9 | `computeMatchTier(['toro','fantasma'], ['muro','chico'])` | B-Tier (1 + 1) |
| S10 | `computeMatchTier(['toro',nil], …)` | `nil` |
| T1 | `purgeTrash([{id:1,deletedAt:jetzt−8 Tage},{id:2,deletedAt:jetzt−1 s},{id:3},{id:nil,deletedAt:jetzt},{id:4,deletedAt:jetzt−5 s}])` | IDs `[2,4]` |
| T2 | `trashDaysLeft(jetzt)`, `(jetzt − 6,99 Tage)`, `(jetzt − 8 Tage)` | `7`, `1`, `0` |
| N1 | `getInitials('anna maria schulz')`, `(' ben ')`, `('')` | `AS`, `B`, `''` |
| N2 | `coverSrc('home-bg.jpg')`, `('data:image/jpeg;base64,AAA')`, `('data:image/png;base64,AAA')`, `(5)` | `/assets/home-bg.jpg` (mit Basis), unverändert, `nil`, `nil` |
| N3 | `shortenName('Ben Schneider')`, `('Maximilian-Alexander')`, `('  Anna  ')` | `Ben`, `Maximilian` (ein Wort mit 20 Zeichen → die ersten 10), `Anna` |

### 14.7 Rundenzeit-Vorschlag

| # | Spieler, Courts, Fenster (min), Priorität | Erwartet `{rounds, roundTime, gamesEach, courts, sitOut}` |
|---|---|---|
| R1 | 10, 2, 180, variety | `{14, 9, 11, 2, 2}` |
| R2 | 10, 2, 180, length | `{9, 17, 7, 2, 2}` |
| R3 | 8, 2, 90, variety | `{7, 9, 7, 2, 0}` |
| R4 | 8, 2, 20, variety | `{1, 17, 1, 2, 0}` |
| R5 | 16, 3, 120, length | `{6, 17, 5, 3, 4}` |
| R6 | 12, 3, 45, variety | `{3, 12, 3, 3, 0}` |
| R7 | 4, 1, 600, variety | `{46, 10, 46, 1, 0}` |
| P1 | `pauseStats`: 10 Spieler, 2 Courts, 180 min, Runde 12 min | `{sitOut 2, rounds 12, pauses 2}` |
| P2 | 8 Spieler, 2 Courts, 120 min, 10 min | `{sitOut 0, pauses 0, rounds nil}` |
| P3 | 10 Spieler, 2 Courts, kein Fenster | `{sitOut 2, pauses nil, rounds nil}` |
| P4 | Fenster `18:00`–`18:00` | `windowMin = 1440` |
| P5 | Fenster `23:00`–`01:00` | `windowMin = 120` |

### 14.8 Liga und Cup (ruhend)

| # | Eingabe | Erwartet |
|---|---|---|
| LG1 | 32 Teilnehmer (plus ein doppelter `userId`) | 32 Teilnehmer |
| LG2 | `ligaFormTeams` + `ligaAssignGroups` | 16 Teams, Gruppen `A,B,C,D,A,…` |
| LG3 | `genGroupMatches` | 24 Spiele; Gruppe A: `gAw1s1` (Court 1, 19:00, Team 0 v 4), `gAw1s2` (20:15, 8 v 12), `gAw2s1` (0 v 8), `gAw2s2` (4 v 12), `gAw3s1` (0 v 12), `gAw3s2` (4 v 8) |
| LG4 | alle Gruppenspiele 6:3 für t1 bestätigt, `ligaGroupTable('A')` | `[Team, w, l, gf, ga, rank]`: `[0,3,0,18,9,1]`, `[4,2,1,15,12,2]`, `[8,1,2,12,15,3]`, `[12,0,3,9,18,4]` |
| LG5 | `genViertelfinale` | `vf1 'A1 vs B2' C1`, `vf2 'C1 vs D2' C2`, `vf3 'B1 vs A2' C3`, `vf4 'D1 vs C2' C4`, alle 19:00 |
| LG6 | `genNextKoRound` vor Bestätigung | `nil` |
| LG7 | Viertelfinale bestätigt → `genNextKoRound` | `hf1` (C1), `hf2` (C2), 19:00, `phase 'halb'` |
| LG8 | Halbfinale bestätigt → `genNextKoRound` | `fin1` (C1), `platz3` (C2, `Spiel um Platz 3`), `phase 'finale'` |
| LG9 | nach dem Finale | `nil` |
| CP1 | `initialCupState()` | 18 Spiele; erstes `{id:'g1c1', phase:'gruppe', round:1, court:1, t1:[1,5], t2:[2,6], s1:nil, s2:nil, done:false}` |
| CP2 | `cupPlayerLabel(state, 7)` ohne Namen | `P7` |
| CP3 | `cupPlayerLabel({players:[{num:7,name:'Max Muster'}]}, 7, true)` | `P7 - Max` |
| CP4 | `cupDuplicateNums([{num:1},{num:2},{num:1}])` | `{1}` |

---

## 15. Was diese Datei bewusst nicht abdeckt

- Darstellung, Animationen, Gesten und Maße der Screens (05, 06a/b, 07).
- Supabase-Aufrufe, Live-Sync, Publish-Takt, OCR, PDF-Aufbau, Audio-Synthese
  und Sprachansagen (04).
- Inhalte (Regelwerk, Journey, Stilbeschreibungen, FAQ, Rechtstexte): in
  `content/*.json` und 08.
- 3D-Szenen (Taktik-Board, Simulator, Regelwerk in 3D): reine Darstellung.
