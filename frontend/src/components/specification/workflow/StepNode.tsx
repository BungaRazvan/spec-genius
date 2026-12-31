import React from "react";
import { Handle, Node, NodeProps, Position } from "@xyflow/react";

import { STEP_TYPES, WorkflowStep } from "@/types/features";

const DOT = { width: 12, height: 12 };

export type StepNodeData = { step: WorkflowStep; facts?: string[] };

export const StepNode = ({
  data,
  selected,
  isConnectable,
}: NodeProps<Node<StepNodeData, "step">>) => (
  <div
    className={`w-48 rounded-lg border bg-white px-3 py-2 text-xs shadow-sm ${
      selected ? "border-indigo-600" : "border-slate-300"
    }`}
  >
    <Handle
      type="target"
      position={Position.Left}
      isConnectable={isConnectable}
      style={DOT}
    />
    <p className="text-[10px] font-bold uppercase text-slate-400">
      {STEP_TYPES[data.step.type]}
    </p>
    <p className="break-words font-semibold text-slate-800">
      {data.step.label}
    </p>
    {!!data.facts?.length && (
      <ul
        aria-label="From the contract"
        className="mt-1 space-y-0.5 border-t border-slate-100 pt-1 text-indigo-800"
      >
        {data.facts.map((fact, index) => (
          <li key={index} className="break-words">
            {fact}
          </li>
        ))}
      </ul>
    )}
    {data.step.note && (
      <p className="mt-1 line-clamp-3 break-words text-slate-500">
        {data.step.note}
      </p>
    )}
    <Handle
      type="source"
      position={Position.Right}
      isConnectable={isConnectable}
      style={DOT}
    />
  </div>
);
