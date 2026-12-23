# PaperPath

Every document deserves to be understood.

PaperPath turns a scanned completed form into a source-linked document you can navigate, review, read aloud, and export. It is designed for the ForgeHacks AI for Social Good track.

## Run locally

Install Node.js 22.13 or newer, then run these commands from the PaperPath repository root.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the local address that Vite prints. Use **Open demo** or import a PNG, JPG, or single-page PDF up to 12 MB. Review the extracted fields against the original page before relying on them. Use **Download export** to save HTML, JSON, plain text, or a review report. Closing the page clears the active document and edits.

For a production build and local preview:

```powershell
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1
```

The static output is in `dist/`. Serve the application at the web origin root and configure the host to apply the same response headers as `vite.config.ts`. Build setup downloads pinned npm dependencies. OCR, PDF rendering, and inference use assets served from the application origin. Narration is available when the browser offers an English voice it reports as local.

## Reproduce and verify

```powershell
npm.cmd test
npx.cmd playwright install chromium
npm.cmd run build
npm.cmd run test:e2e
```

The [model card](MODEL_CARD.md) describes training, split design, and evidence. The [test report](TEST_REPORT.md) records executed checks. [Architecture](ARCHITECTURE.md), [security](SECURITY.md), and [limitations](LIMITATIONS.md) describe the application's scope and deployment requirements.

## Engineering audit

Use **Review queue → Add missing region** if OCR missed source text. Enter the region in page pixels or pick two corners. Select a role and optional link, then save the manual transcription. The editor can remove manual regions and undo the latest addition or removal.

The browser challenge, build verification, and remaining manual checks are linked from [the audit report](AUDIT_REPORT.md).

## Competition build

Open **Review completeness** to select unresolved items and jump to their sources. Counts describe the current extraction and may overlap. For a fictional walkthrough, use **Open demo**, **Try challenging form**, or **Try local JPG**. To reproduce warmed offline use, analyze one image while online, disconnect the open tab and choose a local file from disk.

Read the [competition handoff](PROMPT_4_HANDOFF.md) for the independently measured challenge, demo script, and submission checklist.

### Release evidence

On the same 30 synthetic regression scans, the competition model achieved 98.13% accepted-link precision, 65.63% recall and 78.65% F1. Entity macro F1 declined from 72.49% to 66.36% compared with the audited model. On 12 separately authored synthetic scans, the competition model achieved 94.12% precision, 54.24% recall and 68.82% accepted-link F1. [Benchmark comparison](BENCHMARK_COMPARISON.md)

See [static hosting configuration](RELEASE_DEPLOYMENT.md), [release provenance](RELEASE_PROVENANCE.md) and [submission status](SUBMISSION_CHECKLIST.md). See the [final release report](FINAL_RELEASE_REPORT.md) and [local demo](release-media/PaperPath-demo.mp4).
