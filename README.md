# OMC Studio — website

The public site for OMC Studio, the production arm of Oakridge Media Company.
A static site. No build step: turn on GitHub Pages for this repository and it runs.

```
index.html          home
visual.html         OMC Visual
sound.html          OMC Sound
interactive.html    OMC Interactive (games.html only forwards to it)
work.html           shipped work
process.html        the twelve gates
about.html          the studio, AI use, scope, contact
start.html          the brief form
404.html            shown for addresses that don't exist
content.js          ALL the detail: houses, services, gates, standards, work, questions
assets/site.css     the look
assets/site.js      the engine that builds the detailed sections from content.js
assets/stage.js     the reel: the 3D sections that move as you scroll
assets/city.js      the city on the home page, built as the visitor scrolls
assets/vendor/      three.js, the 3D library the reel and the city use (served from this site)
assets/art/         drawn pieces: the footer skyline and stills of the city
assets/work/        still images for the work page
```

Each page holds its own heading and opening paragraph. Everything below that
is built from `content.js`, so most changes are an edit to that one file.

## Change the contact address or studio name
`content.js`, section `studio`. The address is used by the brief form, the
footer and every "Start a project" button. Two pages also carry it in their
own text as a fallback: search for the old address in `about.html` and the
other `.html` files and replace it there too.

## Add a piece of work
1. For a video, save a still image to `assets/work/` as a WebP file: 960 wide
   for a film, 540 wide for a vertical Short. WebP keeps the page light; a
   `.jpg` or `.png` also works, it is just several times larger.
2. In `content.js`, section `work`, copy an entry and change it:

```js
{
  id: 'short-name', wide: true,          // wide: true for 16:9, leave out for 9:16
  kind: 'Film', length: '8:07', brand: 'Praxis',
  title: 'The title',
  text: 'One sentence on what it is.',
  did: 'Animation, narration, sound and mix',
  houses: ['visual', 'sound'],           // which houses made it
  youtube: 'Y_6ziJl_Hgo',                // the letters after watch?v= or shorts/
  img: 'Y_6ziJl_Hgo.webp',               // the file in assets/work/
},
```

A video plays in place when the visitor presses play. For something that is
not a video (an interactive piece, a tool), leave out `youtube` and give it
`url: 'https://...'` and `img: 'a-screenshot.webp'` (960 by 540). The card then
opens the live piece. Without a screenshot, `poster: { fig: '$3.40', line:
'caption' }` shows a figure in its place.

For a clip kept on this site and not on YouTube, save the `.mp4` and a still
to `assets/work/`, then use `video: 'file.mp4'` in place of `youtube`. Add
`status: 'In development'` to mark a piece that is not finished; it shows as a
tag on the card.

The order of the list matters: the home page shows the first three wide
YouTube films, and each house page shows the first three wide pieces and the
first three Shorts for that house.

Only list work that is published and final. The one exception is Kinematic,
whose previews are shown and marked as in development.

## Add or change a service
`content.js`, section `houses`, under the house's `services`. Each has a
`title`, a `text` and a `get` list (what the client receives). It appears on
the house's page and in the home page service menu. No other file needs editing.

## What visitors see first, and what is folded away
The pages lead with work and the reel and keep text short. The detail is still
there, one click deeper: each house page has a "Full specification" block, and
the process page has "All twelve gates". Both open on click, and a link to a
service (for example `visual.html#short-form-series`) opens the block for you.

## Change a gate
`content.js`, section `gates`. `client: true` marks a gate the client signs.
The home and process pages show only the gates marked this way, and the
count in the heading follows automatically.

## The reel (the 3D sections that move as you scroll)
The home page and the three house pages each have a reel: a 3D stage that
stays in place while the visitor scrolls, with one caption per shot. It is
drawn live in the browser by `assets/stage.js`; none of it is video.

- **Change a caption:** edit the text inside the matching
  `<article class="beat" data-beat="...">` in the page's `.html` file.
- **Change which shots a page shows:** add or remove a whole `<article>`.
  The shots are `generate`, `build`, `look`, `drift`, `sound`, `master`,
  `interact`, `evaporate`, and a page can use any run of them in that order.
- `drift` is the car. There is no model file: `assets/stage.js` builds it.
  `carBody` stretches one smooth skin over cross-sections placed by a few
  curves (`carFloor`, `carBelt`, `carTop`, `carPlan`), so the shape is changed
  by moving points on those curves. `carSkin` paints the windows, shut lines,
  grilles and lamps onto that skin, and `carWheel` makes the wheels and brakes.
  The paint colour is `CAR_PAINT`. Where `drift` is a page's last shot the car
  comes to rest in view; otherwise it drives off past the camera.
- **Change colours, speed or shapes:** `assets/stage.js`. The camera position
  for each shot is the `POSE` list at the top.

Browsers that cannot draw 3D, and visitors whose device is set to reduce
motion, see the captions as a plain row of cards instead.

The reel is fetched only when it is needed: after the page has loaded, and
once a reel is within one screen of what the visitor is looking at.

The reel keeps itself smooth on whatever it is shown on. It starts at a
picture size the screen can afford (a 4K monitor is not drawn at full 4K),
times its frames, and steps down to a lighter picture if they run slow:
fewer pixels first, then smaller shadows, then none. The levels are the
`LEVELS` list in `assets/stage.js`. It also builds everything before its
first frame, so a shot does not stutter the first time it appears, and it
carries on if a phone drops the page's graphics while it is in the
background.

## The city (built as the visitor scrolls)
Below the three houses on the home page is a second 3D stage: an empty floor
is surveyed, crews and cranes arrive, towers go up, the lights come on, and
traffic and people fill the street. It is drawn live by `assets/city.js`;
none of it is video, and there are no model files.

- **Change the words:** in `index.html`, find `data-city`. Each
  `<article class="beat" data-beat="...">` is one stage (`plan`, `crew`,
  `raise`, `light`, `live`). Keep the `data-beat` names and their order.
- **Change what happens when:** the `STORY` list near the top of
  `assets/city.js` says which stretch of the scroll switches each thing on
  (survey lines, trucks, crews, cranes, towers, paving, lamps, windows,
  traffic, people). Sizes and speeds are the constants above it.
- **Change the look:** colours are at the top of each shader in
  `assets/city.js` (`GOLD`, `BLUE`, `GREEN`). Vehicles are described in
  `FLEET`; the layout of the blocks is in `plan()`.
- It loads and keeps itself smooth the same way the reel does, and it only
  draws while it is on screen.
- Visitors without 3D, or whose device is set to reduce motion, get a still
  picture and the five captions as cards. The stills are
  `assets/art/city-wide.webp`, `city-wide.jpg` and `city-tall.webp`. If the
  city's look changes, they should be taken again from the last stage.

## Drawn pieces around the site
- A line-drawn skyline stands on the footer of every page. It is one file,
  `assets/art/skyline.svg`, placed by the `.foot::before` rule in
  `assets/site.css`. Remove that rule to take it away.
  It stands in the empty lower margin of the closing band ("Tell us what
  it has to do"). A page that does not end with that band needs
  `class="ends-plain"` on its `<main>` tag, as `start.html` and `404.html`
  have, so the drawing gets room of its own and does not cover the text.
- The Visual page ends with four stills from the city build
  (`assets/art/build-*.webp`), under "One scene, from plan to place".

## Motion between and within pages
- Links, buttons and cards fade when pointed at, and buttons give slightly
  when pressed. Moving from one page to the next cross-fades in browsers
  that support it. All of it is in the "Motion" block at the end of
  `assets/site.css`, and all of it is off for visitors whose device is set
  to reduce motion.
- A page starts loading the moment a link to it is pointed at or pressed
  (the last lines of `assets/site.js`), so it opens at once. Only this
  site's own pages are fetched this way.
- Each page ends with `<i id="built" hidden></i>` and names it in a
  `<link rel="expect">` line in its `<head>`. Together they hold the
  cross-fade until the page is built. A new page needs both lines.

`assets/vendor/three.min.js` is not the whole three.js library. It is a
cut-down copy (version 0.188) that holds only the parts `assets/stage.js`
and `assets/city.js` use, which makes it about a quarter smaller. If either starts using
another part of three.js (anything written `THREE.Something` that it did not
use before), it will stop with "is not a constructor" until the copy is
rebuilt. To rebuild it, in an empty folder, with Node.js installed:

```bash
npm install esbuild three@0.188.0
```

```bash
echo "export { $(grep -oh 'THREE\.[A-Za-z0-9_]*' /path/to/assets/stage.js /path/to/assets/city.js | sort -u | sed 's/THREE\.//' | paste -sd, -) } from 'three';" > entry.js
```

```bash
npx esbuild entry.js --bundle --minify --format=esm --target=es2020 --legal-comments=inline --outfile=three.min.js
```

Then copy the new `three.min.js` over `assets/vendor/three.min.js`.

## Fonts
Geist and Geist Mono are served from `assets/fonts/`, not from Google, so a
page does not wait on another address before it can show text, and no visitor
data goes to a font service. Their licence is `assets/fonts/LICENSE.txt`.

## The brief form
`start.html` builds an email from what the visitor types and opens it in
their own email app, addressed to the studio address. Nothing is sent to or
stored by the site, so there is no server to run and nothing to secure. The
studio address must be a working inbox before the site is shared.

The choices in the form's drop-downs are in `content.js`, section `brief`.

## If the site moves to its own domain

Each page's `<head>` names the site's full address in three places
(`og:url`, `og:image` and the canonical link), and `sitemap.xml` lists every
page by its full address. Replace `https://ostechar.github.io/OMC-Studios/`
with the new address in the `.html` files and in `sitemap.xml`.
`assets/share.png` is the picture shown when a link to the site is shared.

## Privacy
The site sets no cookies and loads no analytics. Fonts come from Google
Fonts. The 3D library is served from this site, not from another company. A video only loads from YouTube when the visitor presses play.

## If the site shows "content file didn't load"
The last edit to `content.js` has a typo: usually a missing comma between
entries or an unclosed quote. Undo the edit in GitHub's history and retry.
