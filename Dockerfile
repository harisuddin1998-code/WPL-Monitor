FROM python:3.11-slim
ENV PYTHONUNBUFFERED=1 DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
 && apt-get install -y --no-install-recommends mariadb-server php-cli php-mysql \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt gunicorn
COPY . .
# Adminer (database panel), MySQL-only build, from the official release
RUN python -c "import urllib.request; urllib.request.urlretrieve('https://github.com/vrana/adminer/releases/download/v4.17.1/adminer-4.17.1-mysql-en.php', '/app/dbadmin/adminer.php')" \
 && php -l /app/dbadmin/adminer.php \
 && sed -i 's/\r$//' docker-entrypoint.sh && chmod +x docker-entrypoint.sh
EXPOSE 8000
CMD ["./docker-entrypoint.sh"]
