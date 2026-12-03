#!/bin/sh
# Starts a private MariaDB (MySQL) inside the container, loads the school data once, then runs the app.
# Everything that must survive a rebuild lives in /data (database, uploads, hand-in files, secret key).
set -e
D=/data/mysql
mkdir -p /data/uploads /data/submissions /run/mysqld
chown mysql:mysql /run/mysqld

# keep uploads, hand-ins and the session key on the persistent volume
# the login backdrop (video + photos) ships with the code: refresh it on the volume every start
for d in media samples; do
  if [ -d "/app/uploads/$d" ] && [ ! -L /app/uploads ]; then mkdir -p "/data/uploads/$d"; cp -a "/app/uploads/$d/." "/data/uploads/$d/"; fi
done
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

# database panel login (user "dbadmin"): DBADMIN_PASSWORD in the app's .env, else a generated one in /data/dbadmin_pass
DBP=""
[ -f /app/.env ] && DBP="$(grep -E '^DBADMIN_PASSWORD=' /app/.env | tail -n 1 | cut -d= -f2- | tr -d '\r')"
if [ -z "$DBP" ]; then
  [ -s /data/dbadmin_pass ] || head -c 12 /dev/urandom | od -An -tx1 | tr -d ' \n' > /data/dbadmin_pass
  DBP="$(cat /data/dbadmin_pass)"
fi
DBQ="$(printf '%s' "$DBP" | sed "s/\\\\/\\\\\\\\/g; s/'/''/g")"
for H in 127.0.0.1 localhost; do
  mariadb -uroot -e "CREATE USER IF NOT EXISTS 'dbadmin'@'$H' IDENTIFIED BY '$DBQ'; ALTER USER 'dbadmin'@'$H' IDENTIFIED BY '$DBQ'; GRANT ALL PRIVILEGES ON edumanage.* TO 'dbadmin'@'$H';"
done
mariadb -uroot -e "FLUSH PRIVILEGES;"
php -d display_errors=0 -d log_errors=1 -d upload_max_filesize=32M -d post_max_size=32M \
  -S 127.0.0.1:8081 /app/dbadmin/router.php >/data/dbadmin.log 2>&1 &
export MONITOR_DBADMIN=127.0.0.1:8081

export EDUMANAGE_DB_HOST=127.0.0.1 EDUMANAGE_DB_PORT=3306 EDUMANAGE_DB_USER=monitor EDUMANAGE_DB_PASS="$PASS" EDUMANAGE_DB_NAME=edumanage
HAVE="$(mariadb -uroot -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='edumanage' AND table_name='students'")"
if [ "$HAVE" = "0" ]; then
  echo "First start: loading the school data..."
  python app.py --install
else
  python -c "import app; app.ensure_lms()"
fi

exec gunicorn -b 0.0.0.0:8000 --workers 2 --threads 4 --timeout 120 app:app
