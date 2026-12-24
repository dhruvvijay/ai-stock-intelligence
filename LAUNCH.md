# Single-host deployment

Start on a private staging host. This package targets one Linux host with Docker Compose, persistent local storage and a separate HTTPS reverse proxy. Do not scale out a SQLite deployment or mount its database over a network filesystem. The bundled database contains practice content. No preview accounts are included.

## First installation

1. Check out the release and ensure `git diff HEAD -- dev.db` is empty. Never build with a personal database in place of dev.db. Only the original practice fixture belongs in the image.
2. Create a private .env from .env.example with mode 600. Compose overrides DATABASE_URL with the volume path. Keep service keys outside Git. Omit optional keys to disable the corresponding integration.
3. Run the following on the host. Only the loopback interface accepts connections. Migration initializes a missing database once and upgrades existing databases in place. The worker checks pending alerts and publisher feeds every 15 minutes. Stock history is typically cached for one hour. A separate process makes daily online backups and retains the most recent 14 successful copies.

```sh
docker compose config --quiet
docker compose build web
docker compose up -d --no-build
docker compose ps -a
curl -fsS http://127.0.0.1:3000/login >/dev/null
docker compose logs --tail 20 backup worker
```

4. Point a TLS reverse proxy on the same host at 127.0.0.1 port 3000. Set a trusted Host header and forwarded protocol. Disable caching for API responses, set a 256 KB request body limit and apply per-IP rate limits to authentication, chat and research. Do not log request bodies, OAuth codes, cookies or session headers. Only expose HTTPS and the HTTP-to-HTTPS redirect. Use secure cookies. For a first-party production domain, review whether to disable tab storage fallback.
5. Test with two temporary accounts, including sign-out, password recovery, isolation, restart persistence and deletion. Confirm a restore on a separate volume. Monitor storage, backup age, worker errors, HTTP failures, memory and provider quotas. Alert on downtime or missed backups.

## Optional services

- Verify a sending domain with Resend. Set MAIL_FROM and RESEND_API_KEY. Verify an account in Settings before using mailbox recovery or enabling alert emails. Email alerts are best effort. The in-app notification remains if mail fails.
- Register a Google web OAuth client with the exact callback `https://your-domain.example/api/google`. Set APP_URL to the HTTPS origin plus GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Sign in with an existing StockAI account and verify its address first. First-time Google linking accepts Gmail and hosted Workspace addresses. Test success, cancellation and mismatched accounts.
- Set OPENAI_API_KEY and optionally OPENAI_MODEL for opt-in educational chat. Set budget limits before enabling it. Test with non-sensitive input.
- Research uses historical Upstox and MFapi data and RSS from Business Standard and The Economic Times. Confirm commercial rights, redistribution and caching terms, attribution, coverage and quotas before public access. Feed availability does not imply a license. Prices can lag, omit distributions or reflect corporate actions. Alerts are delayed and can miss crossings. No orders are placed.

## Backups, upgrades and recovery

Use a dedicated encrypted host disk. Copy completed .sqlite snapshots to encrypted off-host storage. The local backup volume alone cannot survive loss of the host. Document access controls, retention, deletion handling and restore drills. Backups contain private records and session hashes.

Before deploying a new version, run `docker compose run --rm --no-deps backup node scripts/backup.mjs`, copy the verified snapshot off host and record the old release. Stop web and worker during migrations. Rebuild and run the deployment commands. Never seed an existing installation or remove persistent volumes.

For a restore, keep the original volume intact. Create an isolated installation under a new Compose project name with an empty accounts volume. Restore a verified snapshot to /data/accounts.db as the node user before first startup. Use the application version compatible with that snapshot. Check SQLite integrity, foreign keys and migration status. Invalidate restored sessions and recovery challenges, reconcile deletions made since backup and validate account isolation before redirecting traffic.

## Public launch gates

Obtain the domain, hosting, data rights and provider credentials. Review privacy and deletion policies, disclosures for Indian financial education, consent, incident response and support contacts. Arrange security review, load tests and independent monitoring. Review limits on registrations, credential attempts and provider spend. Current application throttles are process-local. SMS, browser push, broker execution, licensed streaming and verified fundamental feeds are outside this release. Keep access private until the gates pass.

If your build network requires an additional trusted CA, supply its certificate file through BuildKit with `docker build --secret id=build_ca,src=/path/to/ca.pem -t stockai:local .` in place of the Compose build step. The mount is temporary. Never put private keys or proxy credentials into the Dockerfile.
