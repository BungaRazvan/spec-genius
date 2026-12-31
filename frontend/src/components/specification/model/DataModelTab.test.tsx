import React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";

import authReducer from "@/store/auth/ducks";
import contractsReducer from "@/store/contracts/ducks";
import type { Contract } from "@/types/contract";

import { DataModelTab } from "./DataModelTab";

// The canvas needs a real layout engine; this stands in for dragging a link.
vi.mock("@xyflow/react", async () => {
  const react = await vi.importActual<typeof import("react")>("react");

  return {
    Background: () => null,
    ConnectionMode: { Loose: "loose" },
    Controls: () => null,
    Handle: () => null,
    Position: { Left: "left", Right: "right" },
    useNodesState: (initial: unknown[]) => [
      ...react.useState(initial),
      () => {},
    ],
    ReactFlow: ({ nodes, nodeTypes, onConnect }: any) => (
      <div>
        {nodes.map((node: any) => {
          const Component = nodeTypes[node.type];
          return <Component key={node.id} data={node.data} />;
        })}
        <button
          type="button"
          onClick={() =>
            onConnect({ sourceHandle: "f-customer", targetHandle: "f-id" })
          }
        >
          drag link
        </button>
      </div>
    ),
  };
});

const field = (id: string, name: string, extra = {}) => ({
  id,
  lineage_id: `l-${id}`,
  name,
  field_type: "integer",
  is_primary_key: false,
  is_unique: false,
  references: {},
  ...extra,
});

const model = (revision = 1, references = {}) => ({
  revision,
  records: [
    {
      id: "r-orders",
      lineage_id: "l-orders",
      name: "orders",
      fields: [field("f-customer", "customer_id", { references })],
    },
    {
      id: "r-customers",
      lineage_id: "l-customers",
      name: "customers",
      fields: [field("f-id", "id")],
    },
  ],
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const contract = {
  id: "c1",
  version_family: "v1",
  status: "draft",
  revision: 1,
  records: [],
} as unknown as Contract;

const LINK = { record: "l-customers", field: "l-f-id" };
const EDITOR = ["contracts.edit_contract", "contracts.edit_data_model"];

const renderTab = (
  fetchMock: (url: string, init?: RequestInit) => Promise<Response>,
  { permissions = EDITOR, isDirty = false } = {},
) => {
  vi.stubGlobal("fetch", fetchMock);
  const init = { type: "@@INIT" };
  const store = configureStore({
    reducer: { auth: authReducer, contracts: contractsReducer },
    preloadedState: {
      auth: { ...authReducer(undefined, init), permissions },
    },
  });

  return render(
    <Provider store={store}>
      <DataModelTab contract={contract} isDirty={isDirty} />
    </Provider>,
  );
};

const puts = (mock: ReturnType<typeof vi.fn>) =>
  mock.mock.calls
    .filter(([, init]) => init?.method === "PUT")
    .map(([, init]) => JSON.parse(String(init.body)));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("DataModelTab", () => {
  it("saves a dragged link and lists it", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
      json(init?.method === "PUT" ? model(2, LINK) : model()),
    );
    renderTab(fetchMock);

    await screen.findByText("customer_id");
    fireEvent.click(screen.getByText("drag link"));

    expect(
      await screen.findByText(/orders\.customer_id → customers\.id/),
    ).toBeTruthy();
    expect(puts(fetchMock)[0]).toEqual({
      revision: 1,
      fields: [{ id: "f-customer", references: LINK }],
    });
  });

  it("links two fields chosen from the form", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
      json(init?.method === "PUT" ? model(2, LINK) : model()),
    );
    renderTab(fetchMock);

    await screen.findByText("customer_id");
    fireEvent.change(screen.getByLabelText("Field"), {
      target: { value: "f-customer" },
    });
    fireEvent.change(screen.getByLabelText("Points at"), {
      target: { value: "f-id" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Link" }));

    await waitFor(() => expect(puts(fetchMock)).toHaveLength(1));
    expect(puts(fetchMock)[0].fields).toEqual([
      { id: "f-customer", references: LINK },
    ]);
  });

  it("repeats a save that only lost the race for the revision", async () => {
    let revision = 1;
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== "PUT") return json(model(revision));
      if (revision === 1) {
        revision = 2;
        return json({ detail: "stale" }, 409);
      }
      return json(model(3, LINK));
    });
    renderTab(fetchMock);

    await screen.findByText("customer_id");
    fireEvent.click(screen.getByText("drag link"));

    await screen.findByText(/orders\.customer_id → customers\.id/);
    expect(puts(fetchMock).map((body) => body.revision)).toEqual([1, 2]);
  });

  it("does not overwrite keys someone else changed", async () => {
    let changed = false;
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== "PUT") {
        return json(changed ? model(2, LINK) : model());
      }
      changed = true;
      return json({ detail: "stale" }, 409);
    });
    renderTab(fetchMock);

    await screen.findByText("customer_id");
    fireEvent.click(screen.getByLabelText("Primary key: orders.customer_id"));

    expect((await screen.findByRole("alert")).textContent).toMatch(
      "Someone else changed this",
    );
    expect(puts(fetchMock)).toHaveLength(1);
  });

  it("is read-only without the permission or with unsaved changes", async () => {
    for (const options of [
      { permissions: ["contracts.edit_contract"] },
      { isDirty: true },
    ]) {
      renderTab(async () => json(model(1, LINK)), options);
      const key = await screen.findByLabelText(
        "Primary key: orders.customer_id",
      );

      expect((key as HTMLButtonElement).disabled).toBe(true);
      expect(screen.queryByText("Import SQL")).toBeNull();
      expect(screen.queryByText("Remove")).toBeNull();
      cleanup();
    }
  });

  it("previews SQL before importing it", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url.endsWith("parse-sql/")
        ? json({
            records: [{ name: "items", skipped: false, fields: [] }],
            warnings: ["items.shape: geometry is imported as text."],
          })
        : json(model()),
    );
    renderTab(fetchMock);

    fireEvent.click(await screen.findByText("Import SQL"));
    fireEvent.change(screen.getByLabelText("SQL"), {
      target: { value: "CREATE TABLE items (a int)" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Preview" }));

    expect(await screen.findByText(/geometry is imported/)).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Import 1 record(s)" }),
    );

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const call = fetchMock.mock.calls.find(([url]) =>
      url.endsWith("import/"),
    ) as unknown as [string, RequestInit];
    expect(JSON.parse(String(call[1].body))).toEqual({
      sql: "CREATE TABLE items (a int)",
      dialect: "mysql",
      revision: 1,
    });
  });
});
