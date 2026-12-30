# PoliConvert

A free unit converter web app: length, mass, temperature, volume, speed,
data storage and time — plus a manual-rate currency converter. It runs
entirely in your browser, works offline, and needs no account.

**Live demo:** https://polinity007.github.io/PoliConvert/ (once GitHub
Pages is enabled for this repository — see below).

## Features

- **Seven categories** — length, mass, temperature, volume, speed, data
  storage and time.
- **Exact conversion factors** — inch = 25.4 mm exactly, mile = 1609.344 m
  exactly, pound = 0.45359237 kg exactly, US gallon = 3.785411784 L
  exactly. Temperature uses the correct affine Celsius/Fahrenheit/Kelvin
  relations (including the −40 crossover) and rejects values below
  absolute zero.
- **Decimal vs binary data units** — KB = 1,000 bytes and KiB = 1,024
  bytes are listed separately, so figures match what your device reports.
- **Manual-rate currency converter** — you enter your own exchange rate;
  PoliConvert never fetches live rates and is clearly labelled
  "manual rate, not live". Swap inverts the rate for you.
- **Swap units** with one tap, carrying the result across.
- **Favourite pairs** — star the conversions you use most; they are saved
  in your browser's local storage.
- **Conversion history** — recent conversions, stored only on your device,
  with a clear-history button.
- **Copy result** button, and sensible significant-figure formatting
  (up to 10 significant figures, thousands grouped, scientific notation
  only at extremes).
- **Keyboard accessible** — labelled controls, visible focus, live result
  announcements, and reduced-motion support.
- **Mobile-first**, flat midnight-blue/gold/paper design with light and
  dark themes, and a PWA manifest so it can be added to a home screen.

## How to run

No build step and no dependencies. Either:

1. Open `index.html` directly in a browser, or
2. Serve the folder locally:

   ```bash
   python3 -m http.server 8000
   # then visit http://localhost:8000
   ```

## Tests

The conversion engine (`convert.js`) is a pure module that runs in both
the browser and Node. Its test suite uses Node's built-in `assert`:

```bash
node tests/convert.test.js
```

The tests cover exact definition factors, temperature crossover and
absolute zero, decimal vs binary data units, round-trips, invalid input,
formatting, and the manual-rate currency maths.

## Project structure

| File | Purpose |
| --- | --- |
| `index.html` | Page structure and accessible labels |
| `styles.css` | Midnight blue + gold + paper theme, light/dark |
| `script.js` | UI wiring: favourites, history, copy, theme |
| `convert.js` | Pure conversion engine (browser + Node) |
| `tests/convert.test.js` | Node assert test suite |
| `manifest.json` / `icon.svg` | PWA metadata and icon |

## GitHub Pages

To publish the live demo: open the repository on GitHub, go to
**Settings → Pages**, and under "Build and deployment" choose
**Deploy from a branch**, branch `main`, folder `/ (root)`. The site then
appears at https://polinity007.github.io/PoliConvert/

## Privacy

Everything is local. Favourites, history and your theme choice live in
your browser's local storage; there are no accounts, no tracking, and no
network calls for exchange rates.

## Licence

MIT — see [LICENSE](LICENSE). Copyright © 2026 Akinbowale Emmanuel Omoniyi.
