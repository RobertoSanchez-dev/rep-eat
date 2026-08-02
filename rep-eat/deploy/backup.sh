#!/usr/bin/env bash
# Copia de seguridad sencilla de la base de datos y las fotos.
# Ajusta las rutas y prográmalo con cron (ver README).
#
# La base de datos usa modo WAL, así que copiamos con la utilidad de SQLite
# para obtener una copia consistente (no basta con "cp" a secas si hay escrituras).
set -euo pipefail

DATA_DIR="${DATA_DIR:-/mnt/ssd/recetario-data}"
DEST="${1:-/mnt/backup/recetario}"          # destino: otro disco, USB o carpeta sincronizada a la nube
STAMP="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$DEST"

# 1) Base de datos: copia consistente con .backup de sqlite3
if command -v sqlite3 >/dev/null; then
  sqlite3 "$DATA_DIR/recetario.db" ".backup '$DEST/recetario-$STAMP.db'"
else
  cp "$DATA_DIR/recetario.db" "$DEST/recetario-$STAMP.db"
fi

# 2) Fotos: rsync incremental (solo copia lo nuevo/cambiado)
rsync -a --delete "$DATA_DIR/fotos/" "$DEST/fotos/"

# 3) Conserva solo las últimas 14 copias de la BD
ls -1t "$DEST"/recetario-*.db 2>/dev/null | tail -n +15 | xargs -r rm -f

echo "Backup hecho en $DEST ($STAMP)"
