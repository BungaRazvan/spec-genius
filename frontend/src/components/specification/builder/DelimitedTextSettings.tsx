import React from "react";
import type { ContractRecord } from "../../../types/contract";

interface DelimitedTextSettingsProps {
  record: ContractRecord;
  canEdit: boolean;
  onUpdateRecord: (patch: Partial<ContractRecord>) => void;
}

const DelimitedTextSettings = (props: DelimitedTextSettingsProps) => {
  const { record, canEdit, onUpdateRecord } = props;

  const config = record.format_settings;
  const delimiter =
    typeof config.delimiter === "string" ? config.delimiter : ",";
  const quote = typeof config.quote === "string" ? config.quote : '"';
  const escape = typeof config.escape === "string" ? config.escape : quote;
  const hasHeader = config.has_header !== false;
  const hasInvalidConfig =
    delimiter.length !== 1 || quote.length !== 1 || escape.length !== 1;
  const updateConfig = (patch: Record<string, unknown>) =>
    onUpdateRecord({ format_settings: { ...config, ...patch } });

  return (
    <section
      data-collab-row={`settings:${record.id}`}
      className="rounded-lg border border-cyan-200 bg-cyan-50/50 p-4"
    >
      <h2 className="text-sm font-semibold text-cyan-950">
        Delimited text layout
      </h2>
      <p className="mt-1 text-xs text-cyan-800">
        Configure how columns are separated and quoted.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1">
          <span className="block text-[11px] font-semibold text-cyan-900">
            Delimiter
          </span>
          <input
            disabled={!canEdit}
            data-collab={`${record.id}:format_settings:delimiter`}
            value={delimiter}
            maxLength={3}
            onChange={(event) =>
              updateConfig({ delimiter: event.target.value })
            }
            className="w-full rounded border border-cyan-200 bg-white px-2 py-1.5 font-mono text-xs"
            placeholder=","
          />
        </label>
        <label className="space-y-1">
          <span className="block text-[11px] font-semibold text-cyan-900">
            Quote character
          </span>
          <input
            disabled={!canEdit}
            data-collab={`${record.id}:format_settings:quote`}
            value={quote}
            maxLength={1}
            onChange={(event) => updateConfig({ quote: event.target.value })}
            className="w-full rounded border border-cyan-200 bg-white px-2 py-1.5 font-mono text-xs"
          />
        </label>
        <label className="space-y-1">
          <span className="block text-[11px] font-semibold text-cyan-900">
            Escape character
          </span>
          <input
            disabled={!canEdit}
            data-collab={`${record.id}:format_settings:escape`}
            value={escape}
            maxLength={1}
            onChange={(event) => updateConfig({ escape: event.target.value })}
            className="w-full rounded border border-cyan-200 bg-white px-2 py-1.5 font-mono text-xs"
          />
        </label>
        <label className="flex items-end gap-2 pb-1 text-xs text-cyan-900">
          <input
            type="checkbox"
            disabled={!canEdit}
            checked={hasHeader}
            onChange={(event) =>
              updateConfig({ has_header: event.target.checked })
            }
          />
          Header row is present
        </label>
      </div>
      {hasInvalidConfig && (
        <p role="alert" className="mt-2 text-xs font-medium text-red-700">
          Delimiter, quote, and escape characters must each be exactly one
          character.
        </p>
      )}
    </section>
  );
};

export default DelimitedTextSettings;
