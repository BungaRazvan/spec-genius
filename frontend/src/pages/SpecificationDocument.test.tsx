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
    "contracts.generate_sample",
    "contracts.validate_file",
  ],
  features: Record<string, boolean> = {},
) => {
  const contract = makeContract(format);
  const store = configureStore({
    reducer: { auth: authReducer, contracts: contractsReducer },
    preloadedState: {
      auth: {
        ...authReducer(undefined, init),
        permissions,
        features,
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

  it.each([
    ["contracts.generate_sample", "Instant Sample File Generator"],
    ["contracts.validate_file", "Live File & Filename Validator"],
  ])("shows only what %s allows", (permission, heading) => {
    renderPage("csv", ["contracts.view_contract", permission]);
    openTab(/Sample Generator/);
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toContain(heading);
    expect(
      screen.queryByRole("heading", {
        name:
          heading === "Instant Sample File Generator"
            ? "Live File & Filename Validator"
            : "Instant Sample File Generator",
      }),
    ).toBeNull();
  });

  it("hides the sample tab without either permission", () => {
    renderPage("csv", ["contracts.view_contract"]);
    expect(
      screen.queryByRole("button", { name: /Sample Generator/ }),
    ).toBeNull();
  });

  it("previews a sample and tests an uploaded file", async () => {
    const report = {
      filename: "claims.csv",
      valid: false,
      error_count: 1,
      rows_checked: 1,
      findings: [{ level: "error", row: 2, message: "'claim_id' is bad." }],
    };
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) =>
      url.includes("/sample/")
        ? new Response("claim_id\nabc\n", {
            headers: {
              "content-disposition": 'attachment; filename="PAYER_1.csv"',
              "x-sample-warnings": '["Check this."]',
            },
          })
        : new Response(JSON.stringify(report), {
            headers: { "content-type": "application/json" },
          }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderPage();
    openTab(/Sample Generator/);

    openTab(/^Preview$/);
    expect(await screen.findByText("PAYER_1.csv")).toBeTruthy();
    expect(screen.getByText("Check this.")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("File to test"), {
      target: { files: [new File(["x"], "claims.csv")] },
    });
    expect(await screen.findByText("'claim_id' is bad.")).toBeTruthy();
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    expect(url).toBe("/api/contracts/contract-1/validate-file/");
    expect(init?.body).toBeInstanceOf(FormData);
  });

  it("asks the chosen AI provider with a POST", async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) =>
      url.includes("/sample-options/")
        ? new Response(
            JSON.stringify({
              ai_providers: [
                { kind: "anthropic", label: "Claude", model: "m" },
              ],
            }),
            { headers: { "content-type": "application/json" } },
          )
        : new Response("claim_id\nabc\n"),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderPage("csv", undefined, { ai_providers: true });
    openTab(/Sample Generator/);

    fireEvent.change(await screen.findByLabelText("Generate with:"), {
      target: { value: "anthropic" },
    });
    openTab(/^Preview$/);

    await screen.findByText(/abc/);
    const [url, init] = fetchMock.mock.calls.at(-1)!;
    expect(url).toContain("ai=anthropic");
    expect(init?.method).toBe("POST");
  });

  it("follows a large file tested in the background, and cancels it", async () => {
    const job = {
      id: "job-1",
      filename: "big.csv",
      status: "queued",
      rows_checked: 0,
      report: null,
      error: "",
      created_at: new Date().toISOString(),
    };
    const json = (body: unknown) =>
      new Response(JSON.stringify(body), {
        headers: { "content-type": "application/json" },
      });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.endsWith("/validate-file/")) return json({ job });
        if (url.endsWith("/cancel/")) {
          return json({ job: { ...job, status: "cancelled" } });
        }
        return json({ job: null });
      }),
    );
    renderPage();
    openTab(/Sample Generator/);

    fireEvent.change(screen.getByLabelText("File to test"), {
      target: { files: [new File(["x"], "big.csv")] },
    });
    expect(await screen.findByText("Waiting to be tested...")).toBeTruthy();

    openTab(/^Cancel$/);
    expect(await screen.findByText("Test cancelled.")).toBeTruthy();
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

  it("opens a field's notes and saves one", async () => {
    // Without live editing the draft is editable straight away.
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("offline"))),
    );
    const store = renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Notes for claim_id" }));
    fireEvent.change(await screen.findByLabelText("Business note for claim_id"), {
      target: { value: "Payer reference." },
    });

    expect(
      store.getState().contracts.activeContract?.records[0].fields[0]
        .business_note,
    ).toBe("Payer reference.");
  });
});
