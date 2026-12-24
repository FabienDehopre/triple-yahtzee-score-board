# Packages the static files that `pnpm build` writes. `pnpm image` runs both.
FROM caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY dist/triple-yahtzee-score-board/browser /srv
USER nobody
