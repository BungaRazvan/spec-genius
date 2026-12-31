import React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import authReducer from "@/store/auth/ducks";

import { CalendarPage } from "./CalendarPage";

const delivery = (title: string, party: string, extra = {}) => ({
  contract_id: title,
  schedule_id: title,
  title,
  version: "1",
  status: "active",
  party_id: party,
  party_name: party,
  direction: "ingest",
  method: "sftp_pull",
  profile_name: null,
  schedule_name: "Daily",
  schedule_timezone: "UTC",
  at: "2027-02-01T06:00:00+00:00",
  until: "2027-02-01T06:00:00+00:00",
  count: 1,
  ...extra,
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("CalendarPage", () => {
  it("lists deliveries, filters by partner and says what is incomplete", async () => {
    const fetchMock = vi.fn(
      async (_url: string) =>
        new Response(
          JSON.stringify({
            days: [
              {
                date: "2027-02-01",
                deliveries: [
                  delivery("Orders", "Shop", { count: 24 }),
                  delivery("Claims", "Insurer"),
                ],
              },
            ],
            incomplete: [
              { ...delivery("Stock", "Shop"), problem: "No time of day is set." },
            ],
            truncated: false,
          }),
          { headers: { "content-type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const store = configureStore({ reducer: { auth: authReducer } });

    render(
      <Provider store={store}>
        <MemoryRouter>
          <CalendarPage />
        </MemoryRouter>
      </Provider>,
    );

    expect(await screen.findByText("24 times")).toBeTruthy();
    expect(screen.getByText("No time of day is set.")).toBeTruthy();
    expect(String(fetchMock.mock.calls[0][0])).toContain("days=7");

    fireEvent.change(screen.getByLabelText("Partner"), {
      target: { value: "Insurer" },
    });
    expect(screen.queryByText("Orders")).toBeNull();
    expect(screen.queryByText("No time of day is set.")).toBeNull();
    expect(screen.getByText("Claims")).toBeTruthy();
  });
});
