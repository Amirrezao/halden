# Halden Coffee Roasters — Concept Coffee E-commerce

A concept e-commerce website for a fictional light-roast coffee brand, designed and built by **Amirreza Ashab** as a portfolio piece.

🔗 **Live demo:** https://amirrezao.github.io/halden/

## Overview
Halden is an imaginary specialty coffee roaster. The project explores a complete online shop experience — from discovering a coffee to subscribing, brewing and tracking a roast — built with TypeScript, HTML and CSS, with no frameworks or runtime dependencies.

## Highlights
- **Interactive 3D coffee bag** on every product page — drag or use arrow keys to rotate
- **Find my roast** — enter a batch code (try `HB-0114`) to see roast date, cup score and roast curve
- **Coffee quiz** that recommends three matches with a match percentage
- **Brew guide with a live timer**, plus a recipe for each coffee that opens the timer pre-set
- **Subscription dashboard** — skip, pause, swap coffee, change size, grind and frequency
- **Halden Rewards** — points, tiers, rewards and referrals
- **Origin map** — tap a pin to see the farm behind each coffee
- **Smooth page transitions** — the product photo morphs into the product page (View Transitions)
- **Dark mode** that follows the system setting, with a manual switch
- Shop filters, quick view, reviews, stock counter and personalised recommendations
- Three-step demo checkout (no payment is taken)

## Pages
Home · Shop · Product · Brew Guide · About · Find My Roast · Subscription · Bag · Checkout · Order Confirmation · 404

## Built with
- TypeScript in strict mode, with no framework and no runtime dependencies
- esbuild for bundling: ES modules split per page, content-hashed file names, and modulepreload hints written into each page
- Every page prerendered at build time in headless Chromium (Playwright), so the HTML arrives complete before any script runs
- Built and deployed by GitHub Actions to GitHub Pages
- Colour system in OKLCH: fixed primitives plus theme-aware semantic tokens; dark mode is a set of token values
- Stylesheet organised in cascade layers (tokens, reset, base, components, theme, motion)
- Metric-matched fallback fonts (size-adjust and ascent/descent overrides), so the web font swap does not shift layout; Instrument Serif self-hosted as a Latin-subset WOFF2
- Balanced headings and pretty paragraph wrapping (text-wrap)
- One motion system: duration, easing and distance tokens; a footer switch for reduced motion that follows the device setting until the visitor chooses (reduce, not remove: slides become fades)
- Directional page transitions: forward slides in from the right, back (Back link or browser back) from the left, with the header held still; view transition types where supported
- Shop filters and sorting, bag lines and the quick view animate with view transitions: cards glide to new places, the photo travels between card and dialog; keyed DOM morphing keeps each card's element
- Intent prefetch: a page's code and first photo load on hover (65 ms), focus or press; Data Saver and 2G skip idle preloading; product tiles are real links
- Checkout steps have their own addresses (details, delivery, payment): the browser's Back and the in-page Back both return to the previous step, the confirmation replaces the payment step, and checkout addresses opened without a bag fall back safely
- Build-time posters: each coffee's 3D bag is rendered in headless Chromium into a 1200 x 630 share image (scripts/posters.ts), ready to serve as the first frame of the WebGL bag later
- WebGL bag (three.js r187, vendored in vendor/three): a stand-up pouch built in code with kraft paper, printed label, foil and a degassing valve under studio lighting; it loads only when the 3D view is near the screen, renders on demand, pauses while a phone scrolls or when off screen, never resizes mid-scroll, and fades in over the CSS bag, which stays as the accessible fallback
- "Watch it roast" on the roast page: 200 beans change from green to brown along a light roast, coloured on the GPU in TSL with three.js's WebGPU renderer (falls back to WebGL 2); a slider and play button with live phase, time and temperature, usable without the scene
- AR: "View on your table" places the bag at life size on a real surface (WebXR immersive AR with hit test), offered only where the browser supports it
- Roast curve drawn by scrolling (CSS scroll-driven animation on a normalised path length), first crack appearing as the line reaches it, and a guide that reads any moment by pointer or arrow keys
- Flavour wheel in the shop, after the Coffee Taster's Flavor Wheel: families in the inner ring, our tasting notes outside; each segment is a keyboard-operable button that filters the coffees
- Batch artwork: each roast batch gets a generated picture (seeded from its code with FNV-1a and Mulberry32): one ring per roast minute, first crack marked, and a motif for each tasting note; described for screen readers and saveable as SVG
- Brew ratio calculator: start from the water you want or the coffee you have, set the ratio on a slider with a range for each brewer, and see what ends up in the cup once the wet grounds keep their share (about 2 g per gram for filter, 3 for immersion); typed amounts update live and accept a comma as the decimal mark
- Grind visualiser: a sample of grounds drawn to true relative scale for any size from 150 to 1,400 µm, with fines and boulders mixed in, the working range of each brewer, the texture it feels like and how much surface it gives the water
- Extraction compass: a 3×3 grid from sour to bitter and weak to strong, built as a radio group you can move across with the arrow keys; each square says what to change next and can apply it to the recipe
- From cherry to cup: a five-step scroll story that follows one batch (HB-0114) from the tree to the cup, built on CSS view timelines with a sticky stage, a five-part progress bar and a sea crossing whose day counter climbs as you scroll; it falls back to a plain illustrated list without scroll-driven animation, on small screens and with reduced motion
- Origin map: each farm's simplified sea lane through its export port, drawn when chosen, with typical days at sea to the UK, a text description of the map for screen readers and the same details as a table
- The full record: every field a specialty buyer looks for (producer, variety, process, altitude, harvest, grade, cup score, Agtron roast colour, batch), each piece of jargon behind an info button that opens a definition with the Popover API, and the same definitions together in a glossary
- What we paid: the price paid per pound set against the commodity price, the Fairtrade minimum and the specialty median, and where the money from one bag goes, as bars and as a table; prices paid are sample figures and labelled as such
- Brew sounds, off until turned on: a soft pour at each pouring step, a chime for the others and for the finish, and a burr grinder whose pitch follows the grind slider; all made in the browser with the Web Audio API, no audio files
- Timer vibration on Android phones, also off until turned on: one tap for a new step and a longer rhythm when the brew is done; the button only appears where vibration can work
- Shop cards that lay themselves out by their own width with container queries: picture beside the details when a card is wide, badges that stack instead of overlapping when it is narrow, and a short cascade as the cards arrive, timed with sibling-index()
- A four-question taste quiz, one question at a time, with real radio buttons, a clear error and focus that follows each step; your answers draw a radar of your taste, laid over the best match at the end, with a table version and a link that opens anyone straight onto the same result
- A three-step subscription builder (your coffee, how you brew, how much) that asks how you brew instead of which grind, works out how long a bag lasts at your cups a day and suggests the delivery gap that fits, with a running summary and nothing saved until you say so
- A subscription dashboard with a countdown to the next roast, a warning when bags would pile up or run short, and cancelling that takes one plain confirmation in a native dialog, with pausing offered beside it rather than in its way
- Native modal dialogs for the quick view and confirmations: focus trap, inert page, Escape and returning focus all come from the browser, with click-outside-to-close where supported
- Checkout errors after the GOV.UK pattern: an error summary that takes focus and links to each field, a specific message at each field tied to it for screen readers, "Error:" at the start of the page title, and autofill hints on every field
- A roast certificate for every batch: farm, roast, temperatures, colour and cup score with the batch's own artwork, a print style that fits it on one landscape A4 page, a share image drawn in the browser (SVG to canvas to PNG) that goes to the phone's share sheet or downloads on desktop, and a link that opens it; the order confirmation points to it
- Picks for you that stay on the device: off until turned on, then this browser remembers which coffees you open, what you add and what the taste quiz said, suggests one you have not tried with plain reasons why, shows exactly what it remembers and forgets all of it in one click; nothing is sent anywhere
- Real content pages, each with its own address and prerendered HTML: the growers behind each coffee (who picks it, how the fruit is dried, what that does to the cup), a glossary of all 32 coffee words used on the site with links to where each one shows up, and a long-form guide to reading a coffee bag, worked through on our own label
- Structured data that matches what is on the page: Product offers with shipping and returns (also written out in a Delivery and returns panel), stock-aware availability, an Article, a DefinedTermSet for the glossary, places with coordinates for the growers and breadcrumbs; no review markup, because the reviews are samples
- Ready for browser agents (WebMCP, in Chrome's origin trial): the batch lookup and checkout details forms are declared as tools with described fields, and seven shop actions (find coffees, get one, match a taste, add to the bag, view it, open it, look up a batch) are registered as tools that call the same code as the buttons; the tools file only downloads where the browser supports it, and paying is never a tool
- A behind-the-scenes page: eight decisions with the reason for each and links to see them working, a diagram of how a click becomes a page, the stack, and numbers measured from the production build
- Accessibility checked against WCAG 2.2 AA with a scripted audit (tests/a11y.ts) over 14 pages in light, dark, phone and high-contrast setups: names and labels, headings and landmarks, target size, text contrast against the real background behind each line, and a focus ring that is visible and never hidden under the sticky header
- Three display switches in the footer, each following the device setting until the visitor chooses: reduce motion; more contrast (stronger greys, solid edges, underlined links, no frosted glass, a thicker focus ring); and save data (no 3D scenes, no prefetching, 640 px photos only), which also turns on for Save-Data; plus a forced-colours mode where pressed chips, switches and progress bars still show their state
- Fast to respond: the slowest tap on the site answers in 120 ms on a phone with a four-times slower CPU (good is under 200 ms), measured from the browser's own Event Timing entries; a click redraws only the regions of the page whose HTML changed, the theme switch changes a class instead of the page, and saving to storage waits until the new frame is painted
- The bag is kept between visits and shared by every open tab (localStorage with a storage-event sync), checked line by line when it is read back, and dropped after 30 days untouched
- Responsive, mobile-first layout, down to 320 px phones: header in two rows, one-line announcement
- Performance: AVIF/WebP images with JPG fallback, responsive sizes (phones preload the 640 px photo, larger screens the 1080 px one), lazy loading, cached shared assets, link prefetching
- A performance budget (budget.json) checked on every push: script, stylesheet and page sizes, the largest-paint image, lab LCP, CLS and TBT on every page, and the slowest tap
- Tested on every push in GitHub Actions: the main journeys, the accessibility audit, tap speed, Web Vitals and the budget in Chromium, plus every page and a shop-to-checkout journey in Firefox and WebKit (Safari's engine) on phone, tablet and desktop sizes
- SEO: per-page titles, descriptions and social previews, structured data, sitemap and robots.txt

## Project structure
```
src/core/       state, routing, rendering, events, catalogue data and shared UI
src/pages/      one module per page, each loaded only when that page is shown
src/scene/      the WebGL bag (three.js) and its small loader
src/styles/     colour tokens (OKLCH), font faces and the stylesheet, in cascade layers
public/fonts/   self-hosted font files: Latin WOFF2 subsets of all three families
src/main.ts     start-up
public/         images and files copied to the site as they are
scripts/        build, prerender, local preview server and the lab audit
tests/          journeys (smoke), accessibility audit, tap speed (INP) and the cross-browser run
docs/audit/     baseline performance audit
```

## Development
Requires Node.js 22.18 or newer (scripts are TypeScript, run directly by Node).
```
npm install
npx playwright install chromium
npm run build        # bundle and prerendered pages in dist/
npm run preview      # http://127.0.0.1:8080/halden/
npm run typecheck
npm run audit        # lab performance audit of dist/
npm run test:a11y    # accessibility audit (run npm run preview first)
npm run test:inp     # tap speed on a throttled phone
npm run test:browsers -- --browser=webkit   # pages and journeys in one engine
npm run budget       # sizes against budget.json
```

## WebMCP origin trial
The agent tools turn on in Chrome builds that ship WebMCP, and in Chrome during its origin trial once the site carries a trial token. Register https://amirrezao.github.io for the WebMCP trial in Chrome's origin-trial console, then save the token in the repository under Settings > Secrets and variables > Actions > Variables as `WEBMCP_TRIAL_TOKEN`. The deploy workflow passes it to the build, which adds the trial tag to every page. Locally: `WEBMCP_TRIAL_TOKEN=... npm run build`.

## Credits
- Fonts: Bricolage Grotesque, Instrument Serif and DM Mono (SIL Open Font License), served from this site as Latin WOFF2 subsets

## Note
Halden Coffee Roasters is a fictional brand created for demonstration purposes only. Product reviews are sample content written for the concept. The checkout is a demo — no payment is taken and no data is sent anywhere.

## License
© 2026 Amirreza Ashab. All rights reserved. See [LICENSE](LICENSE).
