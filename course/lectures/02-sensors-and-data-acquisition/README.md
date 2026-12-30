# EPHE 341 — Sensors and Data Acquisition

A self-contained reveal.js deck. No build step, no network: open `index.html` and it runs.

```
index.html        the 43 slides
theme.css         both themes and every widget's styling
deck-core.js      the drawing and UI helpers (shared with the other lectures)
sensors.js        this lecture's nine interactive figures
deck-tools.js     the toolbar along the bottom
annotate.js       writing on the slides
fit.js            keeps every slide inside its own page, on screen and in print
reveal/           reveal.js 5.2.1, vendored
assets/           our own drawings (d_*.svg) and 3D renders (r_*.jpg); logo_*.png are the software logos
handout.pdf       a printed copy
```

## The interactive figures

Twenty-eight figures on the slides. Everything is drawn to a canvas from
code — there are no plotting libraries and no images of graphs.

| widget | what it does |
| --- | --- |
| `strain` | Bend a cantilever with a force slider and watch ε → ΔR → V follow it, with the arithmetic beside the picture. "Wobble the beam" drives it from a sine and draws a live trace against the Tension / Rest / Compression lines. |
| `sampling` | The analog signal and the sampled one, side by side. Drop the rate below two samples per cycle and "Join the dots" shows you a wave that was never there. |
| `calib` | Calibration in three steps, with the last ten seconds of the output running live under the beam: hang 25, 50 and 75 N and record the voltage, fit y = mx + b, then turn any voltage into newtons. `data-mode="poly"` uses 2, 4 and 6 N and the lecture's y = −0.1x² + 1.2x, with the straight line shown missing the readings. `data-mode="grav"` calibrates an accelerometer against gravity (−1, 0 and +1 g) and reads tilt back. |
| `wearchain` | The signal chain inside a wearable: what is in the case, what is gone (the break-out box) and what is new (processing, radio or memory). |
| `shank` | A sensor on a runner's shank. Pick the range and the sampling rate and see which impact peaks survive. The trace is modelled on easy running, not measured. |
| `volts` | The beam with a live voltage and nothing but question marks in newtons: why a sensor has to be calibrated. |
| `ohms` | The same beam with its gauge enlarged in a circuit, and V = I × R in large numbers underneath. |
| `multisensor` | One DAQ, up to six sensors of different kinds. Every channel's sample count falls as you add sensors, and the skew toggle shows that a "simultaneous" set of samples is nothing of the sort. |
| `adclimits` | All three A/D limits in one figure: the range window with a clipping counter, the quantisation steps from 1 to 12 bits, and the sample rate. An optional gain slider shows what the amplifier is for. |
| `samplehold` | Conversion windows drawn on the signal. Turn the hold off and the converter lands on whatever the voltage happened to be when it finished, with the worst error reported. |
| `hysteresis` | Loading and unloading curves, the gap between them at 50 N, and what that gap costs in newtons if you calibrate with one equation. |
| `drift` | A constant 25 N force and a voltage that slides anyway, put through the lecture's own calibration so the error comes out in newtons. |
| `daqchain` | The signal chain as seven boxes; `data-stage` lights the first N. It builds across the lecture exactly as the original PowerPoint did. |

## Writing on the slides

`A` for the pen, `D` for a blackboard, `Esc` to put them away — the toolbar has the same
controls. Notes are kept in this browser, per site, and are not in the repository. They print
with the slides unless you add `&clean`.

## The handout

Open `index.html?print-pdf` and print. Tick **Background graphics** and give the page a couple
of seconds before printing so the figures settle. `handout.pdf` here is a pre-made copy.

## The numbers in it

Everything quantitative on the slides is the original lecture's:

- calibration: 25 N → 5.0 V, 50 N → 6.5 V, 75 N → 8.0 V, giving m = 0.06 V/N and b = 3.5 V,
  and 6 V → 41.7 N (41.67)
- multiplexing: 100 Hz ÷ 8 channels = 12.5 Hz
- resolution: 10 V ÷ 4 095 steps = 0.002 44 V
- bits: 8 → 256, 12 → 4 096, 16 → 65 536

The strain gauge figure uses a gauge factor of 2.0 on a 120 Ω gauge with 5 V excitation, which
are ordinary values; the beam's stiffness is chosen so that the full slider range covers a
plausible ±3 400 µε.

2026-12-25: the text on slides 4, 11, 14, 16, 19, 23, 27, 28, 35 and 40 is in cards.

2026-12-30: slide 11 has its own figure (`blink`); the wireless slide moved to 38 and 39 (protocols) is new;
the three multiplexer slides (23 to 25) are in a new order. `multisensor` takes `data-view="rate"` or `"skew"`.
