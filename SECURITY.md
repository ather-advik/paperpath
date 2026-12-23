# Security and privacy

The browser processes files locally. The application has no upload endpoint, telemetry, account, or document database. Runtime assets are same-origin. Browser and hosting behavior, including standard HTTP access logging, is outside the application.

## Input handling and bounds

PNG and JPEG dimensions are verified before decoding. PDF.js loads a byte array, rejects multi-page inputs, and renders a bounded page to canvas with annotations and XFA disabled. The application does not open PDF links, execute PDF actions, or expose embedded attachments. A processing deadline and explicit cancellation bound ordinary work. The browser's native image codecs and PDF worker remain part of the trusted runtime. Limits lower memory exposure but cannot bound every intermediate operation inside those components.

React renders OCR text as plain text. HTML exports escape document text and include no script or external resources. The application requests only English voices that the browser identifies as local. The browser and OS are responsible for the accuracy of voice metadata.

## Static hosting

Apply the response headers from `vite.config.ts` to the production origin, including worker scripts. The content policy confines script, worker and connection origins, permits WebAssembly for local OCR, and blocks embedding, plugins and form submission. Inline styles support precise evidence overlays. Use an isolated origin for hosting because same-origin content shares the policy's trust boundary.

`npm audit` checks current npm advisory records. Its output reflects the installed lockfile and advisory feed at audit time. Track future dependency updates and rerun verification. See the test report for executed checks.

## Dependency review

The final npm lockfile reported zero vulnerabilities through the npm audit feed. Runtime package metadata lists Apache-2.0, MIT, and BSD-2-Clause dependencies. React, React DOM, Tesseract.js, the OCR core, and PDF.js license notices are copied into the build. PDF.js font notices ship with the packaged font assets. Tesseract English trained data comes from the Apache-2.0 Tesseract data distribution, with an MIT license declaration on its npm packaging. The MPL-2.0 dependencies in the lockfile belong to the build and test toolchain.

The PyPI version advisory feed reported [GHSA-rr9w-vmjp-9cg9](https://osv.dev/vulnerability/GHSA-rr9w-vmjp-9cg9) for Pillow 13.0.0. No fixed version was available in that feed during verification. Pillow is a development-only dependency that draws generated RGB test forms and writes fixture files. That path uses no ImageMath operations and loads no user-supplied images. Browser document processing does not include Pillow. The other pinned Python packages returned no advisories from the version feed.

The audited production build emits `dist/_headers` for static hosts that support this format. For other hosts, map the same rules to their header configuration before deployment. The production runtime service worker stores compiled OCR and PDF assets in Cache Storage, with an explicit URL allowlist. It does not cache requests for documents, uploads, navigation or exports. A previously warmed tab can use its cached runtime when disconnected, subject to browser storage availability.

The competition completeness categories and nearby-label suggestions are computed in memory from the current evidence graph. A suggestion changes an association only when the reviewer saves it. The demo buttons fetch fictional same-origin assets. An offline demonstration starts with a warmed runtime, then imports a local file without a sample request.
