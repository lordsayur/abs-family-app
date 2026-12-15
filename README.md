# ABS Family

A TypeScript monorepo. The main app is **ABS Family**, a PWA that hosts mini apps
such as **Family Tree**, **Family Database** and **Events**. Frontend is Nuxt, backend is Supabase.

## Layout

```
apps/
  abs-family/        Nuxt PWA (the main app and its shell)
packages/
  shared/            Types and constants shared across apps (MiniAppId, MINI_APPS)
supabase/            Supabase backend (migrations, functions, config)
.devcontainer/       Dev environment. All installs happen here, not on the host.
.agents/skills/      Agent skills (ponytail)
AGENTS.md            Project instructions, the single source for all AI agents
```

## Getting started

Open the folder in VS Code and choose **Reopen in Container**, or run
`devcontainer up --workspace-folder .`. `postCreateCommand` installs the
dependencies and the agent tooling inside the container.

Start the dev server (inside the container):

```bash
pnpm dev        # Nuxt on 0.0.0.0:3000
```

Other scripts: `pnpm build`, `pnpm typecheck`.

## Configuration

Copy `apps/abs-family/.env.example` to `apps/abs-family/.env` and fill in:

- `NUXT_PUBLIC_SUPABASE_URL`: your Supabase project URL
- `NUXT_PUBLIC_SUPABASE_KEY`: your Supabase publishable (anon) key

`.env` is git-ignored and never bind-mounted into the container.

## Supabase

Local Supabase runs through the Supabase CLI and Docker. The devcontainer ships
with docker-in-docker enabled.

```bash
pnpm exec supabase init     # first time only: creates supabase/config.toml
pnpm exec supabase start    # local stack
pnpm exec supabase migration new <name>
```

## Public URL (Cloudflare Tunnel)

The dev server is exposed at `https://abs-dev.lordsayur.fyi` through
`cloudflared` running inside the devcontainer. There are no published host ports.

One-time setup inside the container:

```bash
cloudflared tunnel login
cloudflared tunnel create abs-family
cloudflared tunnel route dns -f <tunnel-id> abs-dev.lordsayur.fyi
```

Then write `~/.cloudflared/config.yml`:

```yaml
tunnel: abs-family
credentials-file: /home/node/.cloudflared/<tunnel-id>.json
ingress:
  - hostname: abs-dev.lordsayur.fyi
    service: http://localhost:3000
  - service: http_status:404
```

The post-create script starts the tunnel on later container starts once that
config exists. The Vite dev server allows the `.lordsayur.fyi` host.

## Roadmap

- [ ] App icons for the PWA manifest (`apps/abs-family/public/`)
- [ ] Supabase auth
- [ ] Family Tree mini app
- [ ] Events mini app (events are hardcoded; RSVPs live in Supabase)
