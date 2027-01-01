#!/usr/bin/env bash
# Puts the backend live on the server, then the frontend in S3.
#   deploy/deploy.sh [stack-name]
#   deploy/deploy.sh --rollback [stack-name]
set -euo pipefail
cd "$(dirname "$0")/.."

export AWS_REGION="${AWS_REGION:-eu-west-2}"
export AWS_DEFAULT_REGION="$AWS_REGION"

ACTION=deploy
if [ "${1:-}" = "--rollback" ]; then
    ACTION=rollback
    shift
fi
STACK="${1:-spec-genius}"

output() {
    aws cloudformation describe-stacks --stack-name "$STACK" \
        --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# Runs release.sh on the server through Systems Manager, and waits for it.
on_server() {
    local server command status
    server="$(output ServerId)"
    tar -C "$WORK/release" -czf "$WORK/release.tgz" .
    python3 - "$WORK/release.tgz" "$*" "$AWS_REGION" > "$WORK/parameters.json" <<'PY'
import base64, json, sys

bundle = base64.b64encode(open(sys.argv[1], "rb").read()).decode()
print(json.dumps({"commands": [
    "set -e",
    # Systems Manager may set no home, which docker login needs.
    f"export HOME=/root AWS_REGION={sys.argv[3]} AWS_DEFAULT_REGION={sys.argv[3]}",
    # Waits for a new server to finish installing Docker.
    "cloud-init status --wait >/dev/null || true",
    "dir=$(mktemp -d)",
    f"echo {bundle} | base64 -d | tar -xz -C $dir",
    f"bash $dir/release.sh {sys.argv[2]}",
]}))
PY
    command="$(aws ssm send-command --instance-ids "$server" \
        --document-name AWS-RunShellScript --parameters "file://$WORK/parameters.json" \
        --query Command.CommandId --output text)"

    status=Pending
    while [[ "$status" == Pending || "$status" == InProgress || "$status" == Delayed ]]; do
        sleep 5
        status="$(aws ssm get-command-invocation --command-id "$command" \
            --instance-id "$server" --query Status --output text 2>/dev/null || echo Pending)"
    done
    aws ssm get-command-invocation --command-id "$command" --instance-id "$server" \
        --query '[StandardOutputContent, StandardErrorContent]' --output text
    [ "$status" = Success ] || { echo "Failed on the server: $status" >&2; exit 1; }
}

mkdir "$WORK/release"
cp deploy/server/release.sh deploy/server/compose.yml deploy/nginx/default.conf.template \
    "$WORK/release/"
FRONTEND_BUCKET="$(output FrontendBucket)"
DISTRIBUTION="$(output DistributionId)"

publish_index() {
    aws s3 cp "$1" "s3://$FRONTEND_BUCKET/index.html" \
        --cache-control "no-cache" --content-type "text/html"
    aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION" \
        --paths /index.html >/dev/null
}

if [ "$ACTION" = rollback ]; then
    on_server rollback "$STACK"
    aws s3 cp "s3://$FRONTEND_BUCKET/index.previous.html" "$WORK/index.html"
    publish_index "$WORK/index.html"
    echo "Rolled back: $(output Url)"
    exit
fi

if [ -n "$(git status --porcelain)" ]; then
    echo "Commit your changes first: the version is named after the commit." >&2
    exit 1
fi

VERSION="$(git rev-parse --short HEAD)-$(date +%Y%m%d%H%M%S)"
APP_REPO="$(output AppRepository)"

# The backend's DSN, from the stack, so that it is set in one place.
SENTRY_DSN="$(aws cloudformation describe-stacks --stack-name "$STACK" \
    --query "Stacks[0].Parameters[?ParameterKey=='SentryDsn'].ParameterValue" --output text)"

# Built first, so that a broken frontend stops the deployment before it starts.
docker build -f frontend/Dockerfile --target dist --output "type=local,dest=$WORK/dist" \
    --build-arg SENTRY_DSN="$SENTRY_DSN" \
    --build-arg POSTHOG_KEY="${POSTHOG_KEY:-}" .

aws ecr get-login-password | docker login --username AWS --password-stdin "${APP_REPO%%/*}"
docker build --platform linux/amd64 --target app -t "$APP_REPO:$VERSION" .
docker push "$APP_REPO:$VERSION"

on_server deploy "$STACK" "$VERSION"

# File names carry a hash of their content, so they can be cached for good. Old
# ones stay, for tabs opened before this deployment.
aws s3 sync "$WORK/dist" "s3://$FRONTEND_BUCKET" --exclude index.html --exclude "*.map" \
    --cache-control "public,max-age=31536000,immutable"
# Kept for a rollback. There is none before the first deployment.
aws s3 cp "s3://$FRONTEND_BUCKET/index.html" "s3://$FRONTEND_BUCKET/index.previous.html" \
    2>/dev/null || true
publish_index "$WORK/dist/index.html"
echo "Live: $(output Url)"
