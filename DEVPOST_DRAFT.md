# PaperPath

**Proposed track** · AI for Social Good

**Elevator pitch** · PaperPath turns one-page scanned forms into browser-local, source-linked information that people can read, review, correct and export when AI is uncertain.

## What inspired us

When a library or community organization shares a scanned form, a reader may have to zoom and pan just to match a label with the answer next to it. A screen reader cannot extract the text from an image-only page on its own. Converting the scan to text is useful, but it still leaves a practical question. Which answer belongs to which field, and where can I verify it on the page? [W3C guidance on OCR for scanned PDFs](https://www.w3.org/WAI/WCAG22/Techniques/pdf/PDF7)

## What it does

PaperPath accepts an English single-page PDF, PNG or JPEG and builds an interactive reading view. Select a value to locate its source on the image. See explicit counts of tentative links, unlinked values, labels without extracted values and manually added regions. Review a nearby label suggestion, correct an association, or add a source region that OCR missed. Manual additions retain their provenance, and reviewed results can be exported as HTML, JSON, or plain text. A reader can enlarge the text or use an available local operating-system voice.

People using assistive technology, people with low vision, and staff preparing readable alternatives to scanned forms are the intended users. The prototype could help someone verify a date, request number, or return location without transcribing a whole document. We have a [task-based evaluation protocol](COMPETITION_REVIEW.md#voluntary-impact-evaluation-protocol) for measuring that benefit with consenting users.

## How we built it

PDF.js renders the local page when necessary. A Tesseract.js worker estimates words and coordinates. Statistical models classify text regions and score plausible label–value associations using the text, position, and neighboring regions. The evidence graph stores the source boxes, OCR text, model links, and later reviewer edits separately. The workspace, reader, and exports use the same graph.

```mermaid
flowchart LR
  S["Local scan"] --> P["Page pixels"]
  P --> O["OCR text and boxes"]
  O --> M["Region and association models"]
  M --> G["Evidence graph"]
  G <--> R["Source-linked review"]
  G --> V["Reader and local voice"]
  G --> E["HTML, JSON and text exports"]
```

OCR and inference run inside the browser. On the audited preview, processing two images with a warmed runtime also worked after the browser context went offline. Asset loading and offline cold start are separate from that tested path. [Architecture](ARCHITECTURE.md) · [Security and privacy](SECURITY.md) · [Test evidence](TEST_REPORT.md)

## What we measured

The audited and final competition builds processed the same 30 simulated scans from ten fictional form families. The experiment matched annotated and extracted regions using source geometry and entity type. For relationships it counted exact label–value pairs, and missed pairs remained in the recall denominator.

- Entity macro F1 declined from 72.49% in the audited build to 66.36% in the competition build.
- Against the audited build on the same 30 scans, accepted-link precision rose from 93.06% to 98.13%, recall from 41.88% to 65.63%, and F1 from 57.76% to 78.65%.
- The competition build accepted 105 correct associations and 2 wrong associations. Another 55 expected associations were unaccepted.
- Word error was 0.85% on that suite. The competition build processed a scan in 965 ms at the median in the measured environment.

These are end-to-end results on fictional scans. Reliable transcription can coexist with weak association recovery, so PaperPath makes the source and uncertainty visible for human review. We have not measured real-world accuracy or completed a user study. [Benchmarks, raw counts and reproduction](BENCHMARK_COMPARISON.md)

## How we used AI coding tools

The project direction, acceptance criteria, and use case came from the entrant. Codex and specialized subagents assisted implementation, fictional fixtures, model experimentation, verification, and documentation. The application’s OCR and statistical models are separate from the AI agents used for development. [AI-assistance disclosure](AI_ASSISTANCE.md)

## Judge FAQ

**Does the tool decide whether the original form is complete?**  
It reports what the current extraction and review found. An unassociated label can mean that a field is blank, OCR missed a value, or the model failed to link information that is present. The original page is the reference.

**Can I use it with real documents today?**  
It is a prototype scoped to English one-page forms. Test it on fictional examples first and check all important values against the source. The automated accessibility checks cover specific states and browser settings. Manual screen-reader, audible playback, and physical-device validation remain on the checklist.

**What's different from an OCR or key-value extraction API?**  
The application presents extraction, reading and review together inside the browser. A person can jump to the source, resolve a candidate or add a region manually, then export an auditable result. OCR and key-value extraction are established techniques.

**How can I try it?**  
From the PaperPath project directory run `npm.cmd ci`, `npm.cmd run build` and `npm.cmd run preview` on Windows. Open the local URL and select a fictional demo. [Setup instructions](README.md)

## Submission fields for the entrant

**Event-window work.** Before submission, replace this paragraph with the work the team can document as added during the event. Describe what already existed, which changes were made during the event, and the evidence supporting the dates. See the [official submission rules](https://forgehacks-december-2026.devpost.com/rules).

Student team members, GitHub URL, live deployment URL, and public video URL are pending verification and approval. The [ForgeHacks overview](https://forgehacks-december-2026.devpost.com/#requirements) limits the demo video to three minutes.

## Latest independent challenge

The frozen competition build processed 12 of 12 newly authored synthetic scans. It accepted 32 correct and 2 incorrect relationships. Of 59 expected relationships, 27 were unaccepted. Precision was 94.12%, recall 54.24%, and accepted-link F1 68.82%. Entity macro F1 was 66.38%. The 12 new scans differ from the prior 30-scan suite, so their scores should be read as a separate evaluation. [Machine-readable challenge results](public/research/challenge-competition.json)

## Development challenges and next steps

Transcribing the words was easier than recognizing their roles and deciding which values belonged to which labels. The final model recovered more associations on identical regression documents, while classifying miscellaneous text less reliably. Completeness review and manual recovery give readers a way to inspect, fix and export affected regions. Next, measure task completion with consenting readers using their own assistive technology and evaluate lawfully sourced representative forms.

**Technologies.** TypeScript, React, Vite, Tesseract.js and WebAssembly, PDF.js, Python, scikit-learn, Vitest, Playwright and axe-core.
