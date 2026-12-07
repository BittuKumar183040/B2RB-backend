#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR" || exit 1

APP_NAME="be2b-backend"
CONTAINER_NAME="b2rb-backend-container"
ENV_FILE=".env"
FORCE=false

while getopts "f" opt; do
  case $opt in
    f) FORCE=true ;;
  esac
done

if [ -f "$ENV_FILE" ]; then
  PORT=$(sed -nE 's/^PORT=([0-9]+)[[:space:]]*$/\1/p' "$ENV_FILE" | tail -n 1)
else
  echo "❌ .env file not found"
  exit 1
fi

if [ -z "$PORT" ]; then
  echo "❌ PORT is not set in .env"
  exit 1
fi

echo "▶ Fetching latest code..."
git fetch origin

git pull --ff-only origin main

echo "▶ Getting git commit hash..."
COMMIT_HASH=$(git rev-parse --short HEAD)

IMAGE_TAG="${APP_NAME}:${COMMIT_HASH}"

if [ "$FORCE" = false ] && [ "$(podman inspect --format '{{.State.Running}} {{.ImageName}}' "$CONTAINER_NAME" 2>/dev/null || true)" = "true localhost/$IMAGE_TAG" ]; then
  echo "Revision already running. Skipping."
  exit 0
fi

echo "▶ Building image: $IMAGE_TAG"
podman build -t "$IMAGE_TAG" -t "${APP_NAME}:latest" .

echo "▶ Stopping old container (if exists)..."
podman stop "$CONTAINER_NAME" 2>/dev/null || true
podman rm "$CONTAINER_NAME" 2>/dev/null || true

echo "▶ Running new container on port $PORT → 4991"
podman run -d --name "$CONTAINER_NAME" --network b2rb --restart=always --env-file "$ENV_FILE" -e PORT=4991 -e ROOT_FOLDER=/data -v /data/windoes:/data:z -p "${PORT}:4991" "$IMAGE_TAG"

echo "▶ Cleaning old images..."


echo "✅ Deployment successful: $IMAGE_TAG"
