# PaperPath test report

The production build, 9 Vitest tests and 11 Playwright tests passed on Windows with Node 22.15.0 and Microsoft Edge 159. Playwright used the production preview, a desktop Chromium viewport and a Pixel 7 emulated viewport. The final suite had zero failures and zero configured skips.

| Check | Result |
| --- | --- |
| Production build | TypeScript and Vite build succeeded |
| OCR and file validation | Word clipping, region splitting, confidence limits, format signatures and raster dimensions passed |
| Browser input | PNG, JPEG and single-page PDF processed through real local OCR. Multiple PDF pages, mismatched signatures and files over 12 MB were rejected |
| Browser recovery | A pending sample import could be canceled and followed by a successful JPEG import |
| Evidence and review | Python and TypeScript classifications and link scores agreed within the tested numerical tolerance. Keyboard and bidirectional selection, 150% coordinate alignment, manual relinking and source preservation passed |
| Export and local processing | JSON provenance and escaped HTML downloads passed. The analyzed browser flow recorded zero cross-origin HTTP requests. Preview returned restrictive response headers |
| Accessibility | Automated axe scans of empty and loaded reader views had zero violations for the configured WCAG A and AA tags. Visible keyboard focus, keyboard demo launch and 200% reader scaling passed |
| Narration | A controlled browser speech interface exercised local-voice selection, play, pause, resume and stop. The reader remained usable when zero local voices were reported |
| Research | Drag and drop processed the unseen fixture. The research UI loaded the measured artifacts and displayed the recorded relationship F1 |

Desktop workspace and reader captures and the mobile reader capture were inspected. The 200% mobile reader kept long names, controls and source evidence within the viewport. Test screenshots are written under `test-results/` when the browser suite runs.

## Observed OCR-to-evidence result

On the original, held-out fictional PNG, OCR had 0% word error over 37 words and 0% character error over 242 normalized characters. Entity F1 was 78.6%. The relationship model accepted three links, all correct, from five annotated relationships. Precision was 100%, recall 60% and F1 75%. The upload-to-result observation was 1,468 ms in the benchmark run. This is one synthetic example on one machine.

The entity model labeled “The Canal Handsaw” and “Old Mill Branch” as labels, so their two annotated relationships were absent. It labeled “Fictional example” as a value and the result showed it as unlinked. The empty “Return locker” field stayed empty. The artifact records the exact metric protocol. [OCR benchmark](public/research/ocr.json)

## Remaining validation

Manual screen-reader sessions, audible operating-system speech, physical mobile devices, alternate browser engines and external security review remain pending. The speech test uses a controlled browser interface. Automated accessibility evidence covers the states and rules named above. Evaluation beyond the fictional fixture suite requires a suitable independently collected dataset.

## Reproduce

From the PaperPath directory in PowerShell:

```powershell
npm ci
npm run build
npm test
$env:PAPERPATH_BROWSER = 'msedge'
npm run test:e2e
```

Use `npx playwright install chromium` and omit `PAPERPATH_BROWSER` to run with Playwright Chromium. Set `PAPERPATH_WRITE_BENCHMARK=1` to regenerate the browser benchmark, then rebuild to update the copy served by production preview.

## Engineering audit results

| Gate | Observed result |
| --- | --- |
| Starting build | Production build passed, with 9 unit and 11 browser checks |
| Audited clean installation | A fresh temporary project installed from the npm cache using the checked-in lockfile. TypeScript, production build and all 10 unit tests passed |
| Model parity | The original and contextual browser estimators matched their Python reference fixtures |
| Final Edge regression | 13 of 13 passed on desktop and emulated mobile with no configured skips |
| Independent challenge | 30 of 30 scans processed in both builds and neither challenge run observed a cross-origin HTTP request from its document workflow |
| Alternate engine | Playwright WebKit 27.2 processed the demo through local OCR and rendered the reconstructed workspace |
| Manual evidence | Keyboard creation, link selection, export provenance, overlay alignment at different viewport and zoom settings, removal and unchanged OCR text passed |
| Offline processing | Warmed local PNG analysis followed by JPG analysis in an offline browser context passed |
| Security | PNG metadata and existing parser bounds, preview header assertions, safe exports and historical npm audit with zero npm advisories |
| Visual checks | Desktop and mobile-emulated screenshots in `evidence/`, including review, source links, failed input and 200% reader text |

An earlier audit run failed on overlapping review controls, headless screenshot timeouts and a preview/build overlap. The manual editor now has a single accessible label control while adding a region. The final regression used GPU-disabled headless screenshots and an uninterrupted production preview. A first challenge execution also failed because screenshot/trace artifacts shared an output tree with another run. Its successful repeat isolated the artifact path and awaited export clicks and downloads together.

Manual screen readers, audible speech, physical-device orientation and offline cold start remain unverified. The alternate-engine smoke covered upload/OCR rendering only. No live host or external security review was used.

## Competition build, independent accessibility smoke

On the production preview in Windows with Edge 159.0.4402.78, I opened the bundled challenging form, selected **Labels without a value** by keyboard and activated **Return locker**. Its original source region became selected. Completeness at 768 px and 393 px, and the reader at 393 px with 200% text, each had zero horizontal document overflow and zero axe findings for the configured WCAG 2 A/AA and 2.1 AA rules. The observed analysis and review generated zero external HTTP(S) requests.

The browser reported eight local English speech voices. Voice availability alone cannot establish correct or audible playback. No screen reader was observed running during verification. Audible output, manual assistive-technology announcements, and physical-device interaction remain pending.

## Competition build verification

- Fresh npm install from the lockfile and local cache passed. TypeScript and production Vite build passed. npm audit returned zero reported npm advisories.
- Final run passed 11 unit tests, including all three Python-to-browser model parity references, and 14 Edge Playwright tests with no final failures or configured skips.
- The first 14-case run found mobile overflow in the demo chooser. The mobile grid placement was corrected and the same viewport assertion passed in the final run. An isolated design preview also hit a transient OCR timeout. The full browser suite and both measured scan runs completed successfully afterwards.
- Both synthetic benchmark runs completed with zero observed cross-origin HTTP requests. The suite also verified warmed offline processing, export provenance, safe input handling, and 200% reader scaling.
- Independent Edge 159 verification exercised keyboard source selection and human confirmation of a nearby suggestion at 768px. The review and 200% reader fit at 393px. Scoped axe WCAG A/AA checks in those states reported zero violations. WebKit completed an OCR and rendered-workspace smoke test.
- Nine final screenshots are in `evidence/competition/`. The desktop, tablet, 200% mobile reader and research lab were visually inspected.
- Audible speech, actual screen-reader operation, physical mobile hardware, consenting end-user sessions and production hosting remain pending. The browser reported local voices and automated tests exercised speech controls. No claim is made about audible output.

## Release candidate verification

- On Windows and Node 22.15.0, a fresh isolated installation via `npm ci --offline` installed 124 packages from the lockfile. All 11 unit tests passed, including historical, audited, and competition Python-to-browser parity fixtures.
- TypeScript and Vite built the release candidate with the fresh challenge displayed first. The staged runtime source, benchmark inputs, scripts, and tests matched the repository files by checksum.
- The Vercel response-header map matched the generated `_headers` manifest. The Vercel service-worker rule requested revalidation. The generated runtime cache allowlist included only bundled or static runtime assets. Five competition research artifacts in the build matched their source bytes.
- The npm audit endpoint reported zero npm advisories. The known research-only Pillow advisory is documented in [SECURITY.md](SECURITY.md).
- Verified benchmark totals from the frozen artifacts were 105 correct, 2 incorrect and 55 missed expected relationships on the 30-scan regression set, and 32 correct, 2 incorrect and 27 missed expected relationships on the separate 12-scan challenge. The 30-scan entity macro F1 fell from 72.49% to 66.36%.
- No remote host was verified during local release verification. Public HTTPS, production host response headers and cache behavior remain pending. Actual screen-reader, audible in-app narration and physical-device checks also remain pending.

The clean-install staging smoke passed all 14 Edge tests before the Research section reorder. On the exact reordered release build, Edge 159.0.4402.78 rendered the new challenge first and the same-scan regression comparison second. Both local public benchmark URLs served byte-identical JSON artifacts with the expected media type. The first full-suite attempt on the reordered build hit the local web server startup timeout and was retried with a longer isolated startup deadline.

WebKit 27.2 passed a clean-context smoke check of the bundled demo through local OCR to the reconstructed document on the reordered release build.
An earlier exact-build attempt hit staging timeouts. The retained isolated retry result recorded a pass with no failed test IDs.

## Standalone repository rerun

The clean lockfile install, TypeScript/Vite production build, and all 11 unit tests passed from `paperpath-release`. The exact Edge suite passed 12 of 14 checks. The 200% desktop reader check timed out while preparing the page, and the manual-region check timed out reading a download. Both passed on an unchanged failed-only retry, in 7.3 s and 10.0 s respectively. The WebKit attempt from this repository could not connect after the initial preview stopped. The earlier isolated release WebKit pass remains in this report. The recovered 174-second demo matched the original file and decoded without errors. Both downloadable benchmark files and the hosting header policy matched the production build.
