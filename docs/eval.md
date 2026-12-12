# Evaluation (TEST split)

Test images: 2617

| Class | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| ORGANIC | 0.919 | 0.975 | 0.946 | 1401 |
| RECYCLABLE | 0.951 | 0.824 | 0.883 | 1112 |
| NON_RECYCLABLE | 0.539 | 0.865 | 0.664 | 104 |

Macro-F1: 0.831  |  Overall accuracy: 0.906 (secondary: classes are imbalanced)

Confusion matrix (rows=true, cols=predicted):

| | ORGANIC | RECYCLABLE | NON_RECYCLABLE |
|---|---|---|---|
| ORGANIC | 1366 | 35 | 0 |
| RECYCLABLE | 119 | 916 | 77 |
| NON_RECYCLABLE | 2 | 12 | 90 |

## With clarification thresholds (deployed rule)

Rule: send to clarification if top confidence < 0.6 OR (predicted NON_RECYCLABLE and its probability < 0.85). The NON_RECYCLABLE threshold was tuned on the VALIDATION split only (`model/tune_threshold.py`); the test split was evaluated once with it.

Auto-classified: 2445 of 2617 (93.4%); sent to clarification: 172 (6.6%). Metrics below are on the auto-classified items only (clarified items are excluded, so they are not directly comparable to the table above).

| Class | Precision | Recall | F1 | Support (auto-classified) | True items sent to clarification |
|---|---|---|---|---|---|
| ORGANIC | 0.935 | 0.980 | 0.957 | 1385 | 16 |
| RECYCLABLE | 0.957 | 0.883 | 0.919 | 968 | 144 |
| NON_RECYCLABLE | 0.792 | 0.870 | 0.829 | 92 | 12 |

Macro-F1 (auto-classified): 0.902  |  Accuracy (auto-classified): 0.937

Confusion matrix, auto-classified only (rows=true, cols=predicted):

| | ORGANIC | RECYCLABLE | NON_RECYCLABLE |
|---|---|---|---|
| ORGANIC | 1357 | 28 | 0 |
| RECYCLABLE | 92 | 855 | 21 |
| NON_RECYCLABLE | 2 | 10 | 80 |

![cm](confusion_matrix.png)

Note: dataset has no fine-grained classes, so metrics are reported at the 3-category level only.

## Experiment: unfreezing 4 more blocks (NOT adopted)
Idea: continue from the served weights, unfreeze feature blocks 4-7 (the last 4 of the 8 frozen ones), lower learning rate (peak 2e-4 instead of 1e-3), early stopping on validation macro-F1 (patience 2).
It ran 3 of 4 planned epochs on CPU (early stop) and its best checkpoint was epoch 1. Logs, history and its own evaluation are in `docs/experiments/unfreeze4/`.
For this candidate the NON_RECYCLABLE threshold was re-tuned on the validation split only (0.75, same rule as for the served model), then the candidate was evaluated on the test split **once**.

| | Served model (kept) | Candidate (unfreeze 4) |
|---|---|---|
| Best validation macro-F1 | 0.9433 (epoch 10) | 0.9401 (epoch 1) |
| **Test macro-F1** | **0.831** | 0.821 |
| Test accuracy | 0.906 | 0.895 |
| Test NON_RECYCLABLE precision / recall | 0.539 / 0.865 | 0.516 / 0.904 |
| Test RECYCLABLE recall | 0.824 | 0.800 |
| With clarification thresholds: macro-F1 (auto-classified) | 0.902 (threshold 0.85, 93.4% auto) | 0.877 (threshold 0.75, 92.7% auto) |
| With clarification: NON_RECYCLABLE precision / recall | 0.792 / 0.870 | 0.669 / 0.916 |

Decision rule given in advance: replace the served model only if test macro-F1 improves. It did not (0.821 vs 0.831), so **the served model is unchanged**.
Caveats: this is one run, the differences are small (about 0.01 macro-F1) and the NON_RECYCLABLE test class has only 104 images, so we cannot claim one model is truly better.
Using the test split to choose between two candidates also makes the reported test numbers of the chosen model very slightly optimistic; we mention it for honesty.
