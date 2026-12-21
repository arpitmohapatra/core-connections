# Clinic signage – print files

Print-ready vector PDFs, one sign per file, each at its true size (no scaling needed).
Logos are outlined vectors and fonts are embedded.

| File | Item | Size (W × H) | Qty |
|---|---|---|---|
| `1-door-decal-opc.pdf` | Front entrance door decal: OPC logo + "Pessary Fitting & Pelvic Health Physiotherapy" tab | 36″ × 15″ | 1 |
| `2a-aframe-opc-side.pdf` | A-frame, option 1, side A: OPC logo, subtitle, QR code | 15.5″ × 35.5″ | 1 |
| `2b-aframe-cc-side.pdf` | A-frame, option 1, side B: CC logo, 6 services + Group Classes | 15.5″ × 35.5″ | 1 |
| `2c-aframe-combined.pdf` | A-frame, option 2: both clinics stacked (print twice, same on both sides) | 15.5″ × 35.5″ | 2 |
| `3a-waiting-room-welcome-cc.pdf` | Waiting room poster: Core Connections "Welcome / Please have a seat" | 16″ × 11″ | 1 |
| `3b-waiting-room-checkin-opc.pdf` | Waiting room poster: OPC "Check-In Notice" (hangs beside 3a) | 16″ × 11″ | 1 |
| `4a-door-sign-cc.pdf` | Room door sign, Core Connections Physiotherapy (foam backed) | 9″ × 3″ | 1 |
| `4b-door-sign-opc.pdf` | Room door sign, Ottawa Pessary Clinic (foam backed) | 9″ × 3″ | 4 |

A-frame: choose option 1 (2a + 2b, one clinic per side) **or** option 2 (2c on both sides).

## Notes for the printer
- Files are at trim size with no bleed; backgrounds run to the edge. Ask for a
  bleed version if the shop requires one.
- The A-frame is set portrait (15.5″ wide × 35.5″ tall). If the insert is
  actually landscape, the layouts need re-flowing.
- The QR code points to `https://arpitmohapatra.github.io/core-connections/pessary/`
  (the current home of the OPC site). Update `OPC_URL` in `src/build.py` and
  rebuild before printing if the OPC site moves to a permanent domain
  (ottawapessaryclinic.ca is not available).

## Editing and rebuilding
Sources are in `src/` (one HTML page per sign, shared `signs.css`, logos in
`src/assets/`, fonts in `src/fonts/`). To rebuild every PDF:

```sh
pip install segno
python3 print/signage/src/build.py          # all signs
python3 print/signage/src/build.py aframe   # only files whose name contains "aframe"
```

Needs Google Chrome (or Chromium) installed.
