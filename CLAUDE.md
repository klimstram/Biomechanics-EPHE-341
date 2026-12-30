# CLAUDE.md — EPHE 341 course site


> **Layout change, 2026-12-21: the whole course site now lives in `course/`.** The repo root
> holds only the public welcome page (`index.html`), `.nojekyll`, README and this file. Every
> path below that says `index.html` (the hub), `hub/…`, `lectures/…` or `tools/…` is now under
> `course/`. The repo is the UVic site as-is: upload its contents to the site folder on
> web.uvic.ca. Old github.io deep links (…/lectures/…, …/tools/tutor/) no longer resolve; the
> site's root URL lands on the welcome page.

Read this before touching anything in this repo. It is the handoff for any agent
(Claude or otherwise) picking up the work of converting Marc Klimstra's EPHE 341
Biomechanics PowerPoint lectures (UVic) into reveal.js decks.

Last updated 2026-10-28 (after the first review-mode rounds on lectures 1b and 1a).

---

## 1. What this repo is

A static GitHub Pages site with no build step. **It is public**: anyone can read
everything in it, even if the repository itself is private.

```
index.html              the hub (front page)
hub/hub.css             hub styling
hub/lectures.js         the hub's data model: one entry per lecture   <- edited often
lectures/NN-short-name/ one self-contained reveal.js deck per lecture
tools/tutor/            the Biomechanics Tutor (plain JS; the course copy is now
                        the source of record, the Tutor repo keeps only the Shiny app)
tools/work-loop/        the Virtual Muscle Lab as a plain page (Marc is a co-author)
tools/work-loop-simulator/   the same three widgets inside a reveal.js deck; superseded
                        by tools/work-loop/ on 2026-11-07, kept until Marc says to delete
README.md               publishing + how to add a lecture
.nojekyll               publish files untouched
```

Every deck folder holds its own copy of everything it needs:

```
index.html          the deck (slides are <section>s)
<deck>.js           that deck's widgets (e.g. kinetics.js, in1a.js, dy20.js)
<deck>data.js       measured data, when there is any (window.XXX = {...})
deck-core.js        shared widget runtime (Axes, slider, seg, label, ...)
fit.js              zooms each slide body to fit; also runs the print layout
mobile.js           portrait/phone layout + deep links on phones
annotate.js         per-browser pen annotations (localStorage)
deck-tools.js       toolbar
theme.css           styling (copied per deck, NOT shared at runtime)
handout.pdf         printed copy of the deck; regenerate on every slide change
assets/ or figs/    images
reveal/  icons/     byte-identical across decks; cp -R from another deck
app.webmanifest     set name/short_name for each new deck
```

### Lecture status (2026-10-27)

| hub n | folder | state |
|---|---|---|
| 1 | 01a-intro-and-review | **Introduction**: 23 slides, 5 widgets, `?v=20261221a`. Split 2026-12-21: the review sections moved to the R decks below (history: 64 slides; consistency pass 2026-10-27; review rounds 2026-10-28, 2026-11-07; design pass 2026-12-20). Folder name kept so old links work. Its figs/ still holds the plate_*, j_*, abd_*, swing images, now used only by R3. |
| R1 | review-basic-math | split from 1a 2026-12-21: 16 slides, 2 widgets (exponents, solver) |
| R2 | review-trigonometry | split from 1a 2026-12-21: 12 slides, 3 widgets (unitcircle, triangle, trigex) |
| R3 | review-planes-and-axes | split from 1a 2026-12-21: 17 slides, 6 widgets (axes3 ×4, jointaxis, joints) |
| R4 | 01b-linear-kinematics-review | done 2026-10-27. Review round 1 (27 items) 2026-10-28. Review round 2 (5 items) 2026-11-07: **103 slides, 8 widgets**, `?v=20261107a` (Bolt sequence rebuilt: displacement → velocity → the three acceleration problems → `secant` widget) |
| 2 | 02-sensors-and-data-acquisition | done. Review round 1 (10 items) 2026-11-07, `?v=20261107a`: every image was made our own SVG (`assets/d_*.svg`); the 29 lifted photos were deleted. Review rounds 2 and 3 (27 items) 2026-12-24, the wearable slides and rounds 4 and 5 (17 items), `?v=20261225a`: see the five sections at the end. 42 slides, 28 widget instances |
| 3–12, 14–20 | 03-… to 20-… | done; new look only (content and layout unchanged) 2026-12-23 |
| 13 | tools/work-loop | Virtual Muscle Lab, plain-JS page (2026-11-07) |
| 22, 23 | — | 2015 duplicates of projectile motion and signals; not planned |

Numbering trap: from angular kinematics on, **repo lecture N = PowerPoint
lecture N − 1** in the source filenames. Check the closing slide's "Next".

---

## 2. Working rules (Marc's standing instructions)

### Git and the repo
- **Marc commits and pushes himself.** Write files into the repo and stop. Never
  commit, push, branch, or open a PR.
- **Never run `git` in the connected repo**, not even `git status`. Without
  delete permission it leaves an `.git/index.lock` behind and that blocks Marc's
  next commit. Verify with `ls` and `md5sum`. If a lock appears, `mv` it aside;
  don't `rm` it.
- Repo path on Marc's Mac: `~/Documents/GitHub/Biomechanics-EPHE-341` (capital G).
- Before writing over a deck, make sure your copy descends from what is in the
  repo. A stale local copy once deleted two widgets that Marc then committed.
  Deletions in a diff mean stop. Count `<section`, `D.register('…'` and
  `data-widget="…"` on both sides.

### The voice: house rules (override everything older)
- These are **Marc's lectures, delivered by Marc.** Never write "his", "he",
  "his slide" or "his worked example" anywhere: slides, speaker notes, widget
  readouts, canvas labels, code comments, data keys. Write "we", "the slide",
  "the worked example", "source slide N".
- **Decks are not audits.** Nothing on a slide, in a note or in a widget says
  the source is wrong. Marc chose "strip them out entirely" for
  correction-style figures. If the original has an arithmetic slip, the deck
  shows the right answer silently, and you **report the slip to Marc in
  chat** (and record it in the project notes). Some older project notes
  (e.g. `ephe341-deck-gotchas-2.md`, "Drawing the answer") describe drawing
  the wrong value beside the right one. That practice is retired.
- **Don't invent wording.** Keep his text verbatim. A new sentence is allowed
  only where it supports what he is already saying (a caption naming what a
  figure shows).
- **Keep every source slide, one point per slide, in his order.** Don't merge
  slides, and don't skip "preamble" slides. His worked examples run
  problem → given → solve → conclusion, one slide each, and his arithmetic
  stays on the slide, not in the notes.
- Slide grammar: `<h2>` = the lecture section name; `<p class="subhead">` = the
  italic grey step name he uses ("Example Problem", "Solution", …).
- **Figures come after the build-up, not instead of it.** Restore his static
  slides in sequence, *then* put the interactive figure on the next slide.
- Widgets must serve one of his teaching points, not "here is something
  interesting in the data".
- **Ask before replacing one of his pictures** with your own; he has said
  "keep mine" more often than not. Exception: images that cannot ship (below).

### Public site: images and attribution
- **Nothing third-party ships**: publisher plates (McGinnis etc.), press photos,
  product shots, screenshots of other courseware, anything with a burned-in
  watermark or copyright line. Check near-white pixels for watermarks:
  `m = (a.min(axis=2) > 200) & (a.max(axis=2) < 250)`. Replace with a drawing
  that does the same job.
- **Every figure built from a measurement, model or someone else's asset gets a
  one-line credit under it, and every deck ends with a Sources slide.** Both are
  read from one block in the deck's data file (`IN1A.cite` in lecture 1a), so
  they cannot drift.
- SUSU youth motion dataset: University of Victoria, Zenodo
  doi:10.5281/zenodo.20504820 (all versions 10.5281/zenodo.20504819),
  CC BY 4.0. Cite the reserved DOI even though the record is still a draft
  (Marc's decision).

### Physics and anatomy correctness
- Build tangential velocity as ω × r from the radius vector, never from θ plus
  a hand-written trig identity. Assert perpendicularity numerically.
- Mirror his diagram's layout, not just his numbers.
- Rendered character figures (Mixamo rig): check joint directions against
  measured displacements, never by eye. Elbow flexion forward, external
  rotation swings the forearm out, pronation turns the palm down, top views
  have forward = up and the subject's right on screen right.
- Follow his rounding where a widget reproduces a worked example.

---

## 3. Tools and environment gotchas

- The agent usually runs in a cloud container, linked to Marc's Mac through a
  device bridge (`device_bash`, `device_stage_files`, `device_commit_files`).
  **The bridge drops.** Retry once, then work locally, stage the deliverable,
  and write to the repo when the bridge is back. Tell Marc whether it is
  actually in the repo; he will ask.
- `device_commit_files` **dedupes on the staged path**: re-committing from a
  path already used writes the OLD bytes and reports success. Stage every
  revision under a fresh folder (`/mnt/user-data/outputs/d1a`, `d1b`, …).
- Verify every commit: text files and PDFs by md5; images by **decoded pixel
  hash** (`hashlib.md5(Image.open(p).tobytes())`), because the bridge adds a
  C2PA chunk to PNG/JPEG/SVG.
- `reveal/` and `icons/` are byte-identical across decks: `cp -R` them on the
  device rather than committing them.
- The device VM is Linux (`md5sum`, not `md5`; no `sed -i ''`), with its clock
  on UTC.
- Don't fetch the web with curl/python when WebFetch fails. WebSearch is
  proxy-blocked for this org.
- When serving decks locally, never `pkill -f http.server`; start a new server
  on a new port.
- Patching files: python read-modify-write with `assert s.count(old) == 1`.
  Match the literal character (°, —, ϕ), never the `\uXXXX` escape. Never
  re-type a file's content from tool output. Before any `s[a:b]`, assert
  `a < b`. Avoid apostrophes inside single-quoted JS strings.

### Cache-busting
Every deck loads its local JS/CSS with `?v=YYYYMMDD[a-z]`. **Bump it whenever
any of them changes**, including a same-day second edit. A cached script with
a fresh `index.html` renders silently blank widgets.

### The hub
`hub/lectures.js` entry per deck: `slides`, `widgets` (count of `data-widget`
**instances**), `updated`, `handout`, and `live: [['label', 'section-id'], …]`.
Each `live` id must match a `<section id="w-…">` in the deck exactly once (deep
links survive inserting slides). Update the entry in the same change as the
deck, and remove the lecture from the "still PowerPoint" list when its card
goes up. Validate with `node -e "new Function(src)"`.

The front page is styled like the Biomechanics Tutor (2026-12-19): a sticky
navy header bar with the reversed UVic mark and section links, a short hero,
white cards with the Tutor's two-layer shadow and a tinted tile per card (the
lecture number, or a tool's icon), and the Tutor's 40 px buttons. **The colours
are the hub's own tokens, unchanged** (Marc's instruction) — only their roles
are mapped onto the Tutor's (`--card`, `--card-2`, `--head-bg`). The lecture
grid is two across (`minmax(400px,1fr)`), not the Tutor's three or four: a
lecture card carries too much to survive 300 px. The theme toggle keeps its id
and the shared `ephe341-theme` key.

Lecture cards (2026-12-19, second pass): **the whole card opens the deck** —
the title is an `<a class="card-link">` whose `::after` is stretched over the
card; the widget links and the Handout button sit above it (`z-index:1`) and
keep their own destinations. The blurb and the "Open the slides" button are
gone (`lectures.js` still holds the blurbs); a card is the tile, the title,
the slide/figure counts with the date, and Handout. Three across by default.
**"Show widgets"** in the header bar reveals each card's `live` chips — the
deep links to its widget slides — and drops the grid to two across; it is
off by default and remembered per browser in localStorage
`ephe341-hub-widgets`. The Tools cards keep their descriptions and buttons and
are clickable too. The Tutor's header has a **Course page** link back to
`../../index.html`, first in the bar and first in the phone menu.

---

## 3a. Review mode: how Marc gives feedback (every deck)

`review.js` sits in the deck folder and is loaded by `index.html` after `fit.js`.
It does nothing unless the page has `?review` in its address **and** is opened
from Marc's own computer (`file://` or localhost). On the published site it is
inert, so students cannot open it. It also never sends anything anywhere.

**What Marc does:** opens the deck from the repo folder with
`index.html?review`. Then he clicks an element and picks one of: Edit text,
Move / resize, Request change, or "Box + note" for an area of the slide. He
clicks **Send to Claude**, which saves `review-<deck>-<YYYY-MM-DD-HHMM>.json`
to his Downloads. His notes persist in localStorage, keyed
`ephe341-review:<deck folder>`.

**What the agent does when asked to "work through the review":**

1. Find the newest `review-<deck>-*.json`, in `~/Downloads` (request folder
   access) or in `lectures/<deck>/review/`. Copy it into
   `lectures/<deck>/review/`, which is git-ignored, so nothing in it is ever
   published.
2. For each item (`items[]`):
   - `where.slide` is the 1-based slide number, with `where.heading` and
     `where.notes` ("Source slide N…") to find it in the slide builders.
   - `target.path` is a structural path from the `<section>`. It counts
     `.slide-body` children as the section's own, e.g. `div:2/p:0`. The
     element is also identified by `target.text`, `target.label`
     (figure aria-label), `target.widget` and `target.src`.
   - **text:** replace `before` with `after` in the source. Keep Marc's
     wording exactly as typed.
   - **move:** `before`/`after` are boxes in slide units (1280 × 720) and
     `scale` is the resize, always one factor (the shape is kept). For text,
     headings and tables a corner drag is a font-size change instead:
     `font: {factor, fromPx, toPx}`, with `scale` 1. A moved element gets
     `rv-moved` (animation:none), because most decks' `liftIn` entrance
     animation fills forwards and would otherwise pin transform to none. Reproduce the *look* through the layout (column
     split, figure caps, order). Do not use absolute positioning. Then check
     portrait and print.
   - **request / box:** `note` is the request. `box` is the area in slide
     units; screenshot that slide to see it. An `answer` field is Marc's
     reply to an earlier question.
3. Rebuild, verify (§4), bump `?v=`, write the deck to the repo.
4. Write `lectures/<deck>/review/replies.js` (git-ignored) as
   `window.EPHE341_REPLIES = { deck, updated, items: { "<item id>": { status:
   "done"|"question"|"notdone", reply: "…", at: "<ISO time>" } } };`.
   Keep replies from earlier rounds and give each new reply a new `at`.
   Review mode loads that file and shows each reply on its item: done items
   grey out, questions get a "?" pin and an Answer box, and answers come back
   in the next export.
5. Tell Marc in chat what was done, item by item, in brief.

**Round 1 on 1b (2026-10-28) set these patterns; reuse them for other decks:**

- **Math is LaTeX (KaTeX 0.16.11).** Slide math is typeset at build time:
  the builders write `<tex-i>…</tex-i>` (helpers `T`, `TL`, `W` in
  `slides/tex.py`), and `mkindex.py` pipes every one through `texr.js`
  (node + the `katex` npm package) into KaTeX HTML, so the page needs only
  `katex/katex.min.css` and the woff2 fonts. Those ship in the deck folder
  (`katex/`, with KaTeX's MIT `LICENSE`), so it works offline, on file://
  and in print. `katex/katex.min.js` is loaded too, only for widget
  working, which `texLayer(u, ax)` in `parts/_head.js` lays over the canvas
  in container units. Tables of values stay plain text. Use sin/cos/tan,
  not SIN/COS/TAN.
- **Animated figures keep the slide's own SVG.** An `<svg data-anim="name">`
  is handed to `AN[name]` in `parts/_anim.js` when its slide opens and put
  back when it closes. What prints is the drawn figure; pieces that exist
  only while playing are `data-hide`, and a drawn frame replaced by a live
  one is `data-static` next to a `data-live` group. Animators: `pointlight`,
  `along` (route + optional trace, count, end reveal), `grow`
  (spreadsheet rows `data-k`, plot paths `data-grow`, optional rotatable
  3D), `polar`, `imagewalk` (COM from Dempster/Winter segment
  fractions), `box3d` (drag), `mocap`, `comp` (vector components grow from
  the tail or slide to the tip). Click a figure to replay it. The
  SOH-CAH-TOA buttons (`.trigbtns` → `svg[data-fig="tri"] [data-side]`)
  live there too.
- **Figure label sizes are one band.** `fontaudit.py` measures every SVG
  label on the built deck. `slides/tscale.json` maps each figure's
  aria-label (first 40 characters) to a factor that puts its typical label
  near 19.5 px, and `F()` in `svg.py` applies it, also as `data-ts` for text
  drawn live. Changing a figure's size changes its labels, so re-run the
  audit. Body text on a figure slide is `.small` (25.2 px) and must not be
  zoomed down by `fit.js`: fix the overflow, don't accept the zoom. Use
  `F(mh=…)` (an inline max-height) to cap a figure. Note that `tallfig` is
  `!important`.
- **A sequence that reuses a figure gets a fixed band.** On the A, B, C
  slides, `.abc-top` (262 px for the row, `.short` 124 px for single
  vectors) holds the card. The figure height is set from its viewBox
  (`ABC_PX`), so the figure sits in the same place at the same size.
- Character renders for 1b (`figs/leg_swing.png`, `body_sil.png`,
  `segment.png`) come from `osim/figs1b.py`. Joint pixel positions are in
  `slides/figs1b.json`.

**Round 1 on 1a (2026-10-28) added these:**

- **Joint actions are twenty plates, one per action** (McGinnis figures
  6.19 to 6.21): six slides, two per plane, with the plane's text split
  across the pair. `osim/plates2.py` holds one ACTIONS list that renders
  both the plates (`figs/plate_<key>.png`, lo position pale, hi solid) and
  the widget strips (`figs/j_<key>.png`, 13 frames, the anatomical position
  always one of them). It writes the pivot and the limb tip at neutral, lo
  and hi in plate pixels. `slides/figs1d.py` reads them and draws the arcs
  from the anatomical position (open dot), so no arc is placed by hand.
  Pronation is a roll and shoulder rotation is seen end-on, so those two
  have fixed arcs (`SPECIAL`). Each plate is its own SVG in a
  `.platerow` flex row (each plate's share of the width is proportional to
  its own width, so heights match), which lets them wrap two to a row in
  portrait.
- **The joints widget is the plates moving**: the same twenty actions, names
  and views (`IN1A.joints`, with a `chip` name each). A self-test checks
  that every widget action has its plate and vice versa.
- **Editable text, not canvas text**: the slide 18 method steps are an HTML
  `<ol class="msteps">`. The canvas draws only the problem diagram, so
  review mode can edit the steps.
- Slide 5 is a CSS sprite (`figs/os_run_strip.webp`, 41 frames) of the
  OpenSim Hamner model running its own trial (`subject02_running_ik.mot`,
  frames 393 to 433). `_sprite.js` pauses it off-slide. Slide 9's numbers are
  measured off frame 396.
- **Portrait testing trap**: at 430 px wide reveal switches to its scroll
  view, where `Reveal.slide(i)` does not move the page. Screenshot with
  `Reveal.getSlides()[i].scrollIntoView()`. `check.py`'s portrait sweep
  checks only what is in view, so look at the portrait pages yourself.

## 4. Verification before handing anything over

1. Widget self-test (lecture 1a: `stest.py` runs `selftest.js`, currently
   177/177; lecture 1b: 83/83, including the animated figures).
2. Layout at 1280×720, 1600×900, 1920×1080 and portrait 430×932: no slide
   content overflowing its box, console clean, no image aspect drift.
3. Print: `index.html?print-pdf`, export the handout at
   `width 13.93in × height 7.8333333in` (Playwright `page.pdf`). **Render the
   handout pages and look at the widget pages.** Clipped readouts are
   invisible to every automated check.
4. Screenshot each changed slide and compare it against the rendered original
   page. Turn transitions off first.
5. Grep the shipped files for "his", "he ", "printed", "wrong", "error" (audit
   language) before writing to the repo.

---

## 5. Where things are

### Source material (on Marc's Mac)
- Lectures: `~/Desktop/EPHE 341/2026/2020/Lectures/` (also mirrored in OneDrive
  `…/EPHE 341/2026/2020/Lectures/`). Use the **2026** tree; the 2021–2025
  copies are older files with the same names. Rendered PDFs are in the
  `lecture pdf YYYY/` subfolders, and are often the source of record because
  equations were pasted as images.
- Data: `SUSU_youth_motion_dataset_public_release_v2/`, `Data_2_Share/`,
  `opensim-models-master/`, `Subject15/`, `Subject16/` (connected folders).
- Companion apps: `~/Documents/GitHub/biomech tutor/Biomechanics-Tutor/` — the
  Shiny app (grades with zero tolerance, so enter the rounded value it
  expects) and its `Master_questions.csv`. **The plain-JS Tutor that used to
  live in that repo's `web/` is now `tools/tutor/` in THIS repo and that copy
  is the one to edit** (Marc, 2026-11-07). The two are no longer kept in step:
  a CSV change has to be made in `tools/tutor/Master_questions.csv`, followed
  by `python3 update-questions.py` in that folder, and the Shiny app needs its
  own re-export to see it.

### Build sources
The decks in this repo are **built outputs**. For lecture 1b the generators
are `slides/part1–4.py` (one function call per source slide, in order),
`slides/figsA/B/C.py` (SVG figures), `slides/svg.py` (primitives),
`slides/cite.py` (reads `IN1B.cite` from `in1bdata.js`), and
`parts/_head, _geom, _kin, _w1…_w6, _tail.js` concatenated by `build.sh`
into `in1b.js`; `mkindex.py` writes `index.html`. These generators, like
lecture 1a's (and the Mixamo rendering pipeline `osim/`), lived in the
agent's session workspace and are **not in this repo**, so a new agent cannot
rebuild 1a or 1b from source.
For small changes, edit the shipped `index.html` / `<deck>.js` in place with
exact-match replacements; that is how most revisions have been done. For lecture
1a the concatenation order is `_head, _geom, _body, _w1…_w11, _tail` into
`in1a.js`.

### Project notes (claude.ai project "powerpoint to reveal.js")
One conversion note per lecture (`claude/ephe341-<lecture>-conversion.md`,
plus `-revision`/`-audit` notes) and these cross-cutting ones:
`ephe341-house-rules.md` (read first), `ephe341-deck-gotchas.md` and
`-gotchas-2.md` (layout, fit.js, print, tooling traps),
`ephe341-sources-and-attribution.md`, `ephe341-course-site.md`,
`ephe341-portrait-mobile.md`, `ephe341-print-overflow-check.md`,
`ephe341-companion-apps-tutor-and-vml.md`.

---

## 6. Open items

- **Lecture 1b (Linear kinematics review)** was built from Marc's own
  `EPHE341(1b-linear kinematics review).pptx` (2020, 92 slides, md5
  560c3776b3ea0387b96f63f4c61874b0, identical in every year folder) and its
  render `lecture pdf 2020/EPHE341(1b-linear kinematics review).pdf`. **Do not
  use** `Lecture pdf 2022/linear kinematics review.pdf`: its title slide reads
  "EPHE 201 Biomechanics, Drew Commandeur, PhD, © 2020". It is another
  author's adaptation, and Marc chose his own version for the public site.
- Slips in the **original** 1b pptx, shown corrected (silently) in the deck
  and reported to Marc: slides 39–40, tip-to-tail resultant 6.5 km → 6.2 km
  (it is 6.24 km at 7.5°, which the slide's "8°" already matches); slides
  70–73, E-W sum 426.6 km → 426.5 km (375.0 + 296.0 − 244.5), so
  C = 682.2 → 682.1 km (α stays 51.3°); slide 16, image axes labelled Y
  across and X down → x across, y down, as the slide's own caption says.
- 1b content that is in the deck but differs from the source, by necessity:
  every photo and screenshot (football broadcast, phone GPS app, stock
  objects, mocap and GPS figures from elsewhere, Galileo portrait, Bolt press
  photos, timing-gate and IMU figures) is redrawn as inline SVG doing the same
  job. Slide 84 (a Bolt photo with a video cue in the notes) became a title
  card "100 m final, Beijing 2008 · Usain Bolt · 9.69 s" with the note kept.
- Slips in the **original** 1a pptx, reported to Marc and shown corrected
  (silently) in the deck: slide 24 row 7 example; slide 30 roots (½ and 2,
  not ½ and 1); slide 38 c = 0.1705 m, not 0.3227 m.
- Other decks have not had the attribution pass (per-figure credits + Sources
  slide) or the full voice pass. Lecture 1a is the pattern.
- `fit.js` print/scroll-view selector fix is only in lectures 11, 14–20, 1a.
- Review mode (`review.js`, `?v=20261028c`) is in every deck (added to 02–20 on 2026-10-28). One identical
  file per deck folder: change it in one place and copy it to all 20, bumping `?v=` in each
  `index.html`. To add it to a new deck, copy
  `review.js`, add `<script src="review.js?v=…"></script>` after `fit.js`,
  and bump `?v=`. `.gitignore` already covers `lectures/*/review/`.
- `app.webmanifest` in decks 2–12 still says "Impulse and Friction".
- Publisher figures in lectures 14–19 are waiting on Marc's decision.
- Section-title cards in 1a and 1b overflow by 2–7 px at large viewports (cosmetic).
- **Lecture 1a round 2 (2026-11-07)** left two things open with Marc: the McGinnis cover (resolved 2026-12-20, below), and the resolution of the `joints` strips (320×460 a frame, enlarged about 3× on a Retina screen; re-rendering at 2× needs the Mixamo rig, which is not in this repo).
- **Chrome's PDF export moves a block that would cross the bottom of a page onto the next sheet**, where the `.pdf-page` clip hides it, so an overflowing figure vanishes from the handout entirely instead of being cut off. Found on deck 02 slide 2 (2026-11-07); many of the older decks' pre-existing print overflows (deck 02 has 17) may be hiding content the same way. Check the rendered handout pages, not just the overflow numbers.
- **Duplicate attributes break an SVG file silently**: a generator that sets `stroke-linecap` and also passes it in an extra-attributes string makes an invalid file that renders as a broken image. Validate generated SVGs with an XML parser.
- **Canvas widgets must size their backing store by `devicePixelRatio × Reveal.getScale()`**, not by dpr alone: reveal paints the deck through a transform, so a dpr-only canvas is resampled twice and goes soft on a large screen. `joints` was fixed on 2026-11-07; the other decks' widgets still have the old sizing.
- **fit.js over-shrinks a slide whose widget sits inside a text column**: it measures the body at full width, then scales and widens it, and does not iterate. Give such a figure a fixed pixel width (`.figin` in 1a) and `data-nowarm`, or the min-height prewarm reserves sticks at the pre-shrink height. The print path needs its own `.pdf-page` caps.
- Every lecture in the hub's list is now a deck (13 is Work loops since 2026-12-26; the VML stays a tool page)
  and the 2015 duplicates 22 and 23.
- **`tools/work-loop-simulator/` is superseded and waiting to be deleted.**
  `tools/work-loop/` is the same three widgets (`vml.js` is the same file plus
  a responsive figure height) with reveal.js, `fit.js`, `mobile.js`,
  `annotate.js` and `deck-tools.js` taken out — 400 KB against 2.7 MB. The
  hub points at the new one; the old folder is kept only so Marc can compare.
  Its `vml.js` is no longer the source of record.
- **The Tutor's online layer is switched off (2026-12-19).** `index.html` no
  longer loads `sync.js` or `instructor.js`; both files are untouched on disk
  and the two `<script>` tags are commented out beside a note saying how to
  put them back (they also have to go back into `sw.js`'s APP list). The Tutor
  now keeps every answer in the browser only. `tutor.js` was already written
  to degrade when `window.TutorSync` is absent, so the only code change needed
  was the header label; everything else — the menu note, the account page, the
  footer, the backup nudge, the `#/instructor` route — adapts on its own.
  Marc's reason: Supabase sign-in and storage "may be problematic for now".
  When it comes back, the open items from before still stand (the pause, the
  lack of downloadable backups on the free plan, the forced-sign-out data-loss
  hazard at `tutor.js` ~1327, and the "are you online?" message that misreads
  a server-side outage).
- **Which questions students see is `tools/tutor/selection.js`** (2026-12-19).
  It sets `window.TUTOR_SELECTION`; `null` shows everything, which is the
  shipped default. Otherwise `show` maps a section slug to a list of
  `question_number` values: an empty list hides the section, and a section
  that is not listed shows all of its questions, so a section added to the CSV
  later cannot vanish by accident. The picker at `#/picker` (not linked from
  anywhere, and not secret — it only decides what is listed) ticks the
  questions, previews the result in that browser through localStorage
  `tutor-selection-preview`, and saves a replacement `selection.js`.
  **`p.number` never changes**: it is the CSV's `question_number` and the key
  the answer log, the exported history and every analysis use. The picker only
  sets `p.disp`, the 1, 2, 3… students see. `buildModel` keeps the full list on
  `sec.allProblems` and the visible one on `sec.problems`, so the menu counts,
  the question chips, the performance page and the router all filter for free.
- **The Tutor's service worker is network-first for the page, the CSV and
  `selection.js`** (2026-12-19, `tutor-app-20261219c`). It used to be cache
  first for everything except the CSV, so a returning student saw the old page
  for one visit after every deploy, and a replaced `selection.js` would never
  have reached anyone who had opened the Tutor before (until VERSION changed).
  Reproduced and fixed in headless Chromium against a server sending GitHub
  Pages' `max-age=600`: as shipped, a returning student's next visit kept all
  14 sections after a selection hid one; fixed, it showed 13, and kept 13
  offline. Network requests use `cache:'no-cache'` (revalidate) and the
  install precache uses `cache:'reload'`, so the browser's own HTTP cache
  cannot hand back a ten-minute-old copy either. Anyone still on an older
  worker sees one stale visit while the new one installs; after that, every
  deploy and every new selection shows on the next visit. Test trap: reloading
  the SAME tab seconds later is answered by Chromium's in-tab memory cache
  before the worker; test with a fresh tab.
- The tutor's figures in `tools/tutor/www/Images/` were re-encoded losslessly
  on the way in (14.0 MB → 11.0 MB, every one pixel-identical). Re-run that
  pass if a batch of new figures is added.

## Lecture 1a design pass (2026-12-20)

- **The McGinnis cover is a deliberate exception to "nothing third-party ships".** Marc asked for the
  real cover on slide 13. It is the image from his own pptx (`EPHE341(1a-Intro & review).pptx`,
  `ppt/media/image30.png`), cropped to the cover, as `figs/mcginnis-cover.webp` (420×544), with a
  credit line and a Sources row ("Cover image © Human Kinetics, shown to identify the optional
  course text"). It is excluded from the dark-theme inversion. No other publisher image is approved.
- **Phone slides are as tall as the phone.** `mobile.js` sets the portrait slide to 720 × (720 ×
  screen height / width), clamped 1080–1680, so reveal's scroll view no longer leaves a blank band
  above and below every slide. `fit.js`'s portrait budget now subtracts the toolbar's real height.
  Only deck 1a has this so far.
- **Touch targets:** on a phone every button, chip and segment is at least 84 slide px (about 44 px
  on the glass); slider thumbs 50 px with an 84 px hit box. Desktop sliders have a 30 px hit box
  and a 24 px thumb; buttons have a shadow and a pressed state.
- **Canvas widgets on a phone draw into a narrow coordinate box and are stretched** (the Axes trick,
  now also in `jumpStage` and `walkloop`), so their labels are readable. Any canvas whose height
  follows its width must be capped in pixels on a phone, or fit.js's widen-on-shrink feeds back
  into it (jump, walk, joints canvases; `.platerow`; `.axfig .figin`).
- Slides 49–50 (`.cols.axfig`) and 13 (`.cols.bookcols`) give the figure its own column.
  Slide 50 carries `long` for a smaller print size.
- Handout print overflow is down to 11, 33, 37, 39, 41, 53 (all pre-existing, 5–99 px; 39 and 41
  still hide content on paper).

## Review material (2026-12-21)

- The hub has a **Review material** section below Lectures. An entry in `hub/lectures.js` with
  `group: 'review'` goes there (n 'R1'…'R4'); everything else with a `path` is a lecture.
- R1–R3 were cut out of lecture 1 by a script, not rebuilt: each is a copy of the 1a deck folder
  (same `in1a.js`, `in1adata.js`, `theme.css`, `deck-core.js`; unused widgets are simply never
  instantiated) with its own `index.html`, `app.webmanifest`, `handout.pdf` and only the figs it
  uses. **A fix to a shared 1a file has to be copied to all four folders.**
- Each R deck opens on a title slide made from its old section divider (same heading and line) and
  closes on "What to take away" with the bullets from the old six-line takeaway that belong to it;
  R3 has its own Sources slide (SUSU, Mixamo). Lecture 1 keeps the first two takeaways, the full
  Sources slide and "Next", and its homework lists link to the R decks.
- Phone: every fluid Axes canvas now stretches to the column, capped at 680 px (`deck-core.js`),
  and a control row only refuses to wrap when it holds a slider (`.ictl-row:has(> .ictl)`).

## UVic hosting: welcome page and sign-in (2026-12-21)

- Repo root = the UVic site folder. `index.html` (root) is the welcome page: public,
  self-contained (styles and logo inline). `course/` is the site, with `course/.htaccess`
  (NetLink sign-in, `Require valid-user`); `course/htaccess.txt` is a visible copy.
- The welcome page checks the host: on `*.uvic.ca` it shows the NetLink instructions and
  "Sign in with your NetLink ID"; anywhere else (GitHub Pages, file://) it hides them and the
  button reads "Open the course". Both go to `course/index.html`.
- `.gitignore` is now `course/lectures/*/review/`.
- Lecture 1 slide 3 still links to the github.io address; change it if UVic becomes the
  address students use.

## Search on the course page, and the failed-sign-in page (2026-12-21)

- `course/index.html` has a search box (`course/hub/search.js`). It searches every slide of every
  deck in `hub/lectures.js` (lectures and review), every Tutor question that `selection.js` shows,
  and the work loop page, and links to the slide (`#/<section id>` or `#/<index>`) or question
  (`tools/tutor/index.html#/s/<slug>/<n>`). Words must all match; titles weigh most; Tutor hits
  count half, so slides come first. `/` focuses it; arrows and Enter work.
- The index is `course/hub/search-index.js` (~470 KB, loaded on first use), made by
  **`python3 build-search-index.py`** at the repo root, which also updates the `?v=` on the line in
  `course/index.html` that loads it. **Re-run it after changing any slides, `lectures.js`, or the
  Tutor questions/selection.** It is not uploaded to UVic (root-level, like README).
- `signin-help.html` (repo root, public) is shown on a failed or cancelled NetLink sign-in through
  `ErrorDocument 401 /~klimstra/signin-help.html` in `course/.htaccess`. Self-contained; "Try again"
  reloads the address that was asked for. If UVic ever refuses ErrorDocument in .htaccess the
  whole course/ would give a 500 error: delete that line.
- The UVic site address is web.uvic.ca/~klimstra/ (the site folder is the account's web root).

## Lecture 1 slide 6 (2026-12-21, second version)

- Marc found the first figure not nice and its wording clunky. Now: his own definitions from
  source slide 6 (Statics … Lecture 19 / Dynamics … Lecture 20) as two boxes side by side, each with
  its half of the figure under it (`.cols.defs6`, children `display:contents` so the two boxes share
  a row height; one column on a phone).
- Each half is its own SVG from the SUSU-46 jump: flat silhouette (near limbs `--fig-body`, far
  `--fig-far`, defined in lecture 1's theme.css only), weight from the centre of mass and ground
  reaction from the floor side by side, labels on the left, the sum written out on the right:
  "ΣF = 596 − 596 = 0, a = 0" (frame 7) and "ΣF = 1220 − 596 = 624 N up, a = ΣF/m = 10.3 m/s² up"
  (frame 47, m = 60.74 kg).
- Bottom line now: "Moving at a constant velocity is statics too: the forces still sum to zero."
- The original pptx slide used press photos (an Athens 2004 high jumper, a gymnast, balanced
  stones); those stay off the public site.

## Course admin page (2026-12-21)

- `admin/index.html` (moved from admin.html the same day), so the site address + /admin opens it:
  web.uvic.ca/~klimstra/admin, where `admin/.htaccess` (`Require user klimstra`, copy in
  `admin/htaccess.txt`) lets only Marc in. Also works from disk. In Chrome/Edge, press
  "Open course folder", pick the repo; it reads `course/hub/lectures.js`, `course/hub/visibility.js`,
  the Tutor's `Master_questions.csv` and `selection.js`, and Save writes:
  - `course/hub/visibility.js`: `window.EPHE341_VISIBLE = { hidden: [deck paths], tools: {tutor, 'work-loop'} }`
  - `course/tools/tutor/selection.js`: the Tutor's existing format; sections with everything ticked
    are left out so new questions appear by default; `[]` hides a section.
  Without the File System Access API (Safari/Firefox) Save downloads the two files instead.
- `course/index.html` loads visibility.js with a `?t=` timestamp (document.write, always fresh) and
  skips hidden decks, hides tool cards (`data-tool`), and hides the Review / Tools headings and nav
  links when nothing in them is shown.
- `hub/search.js` also loads `tools/tutor/selection.js` and drops hidden decks, tools and questions at
  search time, numbering Tutor questions as students see them. The index now holds every question,
  so changes in admin.html need no rebuild of the search index.
- Hidden is not locked: a direct link still opens a hidden deck.
- **Saving straight to the live site (same day):** `admin/save.php`, behind admin/.htaccess. GET =
  ping (`{ok, user, php, writable}`); POST JSON `{hidden, tools, show}` with header
  `X-EPHE341-Admin: 1` (Origin checked) → validates every value (lecture paths, section slugs,
  question numbers by regex) and writes visibility.js and selection.js itself (atomic rename),
  returning the texts. It re-checks REMOTE_USER against `$ADMINS` (klimstra), so it stays shut if
  the .htaccess is missing. On web.uvic.ca the admin page detects it and works on the live site;
  "Save to my folder too" writes the returned texts into the repo for GitHub. On GitHub Pages the PHP
  is not run, so the page falls back to folder mode. Untested on UVic itself: if the server may not
  write into course/hub or course/tools/tutor, the page says so and falls back.

## Lecture skin (2026-12-22)

The lectures' look, matched to the course page and the Tutor. On
`01a-intro-and-review` and the four review decks (basic math, trigonometry,
planes and axes, 01b linear kinematics) and, since 2026-12-23, on every lecture
from 02 to 20 (see "Lectures 2 to 20 in the new look" at the end).

In all 23 decks `skin.css`, `skin.js`, `fit.js`, `deck-tools.js`,
`deck-core.js` and `mobile.js` are byte-identical: change one, copy it to all.
Their other scripts differ (`in1a.js` has two versions, 01b has `in1b.js`).
The review decks' `theme.css` caps figures in px, not vh: with vh a taller
window made figures larger and shrank the words beside them.

- `skin.css` + `skin.js` are written to be identical in every deck. `skin.css`
  loads right after `theme.css`; `skin.js` loads after `deck-tools.js` and
  before `fit.js`. Taking those two lines out of `index.html` brings the old
  look back (the lecture-1 figure edits below stay).
- Navy header band; the `h2` becomes the small line above and `.subhead` the
  large title. Title and section slides are full navy with a gold rule. Boxes,
  figures and tables are white cards. Handouts stay white with dark headings.
- The band is kept low (68 px at 1280x720, 76 at 1440x900). `skin.js` moves the
  slides up in windows taller than 16:9 (`--lift-up`), and measures the heading
  from layout because its on-screen box moves during the entrance animation.
- Bottom right is back button, slide number, forward button, in that order,
  so an arrow can no longer sit on the number.
- `fit.js` (each deck's own version needs the same three changes): the subhead
  stays with the heading; the zoom is searched for (bisection) instead of
  stepped; the 16:9 limit is 676 on screen and on paper.
- `deck-tools.js`: with the skin on, the Slides list shows the subhead first.
- Lecture 1 only: runner labels on slide 5 respaced; larger labels in the jump
  figures (`in1a.js`).

## Back button (2026-12-22)

`course/hub/back.js` is one shared file, loaded by a script line just before
`</body>` in every deck, every tool and the course page. Any new page needs
that line too. Following a link inside the site shows "Back to <title>, slide N" on the
page it opens (in a deck it is one more toolbar button, on other pages a plain one), and returns to that exact slide. Links inside the site open in
the same tab; links to other sites open in a new one. The trail is in
sessionStorage and is cleared by the course page. When `back.js` changes, bump
its `?v=` everywhere (sed over the pages). The Tutor and the work loop have
service workers: bump `VERSION` in their `sw.js` when their index.html changes.

## Lecture 1, round of 2026-12-22 (21 slides, `?v=20261222c`)

- Slides 7 and 8 play when shown and loop until Pause, a phase button or the
  frame slider is used (`jumpControls` in `in1a.js`). Only real presses count
  as stopping (`isTrusted`), because fit.js presses every control once.
- Slide 9: three looping animated WebPs, `figs/app-{work,clinical,sport}.webp`,
  with `-still` frames for print and reduced motion. OpenSim Hamner model; the
  run and the walk are trials shipped with opensim-models, the walk's arm swing
  was added, and the lift is posed by hand. The credit line says so.
- Slide 10: the four pictures from the source PowerPoint, at Marc's request
  (`figs/tech-*.webp`). They are third-party pictures and this repo's GitHub
  Pages copy is public.
- The "How this course works" divider and "What to take away" are removed.
- Slides 14 and 15 show the Tutor (`figs/tutor-*.webp`, screenshots of
  `course/tools/tutor`) and link to it. Retake them if the Tutor's look changes.
- The theme inverts images in dark mode; new photos need the exception at the
  end of this deck's `theme.css`.

## 01b linear kinematics: runs of slides folded into builds (`?v=20261223c`)

Marc asked for the step-by-step runs to be put together. 98 slides became 68:
each run is one slide that builds with clicks (`.fragment`, with
`data-fragment-index` shared by the text and the part of the figure it goes
with). Do not split them again.

- `.gx`/`.gy` grow an arrow from its tail, `.tip` slides it by `--dx` to close
  the triangle, `.fade-out` takes the ruler away. All in the deck's `theme.css`.
- A portrait phone drops the `fragment` classes before `Reveal.initialize`, so
  every slide is complete there. The handout prints the last state.
- Working is one KaTeX `aligned` block in `.mx`, lined up on the equals signs:
  formula, numbers with units, answer in bold with its direction. Symbols are
  x_f, x_i, Delta x, R for a resultant and tan^-1. The widgets use the same ones.

## Review decks: teaching pass (2026-12-23, `?v=20261223b`)

Marc approved these changes to content; do not revert them to the source.

- **Practice questions**: `.trygrid > .tryq` with a hidden `.trya` and a
  `.tryshow` button; `skin.js` runs it, `skin.css` styles it, the handout prints
  the answers. On slides say "Practice questions" or "Your turn", not "Try it":
  Marc reads "try it" as moving something on the page.
- **01b linear kinematics, 68 slides** (was 98; see the next section): Bolt's velocities at 50 and 100 m are the
  10 m splits (11.76, 11.11 m/s), so 1.15, 2.14 and -0.16 m/s2. Three-dimensional
  figures have z up (slides 14, 17); two-dimensional ones have y up. In the
  A, B, C problem only A is worked in full; B and C are for the students, and C is
  given as 30 degrees west of north so that its N-S part takes the cosine.
- **Basic math, 19**: rearranging a course equation, and units.
- **Trigonometry, 15**: splitting a force (`parts.js`), and an angle from sides.
- **Planes and axes, 18**: `moves.js` runs the joint-action pictures from the
  widget's own strips; `data-box` on each picture is where a frame sits, found by
  matching outlines. Re-render a plate and its strip together or it will not line up.

## Lectures 2 to 20 in the new look: style only (2026-12-23, `?v=20261223b`)

Marc asked for **the look only** on 02 to 20: "keep the original slide content
and layouts for now. just the style change is good". A version that folded step
slides together, retitled them and typeset the answers in KaTeX was made and
taken back the same day. Do not merge, retitle, reword or re-lay out slides in
02 to 20 unless he asks. 01b and the review decks keep their merges: he asked
for those.

- Every `<section>` in 02 to 20 is as it was before 2026-12-23. What the look
  adds is two lines in `index.html` (`skin.css`, `skin.js`), the shared scripts,
  and a few lines at the end of `theme.css`.
- Those lines: the small text above a section title in the light navy tone; a
  print rule that keeps tall pictures on the page (without it the browser drops
  them from the handout); lecture 8, the three vertical-motion figures made to
  fit (slider was cut off); lecture 20, a wide table scrolls on a phone.
- `skin.js` fits a slide again once a typeface has loaded or a figure has taken
  its full height. It also has `data-fig` (a click that moves a figure), unused.
- `katex/` in 02 to 20 is left over from the version taken back; nothing there
  uses it. Only 01b does.
- Known and left alone, for Marc to decide: lecture 2 calibration gives 41.6 N
  where the arithmetic gives 41.7; lecture 3, the text says 60 frames per second
  and the data is 30; lecture 7 hiker, (0.83)(642.9 N) is written -533.6 N;
  lecture 20 forward problems 3 and 4, sign of the answer; and "his slide N"
  wording in figures and notes from lecture 11 on.

## Lecture 2, review round 2 (2026-12-24, `?v=20261224a`)

- **`daqchain`** is now DOM and SVG, not canvas: a tile with an icon per stage;
  `data-stage` lights the first N (the Nth is orange with its line of text),
  `data-down="1"` runs it down the page. Phones always get the vertical one.
- **`mux`** rewritten: starts on channel 0 every time the slide opens, about 1.8 s
  per channel (slow motion x180), and records numbered samples in a row.
- **Larger graphs** in `sampling`, `strain`, `calib`, `mux`: the reading and the
  controls share one row under the graph. `strain` has `data-brief="1"` to leave
  out the repeated numbers. In `calib` with `data-use="1"` the working sits in two
  columns with its full height kept, so nothing moves when readings are taken.
- **`adclimits` with `data-amp="1"`** draws the signal before and after the
  amplifier beside the graph; it replaced `d_amp_range.svg` on slide 37.
- **`assets/r_*.jpg`** (lab, break-out box, laptop, disk) are 3D renders made for
  this deck in Blender. No brand names. The labels on `r_disk.jpg` are part of the
  picture; bits left to right are 1, 1, 0, 1 and the first one written is farthest
  from the head.
- **`assets/logo_*.png`**: the five software logos are the ones in Marc's own
  PowerPoint, put back on slide 40 at his request (they had been replaced by
  generic cards in round 1).
- `.box.points`: several points in one card with a rule between them.
- Nothing uses these any more, left in place: `d_lab`, `d_breakout`, `d_disk`,
  `d_laptop`, `d_amp_range`, `d_wave_ok`, `d_wave_clip`, `d_sw_blocks` (.svg).

## Lecture 2, review round 3 (2026-12-24, `?v=20261224b`)

- **39 slides, was 41.** Marc asked for fewer, clearer calibration slides: the four
  linear ones (old 14 to 17) are now 14 (the widget) and 15 (the worked example,
  answers on a click). Everything after old 17 moved down by two.
- **`calib`** rewritten: three step cards (record, fit, use) beside a beam with a
  weight and a voltmeter, and the graph. (The live trace came back in round 4.) "Take a
  reading" always records; the voltage slider is disabled until there is a fit.
  `data-mode="poly"` runs on the slide's own equation with 2, 4 and 6 N.
- **`ohms`** rewritten: the beam of `strain` (40 microstrain per newton), its gauge
  enlarged in the circuit, V = I x R as three large tiles.
- **`adclimits` with `data-amp`**: the pane on the left is signal in, A/D levels,
  stored signal in square steps.
- `calib` and `ohms` have `data-nowarm`: they keep a fixed height themselves.
- 6 V is 41.7 N on slide 15 (was 41.6; 2.5 / 0.06 = 41.67).
- **`assets/r_*.jpg`**: twelve more Blender renders (slides 3, 4, 8, 19). The labels
  on `r_gauge3`, `r_fplate`, `r_imu` and `r_beam4` are part of the pictures.
- Slides 5 and 6 still use the drawings `d_beam4.svg` and `d_gauge.svg`.
- No longer used: `d_forceplate_axes`, `d_emg`, `d_camera`, `d_loadcell`,
  `d_potentiometer`, `d_forceplatform`, `d_mocapcam`, `d_imu`, `d_gauge3`,
  `d_powersupply`, `d_opamp` (.svg), with the eight from round 2.

## Lecture 2, the wearable slides (2026-12-24, `?v=20261224c`)

Marc asked whether a wearable belongs in this lecture and said yes to a shank IMU
in running "and your other ideas". Slides 38 to 40 are new; Software and
References are now 41 and 42. The chain on slide 2 stays the wired one.

- **38, `wearchain`**: the chain in one case, break-out box crossed out, two new
  boxes (processing; radio or memory).
- **39, `shank`**: range +-2 to +-16 g, 25 to 800 samples a second, 16 bits. The
  trace is **modelled** (peaks of 7.8 to 8.9 g, about 20 ms wide) and the figure
  says so. A peak is green when it is within 5% and not clipped.
- **40, `calib` with `data-mode="grav"`**: known values -1, 0, +1 g; the raw number
  is 2070x + 40 (ideal at +-16 g, 16-bit: 2048 per g and 0). Held still, x also
  gives the tilt.
- Slide 20: a wireless sensor does "everything up to the A/D" on board (it said
  "the first few boxes"), and the settings were "often" decided by somebody else.
- `assets/r_shank.jpg` is a render like the others.

## Lecture 2, review round 4 (2026-12-24, `?v=20261224d`)

- **Slide 6**: the four points of Marc's original slide, word for word, in one
  card; the drawing (inline SVG) has current in and out, the power supply and the
  voltage across the terminals, to match them. The dots move by CSS.
- **`calib`** has the live record he asked for: the last ten seconds of the output
  under the beam (or the wearable), running all the time the slide is open, a dot
  for each reading taken. "Take all three" plays the three weights in turn. In
  print the record stands still with three readings on it.

## Lecture 2, review round 5 (2026-12-25, `?v=20261225a`)

- **Text goes in one card on the left, the figure on the right.** Marc asked for the
  slide 6 look on 5, 8, 10, 12, 13, 18, 20, 22, 26, 33, 34, 36 and 41:
  `.cols.tc > .box.points + figure`, one `p` per point, a rule between points,
  the card as tall as the figure. `p.aside` is the small remark, `p.def` a
  definition, `.pt` a table in the card. Ratios: `half`, `wide`, `disk`, `step`.
  No wording was changed. Use this for text beside a figure from now on.
- Slide 17 has it across the top: `.box.topcard`.
- **`volts`** (slide 13, was `strain` with `data-brief`): live voltage with numbers,
  newtons all question marks. Same sensor as slide 14 (0.06F + 3.5), which is not
  given away. Slide 9 keeps the full `strain` figure.

## Text cards in lectures 2 and 3, and corrections (2026-12-25, `?v=20261225b`)

Marc: "yes to the text in cards", "yes to trying lecture 3 first ... good on mobile
as well so the cards might not be left/right but up/down on small screen".

- **Lecture 2**: the last ten slides with loose text (4, 11, 14, 16, 19, 23, 27, 28,
  35, 40) now have it in cards.
- **Lecture 3**: every slide with text beside or above a figure uses the cards. Wording
  and order unchanged; the clicks (fragments) are kept. Numbered lists are
  `p.num`, sub-points `p.sub`, a widget inside the card is `.pt`, a text-only slide
  is `.box.points.full`. Ratios added: `w23`; `roomy`, `roomy1` for larger text.
- **On a phone** (`html[data-portrait]`) the cards stack, text first, at the size of
  the slide's text. Full slides are scaled down to fit, so they start larger.
- A widget beside a text card must not keep the stretched height as its min-height
  (`.tc > .iplot{min-height:0 !important}`), or the whole slide shrinks.
- Lectures 4 to 20 do not have the cards yet: wait for Marc to look at lecture 3.

Corrections:

- **`spin()`** in torque.js, gait.js, cofg.js, ak18.js, st19.js and dy20.js drew the
  arc the wrong way round, so "counter-clockwise" turned clockwise (lecture 15 slide 7).
  Fixed in all six: `ccw` true is counter-clockwise, over the top. In the jump
  (lecture 20 slide 51) the moments are extensor-positive, so ankle and hip are drawn
  with the opposite sign to the knee.
- Lecture 3: the transfer reads (n)(c)t^(n-1), not (n)(ct)^(n-1); the rectangles on
  slides 32 to 34 are the lower sum (`data-rule="lower"`); the video is 30 fps.
- Lecture 7, slides 48 and 49: (0.83)(642.9 N) = +533.6 N; sizes are compared.
- Lecture 18, slides 4 and 6, and lecture 20, slide 14: labels no longer overlap.
- Lecture 20, problems 3 and 4: -10.0 N.m and -66.67 rad/s2; -22.0 N.m and
  -146.67 rad/s2, with a clockwise arrow.
- "his slide", "his numbers" and old PowerPoint slide numbers are gone from the
  figures, slides and notes of lectures 6, 10, 11 and 14 to 20. Never write about
  Marc in the third person on a slide, a figure or in a note.

## Phones scroll, they do not shrink; lecture 3 review round 1 (2026-12-25, `?v=20261225c`)

Marc: "sometimes on the mobile screen the slide page needs to scroll because it
doesn't all fit ... the buttons and sliders and text need to be larger". Rule for
every lecture: on a phone a slide that does not fit scrolls under its heading and
is never scaled down; text about 13 px or more on the glass, controls about 44 px.

- Built so far in **lectures 2 and 3 only**. Their `fit.js` (`fitPhone`) and
  `mobile.js` (canvas label floor) therefore differ from the other decks on purpose,
  with a "PHONES HELD UPRIGHT" block in `theme.css` and `MOBILE_W = 400`.
- A figure that draws panels side by side in fixed pixels must stack them when
  `DECK_PORTRAIT` is set.
- **Lecture 3, slide 3 (`sprint`)**: the point is that the split times are measured
  and speed and acceleration are calculated. Taller graphs with those two tags and
  the splits in a table; opens on Bolt. The lanes, the interval row and the km/h
  line are gone.
- **Slide 6 (`triple-slope`)**: same layout, `.iwrap.i3`: graphs left, numbers and
  controls right. **Slide 52** is headed "Calculus experiment".

## Labels never run off a figure; nothing slides behind anything (2026-12-25, `?v=20261225d`)

Marc: "sometimes the cards on the page scroll behind the other cards which isn't good
and sometimes the text goes off the side of the page".

- The pinned graph on phones is gone. **No sticky or pinned parts inside a slide.**
- `mobile.js` (now the same file in all 23 decks again) wraps canvas `fillText`: a label
  that would be cut at the edge of its figure is moved in, and made smaller only if it is
  wider than the figure. Labels far off the graph are left alone. It also sets
  `text-size-adjust:100%`, so a phone browser cannot enlarge the slide text.
- The 10.5 px label floor only applies where `theme.css` sets `--phone-scroll:1`
  (lectures 2 and 3).
- Lecture 4 slide 8: "35 degrees plantarflexed" stays in its card. Lecture 20 slide 47: all
  seven columns of the table fit on a phone. Lecture 3 slide 10: B stays on the curve.
- Still open: in a few figures an arrow (not its label) leaves the graph at the end of its
  slider: 08 slides 6 and 17, 10 slide 28, 19 slide 6.

## Lecture 3, review round 2 (2026-12-25, `?v=20261225e`)

- **Slide 2 (`video`)**: the race plays in the card from 313 s (the gun is at about
  314.3 s). The owner allows embedding; YouTube's "error 153" only means the page has
  no web address, so a deck opened as a file links to the same moment on YouTube.
- Marc wants **fewer controls**: slides 4 and 5 keep the slider only, 7 the six buttons
  only (opens on one section, `data-reset`), 9 has a fixed 1.5 s window, 6 lost the
  "Each graph is the slope" card.
- **Slide 12 (`grapher`)**: the function, its derivative under it, both equations, and one
  slider that puts a time into both. The graphing calculator (typing, coefficient
  sliders) is gone, so the hub tag now reads "a function and its derivative".

### Lecture 3, later the same day (`?v=20261225f`)

- **Marc reviews the decks as files on his computer**, where YouTube will not play inside
  the page. `player.html` in the lecture 3 folder is a small page holding only the player;
  a deck opened as a file checks that it is on GitHub Pages and shows it in the card.
  Without internet, or before it is pushed, the card links to YouTube. Keep the file, and
  change the address in `W.video` if the GitHub site moves.
- **Order**: "Displacement, velocity and acceleration" moved to after "Tangents" (now
  slide 9); "Average and instantaneous" is 6, "Calculus and kinematics" 7, "Tangents" 8.
  Slide numbers in earlier notes are from before the move.

### Lecture 3, review round 3 (2026-12-25, `?v=20261225g`)

- **`line-explorer`** (13, 15, 16) keeps one vertical scale; it only changes with the exponent.
- **`termsplit`** (14): one graph per term, and a graph under them where two arrows put the
  heights end to end at the time on the slider. Two-term equations only; no typing box.
- **`transfer`** (19, 45): one row per step (`transferSteps`). The one-line version stays on
  the slides that use it as a reminder (20 to 22, 46, 47, 50, 51).
- **`video-track`** (27, `w-track`): physical markers or pose estimation on a golfer drawn
  from `data/golf.js`; the real swing (`w-golf`) follows as slide 28. The photos
  `assets/s29_4.png` and `s29_5.png` are no longer used.
- **`.dic2`** (22, 51): the integration and differentiation cards, in place of the table.
- Slide 32 has the slider only.

### Lecture 3, the experiment section rebuilt (2026-12-25, `?v=20261225h`, 60 slides)

- Marc approved made-up data for slides 53 to 58: one squat with a known true movement
  (`squatData()`, seeded, so the numbers never change), drawn grey behind every calculated curve.
  Widgets: `squat-setup`, `squat-diff`, `squat-int`, `squat-start`, `squat-both`; 58 is a list.
  The scales are fixed on purpose. 53 says that the data are made up; keep that line.
- The phone trial stays as the real example: 59 (`vkin`) and 60 (`imu`, `w-imu`). The six other
  phone slides are gone, with the software screenshots; their pictures (`s55_*`, `s56_*`,
  `s58_5`) and the `drift` widget are still in the folder, unused.
- Slide 60 used to say that the phone ended "back where it started, as it should be". The video
  shows that it stopped 0.46 m lower, so the widget now compares with that.

## Lecture 4 in text cards, simpler widgets, phone layout (2026-12-25, `?v=20261225h`)

Same treatment as lectures 2 and 3; still 54 slides, same order. `fit.js` is the lecture 2/3 one,
`MOBILE_W` is 400, and `theme.css` ends with the card, phone and lecture 4 blocks.

- **Pictures** sit on white tiles: `.figs` with a layout class (`one`, `two`, `rows2`, `four`…).
  Pros and cons are `.pcs`, working is `.wk4`.
- **`vecsum`** (9 to 13) draws the whole quadriceps problem: `data-step` `2` the knee, `iso`
  each force alone, `3` one muscle at a time, `4` components end to end, `5` the resultant.
  The scanned drawings `quad-knee.jpg` and `quad-isolate.jpg` are not used any more.
- **`incline`** (18 to 26): the surface turns about the object, one angle slider at most.
  `data-comp` 0 none, 1 parallel, 2 perpendicular, 3 both. A person stands upright on the slope.
- **`moDraw`** draws a body, not a stick figure (28, 30, 54).
- **Corrected**: the horizontal forces add to -188.0 N, not -188.8 (12, 13), so R = 1130.74 N.
- **Two GIFs had scrambled colours** (`cop-anim.gif`, `treadmill-anim.gif`: the colour table was
  read four bytes at a time as three). Clean copies from the PowerPoint: `cop-path-anim.gif`,
  `forceplate-anim.gif`. All other GIFs in the course were checked and are fine.
- `cop-insole-plots-2.jpg` is the picture without the cut-off words at its left edge.

### Lecture 4, review round 1 (2026-12-25, `?v=20261225i`)

- **18, 19**: W and N act on **one line through the centre of mass**. Marc: otherwise the person
  would rotate. Keep forces on a body in equilibrium collinear or concurrent in every figure.
- **7** `lengths`: one muscle at three lengths, a stimulus, the force at the gauge; loops.
- **8** `buckle` (was `tendon`): only how a buckle transducer works, with the strain gauge from
  lecture 2. The voltages are an example.
- **27** `forces3d`: the measured body with a force split into Fx, Fy, Fz. The sideways part is
  drawn larger than it is in walking, so it carries no numbers.
- **31**: renders (`r_loadcell`, `r_fplatform` from lecture 2; `r_disc`, `r_grip` new).
- **33**: `video/walk-plates.mp4`, `video/walk-treadmill.mp4`, 3D, from the measured stride and
  the measured force. Only the right foot was measured; the left one is its mirror image half a
  stride later.
- **40** `coppath`: path A to H, load, step and GRF vector in one figure; plays by itself. Path and
  load follow the original drawing; the body and the force are the measured step.
- **41**: the heading no longer says "measured"; its foot and curve are modelled.

### Lecture 4, names and joins (2026-12-25, `?v=20261225j`, 52 slides)

Marc's yes: the slides called only "Force" have their own names (14, 20 to 24); the axis system
and the compression and shear components are one slide (20); the last slide of published traces
and pressure films (`lieberman-transients.jpg`, `pressure-films.jpg`) is out.

### Lecture 5, first pass (2026-12-25, `?v=20261225k`, 28 slides)

Text cards, larger figures, few controls, and the phone layout (`fit.js`, `MOBILE_W = 400`), as in
lectures 2, 3 and 4. Slide order, titles and wording are unchanged. `signals.js` is largely new.

- Figures that **play by themselves** use `plays(node, step, rest)`; `selfslide` is a slider that
  moves until somebody takes hold of it. On paper they show `step(rest)`.
- The animated GIFs of the PowerPoint had become still pictures in the first conversion. They move
  again as our own figures: `clean` (7), `method` (8), `rebuild` (19), `ft3d` (18), `types` (20).
- `ND` is one noisy recording shared by 3, 7, 8 and 11. S/N is measured against its known true signal.
- `nyquist`: the wave through the samples has the frequency |10 - m fs|. At 5 and 10 Hz it is flat.
- `smooth` runs at 1010 Hz, so 51 points are 50 ms (it said 170 ms before).
- `decomp` (14): amplitudes read from the bar chart of the original slide.
- `marker` (23), `deriv` (24): measured heel; the error of up to 1 mm is added. In `deriv` the
  average error of the acceleration is smallest with a cut-off of about 20 Hz.
- `wavelet` (26): one level for both events; the hull signal is modelled on the paper.
- "Nyquist Frequency" means two things in this lecture: 2 x the highest frequency (4 to 6, as on the
  original slides) and half the sampling rate (the cut-offs on 7 and 8). Marc has been asked.

### Lecture 6, first pass (2026-12-25, `?v=20261225l`, 55 slides)

Text cards, larger figures, few controls, phone layout. Slide order and titles unchanged.
`kinetics.js` is largely new; `solve()` and all worked numbers are the same.

- `coll` draws every straight-line collision (10, 15, 19 to 29, 32): the bodies, and under them the
  momentum of A and B put end to end, before and after, ending at the same total. `data-reveal="0"`
  keeps "?" after the collision; `data-ctl` (e, vb, cases) gives one slider where a slide needs it.
- `equilibrium` (5): W and the ground force on one line through the centre of mass.
- `dyneq` (6): back at 60 N the cyclist keeps the new velocity.
- `frame` (38 to 44): one collision through seven slides, with the speeds and headings of the
  simulator picture in the PowerPoint (160 at 8 degrees, 100 at 180). `data-mode` picks the slide.
- `collide2d` (34 to 37): the numbers as the board rounds them (3.3, 3.45, 16.85). Slide 34 now
  shows the given 2 m/s at 30 degrees, which was missing.
- `reaction` (54): the measured jump of lectures 7 and 9 (SUSU-46), jumper and ground drawn apart.
- Back from the PowerPoint: the two closing sentences on 25, CFLRM = CARM + IARM + LLRM on 48, the
  transfer graph on 50 (`transfer`, redrawn), the arrows on the photo on 55, sources on 46, 48 to 50.
- Asked: "elastic" in the bowling (e = 0.4) and 2D problems; the standing long jump slides
  (Ashby & Heegaard) that never made it into the deck.

### Lectures 5 and 6, round 2 (2026-12-25, `?v=20261225m`): 27 and 57 slides

- 5: slides that were only called "Signals" or "Digital filtering" have their own names. Twice the
  highest frequency is now the Nyquist **rate** (4 to 6); the Nyquist **frequency** is half the
  sampling rate (the cut-offs on 7 and 8). The slide with two EMG pictures (old 10) is out.
- 6: own names for 3, 17, 33, 38, 44. "Elastic" is out of the bowling and two-dimensional problems,
  and 15 says the full transfer of momentum is for objects of equal mass. New 51 and 52: arm motion
  in the standing long jump (Ashby & Heegaard 2002), from the PowerPoint. Old 51 to 55 are 53 to 57.

### Lecture 7, first pass (2026-12-25, `?v=20261225n`, 53 slides)

Text cards, larger figures, few controls, phone layout. Slide order and titles unchanged.
`impulse.js` is largely new; the measured jump data (J46, S46) are the same.

- `jump` (14 to 19, 21, 23): the force trace is now the one drawn on the original slides, read off
  the PowerPoint shape (`JP`). Its own areas are -85.6, 207.6 and -14.4 N s; each phase is scaled by
  less than 3 % so that they are the values in the table (-86.6, 204.1, -15.0). The old trace was made up.
- `cmj` (10 to 13, 20): the measured jump with the letters a to h of Linthorne; it replaces the scans.
- `activity` (28, 29): the record of Headon & Curwen, read off the picture on slide 27 (`ACT`), the
  right way up. The button on 29 shows the names and a body that does the movements.
- `area` (3, 4), `sled` (8), `flight` (22), `rough` (30), `crate` (32 to 34, 36, 37, 39),
  `incline` (35, 40 to 43), `boot` (44 to 49), `slope` (50). `data-q` picks the step for the slide.
- All forces on the block and the boot start at one point. Push and friction on the crate are on one line.
- Slides 35, 40 and 42 had the 25 degree skier drawing beside a 20 degree problem; it is back on 2.
- The example trace ends at take-off (Marc, 25 Dec). In the PowerPoint it goes on to a landing 0.43 s
  later, which would be a jump of about 23 cm; the net impulse of 102.5 N s gives 12 cm.
- `?v=20261225o`: own names for the slides called only "Linear Kinetics", "Friction" or "Static
  Friction" (3, 4, 30 to 35). The example slides keep the topic above their own title.

### Lecture 8, first pass (2026-12-25, `?v=20261225p`, 60 slides)

Text cards, larger figures, few controls, phone layout. Titles and order unchanged. `projectile.js` is new.

- One slide more: "Why are horizontal projectile kinematics important?" (17) is its own slide again, as
  in the PowerPoint. Old 17 to 59 are 18 to 60.
- Colours as in the original drawings: vertical red, horizontal green, resultant blue; gravity violet.
- `throw` (3, 4, 5, 12, 15, 18), `toss` (7 to 11, 13, 14), `parts` (6), `horiz` (16), `angle` (20),
  `trap` (22), `hammer` (29 to 31), `hj` (33 to 36), `tri` (39, 47), `prob` (17, 38, 40 to 44, 46, 48 to
  51), `leap` (52 to 54, 57 to 59), `quad` (55, 56). `data-q` picks the step for the slide.
- `prob` uses the rounded numbers of the working (1.82 s, 4.04 m, 34.6 m; 4.14 s, 21.6 m, 110.1 m).
- `leap`: y is the height of the centre of mass, as in the original drawing (1.2 m and 1.8 m). The old
  figure had the top of the platform at 1.8 m.
- The full derivation of vf^2 = v0^2 + 2ad (24) is back from the PowerPoint, except one line that only
  moves a term.
- `?v=20261225q` (Marc said yes): 2, 3, 4 and 7 have their own names. The high jump problem (32 to 36)
  has new numbers: record 2.10 m, centre of mass 1 m up at take-off, 4.3 m/s, so 0.438 s, a rise of
  0.94 m and 1.94 m, 0.16 m short. The old numbers (6.16 m/s from zero) would have cleared the bar.

### Lecture 9, rebuilt (2026-12-25, `?v=20261225r`, 57 slides)

Marc: "very open to major changes so that this is a clear lecture". All slides are new; the order is now
whole picture (1 to 5), work (6 to 15), energy (16 to 35), power (36 to 45), the body (46 to 54), which
equation (55), summary. Every idea is followed at once by its figure and a problem. `energy.js` is new.

- One colour per quantity everywhere: kinetic blue, gravitational orange, elastic violet, work green,
  power red (`EC()`; `.qK .qG .qE .qW .qP` in the text). Absorption is red too.
- The `map` widget comes back at the start of each part (`data-on="work|energy|power|body"`).
- Problems 4, 5, 7a, 9, 10 and 12 are from the 2012 problem sets (beat board, ball, vaulter, hill, force
  platform, joint power). The other problems were in the old deck.
- Measured data: one countermovement jump (J46, S46: slides 13, 40, 53, 54) and one stride of walking (MO,
  WK: 15, 52). The records in `cmjsj` (51) are made up, with the impulse that gives 32 and 40 cm.
- Corrected: kinetic energy is not conserved in a tackle (the slide is gone); the vaulter rises 5 m, not 6;
  the power-duration curve had 4600 W for 5 s, now about 1200 W (typical trained cyclist).
- Problem slides do not show the answer in the figure. Slide ids kept for links: w-wepmap, w-conserve,
  w-jointpower, w-energymap.
- Seven pictures in `assets/` are no longer used (calf-anatomy, climber, football-collision, horse-tendon,
  runner, squat-muscles, walk-sagittal); not deleted.

### Lecture 9, new people (2026-12-25, `?v=20261225s`)

Marc: the movements did not look accurate. The drawn stick bodies are gone from `energy.js`; every person is
now a picture sheet in `assets/people/*.webp`, rendered from a 3D body (MakeHuman mesh, CC0) and drawn by
`who(c, name, u, x, gy, S, o)`. `PM` in `energy.js` holds the size, the scale, the origin and the points
(centre of mass, hands, hip, knee, ankle) of every frame.

- Measured (SUSU youth motion dataset): `walk` (SUSU-30), `run` (SUSU-49 Running3), `squat` (SUSU-49, arms
  moved to the front), `jump` (SUSU-46, same clock as J46), `hop` (SUSU-30, repeated jumps), `shank` (from the run).
- `fast` is the measured run with a larger swing of the legs and arms; there is no sprint in the dataset.
- Modelled from the positions of hands and feet: `up`, `down`, `upfast`, `bound` (stairs), `box`, `carry`,
  `haul`, `bar`, `climb`, `vault`, `knee`. `-o` is the same sheet with an orange shirt.
- The ground moves with the feet: one stride of the picture is 2.08 m running and 1.43 m walking (`stride`).
- Stairs are now real ones (0.17 m rise, 0.29 m tread). The stair sprint takes three steps at a time.
- Sheets are loaded only for the slides near the one that is shown.
- The render scripts are not in the repo: `Desktop/EPHE 341/Claude outputs/ephe341-09-people-render-scripts-2026-12-25.md`.

### Lecture 9, the Olympic lifts and the hands (2026-12-25, `?v=20261226a`)

- The barbell movement is now a real lift: `snatch` (slides 11, 12), `psnatch` and `cj` (clean and jerk, slide
  37), with a double knee bend, full extension, turnover and catch. The frames are not evenly spaced in time:
  `ptime(name, seconds)` finds the frame from `PM[name].t`. `lifter()` draws the near plates as glass.
- The text of Problem 2 changed with it: a snatch does not go at a constant velocity. The bar starts and ends at
  rest, so the average lifting force is the weight; d = 1.9 m (was 2.1 m), W = 1860 J (was 2060 J).
- The fingers of all people bent backwards; corrected, and all sheets rendered again.
- `assets/people/bar.webp` and `bar-o.webp` are no longer used; not deleted.

### Lecture 10 in text cards (2026-12-25, `?v=20261226a`)

Same treatment as lectures 2 to 8: 56 slides, same order and titles, 41 figures (was 14), phone layout, dark
theme, new handout. Figures are all in `angular.js`, styles at the end of `theme.css`.

- One colour for each quantity: angle and distance blue, velocity green, acceleration red, radius orange,
  tangential part of the acceleration and relative angles violet (`QC()`; `.qD .qV .qA .qR .qT` in the text).
- People: sheets in `assets/people/` (see lecture 9). `above()` draws somebody seen from above with a bat or a
  hammer, `turned()` turns a picture about one of its points, `legs()` is one leg from two joint angles.
- `SP` holds the thigh, shank and foot angles of one measured stride of walking and of running (SUSU-30 and
  SUSU-49) and the leg points of the pictures. The plane in `cov` and `covar` is fitted in the browser.
- Slide ids kept: all `w-...` ids of the old deck.
- Controls that are gone: play, reset and view buttons, the time and angle sliders of `bikewheel`, the wheel
  radius in the wheelchair figures, the fit window in `wcfv`.
- `assets/arm-angles.jpg` and `wc-speed.jpg` are no longer used; not deleted.

### Lecture 11 in text cards (2026-12-25, `?v=20261226b`)

33 slides, same order; 25 figures (was 8), phone layout, dark theme, new handout. All slides had the same title
"General Kinematics" with the real title under it; the real title is now the slide title.

- Colours: velocity about the joint blue, the joint green, the sum red, the second segment violet, r orange,
  the same in the text (`.vB .vG .vR .vV`) and in the figures (`VC()`).
- `throw` in `assets/people/` is modelled with the numbers of the pitcher problem: r = 0.58 m, 4.2 rad/s, and a
  shoulder that moves at 1.8 m/s at a constant height. `TH`, `tha(t)`, `thrower()`; the arm is at 50 degrees at `TP`.
- `WD` holds the measured velocities of the pelvis, hip, knee and both ankles of one walking stride (SUSU-30).
- `chain` is a modelled kick (`KK`).
- Corrected in the notes: the hand is fastest with the arm straight up (90 degrees), not horizontal; with 50 in place
  of 40 degrees the answer is 3.85 m/s at 29.0 degrees.
- Fifteen pictures in `assets/` are no longer used (s04 to s21 except s12_photo.png); not deleted.

### Lecture 12 in text cards (2026-12-25, `?v=20261226c`)

39 slides, same order and titles; 29 figures (was 11), phone layout, dark theme, new handout. All textbook scans are
replaced by our own animated figures.

- Colours: force-length blue, force-velocity red, force-time green, activation orange, passive tissue violet,
  muscle dark red (`MC()`; `.qD .qA .qV .qR .qT .qA0` in the text).
- One model for all figures: `M` (constants of the Virtual Muscle Lab), `flA`, `flP`, `fvA`, `activate`.
- `flA` now has the corners of the force-length curve on the slide (zero at 58 %, flat from 92 to 107 %, zero at
  170 %). The old curve was flat from 100 to 120 %. The numbers of the work loop changed a little with it.
- `arm()` draws the arm (`assets/people/arm.webp`, 30 frames of elbow bend) with one biceps; `geo(f)` gives its
  moment arm and length from the geometry, so slides 12, 13 and 33 agree.
- Slide 37 links to `../../tools/work-loop/index.html`.
- Gone: the active only / passive only buttons and the bell curve overlay, dragging the surface, the excursion slider
  of the work loop, the activation time slider.
- The sixteen jpg files in `assets/` are no longer used; not deleted.

### Playing the figures (2026-12-26, all decks)

- Every deck has three buttons in the toolbar for its figures: Pause/Play (Enter), start again (R) and a menu "When
  this slide opens": Loop, Play once, Wait. "Use this for the whole lecture" sets it for all slides. The choice is
  kept in the browser of the person who made it (localStorage, `ephe341-play:<path>`).
- To set it for everybody: `data-play="loop"`, `"once"` or `"wait"` on the `<section>`.
- `data-loop="6.3"` on a figure is the length of one round in seconds; "Play once" stops there.
- The code is at the end of `skin.js` and `skin.css` ("PLAYING THE FIGURES", `#deck-play`), the same in every deck.
- 3D figures turn when they are dragged or with the arrow keys: `turnable()` (lectures 10, 12, 16), `ft3d` in lecture 5.

### Original wording (2026-12-26)

The slides keep the sentences of the PowerPoint. Sentences that were missing in lectures 10 and 12 are back. When a
slide is rebuilt, compare it with the PowerPoint text first.

### Lecture 14 in text cards (2026-12-26, `?v=20261226d`)

63 slides, same order and titles; 58 figures, phone layout, dark theme, new handout. Figures in `emg.js`.

- Two measured strides (Lencioni et al. 2019, CC BY 4.0) on the 3D body: `s16` (person 1) and `s15` (person 2), 36
  frames from right heel contact to right heel contact, with the leg points in `PM`.
- Corrected in the notes: electrode 2 is red; the boxed trace in the array figure is the pair on one side of the
  innervation zone; the sampling rate is 2148 Hz.
- The electrode sites (`sites.json` in the scripts) are after SENIAM from memory: to be checked.
- About 59 PNG files in `assets/` are no longer used; not deleted.

### Lecture 15 in text cards (2026-12-26, `?v=20261226d`)

40 slides, same order and titles; 36 figures in `torque.js` (was 18), phone layout, dark theme, new handout.
Slide 25 is the basic example of the PowerPoint (a free bar, moment 0, -1, 0, +1, 0). Slide 26 is the same for the knee:
the angular velocity is the integral of the moment and the angle the integral of that (`KW`), no friction, no weight.

- Colours: force red, moment arm orange, moment violet, the other force blue, muscles and internal moments green
  (`QT()`; `.qA .qR .qT .qD .qV` in the text). `curl2(..., sg)`: +1 is counterclockwise.
- The person faces right. External knee moment in early stance is clockwise (flexor).
- `KIN15` (kindata.js) is unchanged. `gstep()` draws person 1 with the measured force from the force plate.
- `tlean` (trunk over one leg), `tren` and `coxa` (one-leg stance from behind), `heel` (foot as a lever) are modelled
  poses; the line of action goes from the foot through the centre of gravity of the drawn body.
- Fifteen PNG files in `assets/` are no longer used; not deleted.

### Lecture 16 in text cards (2026-12-26, `?v=20261226d`)

56 slides, same order; 53 figures in `gait.js` (was 11), phone layout, dark theme, new handout. All slides had the
title "Gait Analysis" with the real title under it; the real title is now the slide title.

- Colours: right leg red, left leg blue; hip orange, knee violet, ankle green in the joint figures.
- `GAIT16` (gaitdata.js) is unchanged. `cam3()` and `skel()` draw the measured markers in space.
- `circ`, `hike`, `step`, `vault` are the measured stride of person 1 with one change in the swing phase; `pelv` is
  modelled. `clear` still uses the measured swing leg with one rotation added.
- Read off the printed figures of the PowerPoint: `CASES` (asymmetry), `KID` and `AGS` (age), `TIM` (muscle timing),
  `WIN` (support moment, 19 people). The shares in `trade` are an example.
- Gluteus maximus (poor recording) and iliopsoas (not recorded) are drawn after the textbook in `musc`.
- Gone: the play buttons, the "Why not the toe marker?" button (now in the notes), the separate sliders for the knee
  and the ankle in `clear` (now buttons).
- All PNG files in `assets/` are no longer used; not deleted.

### The people in 3D (2026-12-26, lectures 3 to 20)

- `course/hub/people.js` draws the people live in 3D (WebGL2) and `course/hub/people-data.js` (4.4 MB, about 2 MB
  over the network) holds the bodies and all movements. One copy for all lectures; it loads by itself next to
  `people.js`. MakeHuman bodies, CC0.
- Fourteen people with different skin, hair, face and build: marcus, kenji, arjun, liam, mateo, samuel, joseph, amara,
  mei, priya, emma, sofia, nia, raven. `CAST` in `people.js` says who does which movement; a lecture can change that
  with `window.CAST` in its own figure file; `who: 'nia'` in one call.
- Between two pictures of a movement the joints are interpolated, so nothing jumps at any frame rate.
- `P3.blit(...)` draws, `P3.pt(name, u, point)` gives a joint, `P3.body(name, u, {add: [...]})` gives all joints, the
  segments with Winter's mass fractions and the centre of gravity. `add` turns a joint (`{b: 'upperarm_l', ax, a}`).
- Without WebGL2 lectures 9 to 16 show the old pictures in `assets/people` and lectures 17 to 20 a simple body.
  `?p3=0` in the address leaves the bodies out altogether: good for a test of 9 to 16, but 17 to 20 then have empty places.

### Lecture 17 in text cards (2026-12-26, `?v=20261227c`)

35 slides, same order; 24 figures in `cofg.js` (was 9), phone layout, dark theme, new handout. The real titles (the old
line under "Angular Kinetics 2") are now the slide titles.

- `COFG17` (cofgdata.js) is unchanged: Winter's table, two standing people, one measured step on the force plate.
- `guy()` draws somebody, gives the joints and the centre of gravity; `az` and `tl` turn the view (`turnable`).
- The reaction board has 70 kg for the person, 12 kg for the board and 2.0 m; the scale reading is worked out from the
  drawn body. Sign in the equation: S is opposite to the two weights (the PowerPoint adds all three).
- `balance` and `sway5` are models. The printed record (`winter-fig2.png`) is next to `sway5`.
- The stack of ellipses (`EL_`) has made-up but realistic measures.
- Gone: dragging the masses and the foot by hand, the sliders for height in the table, the reveal buttons.
- Twelve pictures in `assets/` are no longer used; not deleted.

### Lectures 18, 19 and 20 in text cards (2026-12-26, `?v=20261227c`)

Same treatment as 14 to 17: the wording of the PowerPoint in cards, figures that play and loop, few controls, phone layout,
dark theme, new handouts, slide order unchanged, the old subheads are now the slide titles.

- **18** (`ak18.js`, 32 slides, 26 figures). Moments of inertia of the drawn body come from the mesh with Winter's masses
  (`inert`). The measured jump and run are in `ak18data.js`. Dive curves are read off the printed figure. Gone: dragging the
  masses, the loose tuck/pike preset, the skater preset with the measured body, two buttons of the diver.
- **19** (`st19.js`, 20 slides, 16 figures). The gymnast's numbers (M = 6488 N, Rx = 5040 N, Ry = 3810 N) are worked out, not typed.
  Gone: dragging the forces, the sliders for the givens in the force table, the reveal buttons.
- **20** (`dy20.js`, 54 slides, 44 figures). Data files `dy20data.js` (measured stride, published moments, worked example) and
  `dy20jump.js` (measured jump) are unchanged.
  - `segf` draws every free body of slides 24 to 44 from the table `SQ`; the terms light up one after another, in the figure and in
    the equation (`<span class="hv" data-hi="...">`), and a term can be pointed at.
  - `seg3` and `piece` cut one segment out of the 3D body; `footS` and `limbA` are the drawings without WebGL.
  - `SIM` integrates the equations of motion of the two-segment leg and of the legs on the crank (step 1 ms).
  - Signs: anticlockwise is positive in the equations, so a plantarflexor moment is negative there; graphs show it upwards.
  - m ax and m ay start at the centre of gravity, never beside it (Marc). Where m ay and mg both point down, the dashed one lies on
    the pale solid one.
  - M knee of the example is 1.71 N·m, as in the PowerPoint (unrounded 1.72).
  - Slide 52: the joints peak knee, hip, ankle. That is not "proximal to distal", so the slide says that the ankle comes last.
  - Gone: hide/show the foot, sliders for the givens in the examples, the force view and the stick figure of the jump, the
    readout texts under the figures.

### Lecture 13 Work loops, the first lectures' people, muscles in the body (2026-12-26, `?v=20261227f`)

- **Lecture 13** (`13-work-loops`, 39 slides since `?v=20261228a`, `wl13.js`) is built from Marc's WorkLoops PowerPoint and takes the place of the
  Virtual Muscle Lab in the list; the tool itself stays on the main page and is linked from the lecture. All numbers come from
  the current model of the tool (`vm()`), so the actual work is 27.15 N·m where the PowerPoint has 27.27.
- **Pigeon and frog** (slides 23 and 26, `birdfly`, `frogswim`): own drawings, one cycle in 32 and 40 pictures
  (`assets/pigeon.webp`, `assets/frog.webp`, made by a small ray marcher in C, see the scripts zip). `AN` in `wl13.js` ties the
  picture to the loop: the wing is up where the pectoralis is longest, the ankle is stretched where the calf muscle is shortest.
  `chest()` draws the cut through the chest with the pectoralis and the supracoracoideus. The timing comes from the printed traces (see below).
- **Lectures 3 to 8** have the 3D people too: `bodyP` (a measured movement through any projector), `poseSag` (a pose given by its
  joints, seen from the side), `jump3` (the measured jump), `rider3` (the cyclist), `golfer3` (lecture 3, the CMU swing on a body;
  clip `golf` in people-data.js). The old round-limb figures are still in the files and appear if `people.js` is missing.
- **Muscles on a body** (12 to 16): `belly3` draws a muscle along a curved path and `flesh` keeps it inside the outline of the
  body (canvas `destination-in` with the same body), with the arm on top of the thigh. `bicepsPath` is the biceps. Never draw a
  muscle as a straight spindle on top of a body again.
- **The barbell** in the snatch and the clean and jerk now goes past the shins, knees and thighs with a small gap
  (`leggap` in lifts.py); before, it went up to 6 cm through them. The deadlift in 13 is seen straight from the side.

### Lecture 13, the recordings of the pigeon and the frog (2026-12-26, `?v=20261228a`, 39 slides)

- New slides from the other panels of Marc's two figures: 21 `flight` (the whole flight: strain, EMG and stress of both muscles),
  22 `beat` (the grey wing beat enlarged), 24 `kicks` (five kicks: force, length, EMG), 25 `five5` (one kick with the five
  moments), 27 `four4` (four kicks, four loops, 20.7 to 23.2 W/kg).
- The curves are read off the printed figures pixel by pixel (scripts zip `l13/dig`): `WL13.rec` in `wl13data.js`. `WL13.an` ties
  time, loops and the pictures of the animals together (`bs`, `fs`: which picture; `wa`: height of the wing; `ud`: end of the downstroke).
- EMG: time and height of the bursts are read off, the spikes inside are drawn (`spikes`).
- The frog's force and length have scale bars (2 N, 2 mm) as in the figure. Read with those bars the force peaks at about 6 N in
  the traces, but at 7.3 N in the printed loop. Both are drawn as printed.

### Lecture 1 and the four review decks in text cards (2026-12-26, `?v=20261229a`)

Same treatment as lectures 2 to 20: text in cards, 3D people from `hub/people.js`, figures that play by
themselves, phones that scroll. No slide was merged, retitled or reworded (01b keeps its earlier merges).

- **review-planes-and-axes** (18 slides, 20 figures, `in1a.js`): `axes3` (planes, meet, axes, walking),
  `diag`, `jointaxis`, `views`, `acts` (several joint actions side by side), `joints` (the table chooses, the
  body moves and can be turned), `quizact`. All joint actions are in the object `JA`: axis, range, view and
  the bones that turn. Elevation and depression now move too; upward and downward rotation have no figure.
- **review-trigonometry** (15, 20) and **review-basic-math** (19, 11): `in1a.js` in each. Adjacent green,
  opposite orange, hypotenuse blue.
- **01a** (21, 8): walking with ground force and Achilles, the runner in words and numbers (angles measured on the drawn
  body, SUSU-49 Running 3), the jump in 3D. The skeletons on the applications slide are the old ones.
- **01b** (68, 30): new figures in `kin1b.js`, loaded after `in1b.js`; `in1b.js` no longer calls `D.boot()`.
  `data-auto="slider,from,to,seconds,rest"` on an older figure moves its slider until somebody touches it.
- The Mixamo mannequins and their credit are gone from all decks.
- Not used any more, not deleted: `in1adata.js` (4 decks), `moves.js`, `parts.js`, most of `figs/` in 01a,
  all of `figs/` in review-planes-and-axes and 01b.

### Memory on phones (2026-12-26, `deck-core.js` / lecture 3 `interactives.js` `?v=20261230a`)

Marc's phone gave an error on lecture 20 slide 1 and lecture 18 slide 9. Every canvas was full size all the time: 389 MB in
lecture 20, 469 MB in lecture 14, more than an iPhone gives a page. On touch screens now only the figures of the slide on
screen and its two neighbours have a full canvas (`leanSlides` in `deck-core.js`), at most 95 MB. A figure must set
`node._draw`, or it keeps its full canvas. Computers and the handouts are not affected. On a phone reveal is in
its scroll view, where all slides are on the page at once.

## Lecture 3: the sprint runs through it (2026-12-27, `?v=20261230b`, 58 slides)

- **Slide 3 `sprint`** (`?v=20261230c`): only the ten timing gates measure. Never draw a line or
  a fitted curve through the ten dots. During the race each gate gives the velocity of the
  last interval at once, and from the second gate on the acceleration; before that those
  graphs are empty. Two more buttons go through the same arithmetic slowly. Gay and Powell are out: they had no split times.
- **The sprinter** is two movements in `course/hub/people-data.js`: `start` (blocks and 16
  steps of driving) and `sprint` (one stride at top speed). `steps(d)` gives 41 steps in 100 m.
- **Every slide 4 to 49** has a small line above its title that says which part and which method
  it belongs to (h2 + `p.subhead`, as in lecture 1).
- New figures: `fd-sprint` (23), `cum-vel` (34), `sprint-back` (41, a new slide).
- 9 draws the slope between two points (average), as the text says. The tangent comes on 10.
- Joined: old 32, 33, 34 into 32; old 38, 39 into 36. All the text is kept.
- On a phone all fragments of this lecture show at once.

## Lecture 1, review of 29 December (`?v=20261231a`, 19 slides)

- Out at Marc's request: the ten steps run on one problem, Before next class, the closing
  cards on 6, 9, 10, 18 and 21, and the two Tutor buttons (the pictures open the Tutor).
  He wants fewer remarks around the content: do not add closing cards or asides.
- The review decks are named as on the course page: Basic math, Trigonometry, Planes and
  axes, Linear kinematics.
- 8 `jumpkic`: force on top, energy of the centre of mass below (potential, kinetic, total).

## Phones: one swipe, one slide (2026-12-30, `fit.js`, `mobile.js`, `deck-tools.js` `?v=20261231n`)

- The same three files in all 24 decks. On a phone the slides no longer scroll by
  themselves (`overflow:hidden` on reveal's scroll view); `turnPage()` in `fit.js` does it.
  Swipe up at the foot of a slide: next. Swipe down at its top: previous. Sideways, not on a
  figure: either way. The wheel does the same in a narrow window.
- The round arrow (`stepDown`) goes to the start of the next piece that is not fully in view.
  At the foot of a slide it points right and goes to the next slide.
- `mobile.js` takes the class `fragment` off on a phone (`was-fragment`): every fragment used
  to get a whole empty screen of scrolling.
- Animations here use `EPHE341_FRAME`, the browser's own clock, because `skin.js` gives
  the figures another one.
- `Reveal.slide()` works on a phone now (slide menu, links). The menu used to be empty there.
- A figure that takes hold of a touch must call `preventDefault()` on `touchstart` only when
  something is grabbed; canvases and svgs get `touch-action:pan-y` on a phone.

## Lecture 2, review of 30 December 2026 (43 slides, `sensors.js`, `theme.css` `?v=20261231n`)

- `blink` (slide 11, `#w-blink`) uses `hub/people.js`: the squat clip played by `pose(t)`. The quick dip
  at 4.08 to 4.92 s sits between two whole seconds on purpose. `#w-sampling` is slide 12 now.
- `multisensor` has two views, `data-view="rate"` (24) and `data-view="skew"` (25), up to 8 channels.
- Strain gauges: constant voltage with a bridge is the common drive, constant current exists too. Do not
  write that real amplifiers use constant current.
- Slide 39 (`#w-wireless`): typical values, not from a source; Marc was asked to check them.
