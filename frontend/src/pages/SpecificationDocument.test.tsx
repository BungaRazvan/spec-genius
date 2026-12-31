import React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import authReducer from "@/store/auth/ducks";
import contractsReducer from "@/store/contracts/ducks";
import type { Contract, ContractFormat } from "@/types/contract";
import { SpecificationDocument } from "./SpecificationDocument";

const makeContract = (format: ContractFormat): Contract => ({
  id: "contract-1",
  version_family: "family-1",
  team: null,
  party: null,
  title: "Claims feed",
  slug: "claims-feed",
  description: "",
  domain: "healthcare",
  direction: "ingest",
  status: "draft",
  version: "1.0.0",
  format,
  encoding: "utf-8",
  delivery_method: "manual_upload",
  format_config: {},
  delivery_config: {},
  filename_pattern: "",
  is_defunct: false,
  schedules: [],
  records: [
    {
      id: "record-1",
      name: "Claims",
      description: "",
      order: 0,
      format_settings: {},
      rules: [],
      fields: [
        {
          id: "field-1",
          order: 0,
          name: "claim_id",
          target_name: "",
          field_type: "string",
          required: true,
          nullable: false,
          sensitivity: "none",
          business_note: "",
          technical_note: "",
          validation_rules: {},
          sample_config: {},
          is_deprecated: false,
        },
      ],
    },
  ],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
});

const init = { type: "@@INIT" };

const renderPage = (
  format: ContractFormat = "csv",
  permissions = [
    "contracts.view_contract",
    "contracts.create_contract",
    "contracts.edit_contract",
  ],
) => {
  const contract = makeContract(format);
  const store = configureStore({
    reducer: { auth: authReducer, contracts: contractsReducer },
    preloadedState: {
      auth: {
        ...authReducer(undefined, init),
        permissions,
        options: {
          formats: [
            { value: "csv", label: "CSV" },
            { value: "json", label: "JSON" },
          ],
          field_types: [{ value: "string", label: "String" }],
          sensitivities: [],
          encodings: [],
          delivery_methods: [],
          line_endings: [],
          cadences: [],
        } as never,
      },
      contracts: {
        ...contractsReducer(undefined, init),
        activeContract: contract,
        activeRecordId: "record-1",
        contracts: [contract],
      },
    },
  });

  render(
    <Provider store={store}>
      <MemoryRouter>
        <SpecificationDocument contractId="contract-1" />
      </MemoryRouter>
    </Provider>,
  );

  return store;
};

const openTab = (name: RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));

describe("SpecificationDocument", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
  });

  it.each(["csv", "txt", "excel"] as const)(
    "shows the field table for %s contracts",
    (format) => {
      renderPage(format);
      expect(screen.getAllByDisplayValue("claim_id")).toHaveLength(1);
      expect(
        screen.getByRole("columnheader", { name: "Nullable" }),
      ).toBeTruthy();
    },
  );

  it("shows the JSON schema builder for json contracts", () => {
    renderPage("json");
    expect(screen.getByRole("heading", { name: "JSON schema" })).toBeTruthy();
  });

  it("shows the builder read-only without edit permission", () => {
    renderPage("csv", ["contracts.view_contract"]);
    expect(screen.getByDisplayValue("claim_id")).toBeDisabled();
  });

  it("renders the sample generator tab", () => {
    renderPage();
    openTab(/Sample Generator/);
    expect(
      screen.getByRole("heading", { name: "Instant Sample File Generator" }),
    ).toBeTruthy();
  });

  it("renders the versions tab", () => {
    renderPage();
    openTab(/Versions & History/);
    expect(screen.getByText("Compare:")).toBeTruthy();
  });

  it("edits the contract title and format", () => {
    const store = renderPage();

    fireEvent.change(screen.getByLabelText("Contract title"), {
      target: { value: "Renamed feed" },
    });

    expect(store.getState().contracts.activeContract?.title).toBe(
      "Renamed feed",
    );
    expect(screen.getByLabelText("File format")).toBeTruthy();
  });

  it("suggests the next version in the draft dialog", () => {
    renderPage();
    openTab(/New Draft Version/);
    expect(screen.getByLabelText("New version label")).toHaveValue("1.0.1");
  });

  it("opens the field inspector and saves a note", () => {
    const store = renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Inspect claim_id" }));
    fireEvent.change(screen.getByLabelText("Business note for claim_id"), {
      target: { value: "Payer reference." },
    });

    expect(
      store.getState().contracts.activeContract?.records[0].fields[0]
        .business_note,
    ).toBe("Payer reference.");
  });
});
