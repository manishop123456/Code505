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