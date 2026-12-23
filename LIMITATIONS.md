# Limitations

- PaperPath supports English, one-page forms with machine-printed text. Handwriting, highly degraded scans, complex tables, and unusual multi-column layouts can produce omissions, wrong reading order, or wrong links.
- The OCR engine can omit or merge text. Corrections edit recognized regions and their associations. Manual recovery can add a missing region by choosing corners or entering page coordinates. Recovery requires someone who can identify and transcribe the original text.
- Model scores are estimates from synthetic training data. Uncertainty can surface a possible error and high scores can accompany incorrect output. Review individual fields against the original document.
- A missing value may be an empty field, missed OCR, or an unsupported relationship. The app preserves the uncertainty and leaves the value empty.
- Built-in narration requires an English voice the browser reports as local. Voice inventory and actual playback vary by device. Semantic HTML and browser zoom work independently of speech synthesis.
- PDF pages are rendered images. Some unusual fonts, damaged files, encrypted files, and larger pages may fail processing. Interactive PDF content is outside scope.
- The project makes no claims of official document certification, accessibility certification, or real-world accuracy.
