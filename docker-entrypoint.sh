#!/bin/sh
# Starts a private MariaDB (MySQL) inside the container, loads the school data once, then runs the app.
# Everything that must survive a rebuild lives in /data (database, uploads, hand-in files, secret key).
set -e
D=/data/mysql
mkdir -p /data/uploads /data/submissions /run/mysqld
chown mysql:mysql /run/mysqld

# keep uploads, hand-ins and the session key on the persistent volume
rm -rf /app/uploads /app/submissions
ln -sfn /data/uploads /app/uploads
ln -sfn /data/submissions /app/submissions
[ -s /data/secret_key ] || head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > /data/secret_key
ln -sf /data/secret_key /app/.secret_key
[ -s /data/db_pass ] || head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n' > /data/db_pass
PASS="$(cat /data/db_pass)"

[ -d "$D/mysql" ] || mariadb-install-db --user=mysql --datadir="$D" >/dev/null
chown -R mysql:mysql "$D"
mariadbd --user=mysql --datadir="$D" --bind-address=127.0.0.1 --skip-name-resolve \
  --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci --max-allowed-packet=64M >/data/mysql.log 2>&1 &

i=0
until mariadb-admin ping --silent 2>/dev/null; do
  i=$((i+1)); [ "$i" -gt 90 ] && { echo "MariaDB did not start"; tail -n 30 /data/mysql.log; exit 1; }
  sleep 1
done
mariadb -uroot -e "CREATE USER IF NOT EXISTS 'monitor'@'127.0.0.1' IDENTIFIED BY '$PASS'; ALTER USER 'monitor'@'127.0.0.1' IDENTIFIED BY '$PASS'; GRANT ALL PRIVILEGES ON *.* TO 'monitor'@'127.0.0.1'; FLUSH PRIVILEGES;"

export EDUMANAGE_DB_HOST=127.0.0.1 EDUMANAGE_DB_PORT=3306 EDUMANAGE_DB_USER=monitor EDUMANAGE_DB_PASS="$PASS" EDUMANAGE_DB_NAME=edumanage
HAVE="$(mariadb -uroot -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='edumanage' AND table_name='students'")"
if [ "$HAVE" = "0" ]; then
  echo "First start: loading the school data..."
  python app.py --install
else
  python -c "import app; app.ensure_lms()"
fi

exec gunicorn -b 0.0.0.0:8000 --workers 2 --threads 4 --timeout 120 app:app
