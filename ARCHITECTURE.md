# Architecture

PaperPath is a single static application for reading an English-language, one-page completed form. The browser is the processing boundary. There is no application server, account, document database, or dispatch to an external model.

## Pipeline

1. `document.ts` validates the extension, MIME type when supplied, signature and byte size. It checks raster header dimensions before image decode.
2. `analysis.ts` builds a canonical raster in browser memory. PDF.js renders one page into a canvas with annotations disabled. The canvas is converted to an inert PNG for the preview and OCR.
3. `ocr.worker.ts` runs English Tesseract LSTM OCR using local origin assets. `normalize.ts` clips word boxes, groups words into text regions, and orders regions by approximate horizontal rows.
4. `src/ml/` runs two exported statistical models on region and pair features. Association scores and ambiguous matches flow into the evidence graph. The app retains regions even when relationships are unsupported.
5. `evidence.ts` projects the graph into fields, preserves original evidence through editing, and creates exports. The workspace, review editor, accessible reader, and narration use the same graph.

## Evidence graph

The graph contains the canonical page width and height in pixels. Each entity has a stable ID, raw OCR text, an ordered list of word boxes in page coordinates, word-averaged OCR confidence, reading position, a predicted type and model score. Corrections add text and original type without overwriting the OCR record. Links store entity IDs, model score or a manual marker, and uncertainty and review state. Editing stores the initial predicted links separately from the current links. A field may have multiple values, and an unsupported field remains empty.

Source boxes use a top-left origin. The preview scales both coordinates and page dimensions together. PDF evidence is tied to the rendered page pixels. JSON export carries the graph, while HTML contains document structure and local fragment links to its evidence list.

## Lifecycle

Analysis is limited to 12 MiB, 5,000 pixels per edge, 12 megapixels, a 500-region inference input and a two-minute processing deadline. Cancellation terminates the OCR controller or cancels and destroys the PDF task. The UI revokes prior display and download object URLs when released and keeps imported files, rendered pages, and changes in memory. An exported file is written only after an explicit download action.
