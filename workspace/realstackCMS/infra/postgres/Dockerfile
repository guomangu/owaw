# Postgres 16 (bookworm) + PostGIS + pgvector, tous depuis le dépôt PGDG de l'image officielle
# (cohérence ABI : un postgis Debian serait compilé contre le postgres Debian -> undefined symbol).
# Requis par les migrations 0001 (postgis, geometry Point 4326) et 0015 (extension vector, D14).
# Image QUALIFIÉE (docker.io/library/...) : un nom court ferait apparaître un prompt
# interactif « Please select an image » sous podman et bloquerait start.sh.
FROM docker.io/library/postgres:16-bookworm
USER root
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends postgresql-16-postgis-3 postgresql-16-pgvector && rm -rf /var/lib/apt/lists/*
# Garder USER root (comportement amont de postgres:16-bookworm) : l'entrypoint officiel
# initialise/chown /var/lib/postgresql/data (bind mount rootless) puis bascule via gosu postgres.
