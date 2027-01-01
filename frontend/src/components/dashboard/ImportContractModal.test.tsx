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

const auth = authReducer(undefined, { type: "init" });
const fieldTypes = ["string", "date"].map((value) => ({ value, label: value }));

const renderModal = (onClose = () => {}) =>
  render(
    <Provider
      store={configureStore({
        reducer: { auth: authReducer, contracts: contractsReducer },
        preloadedState: {
          auth: {
            ...auth,
            options: {
              field_types: fieldTypes,
              domains: [],
              directions: [],
            } as unknown as typeof auth.options,
          },
        },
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

    expect(await screen.findByDisplayValue("claim_id")).toBeTruthy();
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

  const stubImport = (create: () => Response, body: unknown = preview) => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) =>
      url.endsWith("import-preview/") ? json(body) : create(),
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };
  const created = () => json({ id: "new-id", records: [] }, 201);
  const createButton = () =>
    screen.getByRole("button", { name: "Create draft" }) as HTMLButtonElement;

  it("sends the edited fields", async () => {
    const [record] = preview.records;
    const fetchMock = stubImport(created, {
      ...preview,
      format: "json",
      records: [
        {
          ...record,
          format_settings: { array_paths: ["tags"] },
          fields: [
            {
              name: "tags",
              field_type: "date",
              required: true,
              validation_rules: { format: "YYYY-MM-DD" },
            },
          ],
        },
      ],
    });
    const onClose = vi.fn();
    renderModal(onClose);
    choose();

    fireEvent.change(await screen.findByLabelText("Name of field tags"), {
      target: { value: " labels " },
    });
    fireEvent.change(screen.getByLabelText("Type of field tags"), {
      target: { value: "string" },
    });
    fireEvent.click(screen.getByLabelText("Field tags is required"));
    fireEvent.click(createButton());

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const body = JSON.parse(String(fetchMock.mock.calls.at(-1)![1]?.body));
    expect(body.records[0].format_settings.array_paths).toEqual(["labels"]);
    expect(body.records[0].fields[0]).toMatchObject({
      name: "labels",
      field_type: "string",
      required: false,
      validation_rules: {},
    });
  });

  it("blocks creating while a name is empty or repeated", async () => {
    const [record] = preview.records;
    stubImport(created, {
      ...preview,
      records: [
        {
          ...record,
          fields: [record.fields[0], { ...record.fields[0], name: "amount" }],
        },
      ],
    });
    renderModal();
    choose();

    const name = await screen.findByLabelText("Name of field amount");
    fireEvent.change(name, { target: { value: "claim_id" } });
    expect(screen.getAllByText("This name is used twice.")).toHaveLength(2);
    expect(createButton().disabled).toBe(true);

    fireEvent.change(name, { target: { value: " " } });
    expect(screen.getByText("A name is required.")).toBeTruthy();
    expect(createButton().disabled).toBe(true);
  });

  it("shows why the draft could not be created", async () => {
    stubImport(() => json({ detail: "That title is taken." }, 400));
    renderModal();
    choose();

    await screen.findByDisplayValue("claim_id");
    fireEvent.click(createButton());

    expect((await screen.findByRole("alert")).textContent).toBe(
      "That title is taken.",
    );
  });
});
