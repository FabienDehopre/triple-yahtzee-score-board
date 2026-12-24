# Host the app on the VPS

Every push to `main` deploys the app:

1. `.github/workflows/deploy.yml` builds the image, tests the running container, and pushes the image to `ghcr.io/fabiendehopre/triple-yahtzee-score-board`.
2. The workflow commits a `compose.yaml` that pins the image by digest to the `deploy` branch.
3. Portainer polls that branch and replaces the container, which listens on `127.0.0.1:8091`.
4. Caddy on the VPS terminates TLS and forwards requests to the container. Cloudflare proxies the public traffic.

[ADR 0009](adr/0009-static-container-on-vps.md) explains why.

The build reads two GitHub repository variables: `CLOUDFLARE_WORKER_REPORT_ISSUE_ENDPOINT` and `CLOUDFLARE_TURNSTILE_SITE_KEY`. Both values are public, because the browser receives them.

## Set up the VPS

Do this once, after the first **Deploy** run on `main` succeeds. The VPS must already host `dehopre.dev`, because this app uses the same `*.dehopre.dev` origin certificate.

1. In the GitHub [package settings](https://github.com/users/FabienDehopre/packages/container/triple-yahtzee-score-board/settings), set the visibility to **Public**. Portainer can then pull the image without credentials.
2. In Portainer, select the VPS environment and add a stack from a Git repository:
   - Name: `triple-yahtzee-score-board`
   - Repository URL: `https://github.com/FabienDehopre/triple-yahtzee-score-board`
   - Repository reference: `refs/heads/deploy`
   - Compose path: `compose.yaml`
   - GitOps updates: on, with **Polling** every `5m`
3. On the VPS, check that `curl -I http://127.0.0.1:8091/` answers 200.
4. Add this block to `/etc/caddy/Caddyfile`:

   ```caddy
   tysb.dehopre.dev {
   	tls /etc/caddy/certs/dehopre.dev.pem /etc/caddy/certs/dehopre.dev.key

   	reverse_proxy 127.0.0.1:8091 {
   		# Hold requests while Portainer replaces the container.
   		lb_try_duration 15s
   	}
   }
   ```

5. Load the configuration:

   ```sh
   sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy
   ```

## Switch the DNS

1. From your own computer, test the VPS before any visitor reaches it. `-k` is needed because only Cloudflare trusts its origin certificates:

   ```sh
   curl -kI --resolve tysb.dehopre.dev:443:<VPS address> https://tysb.dehopre.dev/
   ```

2. In Cloudflare, point the `tysb` record at the VPS address, and keep it **Proxied**. Browsers reject the origin certificate on an unproxied record.
3. Check that `curl -sI https://tysb.dehopre.dev/` no longer returns an `x-nf-request-id` header, which only Netlify sends.
4. Delete the Netlify site. Until then, a DNS change back to Netlify undoes the switch.

## Roll back a deployment

Revert the last commit of the `deploy` branch. Portainer restores the previous image at its next poll.

```sh
git fetch origin deploy && git switch deploy && git pull
git revert --no-edit HEAD && git push
```

The next push to `main` deploys again, so fix `main` too.

## Run the production container on your computer

Port 8092 keeps this container apart from the deployed one, so these commands also work on the VPS.

```sh
export CLOUDFLARE_WORKER_REPORT_ISSUE_ENDPOINT=<repository variable>
export CLOUDFLARE_TURNSTILE_SITE_KEY=<repository variable>
export BUILD_ID=$(git rev-parse HEAD)
pnpm image
docker run --rm --detach --name tysb-local --read-only --tmpfs /data:mode=1777 --publish 127.0.0.1:8092:8080 triple-yahtzee-score-board:local
BASE_URL=http://localhost:8092 pnpm e2e
docker stop tysb-local
```
