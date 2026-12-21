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
| 2 | 02-sensors-and-data-acquisition | done. Review round 1 (10 items) 2026-11-07, `?v=20261107a`: **every image is now our own SVG** (`assets/d_*.svg`, 28 files); the 29 lifted photos were deleted. 41 slides, 27 widget instances |
| 3–12, 14–20 | 03-… to 20-… | done |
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
- Every lecture in the hub's list is now a deck except 13 (VML, a tool page)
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

