# PaperPath final release report

## Candidate

Version 0.1.0 is the prototype release. The trained model was frozen. The release puts the fresh independent challenge first in the Research Lab and adds Vercel configuration matching the generated security headers. The production bundle carries both latest benchmark artifacts. See [hosting verification](RELEASE_DEPLOYMENT.md) for the post-deployment checks.

## Benchmark evidence

| Synthetic suite | Processed | Accepted links, correct / wrong / missed | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Same 30-scan regression | 30 / 30 | 105 / 2 / 55 | 98.13% | 65.63% | 78.65% |
| Fresh 12-scan challenge | 12 / 12 | 32 / 2 / 27 | 94.12% | 54.24% | 68.82% |

The competition model improved accepted-link F1 on the same 30 scans, from 57.76% to 78.65%. Entity macro F1 declined from 72.49% to 66.36%. Link matches use source geometry and entity types. They do not measure exact transcription. [Benchmark evidence](BENCHMARK_COMPARISON.md)

## Limits and approvals

The prototype supports one-page printed English forms. Association recall remains limited, even on fictional scans. Manual screen-reader and physical-device checks remain pending. The available desktop capture timed out during the attempt to verify audible app speech. The demo voiceover is separate from the app's narration feature.

The GitHub identity check returned `ather-advik`. No public repository, deployment, or video URL has been verified. Final Devpost submission has not been made. Await repository and publication authorization, original-code license approval, actual team and eligibility confirmation, then approval of the final entry. [Submission checklist](SUBMISSION_CHECKLIST.md) · [Eligibility and provenance](RELEASE_PROVENANCE.md)

The official deadline is December 27, 2026 at noon EST, equivalent to 10:30 p.m. IST. [Official rules](https://forgehacks-december-2026.devpost.com/rules)

## Local release package

This standalone repository is the release source for GitHub and Vercel. The source candidate is commit 3871b2d. The production build and 11 unit tests passed on clean staging. All 14 Edge integration checks passed before the Research reorder. The reordered candidate passed the separate Edge artifact and Research checks and WebKit OCR smoke. The earlier exact-build run hit staging timeouts. Its retained retry result reports a pass with no failed test IDs. The dedicated repository rerun is tracked in the test report. [Test record](TEST_REPORT.md)

The local screen-recorded demo is 174 seconds, 1440 × 1000 H.264 with AAC narration. FFmpeg decoded the file without errors. English captions are burned in and supplied separately. The recording uses an offline synthesized Windows voice for the voiceover. [Demo](release-media/PaperPath-demo.mp4) · [Captions](release-media/PaperPath-demo.en.srt) · [Artwork and production notes](release-media/README.md)

Free Vercel deployment and an unlisted YouTube upload are authorized. Provider authentication and the intended YouTube channel still need confirmation, and no live links have been verified. The event asks for a public demo video. YouTube permits signed-out viewing of unlisted videos by direct link, while ForgeHacks does not expressly confirm that visibility setting. [Event requirements](https://forgehacks-december-2026.devpost.com/#requirements) · [YouTube visibility](https://support.google.com/youtube/answer/157177)

## Standalone repository reconciliation

The demo was recovered from the project archive, matched the original MP4 byte for byte, and was decoded again. The video and README fixes are committed as `cdfb26d`. Local Markdown links were checked. The latest clean install, build and all 11 unit tests passed. The exact Edge rerun encountered an analysis timeout, so the earlier isolated pass and the present timeout remain separate entries in the test record.

GitHub publication awaits the project license decision. The browser connection could not inspect a signed-in YouTube channel. The Vercel CLI could not reach an authenticated session. No live URL or upload has been verified.
