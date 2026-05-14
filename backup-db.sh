#!/bin/bash

# Configuration
DB_PATH="/var/www/salarix/server/database/app.db"
BACKUP_DIR="/var/www/salarix/backups"
DATE=$(date +%Y-%m-%d_%H-%M-%S)
BACKUP_FILE="$BACKUP_DIR/salarix_backup_$DATE.db"

# Create backup directory if it doesn't exist
mkdir -p "$BACKUP_DIR"

# Perform backup using sqlite3 .backup command (safest for WAL mode)
# If sqlite3 is not installed, it falls back to simple cp
if command -v sqlite3 >/dev/null 2>&1; then
    sqlite3 "$DB_PATH" ".backup '$BACKUP_FILE'"
else
    cp "$DB_PATH" "$BACKUP_FILE"
fi

# Gzip the backup
gzip "$BACKUP_FILE"

# Delete backups older than 30 days
find "$BACKUP_DIR" -type f -name "salarix_backup_*.db.gz" -mtime +30 -delete

echo "Backup completed: ${BACKUP_FILE}.gz"
