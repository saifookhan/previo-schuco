---
sidebar_position: 3
title: Angebote
---

# Angebote

**Wo:** *Angebote* in der Seitenleiste · Ansehen benötigt `quote.view`, Erstellen und Bearbeiten benötigt
`quote.edit`, das nur Unternehmen mit Fähigkeit **supplier** haben (in den Demo-Daten: Suppli).

![Angebotsliste](/img/screens/quotes.png)

## Ablauf

1. **Neues Angebot** → Referenz und Kunde (Steuernummer, Adresse, Ort und Projekt sind optional und später änderbar).
2. Das Angebot öffnet sich auf einer Seite, wie im Design des Kunden:
   - **Obere Leiste** — Referenz, Variante (`V1A2`), Name und Status, Kunde und Projekt (anklicken, um Kunde, Steuernummer, Adresse,
     Ort, Projekt, Datum und interne Notizen zu ändern), die **Summe zzgl. MwSt** und die Schaltflächen
     **Favorit** (blauer Stern), **Versionsmatrix**, **Druckeinstellungen**, **Vorschau**, **Export** (demnächst), **Änderungsverlauf** und **Speichern**.
   - **Einleitung** — Textmodule (Überschriften, Fett, Listen, Ausrichtung, Links, Bilder bis 1 MB). Leeren Text oder
     einen der **gespeicherten Texte** des Unternehmens hinzufügen; jeder Text kann als neuer gespeicherter Text
     gesichert werden. Ziehen oder Pfeile zum Sortieren.
   - **Produktfamilien** — **Produktfamilie hinzufügen** wählt eine Familie aus dem Katalog (veröffentlicht, in der
     Bibliothek, abrechnungsbereit und heute gültig; Suche und Kategoriefilter) oder ein **leeres Produkt** von Hand.
     Jede Familie hat das Gültigkeitsabzeichen, **ALT/STD**, Duplizieren, Löschen, Einklappen und **Details &
     Spezifikationen** (Kategorie, Beschreibung, Notizen und technische Tabelle).
   - **Linien** — je eine Zeile: Pos, Menge, Linie, ME, B, H, m², Extra%, €/Stk, Rab%, Netto €, Gesamt, MwSt,
     Montage h, dann ALT/STD, Duplizieren, Löschen, Merkmale und Sperre. Linien und Familien lassen sich ziehen oder
     mit Pfeilen verschieben.
   - **Zusammenfassung und Abschluss** — sortierbare Blöcke: Texte, *Details nach Produkt*, *Gruppierung nach
     Kategorie* (Kategorien sortierbar), *Angebotssumme*, *Zahlungsplan* (mit Prüfung auf 100%) und *Leistungen*
     (zwischen **Inbegriffen** und **Nicht inbegriffen** ziehen; das Auge blendet eine im Druck aus). Neue Angebote
     beginnen mit dem Standard-Zahlungsplan und den Standard-Leistungen des Kunden.
3. **Speichern** fragt wie: bei einem **Entwurf** diese Variante korrigieren oder nur diese Alternative als nächste
   Version speichern (`V1A2` bleibt, `V2A2` entsteht). Bei einer **fakturierten** oder **angenommenen** Variante gibt es nur diese neue Version.
4. **Vorschau** öffnet *Anteprima Preventivo* in einem neuen Tab: A4-Seiten mit Logo und Farbe der Niederlassung im
   Kopf, Steuerdaten und *Seite X von Y* in der Fußzeile. **Drucken / Als PDF speichern** nutzt den Druckdialog des
   Browsers. Ungespeicherte Änderungen werden mit angezeigt.

## Preise

- **€/Stk** ist der Listenpreis der Linie mit ihren Merkmalen (mit Rabatt und Aufschlag der Familie oder der
  Freigabe). Er wird neu berechnet, sobald Linie, Merkmale oder Maße sich ändern, und bei jedem Speichern erneut auf dem Server.
- **Netto** = €/Stk × (1 + Extra%/100) × (1 − Rab%/100); **Gesamt** = Menge × Netto.
- Alternative Linien (**ALT**) zählen nicht zur Zwischensumme der Familie, alternative Familien nicht zur Angebotssumme.
- Ein eigener €/Stk macht die Linie manuell (kursiv); der Pfeil daneben führt zum Listenpreis zurück.
- Die Sperre friert nur die Zeile im Editor ein; Preis und Druck bleiben unverändert.

Wie jede Zahl berechnet wird: [Wie Preise berechnet werden](../pricing.md).

## Druckeinstellungen

Wer als **Ansprechpartner** gedruckt wird (*Vostro referente*: Name, E-Mail, Telefon), welche **Niederlassung** die
Seiten führt (wenn der Ansprechpartner für mehrere arbeitet) und welche Teile gedruckt werden: Ansprechpartner,
**Bilder**, Familienbeschreibungen, Merkmale der Zeilen, Details nach Produkt, Gruppierung nach Kategorie, Angebotssumme,
Zahlungsplan, Leistungen, Spalten Extra % und Rabatt %. **Bilder** zeigt die drei verwalteten Fotos jeder Familie bei
dieser Familie und die weiteren Fotos gemeinsam am Ende. Jedes Foto hat ein Kontrollkästchen in der Vorschau und unter
**Bilder**; nur die angehakten erscheinen im PDF. Neue Angebote starten mit allen Fotos angehakt. Die Rabattspalte ist Pflicht, solange eine Zeile einen Rabatt hat.

Kopf, Fußzeile und Ansprechpartner kommen aus **Einstellungen → Unternehmen**: Steuerdaten, Niederlassungen (Logo bis
512 KB, Farbe, Adresse, E-Mail, Telefon, Benutzer), Telefon jedes Benutzers und die gespeicherten Texte.

## Versionen, Alternativen und abgelaufene Preislisten

Ein Angebot ist ein Raster: Versionen nach unten, Alternativen nach rechts (`V1A1`, `V1A2`, `V2A2`). Siehe
[ADR 0016](https://github.com/saifookhan/previo-schuco/blob/main/docs/adr/0016-quote-variants.md).

- **Neue Alternative** kopiert nur die offene Zelle auf die nächste freie Alternative derselben Version (`V1A2` → `V1A3`).
- **Als neue Version speichern** kopiert nur diese Alternative auf die nächste Version (`V1A2` → `V2A2`). Die anderen Spalten bleiben leer.
- Die **Versionsmatrix** (im Editor und unter **Varianten erstellen** in der aufgeklappten Zeile der Liste) zeigt das Raster. Über einer gespeicherten Zelle
  entsteht die darunter oder die rechts daneben. Über einer leeren Zelle wird das gespeicherte Dokument von oben oder von links kopiert, wenn diese Zelle existiert.
  Ungespeicherte Änderungen im Editor sind nicht dabei.
- Der blaue Stern markiert diese Variante als **Favorit**. Mehrere Varianten können Favoriten sein. Er ändert nicht, welche final ist, und eine neue Version oder ein Duplikat startet ohne Markierung.
- Das Variantenmenü setzt den Namen, dupliziert diese Variante als neues Angebot (nur `V1A1`), markiert sie als **final** (gelber Stern, die das Dashboard nutzt) und setzt den Status auf **Entwurf**, **fakturiert** oder **angenommen** — jeder außer dem aktuellen.
  Nur ein Entwurf wird an Ort und Stelle bearbeitet. Fakturiert oder angenommen verlangt Katalogfamilien mit heute gültigen Preisen.
- Sind die Preise einer Familie abgelaufen, verschiebt ein **Entwurf** ihre Linien auf die neueste gültige Version der
  Familie (nach Namen von Linie und Merkmal) und berechnet sie neu, mit einem Hinweis, was verschoben wurde und was
  nicht. Eine fakturierte oder angenommene Variante behält ihre Preise; **Preise aktualisieren** übernimmt die neue Version in die
  Änderungen, die dann nur die nächste Version dieser Alternative werden.
- Gibt es keine gültige Version der Familie, sind Speichern, Drucken und das Verlassen des Entwurfs gesperrt und das Angebot verweist auf die
  Familie, um eine neue Preisliste hochzuladen.

## Liste, Archiv und Kurzansicht

Die Liste sucht Referenz, Kunde und Projekt und filtert nach Status. **Archiviert** bleibt aus, bis es angehakt wird.
Jede Zeile zeigt die Alternativen der letzten Version. Der blaue Stern markiert eine Favoriten-Variante (mehrere sind möglich); der gelbe Stern ist das finale Angebot, das das Dashboard nutzt. **Favoriten** bleibt aus, bis es angehakt wird. Die Zeile öffnen für die Zahlen des Angebots: wie viele Varianten, die höchste Version, das finale Angebot, Favoriten, und Summe und letzte Änderung jeder Variante. **Varianten erstellen** öffnet die Matrix und **Duplizieren** einer Variante. **Archivieren** (Unternehmensadmins und Super-Admins) bleibt bei den Zahlen. Das Auge ist eine kurze Übersicht von Familien und Linien. Archivieren
blendet das Angebot aus der Liste aus; der direkte Link öffnet es weiter. Dasselbe Archiv gilt für Produktfamilien, eine Version nach der anderen.

## Verlauf

**Änderungsverlauf** listet jede Speicherung der Version — wer, wann, die Summe und was sich geändert hat (Felder des
Kopfes, Familien und Linien, hinzugefügte/entfernte/umsortierte Elemente, Abschluss und Druckeinstellungen). Jede
Speicherung lässt sich schreibgeschützt öffnen und **Wiederherstellen** als Ausgangspunkt. Das Audit-Protokoll des
Angebots (Erstellung, Speichern, neue Version, Status) bleibt wie bisher.

## Dashboard

Das *Dashboard* nutzt die Variante, die jedes Angebot als **final** markiert, und nur Angebote, die nicht archiviert sind. **Offene Angebote** zählt finale Entwürfe oder fakturierte. Die **Pipeline** summiert deren Beträge. Die **Umwandlung** ist, wie viele finale angenommen sind. **Letzte Angebote** öffnet diese Variante. **Aktive Benutzer** ist weiter eine Beispielzahl.

## Angebotsassistent

In der Liste und auf einem Angebot haben Benutzer, die Angebote bearbeiten dürfen, eine Chat-Schaltfläche. Der Assistent legt einen Entwurf an, fügt ein Katalogprodukt als neue Zeile hinzu und bearbeitet das offene Angebot: Kopf, Zeilen, Optionen, Leistungen, Zahlungen, Texte, Druckeinstellungen und Status (Entwurf, fakturiert oder angenommen). Er erzeugt keine Alternativen, markiert keine Variante als final, archiviert nicht und dupliziert kein Angebot. Ein Klick auf einen Chip führt die Aktion aus. Eine Zeile entfernen, ein manueller Preis, eine Änderung vieler Zeilen und ein Statuswechsel fragen zuerst nach. Eine Katalogzeile wird nur in einem Maß hinzugefügt, das du geschrieben hast. Netto € und die Summe bleiben berechnet. Die Preise kommen aus dem Katalog. Das Gespräch bleibt nur im Browser; Schließen oder Aktualisieren löscht es, das gespeicherte Angebot bleibt. Entwürfe und abgelaufene Familien bleiben verborgen, bis du sie sehen willst, und werden weiterhin nicht hinzugefügt. Passen mehrere Linien oder Familien, fragt der Assistent welche und wählt nicht selbst.

## Noch nicht gebaut

- Export nach Word und Excel, Versand des Angebots per E-Mail aus der App.
- Ein Angebot endgültig löschen. Archivieren blendet es aus.
