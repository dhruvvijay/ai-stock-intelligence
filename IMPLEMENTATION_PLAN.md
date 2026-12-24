# StockAI feature audit

Feature | Current Status | Missing Functionality | Priority | Implementation Status | Test Result
---|---|---|---|---|---
Database | Account-scoped SQLite, daily Compose backups | Off-host backup and scale-out | P0 | Additive migrations and persistent volume | Integrity and restore checks passed
Login | Password sessions and recovery codes | Credentialed email and Google checks, SMS | P0 | Optional verification and Google sign-in | Isolation, recovery, deletion and cookie fallback passed
Portfolio | Practice holdings and dated stock and fund book | Taxes, broker reconciliation | P1 | Fees, distributions, splits, CSV and XIRR | Transaction and isolation checks passed
Bookmarks and watchlists | Per-user saves and multiple stock lists | Wider UI coverage | P1 | Account-scoped endpoints | CRUD and access tests passed
SIP and funds | Fund details, NAV history and saved scenarios | Full coverage and licensing | P1 | Provider comparison and SIP projections | NAV and calculation checks passed
Risk and screener | Saved assessments, projections, historical risk and filters | Full input coverage | P1 | CSV export and provider metrics | Isolation, drawdown and beta passed
Alerts and settings | Sample or delayed NSE checks | Delivery verification and browser push | P1 | Worker, in-app and optional email | Worker and duplicate suppression passed
Learning | Lessons, course progress and quizzes | Further question bank expansion | P2 | Added a performance course | Scoring and isolation passed
Search and charts | Symbol and scheme search, daily and intraday data | Chart drawing and broader coverage | P2 | Comparisons and technical overlays | Daily, 15-minute and indicator checks passed
Assistant | Scoped history, portfolio summaries, optional model | Provider verification and streaming | P2 | Local mode tested | Hosted model blocked by external dependency
News and market data | Practice pages plus separate RSS and historical data | Redistribution rights and streaming | P2 | Cached provider responses and scheduled RSS checks | Partial coverage and saves tested

- [x] Audit existing routes, schema and shared account assumptions.
- [x] Migrate without overwriting sample data or building from a destructive seed.
- [x] Verify two-account isolation and portfolio accounting on disposable data.
- [ ] Complete production security review and deployment hardening.
- [ ] Connect and validate licensed providers and complete remaining acceptance checks.

## Completion pass
- [x] Integrate provider-backed research, compare charts, historical simulation and current RSS headlines.
- [x] Add a dated transaction book, CSV, risk projections, exports and advanced screening.
- [x] Add recovery, account controls, optional verification, background alerts and backups.
- [x] Expand coursework and test in an isolated release before migrating the private preview.
- [ ] Complete external service checks and public launch review in LAUNCH.md. Delivery services are optional and require credentials. The private preview runs on-demand checks. Compose provides scheduled checks.
- [ ] Evaluate licensed streaming and fundamentals, SMS, push, additional courses, chart drawing and model streaming separately.
