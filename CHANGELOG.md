# Changelog

## 1.4.0 — 26.12.2026
- Vier neue einzelne Gestaltungswerkzeuge: Text auf vorhandenen Seiten, Seitenzahlen, Kopf-/Fußzeilen und Text-Wasserzeichen.
- Einstellbare Schriftgröße, Stil und Farbe; Textposition, Randabstand, Nummernformat, Wasserzeichen-Winkel und Deckkraft.
- Einzelne, mehrere oder alle Seiten gestalten; Elemente getrennt entfernen, rückgängig machen, Vorschau und PDF-Export.
- Dokument im selben Arbeitsbereich zwischen Werkzeugen wechseln; Gestaltung und Projekte bleiben dabei erhalten.
- Gestaltung wird im lokalen Projekt gespeichert. Automatische Seitennummern werden an die exportierte Reihenfolge angepasst.
- Tests: überlagerte Texte und Positionen bei vier Seitendrehungen, Beschnittbox, Nummerierung, Projektwiederherstellung und bisherige PDF-Funktionen. Echter Browsertest bleibt offen.
- Flaches GitHub-/Netlify-Paket ohne Unterordner.

## 1.3.0 — 26.12.2026
- Dokumente und Projekte als eigene Hauptbereiche.
- Gemeinsame Ordnerstruktur mit Unterordnern, Umbenennen, Verschieben und geschütztem Löschen; Suche im aktuellen Ordner.
- Originale importieren, herunterladen, in Werkzeug öffnen; bearbeitete PDFs separat speichern.
- Projekte mit Originalquellen, Reihenfolge, Rotation, Textseiten und Exporteinstellungen manuell speichern, öffnen, aktualisieren oder als neues Projekt speichern.
- Lokale IndexedDB-Speicherung mit Transaktionen und Konflikterkennung; keine Serveraccounts oder Synchronisation.
- Speichermodell, Projektwiederherstellung und bisherige PDF-Funktionen getestet. Tatsächlicher Browser-/IndexedDB-Test noch offen.
- Flaches GitHub-/Netlify-Paket ohne Unterordner.

## 1.2.0 — 26.12.2026
- Mehrfachauswahl, alle/keine Seiten auswählen, gemeinsam verschieben, links/rechts drehen, duplizieren und löschen.
- Reihenfolge des gesamten Dokuments umkehren; Rückgängig/Wiederholen für Seitenbearbeitung und Dateiimporte.
- Auswahl als Seitenbereich übernehmen.
- PDF aufteilen: Extraktion, jede Seite einzeln, feste Gruppen oder freie Gruppen als ZIP.
- Bilder zu PDF mit A4/A5, automatischer oder fester Ausrichtung und wählbaren Rändern; Bildproportionen bleiben erhalten.
- Funktions- und Integritätstests für PDF, Bildlayout und ZIP-Export ergänzt. Echtes Browser-/Safari-Testing bleibt offen.
- Flaches GitHub-/Netlify-Paket, unveränderte Bereitstellung im Repository-Hauptverzeichnis.

## 1.1.0 — 26.12.2026
- GitHub-Paket ohne Unterordner: alle Dateien im Hauptverzeichnis, PDF.js-Binärressourcen gebündelt. Keine funktionalen Erweiterungen.
- Wechsel auf rein statische GitHub-/Netlify-Entwicklungsfassung mit lokaler PDF-Verarbeitung.
- Neues minimalistisches, ausschließlich dunkles Erscheinungsbild.
- Startseite mit separaten Werkzeugeinstiegen; klare Kennzeichnung späterer Funktionen.
- Grundfunktionen aus Version 1.0 übernommen: PDF-/Bildimport, Seitenfolge, Drehen, Duplizieren, Löschen, Text-/Leerseiten, Seitenbereichsexport und PDF-Vorschau.
- Lokale Bibliotheken mit Lizenzen; Netlify-Konfiguration, README und Tests.
- Projekte und Dokumentenverwaltung noch nicht umgesetzt (planmäßig 1.3.0).
- Keine Installation oder Änderung auf dem Raspberry Pi.

## Weiterentwicklung (abgestimmter Plan)
- 1.5.0: Unterschriften, Formulare, Inhaltsverzeichnisse
- 1.6.0: Textsuche, dauerhafte Schwärzung, Komprimierung
- 1.7.0: Word-/Excel-Konvertierung
- 2.0.0: Raspberry Pi mit Benutzerkonten/Server-Speicher
