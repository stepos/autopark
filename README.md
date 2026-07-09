# 🚗 Autopark

Mobilní webová aplikace pro **správu vozového parku** — vozidla, náklady, servisní intervaly a grafy. Bez serveru, bez účtu, data zůstávají u vás v **souboru `.json`**, který si zvolíte na začátku.

> Inspirováno „Motoparkem" z aplikace FinGo. Optimalizováno pro mobil (PWA — jde přidat na plochu a používat offline).

## ✨ Funkce

- **Databáze = soubor** — na začátku vytvoříte novou nebo otevřete existující `.json`. Na počítači se zapisuje přímo do souboru (File System Access API), na mobilu do zařízení s možností exportu/zálohy. Nedávné databáze se pamatují.
- **Vozidla** — auta, motorky, dodávky, nákladní; značka, model, SPZ, rok, VIN, nájezd, pořizovací cena, barva, poznámky.
- **Náklady** — palivo, servis, pojištění, daň/STK, pneu, pořízení, ostatní. Filtrování dle kategorie, seskupení po měsících, součty.
- **Servisní intervaly** — po čase i po km (platí, co nastane dřív), stav *V pořádku / Blíží se / Po termínu*, odhad termínu podle průměrného nájezdu, „✓ Provedeno" posune interval.
- **Grafy** (vlastní animované SVG) — náklady po měsících, rozdělení podle kategorií (donut), přehled na vozidlo.
- **Fulltext vyhledávání** napříč vozidly, náklady, servisem i poznámkami (bez ohledu na diakritiku).
- **Vzhled a animace** — tmavé prostředí s přechody, plynulé přechody obrazovek, spodní navigace, plovoucí tlačítko, spodní panely.
- **Offline / PWA** — service worker, manifest, ikona pro přidání na plochu.

## 🚀 Spuštění

Stačí otevřít `index.html` v prohlížeči, nebo statický server:

```bash
python3 -m http.server 8000
# → http://localhost:8000
```

Na iPhonu: otevřít v Safari → *Sdílet* → *Přidat na plochu*.

> **Poznámka:** přímý zápis do souboru (File System Access API) funguje v Chrome/Edge na počítači. Na iOS/Safari se data ukládají do zařízení a databázi lze kdykoli exportovat tlačítkem *Databáze → Exportovat*.

## 🗂️ Formát databáze

```json
{
  "name": "Můj autopark",
  "vehicles": [{ "id": "...", "name": "Škoda Superb", "type": "car", "mileage": 142000, "...": "..." }],
  "expenses": [{ "id": "...", "vehicleId": "...", "category": "fuel", "amount": 1650, "date": "2026-07-06" }],
  "services": [{ "id": "...", "vehicleId": "...", "name": "Výměna oleje", "intervalMonths": 12, "intervalKm": 15000 }]
}
```

## 🛠️ Technologie

Čisté HTML + CSS + JavaScript, **žádné závislosti a žádné CDN**. Grafy jsou ručně kreslené SVG. Vše se vejde do tří souborů (`index.html`, `styles.css`, `app.js`).

## 📄 Licence

MIT © Štěpán Kutlák
