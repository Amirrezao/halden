# Baseline audit, December 2026

The numbers every later upgrade stage is measured against. Taken on the site as it was before the upgrade (plain JavaScript bundle, prerendered HTML).

## Method

- **Lab profile (mobile):** 412 × 823 viewport at 1.75× density, CPU slowed 4×, network at 150 ms latency, 1.6 Mbps down and 750 kbps up. This is the same profile Lighthouse uses for its mobile score.
- **Runs:** median of 3 cold loads per page (cache disabled), plus one unthrottled desktop load at 1440 × 900.
- **Metrics:** FCP and LCP from paint timing, CLS with session windows, TBT from long tasks after FCP, and the slowest interaction (event timing, a lab stand-in for INP).
- **Also recorded:** bytes by type, unused JS and CSS from coverage, console errors, structural accessibility checks (lang, alt text, names, labels, duplicate ids, one h1, a main landmark) and screenshots on six devices: iPhone 15, Pixel 7, Galaxy S24, iPad Pro 11, a 1440 px laptop and a 1920 px desktop.
- Google Fonts were blocked in the lab, so font loading is not included. Sizes are uncompressed; GitHub Pages serves text gzipped, where the script is 46 KB and the stylesheet 7 KB.
- Tool: `scripts/audit.ts` (`npm run audit`). The raw results are in `baseline.json`.

Lab numbers are not field data. They are a fixed yardstick for comparing stages.

## Results (mobile, median of 3)

| Page | FCP | LCP | CLS | TBT | Slowest interaction | Desktop LCP | Images | Requests |
|---|---|---|---|---|---|---|---|---|
| Home | 0.92 s | **5.01 s** | 0 | 27 ms | 24 ms | 0.20 s | 921 KB | 10 |
| Shop | 0.68 s | 0.68 s | 0 | 15 ms | 16 ms | 0.21 s | 715 KB | 9 |
| Guji Natural | 0.82 s | 2.10 s | 0 | 7 ms | 24 ms | 0.16 s | 179 KB | 5 |
| Huila Washed | 0.83 s | 1.64 s | 0 | 33 ms | 16 ms | 0.16 s | 132 KB | 5 |
| Nyeri AA | 0.81 s | 1.84 s | 0 | 32 ms | 24 ms | 0.14 s | 152 KB | 5 |
| Minas Daybreak | 0.82 s | 1.69 s | 0 | 8 ms | 16 ms | 0.15 s | 138 KB | 5 |
| Brew guide | 0.70 s | 1.95 s | 0 | 0 ms | 16 ms | 0.22 s | 120 KB | 4 |
| About | 0.63 s | **4.30 s** | 0 | 7 ms | 16 ms | 0.19 s | 706 KB | 9 |
| Subscription | 0.71 s | **3.87 s** | 0 | 0 ms | 24 ms | 0.17 s | 508 KB | 8 |
| Find my roast | 0.72 s | 0.72 s | 0 | 0 ms | 0 ms | 0.08 s | 0 KB | 3 |
| Bag | 0.69 s | 0.69 s | 0 | 0 ms | 16 ms | 0.16 s | 286 KB | 6 |
| 404 | 0.72 s | 0.72 s | 0 | 0 ms | 16 ms | 0.11 s | 0 KB | 3 |

Every page ships the same 170 KB script and 28 KB stylesheet. 59 to 71% of the script and 68 to 87% of the stylesheet is unused on any one page. No console errors and no structural accessibility issues were found.

## What stands out

1. **Home LCP is 5.0 s on a phone.** The largest paint is the hero background, `hero-roastery-1600.avif` (206 KB). The page preloads the 1600 px file for every screen size, so a phone downloads more than three times the pixels it needs.
2. **About (4.3 s) and Subscription (3.9 s)** are slow for the same reason: large photos and tiles that become the largest paint, with no small sizes for phones.
3. **One script for the whole site.** All page code loads everywhere. Stage 3 splits it per page.
4. **Layout is stable** (CLS 0 everywhere) and interactions are already fast (under 40 ms in the lab). These should stay that way.
5. **Bug found while testing:** typing in the checkout email field throws a console error (`setSelectionRange` is not allowed on email inputs). The field still works, but the error should go.

## Budgets for the upgrade

| Metric | Budget |
|---|---|
| LCP, mid-range phone | 2.0 s or less on every page |
| Slowest interaction (lab) / INP (field) | 150 ms or less |
| CLS | 0.05 or less |
| JavaScript before interaction, per page (gzipped) | 70 KB or less |
| First-load weight of the home page, without 3D | 1 MB or less |
| Fonts | 120 KB or less, subset |
