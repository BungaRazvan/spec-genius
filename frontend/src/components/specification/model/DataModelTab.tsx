import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Background,
  Connection,
  ConnectionMode,
  Controls,
  Edge,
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
  selectCanEditDataModel,
} from "@/store/auth/selectors";
import type { Contract } from "@/types/contract";
import type { DataModel, FieldKeys, SqlDialect } from "@/types/features";

import { LinkForm } from "./LinkForm";
import {
  findField,
  findLinks,
  keysOf,
  layout,
  linkDirection,
} from "./modelUtils";
import { RecordNode, RecordNodeData } from "./RecordNode";
import { SqlImportDialog } from "./SqlImportDialog";

const nodeTypes = { record: RecordNode };

type Positions = Record<string, { x: number; y: number }>;

// Where boxes were dragged to is a personal preference, kept in the browser.
const readPositions = (key: string): Positions => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "{}") ?? {};
  } catch {
    return {};
  }
};

export const DataModelTab: React.FC<{
  contract: Contract;
  isDirty: boolean;
}> = ({ contract, isDirty }) => {
  const mayEdit = useAppSelector(selectCanEditDataModel);
  const mayEditContract = useAppSelector(selectCanEditContract);
  const isDraft = contract.status === "draft";
  const canEdit = mayEdit && mayEditContract && isDraft && !isDirty;
  const { data, error, save } = useFeatureDocument<DataModel>(
    contract.id,
    contract.revision,
    "data-model",
  );
  const [isImporting, setImporting] = useState(false);
  const [selectedLink, setSelectedLink] = useState<string | null>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState<
    Node<RecordNodeData, "record">
  >([]);
  const storageKey = `sg_model_positions_${contract.version_family}`;

  const update = useCallback(
    (keys: FieldKeys) =>
      save({
        method: "PUT",
        body: { fields: [keys] },
        basedOn: keysOf,
      }),
    [save],
  );

  const records = useMemo(() => data?.records ?? [], [data]);
  const links = useMemo(() => findLinks(records), [records]);

  useEffect(() => {
    const automatic = layout(records);
    const saved = readPositions(storageKey);

    setNodes(
      records.map((record) => ({
        id: record.id,
        type: "record",
        position: saved[record.lineage_id] ?? automatic.get(record.id)!,
        data: { record, canEdit, onChange: update },
      })),
    );
  }, [records, canEdit, update, storageKey, setNodes]);

  const edges: Edge[] = links
    .filter((link) => link.target)
    .map(({ record, field, target }) => {
      const mismatch = field.field_type !== target!.field.field_type;

      return {
        id: field.id,
        source: record.id,
        sourceHandle: field.id,
        target: target!.record.id,
        targetHandle: target!.field.id,
        label: field.is_unique ? "1:1" : "N:1",
        selected: field.id === selectedLink,
        deletable: canEdit,
        style: mismatch ? { stroke: "#d97706" } : undefined,
      };
    });

  // The field the drag or first click was on.
  const startedOn = useRef<string | null>(null);

  const link = (from: string, to: string) => {
    const source = findField(records, from);
    const target = findField(records, to);

    if (!source || !target || from === to) return;

    void update({
      id: source.field.id,
      references: {
        record: target.record.lineage_id,
        field: target.field.lineage_id,
      },
    });
  };

  const connect = ({ sourceHandle, targetHandle }: Connection) => {
    const from = startedOn.current ?? sourceHandle;
    const to = from === sourceHandle ? targetHandle : sourceHandle;
    const first = findField(records, from);
    const second = findField(records, to);

    if (!first || !second) return;

    const [source, target] = linkDirection(first, second);
    link(source.field.id, target.field.id);
  };

  const unlink = (fieldId: string) =>
    void update({ id: fieldId, references: {} });

  const keepPosition = (_event: unknown, node: Node) => {
    const record = records.find((item) => item.id === node.id);
    if (!record) return;

    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          ...readPositions(storageKey),
          [record.lineage_id]: node.position,
        }),
      );
    } catch {
      // The layout is only lost on reload.
    }
  };

  const importSql = (sql: string, dialect: SqlDialect) =>
    save({
      method: "POST",
      path: "import/",
      body: { sql, dialect },
      basedOn: (model) => model.records.map((record) => record.name),
    });

  return (
    <div className="flex min-h-[420px] flex-1 flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <p role="status">
          {!isDraft
            ? "Only a draft's data model can be changed."
            : isDirty
              ? "Save your changes before editing the data model."
              : canEdit
                ? "Drag from a field's dot to another field's dot, or click one and then the other. Move a box by its title."
                : "You can view this data model but not change it."}
        </p>
        {canEdit && (
          <button
            type="button"
            onClick={() => setImporting(true)}
            className="rounded-md bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700"
          >
            Import SQL
          </button>
        )}
      </div>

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
              onNodeDragStop={keepPosition}
              onConnect={connect}
              onConnectStart={(_event, { handleId }) =>
                (startedOn.current = handleId)
              }
              onClickConnectStart={(_event, { handleId }) =>
                (startedOn.current = handleId)
              }
              connectionMode={ConnectionMode.Loose}
              connectionRadius={40}
              onEdgeClick={(_event, edge) => setSelectedLink(edge.id)}
              onPaneClick={() => setSelectedLink(null)}
              onEdgesDelete={(removed) =>
                removed.forEach((edge) => unlink(edge.id))
              }
              nodesConnectable={canEdit}
              deleteKeyCode={canEdit ? ["Backspace", "Delete"] : null}
              // Records belong to the builder; only links are removed here.
              onBeforeDelete={async ({ nodes: doomed }) => !doomed.length}
              minZoom={0.2}
            >
              <FitOnChange of={nodes.map((node) => node.id).join()} />
              <Background />
              <Controls showInteractive={false} />
            </ReactFlow>
          ) : (
            !error && <p className="p-4 text-sm text-slate-500">Loading...</p>
          )}
        </div>

        <aside
          aria-label="Links"
          className="w-full overflow-y-auto text-xs lg:w-64"
        >
          <h3 className="font-semibold text-slate-800">Links</h3>
          {canEdit && records.length === 1 && (
            <p className="mt-1 text-slate-500">
              There is one record. To link between records, add another in the
              Builder or use Import SQL.
            </p>
          )}
          {canEdit && <LinkForm records={records} onLink={link} />}
          {!links.length && (
            <p className="mt-1 text-slate-500">No fields are linked yet.</p>
          )}
          <ul className="mt-1 space-y-1">
            {links.map(({ record, field, target }) => (
              <li
                key={field.id}
                className="rounded-md border border-slate-200 bg-white p-2"
              >
                <p className="break-all font-mono text-slate-700">
                  {record.name}.{field.name} →{" "}
                  {target
                    ? `${target.record.name}.${target.field.name}`
                    : "a removed field"}
                </p>
                {!target && (
                  <p className="text-amber-700">
                    The linked field no longer exists.
                  </p>
                )}
                {target && target.field.field_type !== field.field_type && (
                  <p className="text-amber-700">
                    Types differ: {field.field_type} and{" "}
                    {target.field.field_type}.
                  </p>
                )}
                {canEdit && (
                  <button
                    type="button"
                    aria-label={`Remove link from ${record.name}.${field.name}`}
                    onClick={() => unlink(field.id)}
                    className="mt-1 font-semibold text-red-700 hover:underline"
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {isImporting && (
        <SqlImportDialog
          contractId={contract.id}
          onImport={importSql}
          onClose={() => setImporting(false)}
        />
      )}
    </div>
  );
};
