import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const posthog = vi.hoisted(() => ({
  init: vi.fn(),
  capture: vi.fn(),
  identify: vi.fn(),
  reset: vi.fn(),
}));
vi.mock("posthog-js", () => ({ default: posthog }));

import { extensionOf, scrubEvent, track, trackPage } from "./analytics";
import { scrubUrls } from "./scrub";
import { sentryOptions } from "./sentry";

const ID = "3f2b8c1a-1111-4222-8333-944445555666";

const visit = (path: string) => window.history.pushState({}, "", path);

beforeEach(() => {
  vi.clearAllMocks();
  visit("/contracts");
});
afterEach(() => vi.unstubAllEnvs());

describe("scrubbing", () => {
  it("drops query strings and invite tokens", () => {
    expect(scrubUrls("https://app.test/review#secret")).toBe(
      "https://app.test/review",
    );
    expect(scrubUrls("/api/contracts/?search=Payroll")).toBe("/api/contracts/");
    expect(scrubUrls("Failed: wss://app.test/ws/?ticket=abc now")).toBe(
      "Failed: wss://app.test/ws/ now",
    );
    expect(scrubUrls("Is this # a comment?")).toBe("Is this # a comment?");
  });

  it("cleans Sentry events and drops labels and console lines", () => {
    const event = sentryOptions.beforeSend!(
      {
        type: undefined,
        request: { url: "https://app.test/review#secret" },
      },
      {},
    );

    expect(JSON.stringify(event)).not.toContain("secret");
    for (const category of ["console", "ui.click", "ui.input"]) {
      expect(sentryOptions.beforeBreadcrumb!({ category })).toBeNull();
    }
  });

  it("removes ids from addresses but keeps who the user is", () => {
    const event = scrubEvent({
      uuid: "1",
      event: "$pageview",
      properties: {
        distinct_id: ID,
        $title: "Payroll",
        $current_url: `https://app.test/contracts/${ID}?q=x`,
      },
    });

    expect(event?.properties).toEqual({
      distinct_id: ID,
      $current_url: "https://app.test/contracts/:id",
    });
  });
});

describe("analytics", () => {
  it("sends nothing without a key", () => {
    vi.stubEnv("POSTHOG_KEY", "");
    track("logged_in");

    expect(posthog.init).not.toHaveBeenCalled();
    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it("sends nothing from the client portal", () => {
    vi.stubEnv("POSTHOG_KEY", "key");

    for (const path of ["/review", "/portal", `/portal/${ID}`]) {
      visit(path);
      trackPage("/");
      track("logged_in");
    }

    expect(posthog.capture).not.toHaveBeenCalled();
  });

  it("sends events with a key, without cookies or autocapture", () => {
    vi.stubEnv("POSTHOG_KEY", "key");
    track("import_failed", { extension: extensionOf("Jane Doe.pdf") });

    expect(posthog.init.mock.calls[0][1]).toMatchObject({
      persistence: "memory",
      autocapture: false,
      disable_session_recording: true,
    });
    expect(posthog.capture).toHaveBeenCalledWith("import_failed", {
      extension: "other",
    });
  });
});
