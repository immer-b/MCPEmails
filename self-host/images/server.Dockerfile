# MCP server + provisioning CLI for the prebuilt self-host images.
# Built by .github/workflows/self-host-images.yml, build context = repo root.
#
# Unlike self-host/Dockerfile (used by `make up` to build locally), this image
# pins its base by digest and verifies every remote module against
# self-host/images/deno.lock, so a published image can never pull unreviewed
# code at build or run time.
FROM denoland/deno:2.9.8@sha256:a0d88a7fcbd44f062cba2748e19df67d30290ad12aa203c7c1e0b12462c483f0

WORKDIR /app

COPY supabase/functions/mcp-server/ ./mcp-server/
COPY self-host/cli/ ./cli/

# If the server or CLI adds or changes a remote import, --frozen fails the
# build: review the change, then refresh the lock (see self-host/images/README.md).
COPY self-host/images/deno.lock ./deno.lock
RUN deno cache --lock=deno.lock --frozen mcp-server/index.ts cli/mcpe.ts

# Docker Desktop's port forwarding mangles fixed-length bodies on MCP requests;
# send every body chunked instead (supabase/functions/mcp-server/stream-response.ts).
ENV MCP_STREAM_RESPONSES=1

USER deno
EXPOSE 8000

# --cached-only: never download code at runtime, only what was verified above.
CMD ["deno", "run", "--lock=deno.lock", "--frozen", "--cached-only", "--allow-net", "--allow-env", "mcp-server/index.ts"]
