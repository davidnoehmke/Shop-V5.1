#!/usr/bin/env bash
# Manual operator command. Never run from a deployment job or commit its output.
set -euo pipefail
umask 077

if [[ $# != 2 || ! "$1" = /* || ! "$2" =~ ^[0-9A-Fa-f]{40,64}$ ]]; then
  printf 'Usage: %s /absolute/approved-backup-directory VERIFIED_GPG_RECIPIENT_FINGERPRINT\n' "$0" >&2
  exit 2
fi
for command in pg_dump gpg git realpath mktemp; do
  command -v "$command" >/dev/null || { printf 'Missing required command: %s\n' "$command" >&2; exit 2; }
done
destination=$(realpath -e -- "$1")
[[ -d "$destination" && -w "$destination" ]] || { printf 'Backup directory is not writable.\n' >&2; exit 2; }
repo=$(git -C "$(dirname -- "$0")" rev-parse --show-toplevel)
if [[ "$destination" == "$repo" || "$destination" == "$repo"/* ]]; then
  printf 'Refusing to store a database backup inside the repository.\n' >&2
  exit 2
fi
if [[ -z "${PGSERVICE:-}" && ( -z "${PGHOST:-}" || -z "${PGDATABASE:-}" || -z "${PGUSER:-}" ) ]]; then
  printf 'Configure an approved PostgreSQL service or explicit PGHOST, PGDATABASE and PGUSER.\n' >&2
  exit 2
fi
# Do not put database credentials into command-line parameters. Configure a
# protected service/passfile locally. Explicit connection parameters below take
# precedence over service-file and environment settings. GSS encryption is
# disabled so the connection must use verified TLS.
recipient="$2"
gpg --batch --list-keys -- "$recipient" >/dev/null 2>&1 || { printf 'Verified encryption recipient is not in the local keyring.\n' >&2; exit 2; }
temporary=$(mktemp "$destination/.leaf-db-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXXXX.pgdump.gpg")
trap 'rm -f -- "$temporary"' EXIT
# The plaintext PostgreSQL dump exists only in the pipe, never in a file.
# pipefail ensures a partial output is discarded even if encryption succeeds.
pg_dump --no-password --format=custom --dbname='sslmode=verify-full gssencmode=disable' | gpg --batch --yes --no-tty --trust-model always --recipient "$recipient" --output "$temporary" --encrypt
[[ -s "$temporary" ]] || { printf 'Backup output is empty.\n' >&2; exit 1; }
final="$(dirname -- "$temporary")/$(basename -- "$temporary" | sed 's/^\.//')"
[[ ! -e "$final" ]] || { printf 'Backup output already exists.\n' >&2; exit 1; }
mv -- "$temporary" "$final"
trap - EXIT
printf 'Encrypted database archive saved. Verify it by restoring to an isolated environment before relying on it.\n'
