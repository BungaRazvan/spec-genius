import React from "react";
import { Plus } from "lucide-react";

import { useAppSelector } from "@/lib/hooks";
import { selectWorkspaceOptions } from "@/store/auth/selectors";
import type { FieldType } from "@/types/contract";

export type FieldTypeFilter = FieldType | "all";

interface FieldTableToolbarProps {
  search: string;
  onSearchChange: (search: string) => void;
  typeFilter: FieldTypeFilter;
  onTypeFilterChange: (type: FieldTypeFilter) => void;
  visibleCount: number;
  totalCount: number;
  canEdit: boolean;
  onAddField: () => void;
}

export const FieldTableToolbar = (props: FieldTableToolbarProps) => {
  const {
    search,
    onSearchChange,
    typeFilter,
    onTypeFilterChange,
    visibleCount,
    totalCount,
    canEdit,
    onAddField,
  } = props;

  const options = useAppSelector(selectWorkspaceOptions);

  return (
    <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <label htmlFor="specification-field-search" className="sr-only">
            Filter fields
          </label>
          <input
            id="specification-field-search"
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Filter fields..."
            className="w-full rounded-lg border border-border bg-card py-1.5 pl-3 pr-3 text-xs focus:border-brand-500 focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter fields by type"
          value={typeFilter}
          onChange={(event) =>
            onTypeFilterChange(event.target.value as FieldTypeFilter)
          }
          className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-body"
        >
          <option value="all">All Types</option>
          {options?.field_types.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <span className="text-[11px] text-muted-foreground">
          {visibleCount} of {totalCount} fields
        </span>
      </div>
      {canEdit && (
        <button
          type="button"
          onClick={onAddField}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-solid px-3.5 py-1.5 text-xs font-semibold text-solid-foreground transition hover:bg-solid-hover"
        >
          <Plus className="h-4 w-4" />
          Add Field
        </button>
      )}
    </div>
  );
};
