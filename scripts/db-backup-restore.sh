#!/usr/bin/env bash
# JQ-807: PostgreSQL backup and timed restore verification drill.
# Usage:
#   SOURCE_DATABASE_URL="postgresql://..." TARGET_DATABASE_URL="postgresql://..." ./scripts/db-backup-restore.sh
#
# Never run against production as TARGET_DATABASE_URL — TARGET_DATABASE_URL must be a scratch/staging database.

set -euo pipefail

if [[ -z "${SOURCE_DATABASE_URL:-}" || -z "${TARGET_DATABASE_URL:-}" ]]; then
  echo "Usage: SOURCE_DATABASE_URL=... TARGET_DATABASE_URL=... $0" >&2
  exit 1
fi

if [[ "${SOURCE_DATABASE_URL}" == "${TARGET_DATABASE_URL}" ]]; then
  echo "Refusing to restore into the same database URL as SOURCE_DATABASE_URL." >&2
  exit 1
fi

BACKUP_FILE="${BACKUP_FILE:-/tmp/jq-backup-$(date +%Y%m%d-%H%M%S).dump}"

echo "[1/4] Creating custom-format backup at ${BACKUP_FILE}..."
START_BACKUP=$(date +%s)
pg_dump --format=custom --no-owner --no-acl --file="${BACKUP_FILE}" "${SOURCE_DATABASE_URL}"
END_BACKUP=$(date +%s)
echo "Backup completed in $((END_BACKUP - START_BACKUP))s ($(du -h "${BACKUP_FILE}" | cut -f1))."

echo "[2/4] Restoring backup into TARGET_DATABASE_URL..."
START_RESTORE=$(date +%s)
pg_restore --clean --if-exists --no-owner --no-acl --dbname="${TARGET_DATABASE_URL}" "${BACKUP_FILE}"
END_RESTORE=$(date +%s)
echo "Restore completed in $((END_RESTORE - START_RESTORE))s."

echo "[3/4] Verifying partial index assessment_attempts_one_open survived restore..."
INDEX_COUNT=$(psql "${TARGET_DATABASE_URL}" -tAc "SELECT COUNT(*) FROM pg_indexes WHERE indexname = 'assessment_attempts_one_open';")
if [[ "${INDEX_COUNT}" != "1" ]]; then
  echo "ERROR: Expected partial index assessment_attempts_one_open to exist, found count=${INDEX_COUNT}" >&2
  exit 1
fi

echo "[4/4] Verifying key table counts..."
psql "${TARGET_DATABASE_URL}" -c "SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM curriculum_versions) AS versions, (SELECT COUNT(*) FROM assignments) AS assignments;"

echo "Backup and restore drill passed. Backup duration: $((END_BACKUP - START_BACKUP))s, Restore duration: $((END_RESTORE - START_RESTORE))s."
