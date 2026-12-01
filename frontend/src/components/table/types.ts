import type { Row, RowData } from "@tanstack/react-table";

export interface TableRecord extends Record<string, unknown> {
  id: string;
}

export interface TableColumn {
  id: string;
  header: string;
  width?: number;
  metadata?: Record<string, unknown>;
}

declare module "@tanstack/react-table" {
  interface ColumnMeta<TData extends RowData, TValue> {
    [key: string]: unknown;
  }

  interface TableMeta<TData extends RowData> {
    updateData?: (
      row: Row<TData>,
      rowIndex: number,
      columnId: string,
      value: unknown,
    ) => void;
  }
}