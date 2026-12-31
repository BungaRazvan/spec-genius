import React, { useEffect, useState } from "react";
import {
  Background,
  ConnectionMode,
  Controls,
  Edge,
  MarkerType,
  Node,
  ReactFlow,
  useNodesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { FitOnChange } from "@/components/specification/FitOnChange";
import { useFeatureDocument } from "@/components/specification/useFeatureDocument";
import { useAppSelector } from "@/lib/hooks";
import {
  selectCanEditContract,
  selectCanEditWorkflow,
  selectWorkspaceOptions,
} from "@/store/auth/selectors";
import type { Contract } from "@/types/contract";
import {
  Outcome,
  STEP_TYPES,
  StepType,
  Workflow,
  WorkflowDocument,
} from "@/types/features";

import { deliveryFacts } from "./deliveryFacts";
import { newStep, starterWorkflow } from "./starter";
import { StepNode, StepNodeData } from "./StepNode";

const nodeTypes = { step: StepNode };
const EMPTY: Workflow = { nodes: [], edges: [] };
const COLORS: Record<Outcome, string> = {
  "": "#94a3b8",
  success: "#059669",
  failure: "#dc2626",
};

export const WorkflowTab: React.FC<{
  contract: Contract;
  isDirty: boolean;
}> = ({ contract, isDirty }) => {
  const mayEdit = useAppSelector(selectCanEditWorkflow);
  const mayEditContract = useAppSelector(selectCanEditContract);
  const options = useAppSelector(selectWorkspaceOptions);
  const isDraft = contract.status === "draft";
  const { data, error, settled, save } = useFeatureDocument<WorkflowDocument>(
    contract.id,
    contract.revision,
    "workflow",
  );
  const canEdit =
    !!data && mayEdit && mayEditContract && isDraft && !isDirty;
  const [flow, setFlow] = useState<Workflow>(EMPTY);
  const [selected, setSelected] = useState<string | null>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState<
    Node<StepNodeData, "step">
  >([]);

  // Show what the server holds once nothing is waiting to be saved.
  useEffect(() => {
    if (data) setFlow({ ...EMPTY, ...data.workflow });
  }, [settled]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setNodes(
      flow.nodes.map((step) => ({
        id: step.id,
        type: "step",
        position: { x: step.x, y: step.y },
        selected: step.id === selected,
        data: {
          step,
          facts: deliveryFacts(
            step.type,
            contract,
            options?.delivery_methods,
            options?.cadences,
          ),
        },
      })),
    );
  }, [flow, selected, contract, options, setNodes]);

  const commit = (next: Workflow) => {
    setFlow(next);
    void save({
      method: "PUT",
      body: { workflow: next },
      basedOn: (document) => document.workflow,
    });
  };

  const edges: Edge[] = flow.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    label: edge.outcome || undefined,
    selected: edge.id === selected,
    markerEnd: { type: MarkerType.ArrowClosed, color: COLORS[edge.outcome] },
    style: { stroke: COLORS[edge.outcome] },
  }));

  const remove = (ids: Set<string>) => {
    setSelected(null);
    commit({
      nodes: flow.nodes.filter((step) => !ids.has(step.id)),
      edges: flow.edges.filter(
        (edge) =>
          !ids.has(edge.id) && !ids.has(edge.source) && !ids.has(edge.target),
      ),
    });
  };

  const add = (type: StepType) => {
    // Each new step goes a little further along, so none hides another.
    const offset = flow.nodes.length;
    const step = newStep(type, offset * 60, 80 + offset * 50);
    setSelected(step.id);
    commit({ ...flow, nodes: [...flow.nodes, step] });
  };

  const connect = (source: string, target: string) => {
    if (
      source === target ||
      flow.edges.some(
        (edge) => edge.source === source && edge.target === target,
      )
    ) {
      return;
    }

    commit({
      ...flow,
      edges: [
        ...flow.edges,
        { id: crypto.randomUUID(), source, target, outcome: "" },
      ],
    });
  };

  const step = flow.nodes.find((item) => item.id === selected);
  const connection = flow.edges.find((item) => item.id === selected);

  const editStep = (key: "label" | "note", value: string) => {
    if (!step || step[key] === value) return;

    commit({
      ...flow,
      nodes: flow.nodes.map((item) =>
        item.id === step.id ? { ...item, [key]: value } : item,
      ),
    });
  };

  return (
    <div className="flex min-h-[420px] flex-1 flex-col gap-2 p-4">
      <p role="status" className="text-xs text-slate-600">
        {!isDraft
          ? "Only a draft's workflow can be changed."
          : isDirty
            ? "Save your changes before editing the workflow."
            : canEdit
              ? "Add steps, then drag from one step's dot to another's to connect them. Changes save as you go."
              : "You can view this workflow but not change it."}{" "}
        The workflow documents your process; SpecGenius does not run it.
      </p>

      {canEdit && (
        <div
          role="toolbar"
          aria-label="Add a step"
          className="flex flex-wrap gap-1 text-xs"
        >
          {(Object.keys(STEP_TYPES) as StepType[]).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => add(type)}
              className="rounded-md border border-slate-300 bg-white px-2 py-1 font-medium text-slate-700 hover:bg-slate-50"
            >
              + {STEP_TYPES[type]}
            </button>
          ))}
          {!flow.nodes.length && (
            <button
              type="button"
              onClick={() => commit(starterWorkflow(contract))}
              className="rounded-md bg-indigo-600 px-3 py-1 font-semibold text-white hover:bg-indigo-700"
            >
              Start from contract
            </button>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-2 lg:flex-row">
        <div className="min-h-[320px] flex-1 rounded-lg border border-slate-200 bg-white">
          {data ? (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onNodeClick={(_event, node) => setSelected(node.id)}
              onEdgeClick={(_event, edge) => setSelected(edge.id)}
              onPaneClick={() => setSelected(null)}
              onNodeDragStop={(_event, _node, moved) => {
                const positions = new Map(
                  moved.map((item) => [item.id, item.position]),
                );
                commit({
                  ...flow,
                  nodes: flow.nodes.map((item) => {
                    const at = positions.get(item.id);
                    return at
                      ? { ...item, x: Math.round(at.x), y: Math.round(at.y) }
                      : item;
                  }),
                });
              }}
              onConnect={({ source, target }) => connect(source, target)}
              connectionMode={ConnectionMode.Loose}
              connectionRadius={40}
              onDelete={({ nodes: gone, edges: cut }) =>
                remove(new Set([...gone, ...cut].map((item) => item.id)))
              }
              nodesDraggable={canEdit}
              nodesConnectable={canEdit}
              deleteKeyCode={canEdit ? ["Backspace", "Delete"] : null}
              minZoom={0.2}
            >
              <FitOnChange of={nodes.length ? "steps" : ""} />
              <Background />
              <Controls showInteractive={false} />
            </ReactFlow>
          ) : (
            !error && <p className="p-4 text-sm text-slate-500">Loading...</p>
          )}
        </div>

        {(step || connection) && (
          <aside
            aria-label="Selection"
            className="w-full space-y-2 text-xs lg:w-64"
          >
            {step && (
              <React.Fragment key={step.id}>
                <label className="block font-semibold text-slate-700">
                  Name
                  <input
                    key={step.label}
                    defaultValue={step.label}
                    maxLength={80}
                    readOnly={!canEdit}
                    onBlur={(event) => editStep("label", event.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 font-normal"
                  />
                </label>
                <label className="block font-semibold text-slate-700">
                  Note
                  <textarea
                    key={step.note}
                    defaultValue={step.note}
                    maxLength={500}
                    rows={5}
                    readOnly={!canEdit}
                    onBlur={(event) => editStep("note", event.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 font-normal"
                  />
                </label>
                {canEdit && flow.nodes.length > 1 && (
                  <label className="block font-semibold text-slate-700">
                    Connect to
                    <select
                      aria-label="Connect to"
                      value=""
                      onChange={(event) =>
                        connect(step.id, event.target.value)
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1 font-normal"
                    >
                      <option value="">Choose the next step</option>
                      {flow.nodes
                        .filter(
                          (item) =>
                            item.id !== step.id &&
                            !flow.edges.some(
                              (edge) =>
                                edge.source === step.id &&
                                edge.target === item.id,
                            ),
                        )
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
              </React.Fragment>
            )}
            {connection && (
              <label className="block font-semibold text-slate-700">
                Follow this path on
                <select
                  value={connection.outcome}
                  disabled={!canEdit}
                  onChange={(event) =>
                    commit({
                      ...flow,
                      edges: flow.edges.map((edge) =>
                        edge.id === connection.id
                          ? {
                              ...edge,
                              outcome: event.target.value as Outcome,
                            }
                          : edge,
                      ),
                    })
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1 font-normal"
                >
                  <option value="">any result</option>
                  <option value="success">success</option>
                  <option value="failure">failure</option>
                </select>
              </label>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => remove(new Set([selected!]))}
                className="font-semibold text-red-700 hover:underline"
              >
                Delete {step ? "step" : "connection"}
              </button>
            )}
          </aside>
        )}
      </div>
    </div>
  );
};
