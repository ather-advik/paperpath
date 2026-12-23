# PaperPath competition handoff

PaperPath reads one-page English PDF, PNG and JPEG scans locally. Its document workspace connects OCR regions and model-suggested links to their source pixels. Completeness review enumerates accepted links, tentative links, unlinked values, unanswered labels, text or roles that need checking, and manual regions. These groups describe the extracted evidence and may overlap. Nearby suggestions use page position and require confirmation. Manual additions retain their own provenance and can be removed or undone.

The research lab distinguishes the original and audited runs, the independent final evaluation, and the matched-input development comparison. The model uses contextual text and layout with unchanged confidence thresholds. See [model card](MODEL_CARD.md), [benchmark comparison](BENCHMARK_COMPARISON.md), [test results](TEST_REPORT.md), and [security report](SECURITY.md).

## Release and submission

The production build is a static bundle with a generated header manifest for supporting hosts. The actual host still needs its header and cache behavior checked. Screen-reader sessions, audible speech and physical-device verification are separate pending checks. No claims are made about real-world population accuracy or accessibility certification. [Manual verification](MANUAL_VERIFICATION.md)

The published ForgeHacks deadline is **December 27, 2026 at noon Eastern Time**. Confirm contestant eligibility, team list, and which work belongs to the event window. Provide the public video of at most three minutes, code repository and README, title and short description, track selection, and written approach and impact statement. The local project path does not establish when the implementation was created. The rules and overview use different kickoff/build-start wording, so compare the timeline against original project records and resolve ambiguities with organizers before submission. [Official rules](https://forgehacks-december-2026.devpost.com/rules) · [Official overview](https://forgehacks-december-2026.devpost.com/)

- [Devpost draft, technical diagram and judge FAQ](DEVPOST_DRAFT.md)
- [Three-minute demo and recording instructions](DEMO_SCRIPT.md)
- [Independent judging review and voluntary evaluation protocol](COMPETITION_REVIEW.md)
- [AI assistance disclosure](AI_ASSISTANCE.md)

The project has not been published, deployed, or submitted.

## Final evidence

On the same 30-scan regression suite, accepted-link F1 improved from 57.76% to 78.65%, and entity macro F1 declined from 72.49% to 66.36%. The final model accepted 105 correct links, 2 incorrect links and missed 55 of 160 expected. On 12 fresh fictional scans, accepted-link precision was 94.12%, recall 54.24%, and F1 68.82%, with 27 of 59 expected links missed. All 42 files processed. [Full benchmark comparison](BENCHMARK_COMPARISON.md)

- [Desktop workbench](evidence/competition/03-analyzed-workspace.png)
- [Completeness review](evidence/competition/05-review-recovery.png)
- [Mobile reader at 200%](evidence/competition/07-mobile-reader-200.png)
- [Research lab](evidence/competition/08-research.png)
- [Tablet workbench](evidence/competition/09-tablet-workbench.png)

Final verification passed the lockfile install, TypeScript production build, 11 unit tests and 14 Edge browser tests, with a separate WebKit OCR smoke. The final bundle includes both competition benchmark JSON files. See [test results](TEST_REPORT.md) for the earlier mobile overflow and its fix.
