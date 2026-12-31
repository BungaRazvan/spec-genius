import React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { describe, expect, it, vi } from "vitest";

import authReducer from "@/store/auth/ducks";

import { AiProvidersSection } from "./AiProvidersSection";

const provider = {
  kind: "anthropic",
  label: "Claude",
  needs_key: true,
  configured: false,
  model: "",
  key_hint: "",
  default_model: "claude-opus-5-6",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const renderSection = () =>
  render(
    <Provider store={configureStore({ reducer: { auth: authReducer } })}>
      <AiProvidersSection />
    </Provider>,
  );

describe("AiProvidersSection", () => {
  it("saves a key and clears it from the screen", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === "PUT"
        ? json({
            ...provider,
            configured: true,
            model: provider.default_model,
            key_hint: "wxyz",
          })
        : json([provider]),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderSection();

    const key = (await screen.findByLabelText("API key")) as HTMLInputElement;
    fireEvent.change(key, { target: { value: "sk-secret-wxyz" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Connected")).toBeTruthy();
    expect(key.value).toBe("");
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    expect(url).toBe("/api/accounts/tenant/ai-providers/anthropic/");
    expect(JSON.parse(String(init?.body))).toEqual({
      model: "claude-opus-5-6",
      api_key: "sk-secret-wxyz",
    });
  });

  it("shows why a key was refused", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) =>
        init?.method === "PUT"
          ? json({ detail: "The provider rejected the API key." }, 400)
          : json([provider]),
      ),
    );
    renderSection();

    fireEvent.change(await screen.findByLabelText("API key"), {
      target: { value: "bad" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "The provider rejected the API key.",
    );
  });
});
