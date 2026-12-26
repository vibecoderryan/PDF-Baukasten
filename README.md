# PDF-Baukasten 1.3.0

Erweiterte statische Entwicklungsfassung für GitHub und Netlify. Die frühere 1.0 (Raspberry Pi/Python) bleibt separat erhalten. Keine Serverinstallation nötig. Dieses Paket hat keine Unterordner.

## GitHub und Netlify
1. ZIP entpacken. Alle Dateien befinden sich direkt im Hauptverzeichnis, es gibt keine Unterordner.
2. Alle entpackten Dateien direkt in das GitHub-Repository hochladen.
3. Netlify mit diesem Repository verbinden. Base directory leer, Build command leer, Publish directory `.` (Repository-Hauptverzeichnis).
4. Deploy starten und die HTTPS-Adresse öffnen.

## Lokal testen
```bash
python3 -m http.server 8080
```
Browser: http://localhost:8080 (nicht per file:// öffnen).

## Funktionsumfang
- Dunkle Werkzeugübersicht mit einzelnen Einstiegen: Zusammenfügen, Aufteilen, Sortieren, Drehen, Löschen, Duplizieren, Bilder zu PDF, eigene Text-/Leerseiten.
- Aufteilen: eine PDF per Seitenbereich oder ZIP mit einzelnen PDF-Seiten, festen Seitengruppen (z. B. jede 3 Seiten) oder individuell definierten Gruppen (z. B. 1–3; 4–6).
- PDF, JPEG, PNG, WEBP importieren. Bilder werden auf A4 oder A5 platziert; automatische, Hoch- oder Querformat-Ausrichtung und einstellbarer Rand. Bilder behalten ihre Proportionen und werden nicht abgeschnitten.
- Einzel- und Mehrfachauswahl mit Alle/Keine; ausgewählte Seiten per Ziehen oder Pfeilen bewegen, links/rechts drehen, duplizieren und löschen. Reihenfolge des gesamten Dokuments umkehren. Rückgängig/Wiederholen für bis zu 12 vorherige Bearbeitungsschritte (Seiten und Dateizugänge). Es gibt keine Rückgängig-Funktion für „Leeren“ oder Werkzeugwechsel. PDF.js-Vorschau zeigt die zuletzt fokussierte Seite. Ausgewählte Seiten können direkt in den Exportbereich übernommen werden.
- Eigene Text-/Leerseiten in A4, A5 und A4 quer.
- PDF mit Dateiname und optionalem Seitenbereich exportieren. Originaldateien bleiben unverändert.

Der Seiteneditor ist eine gemeinsame technische Komponente, die jedes einzelne Werkzeug verwendet. Noch nicht implementierte Werkzeuge erscheinen getrennt als geplant. Word/Excel-Konvertierung folgt später; hierfür kann ein Server nötig sein.

## Dokumente und Projekte
- Navigation: Werkzeuge, Dokumente, Projekte.
- Dokumente: eigene Ordner und Unterordner anlegen, umbenennen, verschieben und leere Ordner löschen; PDFs/Bilder direkt importieren, öffnen, umbenennen, verschieben, herunterladen und löschen. Dokumente und Projekte verwenden dieselbe Ordnerstruktur.
- Originaldateien können aus dem Seiteneditor direkt gespeichert werden. Mit „In Dokumenten speichern“ wird das PDF-Ergebnis stets als neue Datei abgelegt (bei ZIP-Aufteilung die einzelnen PDFs). Namenskonflikte werden durch einen Nummernzusatz gelöst.
- Projekte manuell speichern, in einem Ordner ablegen und später öffnen. Gespeichert werden Originalquellen, Seitenfolge, Drehungen, Text-/Leerseiten, Auswahl und Werkzeug-/Exporteinstellungen. Undo-/Redo-Verlauf wird nicht dauerhaft gespeichert.
- Ein geöffnetes Projekt kann aktualisiert oder als neues Projekt gespeichert werden. Versionskonflikte bei parallelen Bearbeitungen werden erkannt. Leere Ordner können gelöscht werden; nicht leere Ordner müssen zuerst geleert werden.
- Speicher: IndexedDB, lokal im Browser. Keine Datenübertragung und kein Konto in der Netlify-Fassung. Daten sind an Website-Adresse, Browser und Browserprofil gebunden. Private Modi, Speicherbereinigung, Browserwechsel oder Löschen von Website-Daten können Datenverlust verursachen. Wichtige PDFs separat herunterladen; es gibt noch keine automatische Sicherung oder Synchronisation.

## Datenschutz und Grenzen
Nicht gespeicherte Quelldateien liegen im Browser-Arbeitsspeicher; explizit gespeicherte Projekte und Dokumente in IndexedDB. Keine externen Uploads oder CDN-Bibliotheken. Neu laden oder Werkzeug wechseln kann nicht gespeicherte Änderungen verwerfen. Ein gespeicherter Projektstand bleibt erhalten. Der Browser kann die Warnung beim Neuladen unterdrücken. Max. 32 Quellen, 45 MB Dateisumme, 200 Seiten und 24 MP je Bild. Sehr komplexe PDFs können trotz dieser Grenzen auf mobilen Geräten viel Arbeitsspeicher benötigen. Passwortgeschützte PDFs werden nicht unterstützt. Seitenannotation/Formularfelder werden beim Import nicht übernommen, digitale Signaturen und Lesezeichen nicht erhalten. Neue Textseiten verwenden Standard-PDF-Schriften: deutsche Umlaute werden unterstützt, nicht alle Unicode-Zeichen. Kein PWA/Offline-Modus, kein serverseitiger Speicher, keine Nutzerkonten in dieser Version. Der Browser kann die Speicherung wegen seiner Speichergrenze verweigern. Exportierte PDFs über 45 MB können gespeichert und heruntergeladen, aber wegen des bestehenden Verarbeitungslimits nicht erneut geöffnet werden. Keine echte Redaktionsfunktion (Schwärzen ist geplant).

## Technik
Statisches HTML/CSS/JavaScript, kein API-Backend. Die PDF-Verarbeitung erfolgt mit pdf-lib 1.17.1, die Vorschau mit PDF.js 5.6.205 (Legacy-Build). Beide Bibliotheken sind lokal enthalten. PDF.js-Ressourcen sind in `pdf-resources.js` zusammengefasst, alle Lizenzen in `THIRD_PARTY_LICENSES.txt`. Die Netlify-Konfiguration enthält Sicherheitsheader. Keine Unterordner erforderlich.

## Prüfstatus
- Node-Syntaxprüfung der eigenen Skripte und Bibliotheksbundle.
- Automatischer PDF-Engine-Test: Import, Reihenfolge, Duplikat mit unabhängiger Drehung, A5-Textseite, Umlaute, Bereichsauswahl, ungültige Eingaben. Export unabhängig mit pypdf auf Inhalt, Rotation und Seitenformat geprüft.
- Bildimport mit Node-Canvas-Adapter, Standard-Ausrichtung und A5-Hochformat mit 20 mm Rand geprüft; PDF-Bildobjekt und Zeichnungskoordinaten unabhängig mit pypdf geprüft.
- Mehrfachauswahl-Operationen, Gruppierung, individuelle Bereiche, einzelne Seiten, CRC und ZIP-Limits automatisch geprüft. ZIP mit drei PDFs unabhängig entpackt und Textinhalte jeder PDF geprüft.
- PDF.js-Vorschau in 1.1.0 über Node-Canvas mit gepackten Font-Ressourcen gerendert. Die Vorschau-Bibliotheken sind in 1.2.0 unverändert.
- Speichermodell: Ordnerhierarchie, Namenskonflikte, Verschieben, Löschen, Versionskonflikte, Projekt-Roundtrip mit Originalbytes und Einstellungen geprüft. Wiederhergestellte PDF unabhängig in pypdf geprüft.
- Browser-Smoke-Test unter `test-browser.cjs` einschließlich IndexedDB-Speicherung und Wiederöffnen nach Reload vorhanden, aber in dieser Umgebung nicht ausführbar (Chromium-Binärdatei fehlt). Echtes IndexedDB-Verhalten, Safari/iOS, Layout und Netlify-Deploy daher noch nicht im Browser abgenommen.
