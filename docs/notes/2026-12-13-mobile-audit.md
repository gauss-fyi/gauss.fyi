# Mobile layout audit, December 13, 2026

The local build passed all 928 page and step checks. The release still needs a physical phone check. The audit covers the visitor experience. It excludes authenticated editing, device performance, screen reader behavior, and the Share endpoint.

## Coverage

The production sitemap listed 14 routes, including six walkthroughs with 39 steps. The local sitemap also included lessons behind feature flags. Each pass visited 27 routes and counted 116 distinct pages and walkthrough steps. The public paths ran against local content, so local tag counts and lists of lessons can differ from production.

| Viewport in CSS pixels | WebKit, light | Chromium, dark |
| --- | --- | --- |
| 320 × 568 | 116 passed | 116 passed |
| 400 × 814 | 116 passed | 116 passed |
| 844 × 390 | 116 passed | 116 passed |
| 768 × 1024 | 116 passed | 116 passed |

The automated pass used touch input and reduced motion. It checked page width, chart bounds, visible native controls smaller than 24 pixels on either side, uncaught page errors, and navigation through each walkthrough. It also exercised sorting and the return to the first step through Edit data. The size check is a screening tool. It does not measure individual SVG marks or certify accessibility.

## Findings and fixes

- At 400 pixels wide, the standard deviation and covariance grids kept a 640-pixel plot in a 336-pixel column. The page extended 272 pixels beyond the screen. Five public steps reproduced this. A single flexible column now limits the plots on narrow screens. Plots also measure their containers before first paint, including when a simulation finishes loading.
- Sticky data controls took up too much of the screen in landscape. They now scroll with the lesson on short screens. In portrait, the space above the Data label covers the text underneath. Edit data brings the first step back into view.
- Long labels, citations and large counts crowded or exceeded their containers. Labels can wrap, the count slider gets its own row on narrow phones, and table sorting controls and range inputs have larger tap areas.
- Long equations and wide tables can still require horizontal scrolling inside their own panels. The rest of the page stays in place.

Additional touch checks covered selecting a deviation, redrawing, rotating, changing subjects, plotting 100 observations, adding 10,000 samples, resetting through a sample-size change, and displaying a count of 10 million.

## Repeat the checks

With the local app running and current assets built, install the two browser engines once. Then run the mobile checks.

```sh
npx playwright install chromium webkit
npm run check:mobile
```

To limit the local check to published routes, use the public sitemap.

```sh
npm run check:mobile -- http://127.0.0.1:8100 https://gauss.fyi/sitemap.xml
```
