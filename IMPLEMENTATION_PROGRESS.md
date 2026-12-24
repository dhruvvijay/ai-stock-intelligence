# StockAI progress

Cloned master 5f12b24. Inspected routes, database, package scripts, state and selected handlers. Read-only SQLite counts show 761 stocks and 510 funds. The seed generates fictional values. No live market provider verified. Next step is a safe private preview build. See IMPLEMENTATION_PLAN.md for outstanding work.
Preview batch changed package.json, Prisma connection, dashboard labels, watchlist and bookmark routes, API types, save control, stock and fund views and SIP handoff. npm ci succeeded with a workspace cache. Build and smoke tests pending.

## Private preview verification

The stock and mutual fund detail pages now support saving and reopening items. Added tests/preview.test.mjs. Production build and type checking passed with a Turbopack file tracing warning in the SQLite fallback. Private database copy outside the repository, configured via ignored .env. Original dev.db unchanged. Build no longer runs the destructive seed. Do not run npm run seed on user data.

Port 3000 serves the production build via the Cloud preview launcher. On a new machine copy dev.db to a separate writable file, set DATABASE_URL to its absolute file: URL, then run npm ci, npm run build and npm start. This preview is single-user only.

TEST_DISPOSABLE_DB=yes node --test tests/preview.test.mjs on the isolated copy passed 3/3 tests including 12 API reads, two independent fund saves with duplicate protection and watchlist creation, addition, removal and deletion. Headless Chromium returned HTTP 200 for all 19 page patterns. Dashboard, fund and stock detail fit 390px width. Fund and INFY save, reload and remove passed. These are smoke checks, not a complete control or calculations audit.

Next task is session-based access control across routes, followed by the remaining checks in IMPLEMENTATION_PLAN.md. Live feeds and LLM service verification are BLOCKED BY EXTERNAL DEPENDENCY pending licensed data access and provider credentials. OPENAI_API_KEY and ALPHA_VANTAGE_API_KEY are examples in the repository. Provider implementation is still required. Do not use the demo for financial decisions.

## Account migration
Backed up preview database. Applied additive accounts migration and regenerated Prisma. Added server-side session validation to private APIs and dashboard, plus email registration, password change, preferences and logout. Authentication and browser verification pending.

## Functional controls
Connected portfolio purchases, sales, corrections and transaction history, replaced the invented XIRR display with realized P&L, added account preferences, password change, watchlist creation and deletion, saved screens, plans and risk snapshots, price alerts, news and module saves, keyboard search and stock chart controls. Preview deployment and two-account verification pending.

## Latest release — multi-user preview

Supersedes the single-user setup above. The GitHub base is 5f12b24, with local changes on preview/stockai. The running preview uses DATABASE_URL in the ignored environment file and a private runtime DB outside the checkout. No public deployment or push. Keep that file and database across upgrades. The tracked dev.db has not changed.

- Added User preferences, Session, Trade, SavedItem and PriceAlert in prisma/schema.prisma and migration 20260802000000_accounts. Existing user data was preserved. Removed the temporary shared DB fallback, automatic build seed and destructive seed cleanup. README.md and .env.example describe installation and recovery limitations.
- Added session helpers and account handlers. Replaced simulated phone login with registration, email/password sign-in and sign-out, plus profile changes and password rotation. Private dashboard and account endpoints derive ownership from the session. Account switching refreshes other open tabs.
- Updated dashboard, portfolio, watchlists, bookmarks, alerts, news, learning, SIP, risk, screener, search, settings and assistant. Chart views now use the existing lightweight-charts component. Corrected the MACD signal, Wilder RSI and unavailable 200-day averages. Removed invented forecast percentages and the inaccurate XIRR display.
- Replayed the migration on a separate copy. SQLite integrity check returned ok and foreign_key_check returned no violations. Next production build and TypeScript passed. 13 tests passed in tests/math.test.mjs and tests/preview.test.mjs, including two-account isolation, duplicate registration, unauthorized access, revocation, cross-site rejection, trade arithmetic, saved items, chat, alerts, server-side quiz scoring and projection and indicator checks.
- Headless Chromium on a disposable copy of the production build verified signup, recording a holding, logout across two tabs, login and persistence, app pages, saving plans/screens/risk snapshots, triggering a price alert, switching chart type and EMA and saving a fund. Mobile widths checked at 390px. The private server on port 3000 returned login HTML and rejected an anonymous account request with HTTP 401.
- BLOCKED BY EXTERNAL DEPENDENCY for authenticated model verification and licensed live financial and news data. OPENAI_API_KEY enables optional question-by-question model use. No external model calls were made. Live data ingestion, password recovery, verified email, background jobs and public hosting remain unfinished. See IMPLEMENTATION_PLAN.md. Next priority is recovery and verified identity before opening access to others.

## Sign-in repair
Reproduced a return to login with Set-Cookie suppressed. The login page now confirms the account ID before navigation. If the cookie is unavailable, a fresh password check can issue a one-hour tab-only session. The dashboard shell waits for account verification. Private API handlers validate sessions for every request. See README for the sessionStorage security tradeoff.

Production build, type check and 14 tests passed. Chromium exercised registration, login, reload and logout without cookies, plus regular login, two-tab logout and holding persistence on an isolated database. Verified the active build ID, login HTTP 200, anonymous account and portfolio HTTP 401, and database integrity after preview restart. The user's own browser session has not been tested.

## Provider and transaction work
Confirmed historical NSE, BSE, NIFTY and NAV responses on a disposable database. Added date-aligned comparisons, return and risk metrics, a delayed-execution educational simulation and per-account transaction records. CSV imports validate the full chronology before writing. RSS can return partial coverage. Release verification pending.

## Account and deployment work
Added recovery codes, verified email flows, export, account deletion, optional Google sign-in for verified accounts, provider alerts, a scheduled worker, projection and screener controls, an additional course and verified SQLite backups. Deployment targets one host with persistent volumes. External credentials and launch review remain outstanding.

## Release checks
Production compilation and type checking passed. All 19 automated tests passed with a disposable account database. Chromium verified sign-in with and without cookies, cross-tab logout, persistence, price alerts, mobile widths, daily and intraday comparison, fund valuation and saved headlines. The scheduled worker completed one cycle. Verified a SQLite backup and checked a restored copy. Applied both additive migrations after a private backup and verified existing user and portfolio identifiers were retained. The private preview serves the tested build.

External provider credentials were unavailable for Google, Resend and OpenAI testing. No public hosting or live trading is enabled. See LAUNCH.md for infrastructure and launch prerequisites.

## Browser regression coverage
The committed Playwright script passed with normal cookies and isolated HTTP responses that discard all session cookies. Both modes covered registration, reload, adding a stock, logout, repeat login, portfolio persistence and mobile views. The cookie-based run also verified cross-tab sign-out.

## Deployment validation
Docker Compose configuration validation passed. Built the Node 24 slim image using a temporary CA mount. An isolated run inside the image applied migrations to the practice fixture, created a verified backup, started Next.js, registered a disposable account and checked its authenticated empty ledger. This check exercised the image without external networking. A full multi-service deployment on a permanent host remains pending.
