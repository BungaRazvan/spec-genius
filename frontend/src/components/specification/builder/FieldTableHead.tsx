import React from "react";

export const FieldTableHead = () => (
  <thead>
    <tr className="border-b border-border bg-subtle/90 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
      <th className="w-24 py-2.5 pl-3 pr-2">Position</th>
      <th className="min-w-[180px] px-3 py-2.5">Field</th>
      <th className="min-w-[130px] px-3 py-2.5">Type</th>
      <th
        className="w-20 px-3 py-2.5 text-center"
        title="The column must be present in the incoming file."
      >
        Required
      </th>
      <th
        className="w-20 px-3 py-2.5 text-center"
        title="When enabled, rows may contain a blank value in this column."
      >
        Nullable
      </th>
      <th className="min-w-[180px] px-3 py-2.5">Validation Rule</th>

      <th className="min-w-[180px] px-3 py-2.5">Example Value</th>
      <th className="w-14 py-2.5 pl-2 pr-3 text-right">Actions</th>
    </tr>
  </thead>
);
