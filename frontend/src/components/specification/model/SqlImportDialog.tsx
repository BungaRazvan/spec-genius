import React, { useState } from "react";

import { errorText } from "@/components/specification/useFeatureDocument";
import { apiFetchRequired } from "@/lib/api";
import type { SqlDialect, SqlPreview } from "@/types/features";

const MAX_SIZE = 1024 * 1024;

export const SqlImportDialog: React.FC<{
  contractId: string;
  onImport: (sql: string, dialect: SqlDialect) => Promise<boolean>;
  onClose: () => void;
}> = ({ contractId, onImport, onClose }) => {
  const [sql, setSql] = useState("");
  const [dialect, setDialect] = useState<SqlDialect>("mysql");
  const [preview, setPreview] = useState<SqlPreview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // A preview of other text would be misleading.
  const change = (nextSql: string, nextDialect: SqlDialect) => {
    setSql(nextSql);
    setDialect(nextDialect);
    setPreview(null);
    setError("");
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;

    if (file.size > MAX_SIZE) {
      setError("The file is larger than 1 MB. Export the structure only.");
      return;
    }

    change(await file.text(), dialect);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      if (preview) {
        if (await onImport(sql, dialect)) onClose();
        else setError("The import failed. Close this to see why.");
      } else {
        setPreview(
          await apiFetchRequired<SqlPreview>(
            `/api/contracts/${contractId}/data-model/parse-sql/`,
            { method: "POST", body: { sql, dialect } },
          ),
        );
      }
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  };

  const added = preview?.records.filter((record) => !record.skipped) ?? [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
      role="presentation"
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="sql-import-title"
        onSubmit={submit}
        className="flex max-h-full w-full max-w-2xl flex-col gap-3 overflow-y-auto rounded-xl bg-white p-5 shadow-xl"
      >
        <div>
          <h2
            id="sql-import-title"
            className="text-lg font-semibold text-slate-900"
          >
            Import tables from SQL
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Each CREATE TABLE becomes a record, with its keys and links. The SQL
            is only read, never run.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2 font-semibold text-slate-700">
            Database
            <select
              value={dialect}
              onChange={(event) =>
                change(sql, event.target.value as SqlDialect)
              }
              className="rounded-md border border-slate-300 px-2 py-1"
            >
              <option value="mysql">MySQL</option>
              <option value="postgres">PostgreSQL</option>
            </select>
          </label>
          <input
            type="file"
            accept=".sql,.ddl,.txt"
            aria-label="SQL file"
            onChange={(event) => void readFile(event.target.files?.[0])}
          />
        </div>

        <textarea
          aria-label="SQL"
          value={sql}
          onChange={(event) => change(event.target.value, dialect)}
          rows={10}
          spellCheck={false}
          placeholder="CREATE TABLE orders (id INT PRIMARY KEY, ...);"
          className="w-full rounded-md border border-slate-300 p-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
        />

        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}

        {preview && (
          <div className="space-y-2 text-xs">
            <ul className="space-y-1">
              {preview.records.map((record) => (
                <li
                  key={record.name}
                  className="rounded-md border border-slate-200 px-3 py-2"
                >
                  <span className="font-semibold text-slate-800">
                    {record.name}
                  </span>{" "}
                  <span className="text-slate-500">
                    {record.skipped
                      ? "skipped: a record with this name exists"
                      : record.fields
                          .map(
                            (field) =>
                              `${field.name} ${field.field_type}${
                                field.is_primary_key ? " (PK)" : ""
                              }${field.link ? ` → ${field.link}` : ""}`,
                          )
                          .join(", ")}
                  </span>
                </li>
              ))}
            </ul>
            {preview.warnings.length > 0 && (
              <ul className="list-disc pl-4 text-amber-800">
                {preview.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy || !sql.trim() || (!!preview && !added.length)}
            className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
          >
            {preview ? `Import ${added.length} record(s)` : "Preview"}
          </button>
        </div>
      </form>
    </div>
  );
};
