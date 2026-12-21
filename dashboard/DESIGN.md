# VISR console: design brief

## Product truth

VISR finds the root cause of a fault on a plant floor, live, on an edge box. It reads the SCADA tags of
the PLCs, notices a reading that left its normal range, works out which machine's change explains the
others (a deterministic causal engine), has a small local language model explain it, proposes one PLC
action, and measures the recovery. The audience is a hackathon jury (Tata InnoVent) watching a live
demo on a projector: normal running first, then a fault fired from a shell.

Mode: **Operate.** A working control-room product first. The world lends type, palette, density and
one signature move. Navigation and controls stay standard.

## Three pages

| Page | Route | Job |
|---|---|---|
| Plant | `/` | The SCADA overview a plant operator watches: the electrical single-line diagram of the rails and machines, the coolant loop, the PLCs, live values, the alarm banner, and embedded trends |
| 3D model | `/model` | The same plant as a 3D hall, so the jury can picture where the machines stand and how the fault spreads |
| Causal engine | `/engine` | The engine's output: every machine that moved, ranked by how well it explains the others, with confidence, evidence and timing, then the AI verdict, the action and the measured recovery |

`/classic` keeps the previous console.

## Visual world: the electrical drawing sheet

Research (ISA-101, Hollifield's *High Performance HMI Handbook*, ABB 800xA high-performance graphics,
Honeywell Experion, Ignition's HP-HMI components) agrees on: a neutral ground, gray for everything
normal, colour reserved for alarms with redundant shape and text, moving analog indicators with the
normal range shaded light blue, embedded trends, and an alarm banner that is always visible.

The world is taken from the document every electrical engineer in an Indian plant reads, not from the
control panel: the **IEC single-line diagram drawing sheet**. It lends:

- **Type:** DIN-lineage lettering, as on drawings and rating plates. Barlow for the interface, Barlow
  Condensed for annotations on the diagram (tags, ratings). Tabular numerals everywhere.
- **Palette:** drawing film and ink. A coloured shell, the title block, in slate.
  - Paper `#EEF1EF`, paper 2 `#E2E7E4`, rule `#B8C2BE`
  - Ink `#17222B`, ink 2 `#47545E`, ink 3 `#6A7680`
  - Shell (title block) `#1F2C36`, shell ink `#E6ECEA`
  - Normal range (HP-HMI light blue) `#CFE2EF`
  - Command blue `#1D5E9A`
  - Alarm red `#C8102E` (square), warning amber `#DE9B00` (triangle). Never used for anything else.
- **Density:** drawing density. Thin 1.5 px ink lines, small condensed annotations, values in boxes.
- **Signature move:** the Plant page is drawn as a real drawing sheet: a border frame with zone
  references (columns 1 to 8, rows A to D) and IEC symbols (breaker, power supply, motor M, heater).
  The header is the drawing's title block, and its fields carry live state (status, sheet, time). The
  alarm text can cite a zone ("press-1, zone B3"), the way an engineer points at a drawing.

## Rules

- Gray is normal. Colour only for an abnormal state, always with its shape and words.
- Normal ranges are shaded light blue on indicators and trends. The console learns them from the
  readings it saw while no incident was open, and says so.
- No glow, gradients, glass, rounded cards, uppercase mono labels, eyebrows or card grids.
- Light theme by default (a bright hall and a projector). A dark theme exists for a dark room.
