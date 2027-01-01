import React from "react";
import { flexRender } from "@tanstack/react-table";
import type { Cell, Row } from "@tanstack/react-table";
import { RowDetailView } from "./RowDetail";
import { Trash2, ChevronDown, ChevronRight } from "lucide-react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { TableRecord } from "./types";

interface SortableRowProps {
  row: Row<TableRecord>;
  index: number;
  onDeleteRow: (row: Row<TableRecord>, index: number) => void;
  view?: "horizontal";
  cell?: Cell<TableRecord, unknown>;
}

export const SortableRow: React.FC<SortableRowProps> = ({
  row,
  index,
  onDeleteRow,
  view,
  cell,
}) => {

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: row.id, // This MUST match the id in the SortableContext items array
  });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    position: "relative",
    zIndex: isDragging ? 999 : 1,
  };
  const horizontalHeader = cell
    ? cell
        .getContext()
        .table.getFlatHeaders()
        .find((header) => header.column.id === cell.column.id)
    : null;

  return (
    <>
      <tr
        ref={setNodeRef}
        style={style}
        className={`group hover:bg-subtle transition-colors ${row.getIsExpanded() ? "bg-blue-50/30" : ""}`}
      >
        <td className="p-2 text-center border-t border-line-faint w-10">
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              aria-label="Delete row"
              onClick={() => onDeleteRow(row, index)}
              className="text-fainter hover:text-red-500"
            >
              <Trash2 size={14} />
            </button>
            <span
              {...attributes}
              {...listeners}
              className="cursor-grab hover:text-soft"
            >
              ⠿
            </span>
            {row.getCanExpand() && (
              <button
                onClick={row.getToggleExpandedHandler()}
                className="p-1 hover:bg-strong rounded transition-colors"
              >
                {row.getIsExpanded() ? (
                  <ChevronDown size={14} />
                ) : (
                  <ChevronRight size={14} />
                )}
              </button>
            )}
          </div>
        </td>
        {view === "horizontal" && cell ? (
          // HORIZONTAL VIEW: Render Label + Value for the ONE specific cell
          <>
            <td className="px-4 py-3 bg-subtle/50 w-1/3 font-semibold text-muted-foreground border-r uppercase text-[10px] tracking-wider whitespace-nowrap">
              {horizontalHeader
                ? flexRender(
                    horizontalHeader.column.columnDef.header,
                    horizontalHeader.getContext(),
                  )
                : cell.column.id}
              :
            </td>
            <td className="p-3 text-sm border-t border-line-faint">
              {flexRender(cell.column.columnDef.cell, cell.getContext())}
            </td>
          </>
        ) : (
          // STANDARD VIEW: Map all cells across
          row.getVisibleCells().map((cell) => (
            <td key={cell.id} className="p-3 text-sm border-t border-line-faint">
              {flexRender(cell.column.columnDef.cell, cell.getContext())}
            </td>
          ))
        )}
      </tr>
      {/* THE NEW SECTION (Expanded Details) */}
      {row.getIsExpanded() && (
        <tr className="bg-subtle/50">
          <td
            colSpan={row.getVisibleCells().length + 1}
            className="p-0 border-t border-border"
          >
            <RowDetailView row={row} />
          </td>
        </tr>
      )}
    </>
  );
};
