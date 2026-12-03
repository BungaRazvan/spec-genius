import { afterEach, describe, expect, it, vi } from "vitest";
import { apiFetch, apiFetchRequired } from "./api";

describe("apiFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns null for a no-content response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        status: 204,
        headers: new Headers(),
        ok: true,
      }),
    );

    await expect(apiFetch("/api/no-content")).resolves.toBeNull();
  });

  it("requires a response body when using apiFetchRequired", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        status: 204,
        headers: new Headers(),
        ok: true,
      }),
    );

    await expect(apiFetchRequired("/api/expected-content")).rejects.toThrow(
      "Expected a response body from the server.",
    );
  });
});
