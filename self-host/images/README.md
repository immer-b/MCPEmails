# Prebuilt self-host images

`.github/workflows/self-host-images.yml` builds these three images from this repository and
pushes them to the repository owner's GitHub Container Registry:

| Image | Dockerfile | Contents |
| --- | --- | --- |
| `ghcr.io/<owner>/mcpemails/server` | `server.Dockerfile` | MCP server + provisioning CLI (`cli/mcpe.ts`) |
| `ghcr.io/<owner>/mcpemails/db` | `db.Dockerfile` | Postgres 16 with `self-host/db` baked in |
| `ghcr.io/<owner>/mcpemails/gateway` | `gateway.Dockerfile` | nginx with `self-host/gateway/nginx.conf` baked in |

The `mcpemails/` part is `IMAGE_NAMESPACE` in the workflow. It keeps these packages apart
from the older `mcpemails-server`, `-db` and `-gateway` packages, which a separate build
repository created and this repository's workflow token cannot write to.

Tags: `sha-<12-char commit>` on every build, `main` for the latest build of `main`, and
`<version>` when a `v<version>` tag is pushed (`git tag v0.0.2 && git push origin v0.0.2`).
The run summary lists each image's digest, ready to pin in a `docker-compose.yml`.

Before pushing, the workflow type checks the server, runs its unit tests, builds all three
images for amd64 and checks that the server image boots. It then publishes amd64 + arm64.

`self-host/Dockerfile` is different: it is what `make up` builds locally. These images pin
their base images by digest and verify every remote module against `deno.lock` here, and the
server never downloads code at run time (`--cached-only`).

Both server images set `MCP_STREAM_RESPONSES=1`, which makes the server send every response
body chunked. Docker Desktop's published-port forwarding corrupts fixed-length responses to
MCP requests (any request after `initialize`), which breaks `mcp-remote` and Claude Desktop
against `localhost:8787`. See `supabase/functions/mcp-server/stream-response.ts`. The hosted
server does not set it.

## First run

- **`denied: permission_denied: write_package`** means the package already exists and was
  created by another repository. Either change `IMAGE_NAMESPACE`, or grant access: your
  profile → *Packages* → the package → *Package settings* → *Manage Actions access* → *Add
  repository* → this repo, role *Write*.
- **New packages** are private. To let clients pull without logging in: *Package settings* →
  *Change visibility* → *Public* (this cannot be undone). Otherwise each client needs
  `docker login ghcr.io` with a token that has `read:packages`.

## When the build fails

| Step | Usually means | Fix |
| --- | --- | --- |
| Type check / unit tests | The server is broken at this commit | Fix the code; nothing was published |
| `deno cache ... --frozen` | The server or CLI added or changed a remote import | Review the import, then refresh the lock (below) and commit it |
| `COPY` failed | Files the Dockerfiles copy moved | Update the paths in `*.Dockerfile` and the `*.dockerignore` files |
| Boot check | The server image starts but does not answer | Read the `docker logs` output in the step |

Refresh `deno.lock` after reviewing a new import (Git Bash on Windows works):

```bash
docker run --rm -v "$PWD:/src" -w /src denoland/deno:2.9.8 sh -c '
  cp self-host/images/deno.lock /tmp/deno.lock
  deno cache --lock=/tmp/deno.lock supabase/functions/mcp-server/index.ts self-host/cli/mcpe.ts
  cp /tmp/deno.lock self-host/images/deno.lock'
git diff self-host/images/deno.lock
```

## Updating base images

Pick the new tag, get its digest with
`docker buildx imagetools inspect <image>:<tag> --format '{{.Manifest.Digest}}'`, and update
the `FROM` line. When changing Deno, also change `DENO_VERSION` in the workflow and refresh
`deno.lock`.
