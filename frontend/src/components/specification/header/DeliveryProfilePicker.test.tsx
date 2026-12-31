import React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";

import contractsReducer from "@/store/contracts/ducks";
import type { Contract } from "@/types/contract";

import { DeliveryProfilePicker } from "./DeliveryProfilePicker";

const contract = {
  id: "c1",
  revision: 1,
  party: "p1",
  delivery_method: "api",
  records: [],
} as unknown as Contract;

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
  });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("DeliveryProfilePicker", () => {
  it("saves the choice and warns when the contract no longer matches", async () => {
    const options = [{ id: "d1", name: "Shop SFTP", method: "sftp_pull" }];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (!url.endsWith("delivery-profile/")) return json(contract);

      return json(
        init?.method === "PUT"
          ? {
              revision: 2,
              options,
              profile: {
                profile_id: "d1",
                profile_name: "Shop SFTP",
                party_id: "p1",
                method: "sftp_pull",
                host: "files.shop.example",
                port: 22,
              },
            }
          : { revision: 1, options, profile: {} },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    const store = configureStore({
      reducer: { contracts: contractsReducer },
    });

    render(
      <Provider store={store}>
        <DeliveryProfilePicker contract={contract} canEdit />
      </Provider>,
    );

    await screen.findByText("Shop SFTP");
    fireEvent.change(screen.getByLabelText("Partner delivery method"), {
      target: { value: "d1" },
    });

    expect(await screen.findByText("files.shop.example:22")).toBeTruthy();
    expect(screen.getByText(/no longer matches/)).toBeTruthy();
    const sent = fetchMock.mock.calls.find(([, i]) => i?.method === "PUT")!;
    await waitFor(() =>
      expect(JSON.parse(String(sent[1]!.body))).toEqual({
        profile_id: "d1",
        revision: 1,
      }),
    );
  });
});
