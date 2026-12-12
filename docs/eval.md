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

![cm](confusion_matrix.png)

Note: dataset has no fine-grained classes, so metrics are reported at the 3-category level only.