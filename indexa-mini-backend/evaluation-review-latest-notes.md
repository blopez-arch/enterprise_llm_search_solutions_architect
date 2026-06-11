# Evaluation review — latest run

Run ID: `2026-06-07T22-21-04-233Z`

## Main finding

Lexical is now working. The payload and mode routing are correct: `mode` matches `responseMode` for all 36 requests.

## Summary

| Mode     |  Hit@1 |  Hit@5 | Precision@5 | Recall@5 |    MRR | Avg latency ms | P95 latency ms | Zero-result queries |
| -------- | -----: | -----: | ----------: | -------: | -----: | -------------: | -------------: | ------------------: |
| lexical  | 0.7500 | 0.8333 |      0.3000 |   0.7917 | 0.7917 |          60.08 |         122.85 |                   2 |
| semantic | 0.6667 | 0.7500 |      0.3833 |   0.7500 | 0.6833 |         956.67 |        1651.40 |                   0 |
| hybrid   | 0.6667 | 0.7500 |      0.3833 |   0.7500 | 0.7083 |         832.17 |        1000.60 |                   0 |

## Interpretation

- Lexical is now the strongest mode by Hit@5, Recall@5 and MRR.
- Semantic has better average Precision@5 than lexical, but misses some exact-term/business-document queries.
- Hybrid improves slightly over semantic on MRR, but it does not yet beat lexical.
- Hybrid has regressions where lexical finds the expected document but hybrid does not keep it in Top 5.

## Hybrid regressions

2 queries had a relevant lexical result that hybrid lost:

- `practicante de sistemas`: lexical rank 2, hybrid not found in Top 5; hybrid top1 = `CV_Dania_Montserrat (2).pdf`
- `recursos de capacitacion`: lexical rank 1, hybrid not found in Top 5; hybrid top1 = `Modelo operativo Granja de Pollitos v1.pdf`

## Recommended reporting

For the final document, present this as a valid three-mode experiment:

- Lexical: high speed and strongest exact-match baseline.
- Semantic: stronger semantic retrieval on names/titles/context but weaker on some exact business-document terms.
- Hybrid: functional but requires tuning because it currently does not consistently preserve lexical wins.

Recommended next fix: adjust hybrid merge/scoring so lexical exact matches or high lexical rank receive stronger preservation/boost before semantic-dominant candidates displace them.
