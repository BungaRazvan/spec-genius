/** Usage analytics. Events carry fixed values only: no titles, names or content. */
import posthog, { type CaptureResult } from "posthog-js";

import type { ContractFormat } from "@/types/contract";

import { mapStrings, scrubUrls } from "./scrub";

type Extension = "csv" | "txt" | "xlsx" | "json" | "other";

interface Events {
  signed_up: undefined;
  logged_in: undefined;
  workspace_created: undefined;
  contract_created: { source: "blank" | "import"; format: ContractFormat };
  import_previewed: { extension: Extension };
  import_failed: { extension: Extension };
  contract_published: undefined;
  version_created: undefined;
  sample_generated: { format?: ContractFormat };
  file_tested: { format?: ContractFormat };
  review_invite_sent: undefined;
  review_approved: undefined;
}

// Pages for client reviewers, who are not our users.
// Also account links, whose addresses hold single-use keys.
const PORTAL_PATH = /^\/(review|portal|auth)(\/|$)/;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

let started = false;

export const extensionOf = (filename: string): Extension => {
  const extension = filename.split(".").pop()?.toLowerCase();

  return extension === "csv" ||
    extension === "txt" ||
    extension === "xlsx" ||
    extension === "json"
    ? extension
    : "other";
};

export const scrubEvent = (event: CaptureResult | null) => {
  if (!event || PORTAL_PATH.test(window.location.pathname)) return null;

  delete event.properties.$title;

  return mapStrings(event, (text) => scrubUrls(text).replace(UUID, (id) =>
    // Only addresses lose their ids; the user's own id identifies them.
    text.includes("/") ? ":id" : id,
  ));
};

/** The client, or null when analytics is off or must stay silent here. */
const client = () => {
  const key = process.env.POSTHOG_KEY;
  if (!key || PORTAL_PATH.test(window.location.pathname)) return null;

  if (!started) {
    posthog.init(key, {
      api_host: "https://eu.i.posthog.com",
      // No cookies or local storage, so no consent banner.
      persistence: "memory",
      person_profiles: "identified_only",
      autocapture: false,
      rageclick: false,
      capture_pageview: false,
      capture_pageleave: false,
      capture_performance: false,
      capture_heatmaps: false,
      capture_dead_clicks: false,
      capture_exceptions: false,
      disable_session_recording: true,
      disable_surveys: true,
      disable_product_tours: true,
      disable_conversations: true,
      disable_web_experiments: true,
      disable_external_dependency_loading: true,
      advanced_disable_flags: true,
      before_send: scrubEvent,
    });
    started = true;
  }

  return posthog;
};

export const track = <Name extends keyof Events>(
  name: Name,
  ...[properties]: Events[Name] extends undefined ? [] : [Events[Name]]
) => {
  client()?.capture(name, properties);
};

/** `route` is the pattern, such as /contracts/:id, never the real address. */
export const trackPage = (route: string) => {
  client()?.capture("$pageview", {
    $current_url: `${window.location.origin}${route}`,
    $pathname: route,
  });
};

export const identify = (
  userId: string,
  traits: { account_type?: string; role?: string },
) => {
  client()?.identify(userId, traits);
};

export const reset = () => {
  if (started) posthog.reset();
};
