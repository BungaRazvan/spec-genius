import * as Sentry from "@sentry/react";

import { mapStrings, scrubUrls } from "./scrub";

export const sentryOptions: Sentry.BrowserOptions = {
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    databaseQueryData: false,
    genAI: { inputs: false, outputs: false },
    graphQL: { document: false, variables: false },
    stackFrameVariables: false,
  },
  beforeSend: (event) => mapStrings(event, scrubUrls),
  beforeBreadcrumb: (breadcrumb) => {
    const category = breadcrumb.category ?? "";

    // Element labels include field names, and console lines can hold anything.
    if (category === "console" || category.startsWith("ui.")) return null;

    return mapStrings(breadcrumb, scrubUrls);
  },
};

export const startSentry = () => {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;

  Sentry.init({
    ...sentryOptions,
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT || "production",
  });
};
