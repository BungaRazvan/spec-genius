import React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import authReducer from "@/store/auth/ducks";
import contractsReducer from "@/store/contracts/ducks";
import type { Contract } from "@/types/contract";

import { ReviewTab } from "./ReviewTab";

const comment = (id: string, patch = {}) => ({
  id,
  body: `Body ${id}`,
  record_lineage: null,
  field_lineage: null,
  visibility: "internal",
  author_name: "Sam",
  from_client: false,
  is_own: false,
  created_at: "2027-01-01T10:00:00Z",
  resolved_at: null,
  parent: null,
  ...patch,
});

const members = [{ id: "7", name: "Ana Pop" }];

const stub = (comments: unknown[]) => {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "PATCH" || init?.method === "POST") return new Response(null, { status: 204 });

    return new Response(
      JSON.stringify(
        url.endsWith("comments/")
          ? comments
          : { review: null, can_manage: true, members },
      ),
      { headers: { "content-type": "application/json" } },
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

const renderTab = (party: string | null) =>
  render(
    <Provider
      store={configureStore({
        reducer: { auth: authReducer, contracts: contractsReducer },
      })}
    >
      <MemoryRouter>
        <ReviewTab
          contract={
            { id: "c1", status: "draft", party, records: [] } as unknown as Contract
          }
          isDirty={false}
        />
      </MemoryRouter>
    </Provider>,
  );

const startButton = async () =>
  (await screen.findByRole("button", {
    name: "Start review",
  })) as HTMLButtonElement;

describe("ReviewTab", () => {
  it("starts a review without a party", async () => {
    const fetchMock = stub([]);
    renderTab(null);

    fireEvent.click(await startButton());

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            url === "/api/contracts/c1/review/" && init?.method === "POST",
        ),
      ).toBe(true),
    );
  });

  it("hides resolved threads and resolves open ones", async () => {
    const fetchMock = stub([
      comment("1", { is_own: true }),
      comment("2", { resolved_at: "2027-01-01T11:00:00Z" }),
      comment("3", { parent: "1" }),
    ]);
    renderTab(null);

    await screen.findByText("Body 1");
    expect(screen.getByText("Body 3")).toBeTruthy();
    expect(screen.queryByText("Body 2")).toBeNull();
    expect(screen.getAllByRole("button", { name: "Delete" })).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Resolve" }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url, init]) =>
            url === "/api/contracts/c1/comments/1/" && init?.method === "PATCH",
        ),
      ).toBe(true),
    );

    fireEvent.change(screen.getByLabelText("Show comments"), {
      target: { value: "resolved" },
    });
    expect(screen.getByText("Body 2")).toBeTruthy();
  });

  it("replies to a thread and mentions a teammate", async () => {
    const fetchMock = stub([comment("1")]);
    renderTab(null);

    fireEvent.click(await screen.findByRole("button", { name: "Reply" }));
    const box = screen.getByLabelText("Reply") as HTMLTextAreaElement;
    fireEvent.change(box, { target: { value: "ask @an", selectionStart: 7 } });
    fireEvent.click(screen.getByRole("button", { name: "@Ana Pop" }));
    expect(box.value).toBe("ask @Ana Pop ");
    fireEvent.click(screen.getByRole("button", { name: "Send reply" }));

    await waitFor(() => {
      const sent = fetchMock.mock.calls.find(
        ([, init]) => init?.method === "POST",
      );
      expect(JSON.parse(String(sent?.[1]?.body))).toMatchObject({
        body: "ask @Ana Pop",
        parent: "1",
        mentions: ["7"],
        visibility: "internal",
      });
    });
  });
});
