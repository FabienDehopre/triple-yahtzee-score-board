# The app is a static container on Fabien's VPS, deployed through a Git branch

The app moves from Netlify to a Docker container on Fabien's VPS, next to `dehopre.dev` and with the same deployment. The container holds the files that `pnpm build` writes and a Caddy file server. ADR-0005 still holds, because the container stores nothing. The issue report worker stays on Cloudflare Workers.

Portainer deploys the container, and it redeploys when the Git reference it follows gets a new commit, not when an image tag moves. The deploy workflow therefore commits a `compose.yaml` that pins the new image by digest to the `deploy` branch. That branch is also the deployment history. A revert there is a rollback.

The [equivalent decision for `dehopre.dev`](https://github.com/FabienDehopre/dehopre.dev/blob/main/docs/adr/0002-static-container-on-vps.md) lists the rejected deployment methods.

## Consequences

The build reads the worker URL and the Turnstile site key from GitHub repository variables, not from the Netlify settings. A missing variable breaks the issue report without a build error, so `e2e/static-hosting.spec.ts` sends a report from the production container before each deployment.
