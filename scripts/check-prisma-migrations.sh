#!/usr/bin/env bash
# Fails when api/prisma/schema.prisma and api/prisma/migrations disagree.
#
# Deploy runs `prisma migrate deploy` (railway.json preDeployCommand → npm run db:deploy), which applies migration
# files only — a schema change without a migration ships the code but not the tables (EPIC-PAY-06, fixed in #119).
# This applies every migration to an EMPTY database, then asks Prisma whether anything in schema.prisma is still
# missing. It also fails when a migration does not apply.
#
# Usage: DATABASE_URL=postgresql://user:pass@host:5432/empty_db scripts/check-prisma-migrations.sh
# The database must be empty and disposable: never point this at a real one.
set -euo pipefail

SCHEMA=api/prisma/schema.prisma
: "${DATABASE_URL:?DATABASE_URL must point at an empty, throwaway Postgres database}"

echo "▶ Applying every migration (prisma migrate deploy)…"
npx prisma migrate deploy --schema="$SCHEMA"

echo "▶ Comparing the migrated database with $SCHEMA…"
set +e
diff_sql=$(npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel "$SCHEMA" --script --exit-code 2>&1)
status=$?
set -e

if [ "$status" -eq 0 ]; then
  echo "✔ Migrations match schema.prisma."
  exit 0
fi
if [ "$status" -eq 2 ]; then
  echo "✘ schema.prisma has changes no migration creates. Add a migration under api/prisma/migrations, e.g.:"
  echo "    npx prisma migrate dev --schema=$SCHEMA --name <change>   (against a local database)"
  echo "  SQL still missing after all migrations:"
  echo "$diff_sql"
  exit 1
fi
echo "✘ prisma migrate diff failed (exit $status):"
echo "$diff_sql"
exit "$status"
