# Performance

## Budgets (CI target)

- LCP < 2.5s, CLS < 0.1, INP < 200ms
- Homepage JS < 200 KB gzipped

## Indexes

Foreign keys, filters (`status`, `deadline`, `category_slug`, `funding_type`), slugs, and partial indexes on published rows are maintained in migrations. Attach `EXPLAIN ANALYZE` findings here after load tests.

## Load tests

Add k6 scripts for home, listing, search, detail, login; record p95 and error rate before major releases.
