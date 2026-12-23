# Dataset attribution

PaperPath's forms and benchmark data are original, fictional, and synthetic. The annotated benchmark and OCR benchmark describe separate experiments. Scores reflect those experiments' fixtures and do not establish performance on naturally occurring forms.

## FUNSD investigation

The [FUNSD project](https://guillaumejaume.github.io/FUNSD/) provides a [download page](https://guillaumejaume.github.io/FUNSD/download/) and cites Guillaume Jaume, Hazim Kemal Ekenel, and Jean-Philippe Thiran, [FUNSD: A Dataset for Form Understanding in Noisy Scanned Documents](https://arxiv.org/abs/1905.13538), 2019.

The original [terms](https://guillaumejaume.github.io/FUNSD/work/) limit use to noncommercial research and education, have an age eligibility requirement, and put responsibility for rights and clearances associated with RVL-CDIP images on the licensee. Because PaperPath was designed for public application distribution and those image permissions were not established, development did not download or train on FUNSD. The distributed application and models contain no FUNSD images, annotations, or learned parameters derived from that dataset.

OCR uses the English training file distributed by [the Tesseract.js data package](https://github.com/naptha/tessdata). This established OCR component is independent of PaperPath's semantic and relationship training.
