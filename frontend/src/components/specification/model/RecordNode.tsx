import React from "react";
import { Handle, Node, NodeProps, Position } from "@xyflow/react";

import type { FieldKeys, ModelRecord } from "@/types/features";

// Big enough to hit; the default dot is 6px.
const DOT = { width: 12, height: 12 };

export type RecordNodeData = {
  record: ModelRecord;
  canEdit: boolean;
  onChange: (keys: FieldKeys) => void;
};

const toggleClass = (on: boolean) =>
  `nodrag rounded px-1 text-[10px] font-bold ${
    on
      ? "bg-indigo-600 text-white"
      : "bg-slate-100 text-slate-400 enabled:hover:text-slate-700"
  }`;

export const RecordNode = ({
  data,
}: NodeProps<Node<RecordNodeData, "record">>) => {
  const { record, canEdit, onChange } = data;

  return (
    <div className="w-64 rounded-lg border border-slate-300 bg-white text-xs shadow-sm">
      <div className="cursor-grab rounded-t-lg border-b border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-800">
        {record.name}
      </div>
      <ul>
        {record.fields.map((field) => (
          <li
            key={field.id}
            // Dragging a row must not move the box: people drag rows to link.
            className="nodrag nopan relative flex h-7 cursor-default items-center gap-2 px-3"
          >
            <Handle
              type="target"
              position={Position.Left}
              id={field.id}
              isConnectable={canEdit}
              style={DOT}
            />
            <span className="min-w-0 flex-1 truncate font-mono text-slate-800">
              {field.name || "(unnamed)"}
            </span>
            {field.references.field && (
              <span className="text-[10px] font-bold text-amber-600">FK</span>
            )}
            <span className="text-slate-400">{field.field_type}</span>
            <button
              type="button"
              disabled={!canEdit}
              aria-pressed={field.is_primary_key}
              aria-label={`Primary key: ${record.name}.${field.name}`}
              onClick={() =>
                onChange({
                  id: field.id,
                  is_primary_key: !field.is_primary_key,
                })
              }
              className={toggleClass(field.is_primary_key)}
            >
              PK
            </button>
            <button
              type="button"
              disabled={!canEdit}
              aria-pressed={field.is_unique}
              aria-label={`Unique: ${record.name}.${field.name}`}
              onClick={() =>
                onChange({ id: field.id, is_unique: !field.is_unique })
              }
              className={toggleClass(field.is_unique)}
            >
              UQ
            </button>
            <Handle
              type="source"
              position={Position.Right}
              id={field.id}
              isConnectable={canEdit}
              style={DOT}
            />
          </li>
        ))}
      </ul>
    </div>
  );
};
