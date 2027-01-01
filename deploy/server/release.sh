#!/usr/bin/env bash
# Runs on the server, sent there by deploy.sh.
#   release.sh deploy STACK IMAGE_TAG
#   release.sh rollback STACK
# Starts the new version beside the live one and moves nginx across once it is
# healthy. The old one is kept, stopped, for a rollback.
set -euo pipefail

ACTION="$1"
STACK="$2"
SOURCE="$(cd "$(dirname "$0")" && pwd)"
HOME_DIR="${HOME_DIR:-/opt/spec-genius}"
DRAIN_SECONDS="${DRAIN_SECONDS:-30}"

mkdir -p "$HOME_DIR/upstream"
cd "$HOME_DIR"
exec 9>.lock
flock -n 9 || { echo "Another deployment is running." >&2; exit 1; }

compose() {
    docker compose --project-name spec-genius --env-file app.env --env-file images.env "$@"
}
image() { sed -n "s/^$1=//p" images.env; }
set_image() {
    local rest
    rest="$(grep -v "^$1=" images.env || true)"
    printf '%s\n%s=%s\n' "$rest" "$1" "$2" | sed '/^$/d' > images.env
}

LIVE="$(cat live 2>/dev/null || true)"
NEXT=blue
[ "$LIVE" = blue ] && NEXT=green
touch images.env

switch_to() {
    printf 'upstream app {\n    zone app 64k;\n    server app-%s:8000 resolve;\n}\n' "$1" \
        > upstream/app.conf
    # Recreated only if its configuration has changed; otherwise reloaded, which
    # lets requests in progress finish.
    if cmp -s default.conf.template default.conf.running; then
        compose up -d --no-deps nginx
        compose exec -T nginx nginx -s reload
    else
        compose up -d --no-deps --force-recreate nginx
        cp default.conf.template default.conf.running
    fi
    curl -fsS --retry 10 --retry-delay 2 --retry-all-errors http://127.0.0.1/healthz >/dev/null
    echo "$1" > live
}

start() {
    if ! compose up -d --no-deps --wait --wait-timeout 180 "app-$1"; then
        compose logs --tail 50 "app-$1" >&2 || true
        compose stop "app-$1"
        echo "The new version did not start. ${LIVE:-Nothing} is still live." >&2
        exit 1
    fi
}

stop_old() {
    [ -n "$LIVE" ] || return 0
    sleep "$DRAIN_SECONDS"
    compose stop "app-$LIVE"
}

case "$ACTION" in
deploy)
    TAG="$3"
    umask 077
    # The secret's keys first: DATABASE_URL, from the stack, refers to one.
    {
        aws secretsmanager get-secret-value \
            --secret-id "$(aws ssm get-parameter --name "/$STACK/env" \
                --query Parameter.Value --output text | sed -n 's/^APP_SECRETS_ID=//p')" \
            --query SecretString --output text |
            jq -r --arg q "'" 'to_entries[] | "\(.key)=\($q)\(.value | tostring | gsub($q; "\\" + $q))\($q)"'
        aws ssm get-parameter --name "/$STACK/env" --query Parameter.Value --output text
    } > app.env.new
    mv app.env.new app.env
    umask 022
    cp "$SOURCE/compose.yml" "$SOURCE/default.conf.template" .

    NEW_IMAGE="$(sed -n 's/^APP_REPOSITORY=//p' app.env):$TAG"
    aws ecr get-login-password | docker login --username AWS --password-stdin "${NEW_IMAGE%%/*}"
    # A version that never goes live must not replace the one kept for rollback.
    KEPT="$(image "${NEXT^^}_IMAGE")"
    trap '[ "$(cat live 2>/dev/null)" = "$NEXT" ] || set_image "${NEXT^^}_IMAGE" "$KEPT"' EXIT
    set_image "${NEXT^^}_IMAGE" "$NEW_IMAGE"
    compose pull --quiet "app-$NEXT"
    compose up -d redis

    # The live version keeps serving while this runs, so a migration must not
    # break it: add first, remove in a later deployment.
    compose run --rm --no-deps -T "app-$NEXT" python manage.py migrate --noinput

    start "$NEXT"
    switch_to "$NEXT"
    stop_old
    set_image PREVIOUS_WORKER_IMAGE "$(image WORKER_IMAGE)"
    set_image WORKER_IMAGE "$NEW_IMAGE"
    compose up -d --no-deps worker
    docker image prune -af >/dev/null
    ;;
rollback)
    PREVIOUS="$(image "${NEXT^^}_IMAGE")"
    [ -n "$LIVE" ] && [ -n "$PREVIOUS" ] || { echo "There is no earlier version." >&2; exit 1; }
    start "$NEXT"
    switch_to "$NEXT"
    stop_old
    set_image PREVIOUS_WORKER_IMAGE "$(image WORKER_IMAGE)"
    set_image WORKER_IMAGE "$PREVIOUS"
    compose up -d --no-deps worker
    ;;
*)
    echo "Unknown action: $ACTION" >&2
    exit 1
    ;;
esac
echo "Live: $NEXT"
