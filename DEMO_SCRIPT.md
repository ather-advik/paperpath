# PaperPath demo script

**Pitch.** PaperPath turns a scanned form into a readable document whose AI suggestions, corrections, and source evidence stay connected.

Record the production preview using fictional files only. Set the recording to 2:55 or less so the public cut stays within the three-minute limit. Keep browser cursor, zoom and keyboard focus visible. Leave the analysis status in the recording. Add captions and use audible speech in the video only after verifying a local voice on the recording device.

| Time | Show | Narration |
| --- | --- | --- |
| 0:00–0:18 | A fictional scanned form, then the PaperPath workspace | “A scanned form can be an image of a document that someone needs to read, find a field in, or correct. PaperPath gives that form a readable structure and keeps every extracted field connected to its source.” |
| 0:18–0:53 | Select **Open demo**. Let the pipeline run. Open the reader, then focus one field and watch its source highlight. | “This fictional community form is processed in the browser. OCR extracts text and coordinates. Two small trained models classify regions and score possible label–value links. Here is a field and the exact place it came from.” |
| 0:53–1:36 | Return to workspace, where available open the challenging form from a fresh tab, then enter **Review completeness**. Select a tentative, unlinked or missing-value item visible in that run. | “The model can miss associations or group text incorrectly. The completeness review counts known links and unresolved evidence. A blank entry in this view can mean a missed association or a genuinely blank spot. Start with the original page.” |
| 1:36–2:12 | With **Add missing region**, use two corners to transcribe a real visible region, or use coordinates. Link it where appropriate. Export evidence JSON and show the manual provenance. | “A reviewer can add a missed region directly from the scan, or use the keyboard-accessible coordinate fields. The source region and the manual entry are both shown in the export. It is possible to remove and undo a manual change.” |
| 2:12–2:43 | Research lab, then briefly show warmed offline import using a local JPG from disk. | “The lab compares the same synthetic scans before and after hardening and reports what the model still missed. Text accuracy and form understanding are measured separately. Once the runtime is warm, this tab can process a local image offline.” |
| 2:43–2:55 | Accessible reader at 200%, then project name | “PaperPath gives readers and reviewers a way to use the extraction, check its evidence, and resolve uncertainty. We are still testing assistive technology and evaluating how it generalizes to real documents.” |

## Recording preparation

1. Run `npm.cmd run build` and `npm.cmd run preview` from `paperpath`. Open the production preview and rehearse with **Open demo** and **Try challenging form**.
2. Use a short, visible, fictional transcription from the page itself. If the selected text was already recognized, explain that you are demonstrating a recovery with a concrete source example. Keep the original artifact and manual entry distinct.
3. For offline proof, first complete an image analysis in the same tab, then turn on browser offline mode and choose `public/samples/unseen.jpg` from disk. Bundled starter controls fetch sample images from the origin.
4. Capture desktop source linkage, review and a narrow reader screenshot with 200% text. Use the latest measured artifact in the recording. Do not narrate speed from a prerecorded cut or claim universal compatibility.
5. Export the local video and captions for review. Publication and submission require separate authorization.
