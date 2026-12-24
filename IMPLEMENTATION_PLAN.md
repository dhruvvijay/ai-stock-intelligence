# StockAI feature audit

Feature | Current Status | Missing Functionality | Priority | Implementation Status | Test Result
---|---|---|---|---|---
Database | Shared SQLite with private rows | Production backups and scale-out | P0 | Additive migration and separate runtime file | Migration replay and integrity checks passed
Login | Email, password, sessions, logout | Verified email and recovery | P0 | Preview accounts implemented | Two-user isolation and revocation passed
Portfolio | Stock positions, trades, weighted cost, realized and unrealized P&L | Fund transactions, fees, taxes and corporate actions | P1 | Stock ledger implemented | Purchase, sale, correction and isolation passed
Bookmarks and watchlists | Per-user saves and multiple stock lists | Wider UI coverage | P1 | Account-scoped endpoints | CRUD and access tests passed
SIP and funds | Fund detail, planning and saved inputs | Verified NAV feed and investment execution | P1 | Practice mode | Calculation tests passed
Risk and screener | Save assessments and load screens | Historical risk metrics and broader filter validation | P1 | Practice mode | Save and isolation tested
Alerts and settings | One-time sample price checks, profile and theme | Background feed and delivery services | P1 | In-app only | Trigger, duplicate suppression and profile tested
Learning | Lesson progress and quiz scores | Expanded courses and question bank | P2 | Server scoring and scoped progress | Quiz and isolation tested
Search and charts | Keyboard results, price series and overlays | Full market history, intraday and drawing tools | P2 | Sample mode | Chart switching, RSI and MACD tests passed
Assistant | Scoped history, portfolio summaries, optional model | Provider verification and streaming | P2 | Local mode tested | Hosted model blocked by external dependency
News and market data | Seeded practice content | Licensed sources and scheduled sync | P2 | Demo only | Page reads tested

- [x] Audit existing routes, schema and shared account assumptions.
- [x] Migrate without overwriting sample data or building from a destructive seed.
- [x] Verify two-account isolation and portfolio accounting on disposable data.
- [ ] Complete production security review, recovery and deployment hardening.
- [ ] Connect and validate licensed providers and complete remaining acceptance checks.

## Completion pass
- [x] Integrate provider-backed research, compare charts, historical simulation and current RSS headlines.
- [x] Add a dated transaction book, CSV, risk projections, exports and advanced screening.
- [x] Add recovery, account controls, optional verification, background alerts and backups.
- [x] Expand coursework and test in an isolated release before migrating the private preview.
- [ ] Complete external service checks and public launch review in LAUNCH.md. Delivery services are optional and require credentials. The private preview runs on-demand checks. Compose provides scheduled checks.
- [ ] Evaluate licensed streaming and fundamentals, SMS, push, additional courses, chart drawing and model streaming separately.
