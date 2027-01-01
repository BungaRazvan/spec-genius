# Build from the repository root.
#   --target dist   only the built files, which deploy.sh uploads to S3
#   --target local  nginx serving them and proxying the API, for docker compose

FROM node:22-alpine AS build
WORKDIR /src
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
# Built into the bundle, so none of these are secrets. Empty switches them off.
ARG SENTRY_DSN=""
ARG SENTRY_ENVIRONMENT="production"
ARG POSTHOG_KEY=""
RUN SENTRY_DSN="$SENTRY_DSN" SENTRY_ENVIRONMENT="$SENTRY_ENVIRONMENT" \
    POSTHOG_KEY="$POSTHOG_KEY" npm run build

FROM scratch AS dist
COPY --from=build /src/dist /

FROM nginx:1.29-alpine AS local
ENV ORIGIN_SECRET="" FORWARDED_PROTO="http"
COPY deploy/nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY deploy/nginx/local-frontend.conf /etc/nginx/frontend.d/
COPY deploy/nginx/local-upstream.conf /etc/nginx/upstream/app.conf
COPY --from=build /src/dist /usr/share/nginx/html
