# Zeitreise Englisch – Web-App

Lern-App zu den englischen Zeitformen (und Adjektiv/Adverb) mit dem Lernspiel **Blockzeit**.
Läuft im Browser und als installierte Web-App (Home-Bildschirm), auch offline. Lernstände bleiben auf dem Gerät.

- `index.html` – Startseite (App wählen, installieren, Spielstand sichern/laden)
- `zeitreise.html`, `blockzeit.html` – die beiden Apps (teilen sich den Spielstand)
- `web.js` – Web-Schicht: Sichern/Laden, Erinnerung, Installieren, Updates
- `sw.js` – Service Worker (offline + automatische Updates)

**Update veröffentlichen:** alle Dateien dieses Ordners hochladen und bestehende ersetzen. Die Geräte holen sich die neue Version beim nächsten Start.

Quellcode-Wartung: Die Dateien werden mit `build_web.py` aus dem Quellcode-Paket erzeugt – hier nicht von Hand ändern.
