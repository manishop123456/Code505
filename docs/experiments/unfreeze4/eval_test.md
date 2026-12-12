# Evaluation (TEST split)

Test images: 2617

| Class | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| ORGANIC | 0.910 | 0.970 | 0.939 | 1401 |
| RECYCLABLE | 0.945 | 0.800 | 0.867 | 1112 |
| NON_RECYCLABLE | 0.516 | 0.904 | 0.657 | 104 |

Macro-F1: 0.821  |  Overall accuracy: 0.895 (secondary: classes are imbalanced)

Confusion matrix (rows=true, cols=predicted):

| | ORGANIC | RECYCLABLE | NON_RECYCLABLE |
|---|---|---|---|
| ORGANIC | 1359 | 42 | 0 |
| RECYCLABLE | 134 | 890 | 88 |
| NON_RECYCLABLE | 0 | 10 | 94 |

## With clarification thresholds (deployed rule)

Rule: send to clarification if top confidence < 0.6 OR (predicted NON_RECYCLABLE and its probability < 0.75). The NON_RECYCLABLE threshold was tuned on the VALIDATION split only (`model/tune_threshold.py`); the test split was evaluated once with it.

Auto-classified: 2426 of 2617 (92.7%); sent to clarification: 191 (7.3%). Metrics below are on the auto-classified items only (clarified items are excluded, so they are not directly comparable to the table above).

| Class | Precision | Recall | F1 | Support (auto-classified) | True items sent to clarification |
|---|---|---|---|---|---|
| ORGANIC | 0.932 | 0.980 | 0.955 | 1376 | 25 |
| RECYCLABLE | 0.958 | 0.852 | 0.902 | 955 | 157 |
| NON_RECYCLABLE | 0.669 | 0.916 | 0.773 | 95 | 9 |

Macro-F1 (auto-classified): 0.877  |  Accuracy (auto-classified): 0.927

Confusion matrix, auto-classified only (rows=true, cols=predicted):

| | ORGANIC | RECYCLABLE | NON_RECYCLABLE |
|---|---|---|---|
| ORGANIC | 1348 | 28 | 0 |
| RECYCLABLE | 98 | 814 | 43 |
| NON_RECYCLABLE | 0 | 8 | 87 |

![cm](confusion_matrix.png)

Note: dataset has no fine-grained classes, so metrics are reported at the 3-category level only.