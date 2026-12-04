import React, { useState } from "react";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";

import {
  addRecordToActiveContract,
  patchActiveContractMeta,
  setActiveRecordId,
  updateRecordInActiveContract,
  removeRecordFromActiveContract,
} from "@/store/contracts/ducks";

import { selectWorkspaceOptions } from "@/store/auth/selectors";

import {
  FileCode2,
  MessageSquareText,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";

import DelimitedTextSettings from "@/components/specification/builder/DelimitedTextSettings";

import MetadataButton from "./MetadataButton";
import DeliverySchedule from "./DeliverySchedule";

const MetadataHeaderCanEdit = (props) => {
  const dispatch = useAppDispatch();

  const {
    activeWorkspaceTab,
    activeRecord,
    contract,
    canEdit,
    hasInvalidVersion,
    hasInvalidSheetName,
    updateActiveRecord,
  } = props;

  const workspaceOptions = useAppSelector(selectWorkspaceOptions);

  const [showFileSettings, setShowFileSettings] = useState(false);
  const [showContractDetails, setShowContractDetails] = useState(false);
  const [showDeliverySettings, setShowDeliverySettings] = useState(false);
  const [showRecordNotes, setShowRecordNotes] = useState(false);
  const [renamingRecordId, setRenamingRecordId] = useState<string | null>(null);
  const [sheetNameDraft, setSheetNameDraft] = useState("");

  const hasInvalidFormatConfig =
    contract.format === "json"
      ? Boolean(
          activeRecord?.fields.some(
            (field) => !(field.target_name || field.name).trim(),
          ) ||
          (activeRecord &&
            new Set(
              activeRecord.fields.map(
                (field) => field.target_name || field.name,
              ),
            ).size !== activeRecord.fields.length),
        )
      : contract.format === "txt" || contract.format === "csv"
        ? (() => {
            const config = activeRecord?.format_settings ?? {};
            return ![
              [config.delimiter, ","],
              [config.quote, '"'],
              [config.escape, '"'],
            ].every(([value, fallback]) => {
              const effective = value ?? fallback;
              return typeof effective === "string" && effective.length === 1;
            });
          })()
        : false;

  const showRecordTabs =
    contract.format === "excel" || contract.records.length > 1;

  const handleAddSheet = () => {
    if (!canEdit || contract.format !== "excel") {
      return;
    }

    let sheetNumber = 1;

    while (
      contract.records.some((record) => record.name === `Sheet${sheetNumber}`)
    ) {
      sheetNumber += 1;
    }

    const record = {
      id: crypto.randomUUID(),
      name: `Sheet${sheetNumber}`,
      description: "",
      order: contract.records.length,
      format_settings: {},
      rules: [],
      fields: [],
    };

    dispatch(addRecordToActiveContract(record));
    setRenamingRecordId(record.id);
    setSheetNameDraft(record.name);
  };

  const handleRemoveSheet = (record) => {
    if (!canEdit || contract.records.length <= 1) {
      return;
    }

    if (
      !window.confirm(
        `Remove the "${record.name}" sheet and its ${record.fields.length} fields?`,
      )
    ) {
      return;
    }

    dispatch(removeRecordFromActiveContract({ recordId: record.id }));
    setRenamingRecordId(null);
    setSheetNameDraft("");
  };

  const startSheetRename = (record) => {
    dispatch(setActiveRecordId(record.id));
    setRenamingRecordId(record.id);
    setSheetNameDraft(record.name);
  };

  const finishSheetRename = (record) => {
    const name = sheetNameDraft.trim();
    if (name && name !== record.name) {
      dispatch(
        updateRecordInActiveContract({
          recordId: record.id,
          patch: { name },
        }),
      );
    }
    setRenamingRecordId(null);
    setSheetNameDraft("");
  };

  return (
    <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
      <div className="mx-auto max-w-[1440px]">
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {/* File Pattern */}
          <MetadataButton
            showSetting={showFileSettings}
            setSetting={setShowFileSettings}
            borderColor="amber"
          >
            <FileCode2 className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span className="max-w-[280px] truncate font-mono">
              {contract.filename_pattern || "Configure filename pattern"}
            </span>
          </MetadataButton>

          {/* Overwall Notes */}
          <MetadataButton
            showSetting={showRecordNotes}
            setSetting={setShowRecordNotes}
            borderColor="indigo"
          >
            <MessageSquareText className="h-3.5 w-3.5 text-indigo-600" />
            Contract notes
          </MetadataButton>

          {/* File Metadata */}
          <MetadataButton
            showSetting={showContractDetails}
            setSetting={setShowContractDetails}
            borderColor="white"
          >
            Specification details
          </MetadataButton>

          {/* File Delivery Scheduel */}
          <MetadataButton
            showSetting={showDeliverySettings}
            setSetting={setShowDeliverySettings}
            borderColor="emerald"
          >
            <Upload className="h-3.5 w-3.5 text-emerald-600" />
            Delivery
          </MetadataButton>
        </div>

        {showFileSettings && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/50 p-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-amber-950">
                Filename pattern template
              </span>

              <input
                type="text"
                disabled={!canEdit}
                placeholder="{party_code}_{YYYYMMDD}.{ext}"
                value={contract.filename_pattern}
                onChange={(event) =>
                  dispatch(
                    patchActiveContractMeta({
                      filename_pattern: event.target.value,
                    }),
                  )
                }
                className="w-full rounded-md border border-amber-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 focus:border-amber-500 focus:outline-none disabled:bg-slate-50"
              />
            </label>
            <p className="mt-1 text-[11px] text-slate-500">
              Define the expected filename for files delivered under this
              specification.
            </p>
          </div>
        )}

        {showRecordNotes && (
          <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-indigo-950">
                {contract.format === "excel"
                  ? "Sheet description"
                  : "Record description"}
              </span>
              <textarea
                rows={3}
                disabled={!canEdit}
                value={activeRecord.description}
                onChange={(event) =>
                  dispatch(
                    updateRecordInActiveContract({
                      recordId: activeRecord.id,
                      patch: { description: event.target.value },
                    }),
                  )
                }
                placeholder="Explain the context and purpose of this sheet or data section."
                className="w-full resize-y rounded-md border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
              />
            </label>
          </div>
        )}

        {showContractDetails && (
          <div className="mt-3 space-y-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div className="grid gap-3 md:grid-cols-2">
              <label className="space-y-1">
                <span className="block text-xs font-semibold text-slate-700">
                  Text encoding
                </span>

                <input
                  list="contract-encodings"
                  aria-label="Text encoding"
                  disabled={!canEdit}
                  value={contract.encoding}
                  onChange={(event) =>
                    dispatch(
                      patchActiveContractMeta({
                        encoding: event.target.value,
                      }),
                    )
                  }
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
                />
                <datalist id="contract-encodings">
                  {workspaceOptions?.encodings.map((option) => (
                    <option key={option.value} value={option.value} />
                  ))}
                </datalist>
              </label>
              <label className="space-y-1">
                <span className="block text-xs font-semibold text-slate-700">
                  Delivery method
                </span>
                <select
                  aria-label="Delivery method"
                  disabled={!canEdit}
                  value={contract.delivery_method}
                  onChange={(event) =>
                    dispatch(
                      patchActiveContractMeta({
                        delivery_method: event.target
                          .value as typeof contract.delivery_method,
                      }),
                    )
                  }
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
                >
                  {workspaceOptions?.delivery_methods.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {(contract.format === "csv" || contract.format === "txt") && (
              <DelimitedTextSettings
                record={activeRecord}
                canEdit={canEdit}
                onUpdateRecord={updateActiveRecord}
              />
            )}

            <label className="block space-y-1">
              <span className="block text-xs font-semibold text-slate-700">
                Text line ending
              </span>
              <select
                aria-label="Text line ending"
                disabled={!canEdit}
                value={
                  typeof contract.format_config.line_ending === "string"
                    ? contract.format_config.line_ending
                    : "lf"
                }
                onChange={(event) =>
                  dispatch(
                    patchActiveContractMeta({
                      format_config: {
                        ...contract.format_config,
                        line_ending: event.target.value,
                      },
                    }),
                  )
                }
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
              >
                {workspaceOptions?.line_endings.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {showDeliverySettings && (
          <DeliverySchedule
            contract={contract}
            workspaceOptions={workspaceOptions}
            canEdit={canEdit}
          />
        )}

        {(hasInvalidVersion ||
          hasInvalidSheetName ||
          hasInvalidFormatConfig) && (
          <p role="alert" className="mt-1 text-[11px] font-medium text-red-700">
            {hasInvalidVersion && "A version label is required. "}
            {hasInvalidSheetName &&
              "Every Excel sheet must have a name before saving."}
            {hasInvalidFormatConfig &&
              "Check the format-specific settings before saving."}
          </p>
        )}
      </div>

      {activeWorkspaceTab === "builder" && showRecordTabs && (
        <div className="mx-auto mt-3 flex max-w-[1440px] flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <span className="shrink-0 pr-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {contract.format === "excel" ? "Workbook sheets:" : "Records:"}
          </span>
          {contract.records.map((record) => (
            <div
              key={record.id}
              className={`inline-flex items-center gap-1 rounded-md border px-1 py-0.5 ${
                activeRecord?.id === record.id
                  ? "border-indigo-200 bg-indigo-50"
                  : "border-transparent bg-slate-100"
              }`}
            >
              {renamingRecordId === record.id ? (
                <input
                  autoFocus
                  aria-label="Rename sheet"
                  value={sheetNameDraft}
                  onChange={(event) => setSheetNameDraft(event.target.value)}
                  onBlur={() => finishSheetRename(record)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      event.currentTarget.blur();
                    }
                  }}
                  className="w-28 rounded border border-indigo-300 bg-white px-2 py-1 text-xs focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    dispatch(setActiveRecordId(record.id));
                  }}
                  className={`rounded px-2 py-1 text-xs font-medium ${
                    activeRecord?.id === record.id
                      ? "text-indigo-800"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {record.name} ({record.fields.length})
                </button>
              )}
              {canEdit && contract.format === "excel" && (
                <>
                  <button
                    type="button"
                    aria-label={`Rename ${record.name}`}
                    title={`Rename ${record.name}`}
                    onClick={() => startSheetRename(record)}
                    className="rounded p-1 text-slate-500 hover:bg-white hover:text-indigo-700"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${record.name}`}
                    title={`Remove ${record.name}`}
                    disabled={contract.records.length <= 1}
                    onClick={() => handleRemoveSheet(record)}
                    className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-30"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </>
              )}
            </div>
          ))}
          {canEdit && contract.format === "excel" && (
            <button
              type="button"
              onClick={handleAddSheet}
              className="inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:border-indigo-300 hover:bg-indigo-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add sheet
            </button>
          )}
        </div>
      )}
    </header>
  );
};

const MetadataHeader = (props) => {
  return <MetadataHeaderCanEdit {...props} />;
};

export default MetadataHeader;
