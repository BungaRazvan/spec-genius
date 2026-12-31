import React, { useState } from "react";

import type { ModelRecord } from "@/types/features";

import { findField } from "./modelUtils";

const SELECT_CLASS =
  "mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1 font-normal";

/** Linking without dragging. */
export const LinkForm: React.FC<{
  records: ModelRecord[];
  onLink: (from: string, to: string) => void;
}> = ({ records, onLink }) => {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  // A field picked earlier may have been removed since.
  const ready = from !== to && findField(records, from) && findField(records, to);

  const picker = (
    label: string,
    value: string,
    onChange: (id: string) => void,
  ) => (
    <label className="block font-semibold text-slate-700">
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={SELECT_CLASS}
      >
        <option value="">Choose a field</option>
        {records.map((record) => (
          <optgroup key={record.id} label={record.name}>
            {record.fields.map((field) => (
              <option key={field.id} value={field.id}>
                {record.name}.{field.name || "(unnamed)"}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );

  return (
    <form
      aria-label="Add a link"
      className="my-2 space-y-1"
      onSubmit={(event) => {
        event.preventDefault();
        onLink(from, to);
        setFrom("");
        setTo("");
      }}
    >
      {picker("Field", from, setFrom)}
      {picker("Points at", to, setTo)}
      <button
        type="submit"
        disabled={!ready}
        className="rounded-md bg-indigo-600 px-3 py-1 font-semibold text-white disabled:opacity-40"
      >
        Link
      </button>
    </form>
  );
};
