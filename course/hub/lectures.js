/* ============================================================
   EPHE 341 — the lecture list that drives the front page.

   To publish a converted lecture, give its entry a `path` (the folder it
   lives in) and it moves from the list at the bottom of the page up into
   the cards at the top. Everything else is optional.

     path    folder, relative to this file's site root
     blurb   one or two sentences, shown on the card
     slides  slide count
     live    what is interactive or real in it. Each entry is
             ['the label on the chip', 'the id of the slide it opens'].
             That id is on the <section> itself in the deck's index.html,
             so inserting a slide cannot break the link the way a slide
             number would. Drop the id (a plain string) for a chip that
             should not be clickable.
     handout a PDF inside the lecture folder, if you keep one there
     updated yyyy-mm-dd

   The un-converted entries below were read straight out of
   `2026/2020/Lectures/` and are in filename order, duplicate numbering and
   all. Prune them to the lectures you actually teach.
   ============================================================ */
window.EPHE341_LECTURES = [

  { n: '1', title: 'Introduction',
    path: 'lectures/01a-intro-and-review',
    blurb: 'What biomechanics is, how it measures a body, and how the course runs.',
    slides: 19, widgets: 7, updated: '2026-12-29',
    handout: 'handout.pdf',
    live: [['one stride, and both kinds of force', 'w-walk'],
           ['the whole course, as a map', 'w-topics'],
           ['a measured jump, described', 'w-kinematics'],
           ['the same jump, explained', 'w-kinetics']] },

  /* ---- Review material: homework for the first week. `group: 'review'`
     puts a deck in its own section below the lectures. ---- */
  { n: 'R1', group: 'review', title: 'Basic math',
    path: 'lectures/review-basic-math',
    blurb: 'Real numbers, the laws of exponents, and three kinds of equation.',
    slides: 19, widgets: 11, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['twenty-four identities, checked', 'w-exponents'],
           ['three equations, with the answer drawn', 'w-solver']] },

  { n: 'R2', group: 'review', title: 'Trigonometry',
    path: 'lectures/review-trigonometry',
    blurb: 'Right-angle and non-right-angle triangles, and the sine and cosine laws.',
    slides: 15, widgets: 20, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['sine, cosine and tangent on one circle', 'w-unitcircle'],
           ['one triangle, all three relations', 'w-triangle'],
           ['one force, two parts', 'w-parts'],
           ['the two examples, drawn to scale', 'w-trigex']] },

  { n: 'R3', group: 'review', title: 'Planes and axes',
    path: 'lectures/review-planes-and-axes',
    blurb: 'Anatomical planes and axes, and the joint actions that happen in each.',
    slides: 18, widgets: 20, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['the planes, on somebody walking', 'w-axes3'],
           ['one elbow, two planes', 'w-jointaxis'],
           ['every joint action, moved', 'w-joints'],
           ['name the action, plane and axis', 'w-nameit']] },

  { n: 'R4', group: 'review', title: 'Linear kinematics',
    path: 'lectures/01b-linear-kinematics-review',
    blurb: 'Position and coordinate systems, distance and displacement, adding vectors, ' +
           'speed and velocity, and acceleration over the 100 m.',
    slides: 68, widgets: 30, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['distance against displacement, lap by lap', 'w-track'],
           ['any two positions on the field', 'w-field'],
           ['tip to tail, in any order', 'w-tiptotail'],
           ['one vector into its components', 'w-resolve'],
           ['three vectors, added by components', 'w-vecsum'],
           ['speed against velocity', 'w-trackv'],
           ['the 100 m, from the splits', 'w-boltd'],
           ['the 100 m, in shorter and shorter sections', 'w-bolt'],
           ['the slope at an instant', 'w-secant']] },

  { n: '2', title: 'Sensors and data acquisition',
    path: 'lectures/02-sensors-and-data-acquisition',
    blurb: 'How a physical quantity becomes data.',
    slides: 43, widgets: 28, updated: '2026-12-30',
    handout: 'handout.pdf',
    live: [['a strain gauge you can bend', 'w-strain'],
           ['a squat seen while blinking', 'w-blink'],
           ['analog against digital', 'w-sampling'],
           ['calibrate a force transducer', 'w-calib'],
           ['a wearable on a runner’s shank', 'w-shank']] },

  { n: '3', title: 'Calculus and kinematics',
    path: 'lectures/03-calculus-and-kinematics',
    blurb: 'Displacement, velocity and acceleration, and how to get from any one of them ' +
           'to the others.',
    slides: 58, widgets: 56, updated: '2026-12-27',
    handout: 'handout.pdf',
    live: [['a function and its derivative', 'w-grapher'],
           ['curve fitting', 'w-curvefit'],
           ['a 100 m final from ten timing gates', 'w-sprint'],
           ['one squat, recorded two ways', 'w-squat']] },

  { n: '4', title: 'Forces',
    path: 'lectures/04-forces',
    blurb: 'What a force is, how several of them add into one, and how they are measured.',
    slides: 52, widgets: 27, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['anatomy of a force vector', 'w-vector'],
           ['how a buckle transducer works', 'w-tendon'],
           ['F = ma', 'w-fma'],
           ['a measured step in three dimensions', 'w-grf3d'],
           ['centre of pressure through a step', 'w-cop']] },

  { n: '5', title: 'Signals',
    path: 'lectures/05-signals',
    blurb: 'Sampling, filtering, and reading a signal in the frequency domain.',
    slides: 27, widgets: 25, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['sample a 10 Hz wave too slowly', 'w-nyquist'],
           ['the four components of a signal', 'w-components'],
           ['time domain beside frequency domain', 'w-fourier'],
           ['three filters side by side, with their own response curves', 'w-filterwall'],
           ['noise in the acceleration of the heel, and a filter', 'w-deriv']] },

  { n: '6', title: 'Linear kinetics 1',
    path: 'lectures/06-linear-kinetics-1',
    blurb: 'Newton’s three laws, momentum, and what decides how a collision ends.',
    slides: 57, widgets: 37, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['static equilibrium on all three axes', 'w-equilibrium'],
           ['momentum of a player and a cyclist', 'w-momentum'],
           ['the bowling ball and the pin', 'w-collide'],
           ['turning the frame of a collision', 'w-rotframe'],
           ['action and reaction in a measured jump', 'w-reaction']] },

  { n: '7', title: 'Linear kinetics 2',
    path: 'lectures/07-linear-kinetics-2',
    blurb: 'Impulse — the time side of force — and friction.',
    slides: 53, widgets: 42, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['impulse as an area you can reshape', 'w-impulse'],
           ['a jump worked out from its force trace', 'w-jump'],
           ['static giving way to kinetic friction', 'w-friction']] },

  { n: '8', title: 'Projectile motion',
    path: 'lectures/08-projectile-motion',
    blurb: 'Why anything thrown follows a parabola, and the equations that come from it.',
    slides: 60, widgets: 46, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['a throw and its two shadows, one on the ground and one on the wall', 'w-parabola'],
           ['45\u00b0 for distance and 90\u00b0 for height, on one figure', 'w-angle'],
           ['Abreu\u2019s home run, the height and the distance separately', 'w-homerun']] },

  { n: '9', title: 'Work, energy and power',
    path: 'lectures/09-work-energy-power',
    blurb: 'Work, energy and power, and where each one shows up in the body.',
    slides: 57, widgets: 48, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['the map: work, energy and power', 'w-wepmap'],
           ['kinetic into gravitational and back again', 'w-conserve'],
           ['joint power: four cases', 'w-jointpower'],
           ['work, energy and power in one jump', 'w-energymap']] },

  { n: '12', title: 'Muscle mechanics',
    path: 'lectures/12-muscle-mechanics',
    blurb: 'Where muscle force comes from: filament overlap, length, velocity and ' +
           'activation.',
    slides: 39, widgets: 29, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['the sliding filament, and what sets the force', 'w-sarcomere'],
           ['force–length: active, passive and total', 'w-flcurve'],
           ['force–velocity, both halves', 'w-fvcurve'],
           ['the work loop, and what timing does to it', 'w-workloop']] },

  { n: '10', title: 'Angular kinematics',
    path: 'lectures/10-angular-kinematics',
    blurb: 'Angles, radians, and the three angular quantities with their linear partners.',
    slides: 56, widgets: 41, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['absolute and relative angles of one leg', 'w-angles'],
           ['the loop of three leg angles, and the plane it stays on', 'w-covar'],
           ['what a radian is, by laying the radius on the rim', 'w-radian'],
           ['centripetal acceleration: cut the wire and watch it fly straight', 'w-centripetal'],
           ['the measured signal of a racing wheelchair', 'w-wcdata']] },

  { n: '11', title: 'General kinematics',
    path: 'lectures/11-general-kinematics',
    blurb: 'Angular kinematics when the joint you are rotating about is itself moving.',
    slides: 33, widgets: 25, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['one throw, seen from the shoulder and from the ground', 'w-frames'],
           ['adding the two vectors, tip to tail', 'w-vsum'],
           ['one real stride, built from the chain', 'w-gait']] },

  { n: '13', title: 'Work loops',
    path: 'lectures/13-work-loops',
    blurb: 'Force, velocity, length and time put together in one cycle of a muscle.',
    slides: 39, widgets: 34, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['the work loop, theoretical and actual', 'w-loop'],
           ['a pigeon in flight, with its two flight muscles', 'w-pigeon'],
           ['one wing beat: strain, stress and EMG', 'w-beat'],
           ['a frog that swims, and the loop of its calf muscle', 'w-frog'],
           ['four kicks of a frog, four loops', 'w-four'],
           ['a leg extension, before and after you draw it', 'w-legx'],
           ['five panels of one cycle', 'w-five'],
           ['switching on too early or too late', 'w-onset'],
           ['a small and a large excursion', 'w-exc']] },

  { n: '14', title: 'Electromyography',
    path: 'lectures/14-electromyography',
    blurb: 'Recording muscle activity, and what the signal can and cannot tell you.',
    slides: 63, widgets: 58, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['three motor units, recruited in size order', 'w-mu'],
           ['the same potential, read twice', 'w-travel'],
           ['raw, band-pass, rectify, envelope on a real recording', 'w-chain'],
           ['a measured stride with the muscles playing', 'w-gait']] },

  { n: '15', title: 'Angular kinetics 1',
    path: 'lectures/15-angular-kinetics-1',
    blurb: 'Torque and the moment arm, and the moments the ground reaction force makes.',
    slides: 40, widgets: 36, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['two routes to the same moment', 'w-torque'],
           ['balancing a lever', 'w-lever'],
           ['the measured force vector, and its moment', 'w-grfv'],
           ['angles, moments and muscles, one stride', 'w-moments'],
           ['what a trunk lean is worth at the hip', 'w-trend']] },

  { n: '16', title: 'Gait analysis',
    path: 'lectures/16-gait-analysis',
    blurb: 'Walking, measured end to end.',
    slides: 56, widgets: 53, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['the gait cycle, from a recorded walk', 'w-cycle'],
           ['the footprint diagram, measured', 'w-spatial'],
           ['all three force components, measured', 'w-grf'],
           ['angle, moment and muscle at one joint', 'w-joint'],
           ['four ways to get the foot past the floor', 'w-clear']] },

  { n: '17', title: 'Angular kinetics 2: centre of gravity',
    path: 'lectures/17-angular-kinetics-2',
    blurb: 'Finding the centre of gravity of a body, segment by segment.',
    slides: 35, widgets: 24, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['the weighted average, and the torques about it', 'w-cofg1d'],
           ['Winter\u2019s table, on any body mass', 'w-segtable'],
           ['one scale reading, one centre of gravity', 'w-board'],
           ['move a limb, move the whole', 'w-posable'],
           ['why the centre of pressure has to overshoot', 'w-balance']] },

  { n: '18', title: 'Angular kinetics 3: moment of inertia and angular momentum',
    path: 'lectures/18-angular-kinetics-3',
    blurb: 'Moment of inertia, angular momentum, and the one quantity a person can change ' +
           'at will.',
    slides: 32, widgets: 26, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['I = \u03a3mr\u00b2, mass by mass', 'w-sumr'],
           ['the radius of gyration', 'w-gyration'],
           ['a measured flight phase', 'w-airborne'],
           ['the skater who pulls the arms in', 'w-skater']] },

  { n: '19', title: 'Static analysis',
    path: 'lectures/19-static-analysis',
    blurb: 'Static equilibrium, free body diagrams, and the forces inside a joint.',
    slides: 20, widgets: 16, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['both conditions, and why you need both', 'w-equilib'],
           ['what a joint really carries', 'w-jrf'],
           ['the free body diagram, step by step', 'w-fbd'],
           ['the ankle in a measured walk', 'w-achilles']] },

  { n: '20', title: 'Dynamic analysis',
    path: 'lectures/20-dynamic-analysis',
    blurb: 'Inverse dynamics: joint forces and moments from motion and the ground force.',
    slides: 54, widgets: 44, updated: '2026-12-26',
    handout: 'handout.pdf',
    live: [['a leg that moves by its torques alone', 'w-sim'],
           ['why the order is forced', 'w-chain'],
           ['the free body on a measured stride', 'w-fbd20'],
           ['the method, against a published answer', 'w-walk20'],
           ['the same method on a measured jump, in 2D and 3D', 'w-jump']] },

  /* ---- still PowerPoint ---- */
  /* Work, energy and power was '8' here, clashing with projectile motion, and
     is now lecture 9 above. Everything from angular kinematics on has shifted
     by one so the converted decks stay sequential \u2014 these numbers no longer
     match the numbers in the source .pptx filenames. Change them here if you
     would rather they did. */
  { n: '22', title: 'Projectile motion' },
  { n: '23', title: 'Signals and LabVIEW' }
];
