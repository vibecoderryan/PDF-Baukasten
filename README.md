# PDF-Baukasten 1.7.0

Vollständig ausgearbeitete statische Entwicklungsfassung für GitHub und Netlify. Die frühere 1.0 (Raspberry Pi/Python) bleibt separat erhalten. Keine Serverinstallation nötig. Dieses Paket hat keine Unterordner.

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

Der Seiteneditor ist eine gemeinsame technische Komponente, die jedes einzelne Werkzeug verwendet. Alle vereinbarten 18 Funktionen haben eine funktionsfähige Umsetzung. Die Office-Inhaltskonvertierung ist bewusst vereinfacht; die geplante spätere Pi-Fassung mit zentralem Speicher kann originalgetreue Office-Konvertierung ergänzen.

## PDF-Gestaltung
- Einzelne Werkzeuge: Text hinzufügen, Seitenzahlen, Kopf-/Fußzeilen und Text-Wasserzeichen.
- Text auf bestehende Seiten setzen: frei wählbare Position in Prozent relativ zur sichtbaren Seite, alternativ per Klick/Tipp in eine geladene Vorschau. Schriftgröße, Schriftfarbe, Normal/Fett/Kursiv und Ausrichtung sind wählbar.
- Seitenzahlen: Startnummer, Formate (1, Seite 1, Seite 1 von 10), oben/unten, Abstand und Ausrichtung. Nummern beziehen sich auf die tatsächliche exportierte Seitenfolge und werden beim Aufteilen pro Ergebnisdatei neu berechnet. Die Einzelvorschau zeigt die Nummer der aktuellen gesamten Seitenfolge.
- Kopf-/Fußzeilen: frei eingegebene Texte mit Randabstand, Ausrichtung, Schriftgröße und Farbe.
- Text-Wasserzeichen: zentriert, transparenter Text mit einstellbarem Winkel und Deckkraft.
- Anwendung auf ausgewählte Seiten, alle Seiten oder einen Seitenbereich. Texte können mehrfach hinzugefügt werden; Seitenzahlen, Kopf-/Fußzeilen und Wasserzeichen ersetzen auf den ausgewählten Seiten jeweils die vorherige Gestaltung desselben Typs.
- Gestaltung ist pro Seite im Projekt gespeichert und kann einzeln entfernt oder rückgängig gemacht werden. Die Vorschau zeigt eine ausgewählte Seite; Elemente mit derselben Position können sich überlappen. Das Original bleibt unverändert. Bilder als Wasserzeichen und Änderungen bestehenden Textes sind nicht Bestandteil dieses Updates.
- Über „Werkzeug wechseln“ kann dasselbe Dokument ohne Verlust der bisherigen Seitenfolge und Bearbeitungen in einem anderen einzelnen Werkzeug geöffnet werden. Projekte bleiben in der gleichen Sitzung erhalten.

## Formulare, Unterschriften und Inhaltsverzeichnis
- Formulare ausfüllen: unterstützt herkömmliche AcroForm-Textfelder, Kontrollkästchen, Radio-Auswahl, Dropdowns und Listenfelder. Schreibgeschützte und nicht unterstützte Felder werden gekennzeichnet. Werte erst mit „Formularwerte übernehmen“ anwenden; sie bleiben im Projekt gespeichert.
- Beim Export werden die Formularerscheinungen fest in die Seiten eingebettet: Das Ergebnis ist lesbar/druckbar, aber kein weiterhin interaktives Formular. Originaldatei bleibt unverändert. XFA, Formularskripte, komplexe/defekte Widget-Erscheinungen und digitale Zertifikatssignaturen werden nicht unterstützt.
- Unterschrift einfügen: mit Maus, Touch oder Stift zeichnen, alternativ PNG/JPG/WEBP-Bild laden. Zeichnung wird mit transparentem Hintergrund zugeschnitten. Bei opaken Fotos bleibt deren Hintergrund erhalten. Breite und freie Position auf einzelnen, mehreren oder allen Seiten lassen sich einstellen. Es handelt sich um eine sichtbare grafische Unterschrift, nicht um eine kryptografische digitale Signatur.
- Inhaltsverzeichnis: freie Eintragstitel und Zielseiten wählen oder alle Seiten übernehmen. Bei mehr als 18 Einträgen werden mehrere Verzeichnisseiten angelegt. Seitennummern und interne Sprunglinks folgen beim Export der tatsächlichen Seitenfolge. Fehlt eine Zielseite in einem Teilauszug, wird ein Strich angezeigt und kein Link erstellt. Das Verzeichnis steht beim Einfügen am Anfang. Bereits angewendete Einträge bleiben im Projekt erhalten; der Entwurf muss vor dem Speichern übernommen werden.
- Ein PDF, das nach dem Export erneut als gewöhnliche Quelldatei importiert wird, kann durch das bestehende Entfernen sonstiger Annotationen seine Links verlieren. Für weitere Bearbeitung mit dynamischem Verzeichnis das Projekt öffnen.

## Textsuche, Schwärzen und Komprimierung
- **Durchsuchen:** Textbegriff eingeben, Treffer je Seite mit Textausschnitt ansehen und zur Vorschau springen. Berücksichtigt die aktuelle Seitenfolge und bereits angewendete Texte/Formularwerte. Keine OCR für gescannte oder gerasterte Seiten; Suchbegriffe werden nicht an Server gesendet.
- **Schwärzen:** Seite wählen, Vorschau laden und die zwei gegenüberliegenden Ecken antippen oder die Prozentwerte eintragen. Markierung übernehmen, im Vorschau-PDF prüfen, falls nötig weitere Rechtecke setzen. Die markierten Rechtecke bleiben in gespeicherten Projekten und werden bei Drehungen angepasst. Beim Export werden alle Seiten des jeweiligen Ergebnisdokuments, das wenigstens eine markierte Seite enthält, neu als gerenderte PNG-Bilder aufgebaut; die schwarzen Pixel sind Teil des Bildes. Keine Original-PDF-Objekte, Originaltexte, Kommentare, eingebetteten Dateien, ursprünglichen Metadaten oder Links gehen in dieses Ergebnis über. Schriften werden zu Bildpixeln; die Ausgabe ist nicht durchsuchbar und kann größer werden. Maximal 200 dpi, bei sehr großen Seiten begrenzt auf 12 Megapixel und 6000 Pixel Kantenlänge.
- **Wichtig:** Rechtecke decken ausschließlich die gewählten Bereiche ab. Andere sichtbare Informationen, weitere Seiten oder Kopien bleiben sichtbar. Die ursprüngliche PDF, Rückgängig-Verlauf und gespeicherte Projekte enthalten weiterhin die Originaldaten. Gib ausschließlich die geprüfte geschwärzte Ausgabe weiter, niemals die Quelldatei oder das bearbeitbare Projekt.
- **Komprimieren:** Strukturvariante baut die PDF mit kompakten Objektströmen neu auf und behält Text. Optional werden Seiten mit 96, 150 oder 240 dpi als JPEG-Bilder neu erstellt. Bei dieser Variante gehen Textsuche, Links und Vektorgrafiken verloren; Bildqualität reduziert sich. Es wird nur die kleinere der beiden erzeugten Fassungen ausgegeben, andernfalls die Strukturfassung. Keine garantierte Größenreduktion gegenüber beliebiger Quelldatei. 

## Office-Inhaltskonvertierung
- **Word:** DOCX-Text, Absatz-/Überschriftenstruktur und einfache Tabellen als lesbare PDF auf A4. Tabellen erhalten echte Zellrahmen und umbrechende Texte.
- **Excel:** XLSX-Blätter mit Namen, Zeilen-/Spaltenbezeichnung und Zellwerten als A4-Querformat-PDF; breite Tabellen werden gruppiert. Gespeicherte Formelergebnisse werden übernommen, nicht berechnet; fehlt ein Ergebnis, steht die Formel als Klartext mit Hinweis. Auch ausgeblendete Inhalte können erscheinen.
- **Keine originalgetreue Office-Druckausgabe:** Bilder, Diagramme, komplexe Formatierung, Kopf-/Fußzeilen, Seitenumbrüche und Word-Felder können fehlen; Excel-Zahlenformate, Datums-/Währungsdarstellung, verbundene Zellen und Druckbereiche werden nicht originalgetreu nachgebaut. Standard-PDF-Schrift unterstützt nur den lateinischen Zeichensatz (inkl. Umlaute); andere Zeichen lösen eine verständliche Fehlermeldung aus. Für layouttreue Konvertierung weiterhin Office/LibreOffice verwenden. Keine DOC/XLS- oder Makro-Dateien, keine externen Verknüpfungen, keine Formelberechnung.
- Die Konvertierung erfolgt lokal und benötigt einen Browser mit DecompressionStream-Unterstützung für ZIP-Deflate. Maximal 20 MB Office-Datei, 80 MB entpackte Bestandteile, 200 Ergebnis-PDF-Seiten, 5000 Tabellenzeilen pro Blatt, 200 belegte Spalten. Ursprüngliche Office-Datei bleibt unangetastet; der Arbeitsbereich und Projekte speichern die konvertierte PDF, nicht die ursprüngliche Office-Datei.
- Die 2.0-Pi-Ausgabe mit Konten, zentraler Dokumenten-/Projektablage und optionaler originalgetreuer Office-Konvertierung ist weiterhin eine separate nächste Entwicklungsstufe. Hier kein Server, keine Konten, keine PWA.

## Dokumente und Projekte
- Navigation: Werkzeuge, Dokumente, Projekte.
- Dokumente: eigene Ordner und Unterordner anlegen, umbenennen, verschieben und leere Ordner löschen; PDFs/Bilder direkt importieren, öffnen, umbenennen, verschieben, herunterladen und löschen. Dokumente und Projekte verwenden dieselbe Ordnerstruktur.
- Originaldateien können aus dem Seiteneditor direkt gespeichert werden. Mit „In Dokumenten speichern“ wird das PDF-Ergebnis stets als neue Datei abgelegt (bei ZIP-Aufteilung die einzelnen PDFs). Namenskonflikte werden durch einen Nummernzusatz gelöst.
- Projekte manuell speichern, in einem Ordner ablegen und später öffnen. Gespeichert werden Originalquellen, Seitenfolge, Drehungen, Text-/Leerseiten, Gestaltungselemente, Formularwerte, angewendete Unterschriften, Inhaltsverzeichnisse, Schwärzungsrechtecke, Auswahl und Werkzeug-/Exporteinstellungen. Undo-/Redo-Verlauf wird nicht dauerhaft gespeichert.
- Ein geöffnetes Projekt kann aktualisiert oder als neues Projekt gespeichert werden. Versionskonflikte bei parallelen Bearbeitungen werden erkannt. Leere Ordner können gelöscht werden; nicht leere Ordner müssen zuerst geleert werden.
- Speicher: IndexedDB, lokal im Browser. Keine Datenübertragung und kein Konto in der Netlify-Fassung. Daten sind an Website-Adresse, Browser und Browserprofil gebunden. Private Modi, Speicherbereinigung, Browserwechsel oder Löschen von Website-Daten können Datenverlust verursachen. Wichtige PDFs separat herunterladen; es gibt noch keine automatische Sicherung oder Synchronisation.

## Datenschutz und Grenzen
Nicht gespeicherte Quelldateien liegen im Browser-Arbeitsspeicher; explizit gespeicherte Projekte und Dokumente in IndexedDB. Keine externen Uploads oder CDN-Bibliotheken. Neu laden oder Werkzeug wechseln kann nicht gespeicherte Änderungen verwerfen. Ein gespeicherter Projektstand bleibt erhalten. Der Browser kann die Warnung beim Neuladen unterdrücken. Max. 32 Quellen, 45 MB Dateisumme, 200 Seiten und 24 MP je Bild. Sehr komplexe PDFs können trotz dieser Grenzen auf mobilen Geräten viel Arbeitsspeicher benötigen. Passwortgeschützte PDFs werden nicht unterstützt. Sonstige Seitenannotation und vorhandene Links werden beim Import nicht übernommen. Unterstützte AcroForm-Felder werden erkannt und für den Export flach eingebettet. Digitale Signaturen und Lesezeichen werden nicht erhalten. Neue Textseiten und Gestaltung verwenden Standard-PDF-Schriften: deutsche Umlaute werden unterstützt, nicht alle Unicode-Zeichen. Kein PWA/Offline-Modus, kein serverseitiger Speicher, keine Nutzerkonten in dieser Version. Der Browser kann die Speicherung wegen seiner Speichergrenze verweigern. Exportierte PDFs über 45 MB können gespeichert und heruntergeladen, aber wegen des bestehenden Verarbeitungslimits nicht erneut geöffnet werden. Die sichere Redaktionsausgabe ist beschrieben im folgenden Abschnitt.

## Technik
Statisches HTML/CSS/JavaScript, kein API-Backend. Die PDF-Verarbeitung erfolgt mit pdf-lib 1.17.1, die Vorschau mit PDF.js 5.6.205 (Legacy-Build). Beide Bibliotheken sind lokal enthalten. PDF.js-Ressourcen sind in `pdf-resources.js` zusammengefasst, alle Lizenzen in `THIRD_PARTY_LICENSES.txt`. Die Netlify-Konfiguration enthält Sicherheitsheader. Keine Unterordner erforderlich.

## Prüfstatus
- Node-Syntaxprüfung der eigenen Skripte und Bibliotheksbundle.
- Automatischer PDF-Engine-Test: Import, Reihenfolge, Duplikat mit unabhängiger Drehung, A5-Textseite, Umlaute, Bereichsauswahl, ungültige Eingaben. Export unabhängig mit pypdf auf Inhalt, Rotation und Seitenformat geprüft.
- Bildimport mit Node-Canvas-Adapter, Standard-Ausrichtung und A5-Hochformat mit 20 mm Rand geprüft; PDF-Bildobjekt und Zeichnungskoordinaten unabhängig mit pypdf geprüft.
- Mehrfachauswahl-Operationen, Gruppierung, individuelle Bereiche, einzelne Seiten, CRC und ZIP-Limits automatisch geprüft. ZIP mit drei PDFs unabhängig entpackt und Textinhalte jeder PDF geprüft.
- PDF.js-Vorschau in 1.1.0 über Node-Canvas mit gepackten Font-Ressourcen gerendert. Die Vorschau-Bibliotheken sind in 1.2.0 unverändert.
- Speichermodell: Ordnerhierarchie, Namenskonflikte, Verschieben, Löschen, Versionskonflikte, Projekt-Roundtrip mit Originalbytes und Einstellungen geprüft. Wiederhergestellte PDF unabhängig in pypdf geprüft.
- Gestaltungstest: vier sichtbare Gestaltungstypen, Austausch/Entfernung, Seitenzahlen bei Vorschau/Teilexport, ungültige Positionen, Projektspeicherung und Wiederherstellung. Unabhängige Prüfung mittels pypdf und PyMuPDF auf Textinhalt und tatsächliche Positionen bei 0°, 90°, 180°, 270° sowie CropBox-Versatz.
- Test der Formular-, Unterschrifts- und Verzeichnislogik: synthetische AcroForms gefüllt und flach eingebettet, Original unverändert, Projekt-Roundtrip, Signaturbildposition auf normaler/gedrehter Seite, tatsächliche Linkziele bei Umordnung/Teilexport mit pypdf und PyMuPDF unabhängig geprüft.
- Die bisherigen sechs Node-Regressionstests bestanden erneut. Browser-Smoke-Test einschließlich IndexedDB-Speicherung, Reload, Signaturzeichnung und Inhaltsverzeichnis unter Chromium (390 × 844) bestanden. Der neue Test für Textsuche, Schwärzung, Projektpersistenz, Rotation, Komprimierung und Office-Konvertierung bestand unter Chromium im Desktop-Viewport (1280 × 900) und Mobil-Viewport (430 × 932) mit tatsächlichen Netlify-Sicherheitsheadern und synthetischen Testdateien. Ausgaben unabhängig mit PyMuPDF geprüft: schwarze Bildpixel ohne Originaltexte, Bilder statt Originalobjekte, keine eingebetteten Dateien/Links; rotiertes Rechteck und Projektwiederherstellung; DOCX- und XLSX-Texte; Scan-Test von 8,1 MB auf 0,38 MB verkleinert (synthetische Bilddaten; kein allgemeines Versprechen). Echte iPhone-Safari-Geräte, Netlify-Deployment und spätere Pi-Version sind nicht getestet.
- Für ein Update dieselbe bestehende Website-Adresse behalten; wichtige Dokumente und Projekte vor dem Deploy sichern/exportieren. Die IndexedDB-Namen und Projektformat-Version bleiben kompatibel.

Browser-Tests wiederholen: `TEST_CHROME=/pfad/zu/chromium python test-browser-processing.py` (Python-Pakete Playwright, PyMuPDF, ReportLab, python-docx, openpyxl, Pillow, numpy). Der Test erzeugt alle Eingabedateien selbst und schreibt nur in einen temporären Ordner.
