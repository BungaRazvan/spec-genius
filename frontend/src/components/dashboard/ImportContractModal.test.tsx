import React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import authReducer from "@/store/auth/ducks";
import contractsReducer from "@/store/contracts/ducks";

import { ImportContractModal } from "./ImportContractModal";

const preview = {
  format: "csv",
  encoding: "utf-8",
  format_config: { line_ending: "lf" },
  rows_read: 2,
  warnings: ["Column 2 has no header."],
  records: [
    {
      name: "MainRecord",
      description: "",
      order: 0,
      format_settings: { delimiter: ",", has_header: true },
      rules: [],
      fields: [
        {
          name: "claim_id",
          field_type: "integer",
          required: true,
          validation_rules: {},
        },
      ],
    },
  ],
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const renderModal = (onClose = () => {}) =>
  render(
    <Provider
      store={configureStore({
        reducer: { auth: authReducer, contracts: contractsReducer },
      })}
    >
      <MemoryRouter>
        <ImportContractModal onClose={onClose} />
      </MemoryRouter>
    </Provider>,
  );

const choose = () =>
  fireEvent.change(screen.getByLabelText("Sample file"), {
    target: { files: [new File(["claim_id\n1\n2\n"], "claims.csv")] },
  });

describe("ImportContractModal", () => {
  it("previews a file and creates a draft from it", async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) =>
      url.endsWith("import-preview/")
        ? json(preview)
        : json({ id: "new-id", records: [] }, 201),
    );
    vi.stubGlobal("fetch", fetchMock);
    const onClose = vi.fn();
    renderModal(onClose);

    choose();

    expect(await screen.findByText("claim_id")).toBeTruthy();
    expect(screen.getByText("Column 2 has no header.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Create draft" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    expect(url).toBe("/api/contracts/");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      title: "claims",
      format: "csv",
      records: [{ fields: [{ name: "claim_id", field_type: "integer" }] }],
    });
  });

  it("shows why a file could not be read", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ detail: "The file is empty." }, 400)),
    );
    renderModal();

    choose();

    expect((await screen.findByRole("alert")).textContent).toBe(
      "The file is empty.",
    );
    expect(screen.queryByRole("button", { name: "Create draft" })).toBeNull();
  });
});
