# Manual verification

Use only fictional documents. Start from a production preview and use the bundled demo and a held-out scan. Record browser and version, operating system, assistive technology and version, device, expected behavior, actual result, and any screenshot or recording with fictional content.

## Screen reader — pending

1. With NVDA and Edge or VoiceOver and Safari running, open the workspace and use the skip link. Confirm one page heading and that the file picker and demo button have intelligible names.
2. Open a form from the keyboard. Verify the progress message is announced, focus moves to the analysis heading and errors are announced. Test both a completed and a rejected import.
3. Navigate headings and field descriptions in the reader. Confirm labels and values read together, uncertainty is spoken or discoverable, and empty results remain distinguishable from values.
4. Select a source and confirm its pressed state. Navigate to Review, add a region using the coordinate inputs, type and link it, and verify the confirmation and focus destination. Remove it and undo the removal.
5. Download standalone HTML and read it in the same screen reader. Follow an evidence link and verify the focus or reading cursor reaches the annotated source entry.

## Physical mobile device — pending

1. Test VoiceOver with iOS Safari and TalkBack with Android Chrome. Test portrait and landscape with a local image and a single-page PDF.
2. Check normal and enlarged text and 200% reader scaling. Confirm scrolling is confined to the zoomed source well and primary buttons stay reachable.
3. Select both source corners using touch, validate the numeric positions, then test the same action with a hardware keyboard. Compare the box on the same region after zoom and rotation.
4. Cancel a file analysis, immediately retry a separate file, and confirm only the new document appears. Export a file and open it from the device's downloads.

## Audible operating-system speech — pending

1. Enable a locally installed English voice and open the accessible reader. Select a field, start narration, and confirm both clear audio and matching highlighted regions.
2. Exercise pause, resume, previous, next and stop. Change sections mid-sentence and check playback, and the speech-driven highlight, stop.
3. Change or remove the selected voice while reading and check that playback stops if it disappears. Disable local voices and confirm the reader remains operable.
4. After loading required assets, disconnect the device and verify the chosen voice still reads aloud.

## Completed in the browser harness

Keyboard actions, focus handling, source geometry, 200% reader layout, accessible names in tested flows, and the local-voice playback state machine were tested with browser automation. The speech harness exercised synthetic browser callbacks. See [TEST_REPORT.md](TEST_REPORT.md) for the executed environments and exact scope.
