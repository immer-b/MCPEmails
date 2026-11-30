# Postgres with the self-host schema baked in. Runs on first boot of an empty
# data volume. Built by .github/workflows/self-host-images.yml, context = repo root.
FROM postgres:16-alpine@sha256:f2f98726820d0342055351c6e9d36e705f5bfffb3dd53ff556325114b08afb6d

COPY self-host/db/00-schema.sql /docker-entrypoint-initdb.d/00-schema.sql
COPY self-host/db/01-roles.sh   /docker-entrypoint-initdb.d/01-roles.sh

# Strip CRLF (a Windows checkout with core.autocrlf=true breaks `set -eu` in the
# script) and the execute bit, so the entrypoint sources it instead of exec'ing.
RUN sed -i 's/\r$//' /docker-entrypoint-initdb.d/01-roles.sh \
 && chmod -x /docker-entrypoint-initdb.d/01-roles.sh
