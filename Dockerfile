FROM node:24-bookworm-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 DATABASE_URL=file:/data/accounts.db
COPY --chown=node:node . .
RUN --mount=type=secret,id=build_ca,required=false \
 if [ -f /run/secrets/build_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/build_ca; fi; \
 apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl python3 make g++ \
 && npm ci --no-audit --no-fund && npm run build \
 && npm cache clean --force && apt-get purge -y --auto-remove python3 make g++ \
 && mkdir -p /data /backups && chown -R node:node /data /backups .next
ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["node","node_modules/next/dist/bin/next","start","-H","0.0.0.0"]
