# Benchmark comparison

The frozen original artifacts are [annotated.json](public/research/annotated.json), [ocr.json](public/research/ocr.json), and [challenge-original.json](public/research/challenge-original.json). Training again with the original code produced identical exported coefficients and matching recorded annotated F1. The original training, validation and test sets partition whole template families. The untouched annotated test has 32 documents across two families, limiting generalization.

| Evaluation | Original | Candidate |
|---|---:|---:|
| Historical annotated entity macro F1 | 93.28% | Reserved as historical |
| Historical annotated relationship F1 | 81.71% | Reserved as historical |
| Development entity macro F1 | 84.95% | 88.43% |
| Development accepted relationship F1 | 60.45% | 76.51% |
| Development accepted relationship precision | 84.38% | 90.48% |
| Development accepted relationship recall | 47.09% | 66.28% |

The historical baselines were 89.72% entity macro F1 and 75.35% link F1. The audit development set has 36 fictional documents across four new families and uses region annotations instead of OCR. Candidate selection maximized accepted-link micro F1 subject to at most two points of precision loss on development. The selected candidate uses nearest-neighbor row and column context with broader geometric candidates. Model settings were fixed before challenge evaluation. [Development results and same-input baselines](public/research/audit-development.json)

The independent browser challenge contains 30 original scanned-form simulations from ten independently authored families. Variants include rotation, JPEG artifacts, uneven lighting, lower resolution, and varied layouts. Geometry matches use one-to-one IoU ≥ 0.50. A wrong class counts against both affected classes. Links require matched and correctly typed endpoints. Unmatched and failed document inputs remain in denominators. Entity macro F1 averages per-type F1. Micro F1 pools counts. OCR edit counts pool across the fixture suite. End-to-end relationship metrics omit tentative links from predictions and retain the missed gold links.

The original challenge completed all 30 imports, with 0.85% WER, 0.14% CER, 61.34% entity macro F1 and 41.92% accepted relationship F1. Of 160 true links, 48 were accepted correctly, with 21 wrong accepted links. The historical single scan's 75% link F1 describes only that scan. Large differences between text error and link error show that transcription quality alone cannot establish structured accuracy.

These experiments cannot establish accuracy on naturally occurring completed forms or calibrated confidence.

## Audited browser challenge

| Metric | Original | Audited |
|---|---:|---:|
| Processed scans | 30 / 30 | 30 / 30 |
| Word error rate | 0.85% | 0.85% |
| Character error rate | 0.14% | 0.14% |
| Entity macro F1 | 61.34% | 72.49% |
| Entity micro F1 | 57.76% | 70.52% |
| Accepted link precision | 69.57% | 93.06% |
| Accepted link recall | 30.00% | 41.88% |
| Accepted link F1 | 41.92% | 57.76% |
| Correct / wrong / missed accepted links | 48 / 21 / 112 | 67 / 5 / 93 |

The audited median was 872 ms and the 95th percentile was 1,669 ms in the measured run. Report timings include worker startup and are sensitive to asset caches and machine load. The accepted-link recall remains low. The original and audited runs both use the frozen 30 document definitions and the same matcher. [Audited artifact with document-level errors](public/research/challenge-audited.json)

To reproduce the candidate, run the Python audit experiment, copy its chosen artifact to the runtime model, then build and run the independent benchmark. Preserve the historical filenames.

```powershell
.ml-venv/Scripts/python.exe ml/audit_experiment.py
Copy-Item ml/audit-selected.json src/ml/model.json
npm.cmd run build
$env:PAPERPATH_BROWSER = 'msedge'
$env:PAPERPATH_CHALLENGE_RUN = 'audited'
node_modules/.bin/playwright.cmd test --config tests/playwright.challenge.config.ts
```

For example, challenge-01 still classified the name “Morgan Reed” as a label and missed its association with “Desk operator.” The fixture also missed an unpunctuated label and a multi-value association. These are retained in the per-document failure records.


## Competition model selection

A replay of the audited regression suite reproduced 67 correct accepted links and attributed the remaining 93 expected links to the first observable failure. There were 69 semantic role errors, 20 correct candidates whose scores fell below the proposal threshold, three correct tentative proposals that did not meet acceptance requirements, and one candidate that lost to a higher score. All expected endpoints had a one-to-one box match at IoU 0.50. Given correct endpoint roles, no misses first failed the candidate geometry filter. The replay diagnoses these fixtures only. OCR errors can degrade boundaries, role features and link scores on other scans. [Failure counts and examples](public/research/competition-diagnostics.json)

The competition experiment retrained both linear models after augmenting the original synthetic training regions with punctuation and case variants. Grouped fitting kept augmented copies with their training families. 36 annotated development forms were used to compare settings. The existing proposal, acceptance and ambiguity thresholds remained fixed; the selected model used one augmentation pass. The gold labels for the fresh browser challenge were outside this selection process.

| Development relationship metric | Audited | Typography augmentation |
|---|---:|---:|
| Accepted precision | 90.48% | 93.13% |
| Accepted recall | 66.28% | 70.93% |
| Accepted micro F1 | 76.51% | 80.53% |
| Correct / wrong / missed | 114 / 12 / 58 | 122 / 9 / 50 |

The 30 prior scans serve as regression inputs from this stage onward. The typography experiment does not establish real-world performance. The development report includes same-input geometry baselines and outcomes both with and without enforcing acceptance. Lowering acceptance alone was not part of model selection. [Development results](public/research/competition-development.json)

From the PaperPath folder, reproduce training and diagnosis with the following commands. Use the frozen audited production build for the diagnosis capture.

```powershell
.ml-venv/Scripts/python.exe ml/competition_experiment.py
$env:PAPERPATH_BROWSER = 'msedge'
node_modules/.bin/playwright.cmd test --config tests/competition-diagnostics.config.ts
.ml-venv/Scripts/python.exe ml/competition_diagnostics.py test-results-competition-diagnostics/audited-graphs.json
```

### Competition browser results

| Suite | Scans processed | Entity macro F1 | Accepted link P / R / F1 | Correct / incorrect / missed | Median |
| --- | ---: | ---: | ---: | ---: | ---: |
| Audited model, original regression suite | 30/30 | 72.49% | 93.06% / 41.88% / 57.76% | 67 / 5 / 93 | 872 ms |
| Competition model, same regression suite | 30/30 | 66.36% | 98.13% / 65.63% / 78.65% | 105 / 2 / 55 | 965 ms |
| Competition model, fresh challenge | 12/12 | 66.38% | 94.12% / 54.24% / 68.82% | 32 / 2 / 27 | 1,384 ms |

The competition model improves link recovery on the same scans but weakens entity macro F1. The Other class F1 drops from 55.42% to 12.50%, while entity micro F1 rises from 70.52% to 73.16%. We retained the candidate for the requested relationship-recovery objective and disclose that tradeoff. The 12 fresh forms use six new fictional families rendered by the shared scan simulator. Their labels were held out during selection. WER was 7.66% and CER 3.10% there. Link matching checks typed geometry and association rather than exact transcribed content. The fresh set measures the frozen candidate, while the same-input 30-scan comparison measures change against the audited model. [Regression artifact](public/research/challenge-competition-regression.json) · [Fresh evaluation](public/research/challenge-competition.json)
