import React, { useMemo } from "react";
import {
  Background,
  Controls,
  Edge,
  MarkerType,
  ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { findLinks, layout } from "@/components/specification/model/modelUtils";
import { RecordNode } from "@/components/specification/model/RecordNode";
import { StepNode } from "@/components/specification/workflow/StepNode";
import type { ModelRecord, Workflow } from "@/types/features";

const recordTypes = { record: RecordNode };
const stepTypes = { step: StepNode };
const FRAME =
  "h-[60vh] min-h-[360px] rounded-xl border border-slate-200 bg-white";
const COLORS = { "": "#94a3b8", success: "#059669", failure: "#dc2626" };
const ignore = () => {};

export const PortalDataModel = ({ records }: { records: ModelRecord[] }) => {
  const { nodes, edges, links } = useMemo(() => {
    const positions = layout(records);
    const links = findLinks(records).filter((link) => link.target);

    return {
      links,
      nodes: records.map((record) => ({
        id: record.id,
        type: "record" as const,
        position: positions.get(record.id)!,
        data: { record, canEdit: false, onChange: ignore },
      })),
      edges: links.map(({ record, field, target }) => ({
        id: field.id,
        source: record.id,
        sourceHandle: field.id,
        target: target!.record.id,
        targetHandle: target!.field.id,
        label: field.is_unique ? "1:1" : "N:1",
      })),
    };
  }, [records]);

  return (
    <div className="space-y-2">
      <div className={FRAME}>
        <ReactFlow
          defaultNodes={nodes}
          defaultEdges={edges}
          nodeTypes={recordTypes}
          nodesConnectable={false}
          deleteKeyCode={null}
          fitView
          fitViewOptions={{ maxZoom: 1 }}
          minZoom={0.2}
        >
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <ul aria-label="Links" className="space-y-1 font-mono text-xs">
        {links.map(({ record, field, target }) => (
          <li key={field.id}>
            {record.name}.{field.name} → {target!.record.name}.
            {target!.field.name}
          </li>
        ))}
      </ul>
    </div>
  );
};

export const PortalWorkflow = ({ workflow }: { workflow: Workflow }) => {
  const nodes = workflow.nodes.map((step) => ({
    id: step.id,
    type: "step" as const,
    position: { x: step.x, y: step.y },
    data: { step },
  }));
  const edges: Edge[] = workflow.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    label: edge.outcome || undefined,
    markerEnd: { type: MarkerType.ArrowClosed, color: COLORS[edge.outcome] },
    style: { stroke: COLORS[edge.outcome] },
  }));

  return (
    <div className={FRAME}>
      <ReactFlow
        defaultNodes={nodes}
        defaultEdges={edges}
        nodeTypes={stepTypes}
        nodesConnectable={false}
        deleteKeyCode={null}
        fitView
        fitViewOptions={{ maxZoom: 1 }}
        minZoom={0.2}
      >
        <Background />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
};
