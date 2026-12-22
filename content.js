/* =======================================================================
   OMC STUDIO — SITE CONTENT
   This is the only file to edit when changing what the site says about
   the studio, its houses, its process or its work.
   Each entry sits between { and }, and entries are separated by commas.
   See README.md for step-by-step instructions.
   ======================================================================= */
window.OMC = {

  /* ---------------------------------------------------------------------
     THE STUDIO — names and addresses used on every page.
     --------------------------------------------------------------------- */
  studio: {
    name: 'OMC Studio',
    parent: 'Oakridge Media Company',
    email: 'studio@oakridgepartners.ca',     // where project briefs are sent
    base: 'Based in Canada, working with clients anywhere.',
    youtube: 'https://www.youtube.com/@PraxisbyOakridge',
    praxis: 'https://praxis.oakridgepartners.ca/',
  },

  /* ---------------------------------------------------------------------
     THE HOUSES — one page each (visual.html, sound.html, games.html).
     colour: 'visual', 'sound' or 'games' (set in assets/site.css).
     --------------------------------------------------------------------- */
  houses: [
    {
      id: 'visual',
      name: 'OMC Visual',
      kind: 'Animation and picture',
      line: '3D and 2D animation, from first look to finished master.',
      intro: 'OMC Visual builds sets, characters and assets in 3D, animates and renders them, and finishes the picture. It also makes 2D explainers, thumbnails and cover frames.',
      status: 'Taking briefs for explainers, short-form series and concept visuals.',
      services: [
        {
          title: 'Animated explainers',
          text: 'A subject explained in pictures: one question, followed through. 3D set pieces for the things that are easier to see than to describe, and 2D diagrams where a flat drawing is clearer.',
          get: ['Finished film, 16:9 or 9:16', 'Thumbnail or cover frame', 'Captions file'],
        },
        {
          title: 'Short-form series',
          text: 'A run of vertical Shorts built from one kit of sets, characters and looks, so every episode matches and each new one costs less to make than the first.',
          get: ['Episodes in 9:16', 'A reusable kit of assets and looks', 'Cover frame per episode'],
        },
        {
          title: 'Product and concept visuals',
          text: 'Stills and short shots of something that does not exist yet, or cannot be filmed: a product before it is built, a mechanism cut open, a place at a scale a camera cannot reach.',
          get: ['Key stills at full resolution', 'Short looping or turntable shots', 'Source frames on request'],
        },
        {
          title: 'Device and tape looks',
          text: 'Footage finished to look as though a particular device recorded it: a phone, a security camera, a camcorder, a worn VHS tape. Built from real capture and a finishing chain, not a filter.',
          get: ['Finished shots in the chosen look', 'A clean version without the look', 'Notes on the chain used'],
        },
        {
          title: 'Camera and motion from capture',
          text: 'Camera moves and body motion taken from real handheld capture, so animated shots carry the weight and small errors of a person holding a camera.',
          get: ['Shots animated to the captured motion', 'Clipping and foot-slide checks'],
        },
        {
          title: 'Thumbnails and packaging',
          text: 'The frame people see before they press play. Rendered as a still in its own right, at the size it will actually be shown.',
          get: ['1280 × 720 thumbnail', 'Vertical cover frame', 'Layered source on request'],
        },
      ],
      method: [
        ['Design lock', 'You approve look-development stills of the key sets, characters and assets before anything is animated.'],
        ['Look test', 'A few seconds of one shot, fully finished and checked on a phone, because that is where most people will watch it.'],
        ['Timing preview', 'A low-resolution preview of the whole piece, so pacing is settled before final rendering starts.'],
        ['Final render', 'Rendered as numbered frames that can resume from any frame, so a stopped render never means starting again.'],
      ],
      standards: [
        ['Software', 'Blender for 3D, with a real-time renderer for animation and a path tracer for key stills'],
        ['Frames', 'Numbered PNG sequences, kept until the job closes'],
        ['Master', 'ProRes master, plus an H.264 delivery file'],
        ['Sizes', '1920 × 1080 for 16:9, 1080 × 1920 for 9:16, others by brief'],
        ['Checks', 'Clipping, foot-slide and phone-screen checks before picture approval'],
        ['Assets', 'Commercial-use licences only, each one logged'],
      ],
      needs: [
        'What the piece has to explain or show, in a sentence or two',
        'Where it will be watched, and at what length',
        'A script, or the facts for us to write one from',
        'Any brand rules: colours, type, logo files',
        'Two or three references for the look you have in mind',
      ],
      faqs: [
        ['Do you use AI-generated video?', 'Where it gives the best result, yes. Generated shots go through the same look tests and finishing as rendered ones, and we tell you which shots they are. If you would rather have none, say so in the brief and we will quote without it.'],
        ['Can you match our existing brand?', 'Yes. Send colours, type and logo files with the brief. Brand rules are fixed at design lock, and we do not change them afterwards without asking.'],
        ['Do we get the source files?', 'The finished film and its master always. Frames, project files and reusable kits are listed in the statement of work, so it is agreed before the job starts.'],
        ['Do you film live action?', 'No. We capture handheld camera moves and body motion to drive animation, but we do not shoot live-action footage for release.'],
      ],
    },
    {
      id: 'sound',
      name: 'OMC Sound',
      kind: 'Voice, sound and mix',
      line: 'Narration, sound design and a mix that holds up on a phone speaker.',
      intro: 'OMC Sound casts and records voices, designs sound, selects music, and mixes and masters to the loudness each platform expects. It works on OMC Visual’s films and on picture made elsewhere.',
      status: 'Taking briefs for voiceover, sound design and mixing.',
      services: [
        {
          title: 'Narration and dialogue',
          text: 'AI voices, cast for the piece and auditioned before anything is recorded. Each narrator or recurring character keeps one fixed voice, so episode twelve sounds like episode one.',
          get: ['Narration or dialogue files', 'A recording log per take', 'Pickups in the same voice later'],
        },
        {
          title: 'Sound design and foley',
          text: 'The sounds a picture needs to feel real: footsteps, cloth, doors, machines, the room itself. Built to the frame from an event list, not laid on by ear afterwards.',
          get: ['Sound-effects stems', 'Sync to frame-accurate events'],
        },
        {
          title: 'Music selection',
          text: 'Music chosen for the piece and cleared for the use you need, with the licence recorded next to the track.',
          get: ['Selected and edited music', 'Licence record for each track'],
        },
        {
          title: 'Mixing and mastering',
          text: 'Voice, effects and music balanced, then mastered to the loudness target for where it will play, and checked on a phone speaker as well as headphones.',
          get: ['Final mix joined to your picture', 'Stems on request', 'A loudness report'],
        },
        {
          title: 'Device sound',
          text: 'Sound finished to match a device look: the thin microphone of a phone, the hum of a camcorder, the clipped speaker of a radio.',
          get: ['Treated mix', 'A clean mix alongside it'],
        },
      ],
      method: [
        ['Audition', 'You hear two or three options for each voice and each key sound, level-matched so the louder one doesn’t win by default.'],
        ['Event list', 'Sound is built from a frame-accurate list of what happens in the picture and when.'],
        ['Final mix', 'Mixed against the approved picture, never an earlier cut.'],
        ['Loudness check', 'Measured and reported, not judged by ear.'],
      ],
      standards: [
        ['Loudness', 'About −16 LUFS integrated for online video, other targets by brief'],
        ['True peak', 'At or below −1 dBTP'],
        ['Voices', 'Licensed for commercial use; voice, model and settings logged per take'],
        ['Real voices', 'On client work we never clone or imitate a real person’s voice'],
        ['Sources', 'Every sound and track logged with its source and licence'],
        ['Disclosure', 'AI voices are disclosed to you, and labelled where a platform requires it'],
      ],
      needs: [
        'The picture, locked, or the script if it is audio only',
        'Where it will play: platform, device, headphones or speakers',
        'How the voice should sound: age, pace, accent, warmth',
        'Any music you already hold a licence for',
        'Pronunciations of names, places and terms',
      ],
      faqs: [
        ['Are the voices AI?', 'Yes. Narration and dialogue are produced with licensed AI voices on a commercial plan. We tell you so, and we label it wherever a platform’s rules require a synthetic-media label.'],
        ['Can you use my voice, or a celebrity’s?', 'No. On client work we never clone or imitate a real person’s voice. We cast a voice that fits and keep it fixed for your project.'],
        ['Can you mix a film someone else made?', 'Yes. Send the locked picture and whatever audio exists. We need a list of what happens when, or we build one from the picture.'],
        ['What if we need a line changed after delivery?', 'Because the voice and its settings are logged per take, a pickup months later matches the original recording.'],
      ],
    },
    {
      id: 'games',
      name: 'OMC Games',
      kind: 'Interactive and games',
      line: 'Explanations people move through themselves, and assets ready for a game engine.',
      intro: 'OMC Games builds interactive pieces for the web, prepares 3D assets for game engines, and cuts trailers. It works from the same sets and assets OMC Visual builds for film.',
      status: 'Taking briefs for interactive web pieces and game-ready assets. Ask us about full game builds.',
      services: [
        {
          title: 'Paced animations',
          text: 'A 3D model the viewer steps through at their own speed, one idea per step, with the camera and labels moving to what matters. Runs in a browser on a phone, no app.',
          get: ['A single web file you can host anywhere', 'Works with touch, mouse and keyboard', 'Help text and reduced-motion support'],
        },
        {
          title: 'Interactive lessons and simulations',
          text: 'A situation the viewer plays through: make a choice, see what follows. Good for subjects where the consequences arrive later than the decision.',
          get: ['A single web file', 'The model and rules written up', 'Embeds in your own site'],
        },
        {
          title: 'Calculators and tools',
          text: 'A tool that runs the viewer’s own numbers and shows the working, so the answer can be checked rather than trusted.',
          get: ['A single web file', 'The formulas documented', 'Tested against worked examples'],
        },
        {
          title: 'Game-ready assets',
          text: 'Sets, props and characters prepared for a game engine: sensible polygon counts, clean materials, the scale and pivots an engine expects.',
          get: ['Assets in the format your engine imports', 'A list of what each asset is licensed for'],
        },
        {
          title: 'Trailers',
          text: 'A trailer for a game or interactive piece, cut from the piece itself with picture from OMC Visual and sound from OMC Sound.',
          get: ['Trailer in 16:9 and 9:16', 'Thumbnail'],
        },
      ],
      method: [
        ['Design lock', 'You approve what the piece teaches or does, step by step, before it is built.'],
        ['First playable', 'A rough version you can click through, to settle the order and the pacing.'],
        ['Device test', 'Checked on a phone, a laptop and a large screen, with touch and with a keyboard.'],
        ['Hand-off', 'Delivered as files you host yourself. Nothing phones home.'],
      ],
      standards: [
        ['Web pieces', 'Self-contained HTML that runs in a current browser, no install'],
        ['Input', 'Touch, mouse and keyboard, with visible focus'],
        ['Motion', 'Respects the viewer’s reduced-motion setting'],
        ['Privacy', 'No tracking built in, and no data leaves the viewer’s device'],
        ['Assets', 'Commercial-use licences only, each one logged'],
      ],
      needs: [
        'What the viewer should understand or be able to do afterwards',
        'Who it is for, and what device they will use',
        'The facts, figures or rules the piece has to get right',
        'Where it will live: your site, a platform, an engine',
      ],
      faqs: [
        ['Can we host the piece on our own site?', 'Yes. Web pieces are delivered as files you host yourself, and they can sit inside one of your pages.'],
        ['Do you build full games?', 'We build interactive web pieces and prepare assets for engines now. A full game build is a larger job: tell us what you have in mind and we will say plainly whether we are the right studio for it.'],
        ['Which engines do you prepare assets for?', 'Tell us the engine and its import format in the brief. We confirm the format at design lock, before any assets are built.'],
        ['Will it work on a phone?', 'Yes. Every piece is tested on a phone first, with touch, before it is tested on anything larger.'],
      ],
    },
  ],

  /* ---------------------------------------------------------------------
     THE GATES — how every job runs. client: true marks a gate you sign.
     lead: 'office', 'visual', 'sound' or 'you'.
     --------------------------------------------------------------------- */
  gates: [
    { name: 'Intake',            lead: 'office', text: 'The job is logged, given a permanent ID and a folder. Nothing is built before this.' },
    { name: 'Brief',             lead: 'you',    client: true, text: 'Premise, format, length, style references, sound approach, and what can and cannot be used.' },
    { name: 'Script lock',       lead: 'you',    text: 'Script, shot plan and asset list. If we are writing, you approve the script here.' },
    { name: 'Design lock',       lead: 'visual', client: true, text: 'Look-development stills of the key sets, characters and assets.' },
    { name: 'Look test',         lead: 'visual', text: 'A few seconds of one shot, fully finished, checked on a phone.' },
    { name: 'Voice and sound audition', lead: 'sound', text: 'Voice takes and two or three options per cue, level-matched.' },
    { name: 'Timing preview',    lead: 'visual', client: true, text: 'A low-resolution preview of the whole piece, with the event list for sound.' },
    { name: 'Final render',      lead: 'visual', text: 'Numbered frames, resumable from any frame.' },
    { name: 'Picture approval',  lead: 'visual', text: 'The stitched final picture, checked against the preview you approved.' },
    { name: 'Final mix',         lead: 'sound',  text: 'The mix, synced from the event list and joined to the approved picture.' },
    { name: 'Release check',     lead: 'office', client: true, text: 'Final checks, then the master and the licence log are handed to you.' },
    { name: 'Closeout',          lead: 'office', text: 'What went well and what did not is written down and filed, so the next job starts ahead.' },
  ],

  /* ---------------------------------------------------------------------
     STANDARDS — the short list shown on the home page.
     --------------------------------------------------------------------- */
  standards: [
    ['−16 LUFS', 'Loudness target for online video, measured and reported.'],
    ['≤ −1 dBTP', 'True-peak ceiling on every mix.'],
    ['ProRes', 'A master file with every film, as well as the delivery file.'],
    ['_r01, _r02', 'Every revision gets a new number. Nothing is overwritten.'],
    ['Licence log', 'Every asset, sound and track listed with its source and licence.'],
    ['Disclosed', 'AI voices and generated shots are named to you, and labelled where required.'],
  ],

  /* ---------------------------------------------------------------------
     WORK — shipped pieces. Order here is the order shown.
     houses: which houses worked on it.  youtube: the letters after
     watch?v= or shorts/ .  img: a file in assets/work/.
     wide: true for 16:9 films, false for 9:16 Shorts.
     --------------------------------------------------------------------- */
  work: [
    {
      id: 'vending', wide: true, kind: 'Film', length: '18:33', brand: 'Praxis',
      title: 'How to build and grow a vending machine business',
      text: 'Follows every coin from the slot to what is actually left, down one income statement.',
      did: 'Animation, narration, sound and mix',
      houses: ['visual', 'sound'], youtube: 'HiAUCtSxsF4', img: 'HiAUCtSxsF4.jpg',
    },
    {
      id: 'annex-1', wide: true, kind: 'Fiction series', length: '11:35', brand: 'Authorized Personnel',
      title: 'Annex Tapes: Lower Concourse Exploration, Vol. 1 of 2',
      did: 'Animation, voices, sound design and mix',
      houses: ['visual', 'sound'], youtube: '5KzG7pa-aJ8', img: '5KzG7pa-aJ8.jpg',
    },
    {
      id: 'banks', wide: true, kind: 'Film', length: '8:07', brand: 'Praxis',
      title: 'How banks profit when you’re broke',
      text: 'Follows one failed payment through the banking system, fee by fee.',
      did: 'Animation, narration, sound and mix',
      houses: ['visual', 'sound'], youtube: 'Y_6ziJl_Hgo', img: 'Y_6ziJl_Hgo.jpg',
    },
    {
      id: 'million', wide: true, kind: 'Film', length: '4:46', brand: 'Praxis',
      title: 'How to grow your money to $1,000,000',
      text: 'What is left after the bills, and how long it takes compounding to outgrow what you put in.',
      did: 'Animation, narration, sound and mix',
      houses: ['visual', 'sound'], youtube: '1De5oRQtirM', img: '1De5oRQtirM.jpg',
    },
    {
      id: 'annex-2', wide: true, kind: 'Fiction series', length: '8:46', brand: 'Authorized Personnel',
      title: 'Annex Tapes: Lower Concourse Exploration, Vol. 2 of 2',
      did: 'Animation, voices, sound design and mix',
      houses: ['visual', 'sound'], youtube: 'calbGImtwK0', img: 'calbGImtwK0.jpg',
    },
    {
      id: 'ffa-1', wide: true, kind: 'Fiction series', length: '7:53', brand: 'Authorized Personnel',
      title: 'Found Footage Analysis, Vol. 1',
      did: 'Animation, narration, sound design and mix',
      houses: ['visual', 'sound'], youtube: 'ZNsiTC7YIUU', img: 'ZNsiTC7YIUU.jpg',
    },
    {
      id: 'paycheque', kind: 'Course lesson', brand: 'Praxis',
      title: 'Your first paycheque, explained',
      text: 'Lesson 1 of a 26-part course built from one kit, about 30 seconds a lesson.',
      did: 'Series kit, animation, narration and mix',
      houses: ['visual', 'sound'], youtube: 'Arl3lsiC-Ec', img: 'Arl3lsiC-Ec.jpg',
    },
    {
      id: 'turbine-bar', kind: 'Fiction Short', brand: 'Authorized Personnel',
      title: 'The Lachelle Wind Turbine Bar',
      did: 'Animation, sound design and mix',
      houses: ['visual', 'sound'], youtube: '8-VA_bTE1Jg', img: '8-VA_bTE1Jg.jpg',
    },
    {
      id: 'vending-math', kind: 'Short', brand: 'Praxis',
      title: 'Before you start a vending machine business, do this math',
      text: 'Part 1 of a three-part series cut alongside the film.',
      did: 'Animation, narration and mix',
      houses: ['visual', 'sound'], youtube: 'hXK69qDDJxc', img: 'hXK69qDDJxc.jpg',
    },
    {
      id: 'contact', kind: 'Fiction Short', brand: 'Authorized Personnel',
      title: 'Response: Contact',
      did: 'Animation, voices, sound design and mix',
      houses: ['visual', 'sound'], youtube: '3FzJEYcIYCw', img: '3FzJEYcIYCw.jpg',
    },
    {
      id: 'avalanche', kind: 'Short', brand: 'Praxis',
      title: 'Debt avalanche: pay off debt faster without earning more',
      text: 'One method, shown as a physical model.',
      did: 'Animation, narration and mix',
      houses: ['visual', 'sound'], youtube: 'aNwm2ZJ0gZs', img: 'aNwm2ZJ0gZs.jpg',
    },
    {
      id: 'sky-high', kind: 'Fiction Short', brand: 'Authorized Personnel',
      title: 'Sky High Rivers Resort Incident',
      did: 'Animation, sound design and mix',
      houses: ['visual', 'sound'], youtube: 'NFpNWDojkqQ', img: 'NFpNWDojkqQ.jpg',
    },
    {
      id: 'utilization', kind: 'Short', brand: 'Praxis',
      title: 'Why your credit score drops when you pay on time',
      text: 'Two factors that tell different stories, side by side.',
      did: 'Animation, narration and mix',
      houses: ['visual', 'sound'], youtube: '9qHivQhgQdQ', img: '9qHivQhgQdQ.jpg',
    },
    {
      id: 'dreamscape', kind: 'Fiction Short', brand: 'Authorized Personnel',
      title: 'Dreamscape Waterpark Resort Exploration',
      did: 'Animation, sound design and mix',
      houses: ['visual', 'sound'], youtube: 'V2cUz6D5SzI', img: 'V2cUz6D5SzI.jpg',
    },
    {
      id: 'lending', kind: 'Short', brand: 'Praxis',
      title: 'Banks don’t lend you existing money',
      text: 'One $100,000 loan, followed from approval to profit.',
      did: 'Animation, narration and mix',
      houses: ['visual', 'sound'], youtube: 'opPbZTek1sk', img: 'opPbZTek1sk.jpg',
    },
    {
      id: 'dividends', kind: 'Short', brand: 'Praxis',
      title: 'How dividends make you money on autopilot',
      text: 'Reinvestment shown as a loop that grows each time round.',
      did: 'Animation, narration and mix',
      houses: ['visual', 'sound'], youtube: 'timzBGE397c', img: 'timzBGE397c.jpg',
    },
    {
      id: 'bread', wide: true, kind: 'Paced animation', brand: 'Praxis',
      title: 'Why is everything so expensive?',
      text: 'A loaf of bread, the chain that makes it, and what happens to the price when something changes. Stepped through in 3D, in a browser.',
      did: 'Interactive design and build',
      houses: ['games'], url: 'https://praxis.oakridgepartners.ca/#/interactive/pa001',
      poster: { fig: '$3.40', line: 'It used to be $3.00' },
    },
    {
      id: 'insurance', wide: true, kind: 'Interactive lesson', brand: 'Praxis',
      title: 'When the paycheque stops, what does insurance actually pay?',
      text: 'One household, a sudden loss, and which kinds of cover respond.',
      did: 'Interactive design and build',
      houses: ['games'], url: 'https://praxis.oakridgepartners.ca/#/interactive/insurance-types',
      poster: { fig: '$50,000', line: 'a year of income, gone' },
    },
    {
      id: 'year', wide: true, kind: 'Simulation', brand: 'Praxis',
      title: 'Can you survive the ups and downs of the year?',
      text: 'Twelve months of decisions, some of which come back months later.',
      did: 'Interactive design and build',
      houses: ['games'], url: 'https://praxis.oakridgepartners.ca/#/interactive/budget-simulator',
      poster: { fig: '12', line: 'months, one budget' },
    },
    {
      id: 'calculator', wide: true, kind: 'Tool', brand: 'Praxis',
      title: 'A calculator that shows where every payment goes',
      text: 'Loans, mortgages, savings and debt payoff, with the working shown.',
      did: 'Tool design and build',
      houses: ['games'], url: 'https://praxis.oakridgepartners.ca/#/calculator',
      poster: { fig: '8%', line: 'became 25% more' },
    },
    {
      id: 'kin-demo-race', wide: true, kind: 'Race simulation', length: '0:51', brand: 'Kinematic',
      status: 'In development · silent preview',
      title: 'Kinematic Ballistic Cup: demo race',
      did: 'Physics simulation, broadcast graphics and automatic cut',
      houses: ['games'], video: 'kinematic-demo-race.mp4', img: 'kinematic-demo-race.jpg',
    },
    {
      id: 'kin-gap-turret', wide: true, kind: 'Race simulation', length: '1:01', brand: 'Kinematic',
      status: 'In development · silent preview',
      title: 'Kinematic Ballistic Cup: gap and turret test',
      did: 'Physics simulation, broadcast graphics and automatic cut',
      houses: ['games'], video: 'kinematic-gap-turret.mp4', img: 'kinematic-gap-turret.jpg',
    },
  ],

  /* ---------------------------------------------------------------------
     QUESTIONS — shown on the process and start pages.
     --------------------------------------------------------------------- */
  faqs: [
    ['What does a project cost?', 'Every project is quoted from a written scope: what is being made, how long it is, how many revision rounds each gate includes, and what you receive at the end. Send a brief and we will reply with questions or a quote.'],
    ['How long does a project take?', 'It depends on length and how much has to be built from nothing. A Short made from an existing kit is quick; the first film in a new look is not. The quote includes a schedule with a date for each gate you sign.'],
    ['How many revisions do we get?', 'Revisions happen at the gates. The statement of work says how many rounds each gate includes. Changing something a gate has already locked is possible, but it is quoted as new work.'],
    ['Who owns the finished work?', 'Ownership of the finished piece, the assets and any reusable kit is set out in the statement of work before the job starts, so there is nothing to argue about at delivery.'],
    ['Do you use AI?', 'Yes, and we say where. Voices are AI, on a commercial licence. Generated video is used where it gives the best result. Both are disclosed to you and labelled where a platform requires it. We never clone or imitate a real person’s voice on client work.'],
    ['Can we hire just one house?', 'Yes. A job can use one house or all three. Either way you deal with one studio office, one schedule and one invoice.'],
    ['What do you not do?', 'Live-action shooting for release, brand strategy, and running or publishing to your channels. We make the piece; you publish it.'],
  ],

  /* ---------------------------------------------------------------------
     THE BRIEF FORM — the choices offered on the Start a project page.
     --------------------------------------------------------------------- */
  brief: {
    kinds: [
      'Animated explainer', 'Short-form series', 'Product or concept visuals', 'Device or tape look',
      'Thumbnails or packaging', 'Voiceover', 'Sound design and mix', 'Interactive web piece',
      'Calculator or tool', 'Game-ready assets', 'Trailer', 'Something else',
    ],
    lengths: ['Under 1 minute', '1 to 3 minutes', '3 to 10 minutes', 'Over 10 minutes', 'A series', 'Not a timed piece'],
    places: ['YouTube', 'Shorts, Reels or TikTok', 'Our website', 'A presentation or event', 'Inside a product or app', 'A game engine', 'Somewhere else'],
  },
};
