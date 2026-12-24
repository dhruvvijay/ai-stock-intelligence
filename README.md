# StockAI

StockAI is a Next.js 16 / React 19 practice app for researching Indian equities and mutual funds. It uses Prisma 7 and a single persistent SQLite file. Each signed-in user has separate records keyed by account ID. Stock, fund, lesson and news reference data are shared.

See [the deployment guide](LAUNCH.md) for the single-host release, launch gates and backup procedures.

## Local setup

Use Node.js 24 and npm. For a new installation, run the following from the repository root. The commands preserve existing files.

```sh
cp -n .env.example .env
cp -n dev.db accounts.db
npm ci
npx prisma migrate deploy
npm run dev
```

Open http://localhost:3000/login and choose **Create account**. Use a unique password of 10–128 characters. The sample records in the bundled database belong to an inaccessible demonstration account. New users start with an empty portfolio and one empty watchlist.

For an existing installation, back up the runtime database, confirm DATABASE_URL points to the correct file, and apply pending migrations. Keep the runtime file outside version control. The bundled dev.db is a tracked sample and must never hold personal data. The optional seed refuses a database that already contains users or stocks. It is unnecessary for the bundled sample.

## Running the preview

Run `npm run build` followed by `npm start`. Use HTTPS for production cookies. A single Node server with a writable persistent volume is required. Ephemeral serverless storage will lose data. Keep private backups, verify restores and restrict file permissions. For a public or multi-instance deployment, migrate to managed durable storage, configure verified email and recovery, shared throttling and operational monitoring, and audit the deployment before accepting financial information.

Passwords use salted scrypt. Sessions use random tokens stored as hashes in the database. The normal sign-in flow verifies a seven-day HTTP-only cookie before navigation. If the browser does not return the cookie, the client reauthenticates with the submitted password to request a separate one-hour tab session. This fallback uses sessionStorage and the X-StockAI-Session header. It survives a refresh, but closing the tab normally clears it. Unlike the cookie it is accessible to same-origin JavaScript. Never log the header or add untrusted scripts. Private API handlers check the session on each request. Dashboard HTML contains no private records. Logout revokes the current token. A password change revokes all sessions. Generate a one-time offline recovery code in Settings. Email verification, mailbox recovery and Google login require provider configuration. Settings also offers JSON export and password-confirmed account deletion.

## Practice workflows

- Add stock purchases at the price paid. Repeat purchases update weighted average cost. Sales use that cost for realized profit and loss. Edit and remove are accounting corrections. Fees, tax, corporate actions and fund transactions are outside this ledger.
- Save watchlists, stock and fund bookmarks, news and learning modules. Save and load SIP scenarios and screen filters. The SIP calculator assumes contributions at the beginning of each month and a nominal annual rate divided by 12.
- Risk snapshots summarize position size and a heuristic score. These are educational and do not measure future loss.
- Price alerts check sample prices or delayed NSE closes on startup, on the alerts page, on creation and by manual request. Triggered alerts create a single in-app notification. Compose includes scheduled checks. Verified users can opt into configured email delivery.
- Local chat can summarize the signed-in portfolio. If OPENAI_API_KEY is configured, an optional control sends the current question and matching sample securities to the OpenAI Responses API. OPENAI_MODEL defaults to gpt-4.1-mini. Account records and history are not automatically attached. Do not include sensitive data in the question.
- The practice dashboard, screener, recommendations and stock detail use seeded examples. Research & Compare offers separate provider histories, aligned performance metrics and an educational moving-average simulation. News labels publisher headlines separately. The Transaction Book records dated stock and fund transactions, fees, dividends and splits with CSV import and export, valuations and XIRR. No licensed live feeds are connected. Do not use these figures for trading decisions.

## Tests

Run `node --test tests/math.test.mjs` for projections and indicators. For the API suite use a unique disposable copy of dev.db. Never point the test service at a real account database. Example for a POSIX shell after building the app

```sh
mkdir -p .test-data
testdb=$(mktemp "$PWD/.test-data/stockai-XXXXXX.db")
cp dev.db "$testdb"
export DATABASE_URL="file:$testdb"
npx prisma migrate deploy
npm start -- -H 127.0.0.1 -p 3102
```

From a second terminal run `TEST_DISPOSABLE_DB=yes node --test tests/*.test.mjs`. The suite creates unique accounts, orders and other private records in that disposable database. The Node 24 test runner may print a module type warning for direct TypeScript imports.

## Credits

Original project by Dhruv Vijay. See IMPLEMENTATION_PLAN.md and IMPLEMENTATION_PROGRESS.md for status and limitations.

For browser regression checks, install Python Playwright and Chromium. With the disposable service still running, execute `TEST_DISPOSABLE_DB=yes python3 tests/browser.py`. Set CHROMIUM_PATH if using a system Chromium. These tests cover registration, reload, blocked cookies, portfolio persistence, mobile widths and sign-out.
