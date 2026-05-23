#!/usr/bin/env bash
set -euo pipefail

REMOTE=${REMOTE:-gunnar}
REMOTE_DIR=${REMOTE_DIR:-/opt/poker-tournament}
PORT=${PORT:-8080}
CONTAINER=${CONTAINER:-poker-tournament}

echo "▸ Building…"
npm run build

echo "▸ Ensuring remote dir at $REMOTE:$REMOTE_DIR"
ssh "$REMOTE" "echo Drakula123 | sudo -S mkdir -p $REMOTE_DIR && sudo chown -R \$USER:\$USER $REMOTE_DIR"

echo "▸ Shipping dist/…"
rsync -az --delete dist/ "$REMOTE:$REMOTE_DIR/dist/"

echo "▸ (Re)launching nginx container…"
ssh "$REMOTE" "docker rm -f $CONTAINER 2>/dev/null || true; \
  docker run -d --name $CONTAINER --restart unless-stopped \
    -p $PORT:80 \
    -v $REMOTE_DIR/dist:/usr/share/nginx/html:ro \
    nginx:alpine"

echo "▸ Done."
echo "▸ http://gunnar.tail4f7463.ts.net:$PORT/"
