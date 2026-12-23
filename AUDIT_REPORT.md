# PaperPath engineering audit

## High — One scan hid a substantial recall gap

**Reproduce.** Run the 30-scan challenge against the frozen original build. Review accepted link precision and recall, counting missed regions and links in the denominators.

**Cause.** The original OCR report described one synthetic form. Independent layouts create both semantic errors and OCR region splits and merges. The original entity model sees the region in isolation and uses a narrow geometric candidate filter.

**Response.** Preserved the original benchmark files and model. Reproduced annotated scores in isolation and authored a 36-form model development set and an independent 30-scan challenge. Evaluated contextual features and broader candidate geometry using development data before running the challenge. See [benchmark comparison](BENCHMARK_COMPARISON.md).

**Residual risk.** All evidence is synthetic. High model scores still require source review.

## High — OCR omissions could not be recovered

**Reproduce.** In the original review screen, select a form and attempt to add an answer that OCR omitted entirely. No add-region control was available.

**Cause.** Edits were tied to existing OCR IDs, and an empty OCR result could prevent the scan from reaching review.

**Fix.** Review now accepts a manually transcribed, bounded source box using numeric coordinates or two page corners. Manual entities have distinct provenance and null model scores. They can be linked, removed and undone. Valid pages with zero OCR regions remain reviewable.

## Medium — Offline behavior relied on incidental browser caching

**Reproduce.** After loading the app, run an analysis, disconnect and import another local scan. Worker startup needs code, WebAssembly and language resources.

**Fix.** Production builds include a worker that caches previously fetched resources from a versioned allowlist of compiled and same-origin runtime URLs. Document bytes and metadata stay outside Cache Storage. Cold start, reload and resources absent from a warm run remain separate cases.

## Medium — Defense-in-depth depended on preview configuration

**Fix.** The build now generates a deployable `_headers` manifest from the same policy as preview. Exports also declare a standalone content policy. The importer checks a PNG animation declaration before native decode. Unsupported or malformed document data remains untrusted throughout the pipeline.

**Residual risk.** The target host must actually apply the headers to pages and worker scripts. Native image and PDF decoding remain in the browser trust boundary. Processing deadlines are cooperative around browser-managed work.

## Medium — Development dependency advisory

Pillow 13.0.0 remains affected by GHSA-rr9w-vmjp-9cg9. PyPI and OSV listed no available patched release at audit time. Its isolated fixture generator draws original RGB images, uses no ImageMath and takes no uploaded inputs. It is absent from the browser runtime. [OSV advisory](https://osv.dev/vulnerability/GHSA-rr9w-vmjp-9cg9)

## Additional verification

No Git repository was available. A source and original report checkpoint was copied to a dedicated temporary directory before edits. Manual validation of screen readers, audible speech and physical devices remains pending. Use [manual verification](MANUAL_VERIFICATION.md) and [executed tests](TEST_REPORT.md).
