import React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, describe, expect, it, vi } from "vitest";

import authReducer from "@/store/auth/ducks";
import contractsReducer from "@/store/contracts/ducks";
import type { Contract } from "@/types/contract";

import { WorkflowTab } from "./WorkflowTab";

// The canvas needs a real layout engine; this draws the steps and nothing else.
vi.mock("@xyflow/react", async () => {
  const react = await vi.importActual<typeof import("react")>("react");

  return {
    Background: () => null,
    ConnectionMode: { Loose: "loose" },
    Controls: () => null,
    Handle: () => null,
    MarkerType: { ArrowClosed: "arrowclosed" },
    Position: { Left: "left", Right: "right" },
    useNodesInitialized: () => false,
    useReactFlow: () => ({ fitView: () => {} }),
    useNodesState: (initial: unknown[]) => [
      ...react.useState(initial),
      () => {},
    ],
    ReactFlow: ({ nodes, nodeTypes, onNodeClick }: any) => (
      <div>
        {nodes.map((node: any) => {
          const Component = nodeTypes[node.type];
          return (
            <div key={node.id} onClick={() => onNodeClick({}, node)}>
              <Component data={node.data} />
            </div>
          );
        })}
      </div>
    ),
  };
});

const step = (id: string, type: string, label: string) => ({
  id,
  type,
  label,
  note: "",
  x: 0,
  y: 0,
});

const workflow = {
  nodes: [step("a", "file_arrives", "Arrives"), step("b", "load", "Store it")],
  edges: [],
};

const contract = {
  id: "c1",
  status: "draft",
  revision: 1,
  direction: "ingest",
  delivery_method: "api",
  delivery_config: {},
  party_name: "Shop",
  schedules: [],
  records: [],
} as unknown as Contract;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("WorkflowTab", () => {
  it("shows delivery from the contract and connects steps from a list", async () => {
    const fetchMock = vi.fn(
      async (url: string, init?: RequestInit) =>
        new Response(
          JSON.stringify(
            init?.method === "PUT"
              ? { revision: 2, ...JSON.parse(String(init.body)) }
              : url.endsWith("workflow/")
                ? { revision: 1, workflow }
                : contract,
          ),
          { headers: { "content-type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const init = { type: "@@INIT" };
    const store = configureStore({
      reducer: { auth: authReducer, contracts: contractsReducer },
      preloadedState: {
        auth: {
          ...authReducer(undefined, init),
          permissions: ["contracts.edit_contract", "contracts.edit_workflow"],
        },
      },
    });

    render(
      <Provider store={store}>
        <WorkflowTab contract={contract} isDirty={false} />
      </Provider>,
    );

    expect(await screen.findByText("Shop · Ingest")).toBeTruthy();
    fireEvent.click(screen.getByText("Arrives"));
    fireEvent.change(screen.getByLabelText("Connect to"), {
      target: { value: "b" },
    });

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(([, sent]) => sent?.method === "PUT"),
      ).toHaveLength(1),
    );
    const sent = JSON.parse(String(fetchMock.mock.calls[1][1]!.body));
    expect(sent.workflow.edges[0]).toMatchObject({ source: "a", target: "b" });
    expect(sent.workflow.nodes[0]).not.toHaveProperty("facts");
  });
});
