# PaperPath model card

## Intended use

The semantic model assigns four classes to OCR regions: header, label, value, and other. The relationship model scores eligible label-to-value pairs. Both use CPU-compatible linear models with standardized features and browser-side inference. They help users review printed English forms. Scores are model estimates, with review cues driven by score thresholds and competing candidates.

## Data and evaluation

Training, validation, and annotated test documents are generated from separate fictional template families. Candidate model settings are compared on validation documents. The relationship model uses out-of-fold semantic predictions during training. The geometric baseline assigns nearby eligible values based on distance. The annotated benchmark starts from known text and boxes, so it measures the classifier and linker without OCR. The held-out raster experiment measures the OCR-to-output path separately. See [dataset attribution](DATASET_ATTRIBUTION.md).

The machine-readable experiment outputs are `public/research/annotated.json` and `public/research/ocr.json`. The annotation experiment records precision, recall, F1, the entity confusion matrix, coverage/accuracy tradeoffs, failure examples, and latency for its measured environment. The JSON and research lab report exact scores without projecting them to real-world documents.

The 32-document annotated holdout produced 93.28% entity macro F1 against an 89.72% rules baseline. Relationship F1 was 81.71% against 75.35% for geometry alone. The link model increased precision from 78.61% to 95.71%, while recall moved from 72.34% to 71.28%. Labels without a trailing colon sometimes became predicted values, suppressing otherwise recoverable links.

At an entity score threshold of 0.80, 79.84% of regions were accepted and 98.20% of accepted predictions matched annotations. The runtime relationship score and margin gates accepted 124 of 140 proposed links. Of those, 121 matched annotated links. These link coverage figures use proposed links as their denominator.

## Reproduce

From the PaperPath directory using Python 3.12 and the `uv` CLI:

```powershell
uv venv --python 3.12 .ml-venv
uv pip install --python .ml-venv/Scripts/python.exe -r ml/requirements.txt
.ml-venv/Scripts/python.exe ml/train.py
npm.cmd test
```

Training exports `src/ml/model.json`, regenerates the sample images and annotations, and writes the annotated report and parity fixture. Fixture geometry depends on installed Arial fonts on Windows. Use the same font files and versions to reproduce exact bounds. The `--fonts` option accepts a directory with supported Arial or DejaVu Sans files. The parity test checks JavaScript probabilities against exported Python predictions.


To generate updated single-fixture browser OCR measurements in `ocr-audited.json`, build first and run the held-out workflow with the benchmark flag. Rebuild after the measurement to include the updated report in the production bundle.

```powershell
npm.cmd run build
$env:PAPERPATH_WRITE_BENCHMARK = '1'
npm.cmd run test:e2e -- --grep "local OCR of an unseen form"
Remove-Item Env:PAPERPATH_WRITE_BENCHMARK
npm.cmd run build
```

## Limits

Synthetic templates cover a small sample of layout and language patterns. OCR errors and imperfect text grouping can dominate end-to-end failures. Confidence has no empirical calibration for real documents. Evaluation with representative real forms and accessibility studies remains necessary before operational claims.

## Audited model

The preceding annotated and one-scan findings describe the historical build. The current model adds data-driven context from nearby rows and columns and extends the set of eligible pairs. The audit used 36 separate development documents for selection and 30 independently authored scans for final evaluation. [Benchmark comparison and reproduction](BENCHMARK_COMPARISON.md)


## Competition candidate

The competition model holds the audited geometry and thresholds constant and retrains using typography augmentation of synthetic training entities. It was selected on the same 36 annotated development forms as the audit, with the prior 30-scan benchmark treated as diagnostic regression evidence. The development comparison improved accepted relationship F1 from 76.51% to 80.53%. The current browser implementation is numerically checked against an independently generated Python vector. Original and audited parity vectors remain covered. [Training, diagnostics and benchmark protocol](BENCHMARK_COMPARISON.md)

The browser regression improved accepted relationship F1 to 78.65% on the original 30 scans, while entity macro F1 declined to 66.36%, driven by lower Other-class recall. On 12 new fictional scans the model achieved 94.12% accepted link precision, 54.24% recall and 68.82% F1. See the benchmark comparison for definitions and the original, audited and competition artifacts.
