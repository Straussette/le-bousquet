#!/usr/bin/env bash
# Runs the schema and RLS tests on a throwaway local Postgres (needs Postgres 15+ binaries).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
bin="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
dir="$(mktemp -d)"
trap '"$bin/pg_ctl" -D "$dir" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$dir"' EXIT
if [ "$(id -u)" = 0 ]; then chown -R postgres "$dir"; run() { su postgres -c "$*"; }; else run() { bash -c "$*"; }; fi
run "'$bin/initdb' -D '$dir' -A trust -U postgres >/dev/null"
run "'$bin/pg_ctl' -D '$dir' -o '-k $dir -p 54329 -c listen_addresses=' -l '$dir/log' start >/dev/null"
psql_() { psql -h "$dir" -p 54329 -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
psql_ -c 'create database t'
psql_ -d t -f "$here/auth_stub.sql"
for f in "$here"/../migrations/*.sql; do psql_ -d t -f "$f"; done
psql_ -d t -f "$here/rls_test.sql"
