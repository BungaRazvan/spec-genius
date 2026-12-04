import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Copy,
  FileCode2,
  FileSpreadsheet,
  GitBranch,
  History,
  MessageSquareText,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { FormField } from "@/components/form/FormField";
import { FormInput } from "@/components/form/FormInput";
import { FormSelect } from "@/components/form/FormSelect";
import {
  selectCanCreateContract,
  selectCanEditContract,
  selectCanViewContract,
  selectWorkspaceOptions,
} from "@/store/auth/selectors";
import {
  selectActiveContractForId,
  selectActiveContractLoading,
  selectActiveParties,
  selectActiveRecord,
  selectContractIsDirty,
  selectContractIsSaving,
  selectContracts,
  selectContractsError,
} from "@/store/contracts/selectors";
import { SpecificationFieldTable } from "@/components/specification/builder/SpecificationFieldTable";
import {
  ContractStatusBadge,
  getContractStatusLabel,
} from "@/components/specification/ContractStatusBadge";
import { DraftVersionDialog } from "@/components/specification/DraftVersionDialog";
import { SpecificationDocumentState } from "@/components/specification/SpecificationDocumentState";
import { ContractVersionHistory } from "@/components/specification/versioning/ContractVersionHistory";
import { DelimitedTextBuilder } from "@/components/specification/builder/DelimitedTextBuilder";
import { DelimitedTextSettings } from "@/components/specification/builder/DelimitedTextSettings";
import { JsonSchemaBuilder } from "@/components/specification/builder/JsonSchemaBuilder";
import {
  addFieldToRecord,
  addRecordToActiveContract,
  patchActiveContractMeta,
  removeFieldFromRecord,
  removeRecordFromActiveContract,
  reorderFieldsInRecord,
  setActiveRecordId,
  updateRecordInActiveContract,
  updateFieldInActiveContract,
} from "@/store/contracts/ducks";
import type {
  ContractField,
  ContractFormat,
  ContractRecord,
  ContractSchedule,
} from "@/types/contract";
import { TestSampleGeneratorTab } from "@/components/specification/sample/SampleGeneratorPanel";

import {
  cloneContract,
  createDraftVersion,
  fetchContractById,
  publishContractVersion,
  saveContractTree,
} from "@/store/contracts/thunks";

const suggestNextVersion = (version: string): string => {
  const match = /^(v?)(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) {
    return "";
  }

  return `${match[1]}${match[2]}.${match[3]}.${Number(match[4]) + 1}`;
};

export const SpecificationDocument: React.FC<{ contractId?: string }> = ({
  contractId,
}) => {
  const { id: routeId } = useParams<{ id: string }>();
  const id = contractId ?? routeId;
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const contract = useAppSelector(selectActiveContractForId(id ?? null));
  const activeRecord = useAppSelector(selectActiveRecord);
  const parties = useAppSelector(selectActiveParties);
  const contracts = useAppSelector(selectContracts);
  const isDirty = useAppSelector(selectContractIsDirty);
  const isSaving = useAppSelector(selectContractIsSaving);
  const canCreateContract = useAppSelector(selectCanCreateContract);
  const canEditContract = useAppSelector(selectCanEditContract);
  const canViewContract = useAppSelector(selectCanViewContract);
  const options = useAppSelector(selectWorkspaceOptions);
  const isPublished = contract?.status === "active";
  const canEdit = canEditContract && !isSaving;
  const activeContractLoading = useAppSelector(selectActiveContractLoading);
  const error = useAppSelector(selectContractsError);

  const [renamingRecordId, setRenamingRecordId] = useState<string | null>(null);
  const [sheetNameDraft, setSheetNameDraft] = useState("");
  const [showVersionDialog, setShowVersionDialog] = useState(false);
  const [newVersionLabel, setNewVersionLabel] = useState("");
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<
    "builder" | "versions" | "sample"
  >("sample");
  const [showContractDetails, setShowContractDetails] = useState(false);
  const [showDeliverySettings, setShowDeliverySettings] = useState(false);
  const [showFileSettings, setShowFileSettings] = useState(false);
  const [showRecordNotes, setShowRecordNotes] = useState(false);

  useEffect(() => {
    if (id) {
      dispatch(fetchContractById(id));
    }
  }, [id, dispatch]);

  if (!contract) {
    return (
      <SpecificationDocumentState
        error={error}
        loading={activeContractLoading}
        contractId={id}
        onRetry={() => {
          if (id) dispatch(fetchContractById(id));
        }}
      />
    );
  }

  if (!canViewContract) {
    return (
      <SpecificationDocumentState
        error="You do not have permission to view this contract."
        loading={false}
        onRetry={() => {}}
      />
    );
  }

  const showRecordTabs =
    contract.format === "excel" || contract.records.length > 1;
  const hasInvalidSheetName =
    contract.format === "excel" &&
    contract.records.some((record) => !record.name.trim());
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
  const hasInvalidVersion = !contract.version.trim();
  const familyVersions = contracts.filter(
    (item) => item.version_family === contract.version_family,
  );
  if (!familyVersions.some((item) => item.id === contract.id)) {
    familyVersions.push(contract);
  }
  familyVersions.sort((a, b) =>
    a.version.localeCompare(b.version, navigator.language, {
      numeric: true,
    }),
  );
  const schedules = contract.schedules ?? [];
  const updateActiveRecord = (patch: Partial<ContractRecord>) => {
    if (!activeRecord) return;
    dispatch(
      updateRecordInActiveContract({
        recordId: activeRecord.id,
        patch,
      }),
    );
  };

  const handleAddField = () => {
    if (!canEdit || !activeRecord) return;
    const newField: ContractField = {
      id: crypto.randomUUID(),
      order: activeRecord.fields.length,
      name: `field_${activeRecord.fields.length + 1}`,
      target_name: "",
      field_type: "string",
      required: false,
      nullable: true,
      sensitivity: "none",
      business_note: "",
      technical_note: "",
      validation_rules: {},
      sample_config: {},
      is_deprecated: false,
    };
    dispatch(
      addFieldToRecord({
        recordId: activeRecord.id,
        field: newField,
        insertAt: null,
      }),
    );
  };

  const handleAddSheet = () => {
    if (!canEdit || contract.format !== "excel") return;
    let sheetNumber = 1;
    while (
      contract.records.some((record) => record.name === `Sheet${sheetNumber}`)
    ) {
      sheetNumber += 1;
    }
    const record: ContractRecord = {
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

  const handleGenerateSample = async () => {
    if (!canEdit || !activeRecord) {
      return;
    }

    await dispatch(generateContractSample({ recordId: activeRecord.id }));
  };

  const startSheetRename = (record: ContractRecord) => {
    dispatch(setActiveRecordId(record.id));
    setRenamingRecordId(record.id);
    setSheetNameDraft(record.name);
  };

  const finishSheetRename = (record: ContractRecord) => {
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

  const handleRemoveSheet = (record: ContractRecord) => {
    if (!canEdit || contract.records.length <= 1) return;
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

  const handleCopyAsDraft = async () => {
    if (!canCreateContract || isDirty || isSaving) return;
    const result = await dispatch(cloneContract(contract.id));
    if (cloneContract.fulfilled.match(result)) {
      navigate(`/contracts/${result.payload.id}`);
    }
  };

  const handleCreateDraftVersion = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    const version = newVersionLabel.trim();
    if (!version || !canCreateContract || isDirty || isSaving) return;
    const result = await dispatch(
      createDraftVersion({ id: contract.id, version }),
    );
    if (createDraftVersion.fulfilled.match(result)) {
      setShowVersionDialog(false);
      setNewVersionLabel("");
      navigate(`/contracts/${result.payload.id}`);
    }
  };

  const handlePublishVersion = async () => {
    if (!canEditContract || isSaving) return;
    if (isDirty) {
      const saved = await dispatch(saveContractTree(contract));
      if (!saveContractTree.fulfilled.match(saved)) return;
    }
    await dispatch(publishContractVersion(contract.id));
  };

  const handleAddSchedule = () => {
    if (!canEdit) return;
    const schedule: ContractSchedule = {
      id: crypto.randomUUID(),
      name: `Schedule ${schedules.length + 1}`,
      cadence: "daily",
      timezone: "UTC",
      cron_expression: "",
      schedule_config: {},
      is_active: true,
    };
    dispatch(patchActiveContractMeta({ schedules: [...schedules, schedule] }));
  };

  const updateSchedule = (
    scheduleId: string,
    patch: Partial<ContractSchedule>,
  ) => {
    dispatch(
      patchActiveContractMeta({
        schedules: schedules.map((schedule) =>
          schedule.id === scheduleId ? { ...schedule, ...patch } : schedule,
        ),
      }),
    );
  };

  const removeSchedule = (scheduleId: string) => {
    const schedule = schedules.find((item) => item.id === scheduleId);
    if (
      schedule &&
      !window.confirm(`Remove the "${schedule.name}" delivery schedule?`)
    ) {
      return;
    }
    dispatch(
      patchActiveContractMeta({
        schedules: schedules.filter((schedule) => schedule.id !== scheduleId),
      }),
    );
  };

  return (
    <div className="flex h-full flex-col">
      {error && (
        <div
          role="alert"
          className="border-b border-red-200 bg-red-50 px-6 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}
      <div className="sticky top-0 z-30 shrink-0 border-b border-slate-200 bg-white px-4 py-2 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2.5">
          <select
            aria-label="Select specification contract"
            value={contract.id}
            onChange={(event) => {
              if (
                isDirty &&
                !window.confirm(
                  "Discard your unsaved changes and switch contracts?",
                )
              ) {
                return;
              }
              navigate(`/contracts/${event.target.value}`);
            }}
            className="max-w-[240px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 focus:border-indigo-500 focus:outline-none"
          >
            {contracts.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
          <span className="inline-flex items-center gap-1">
            <span className="font-mono text-[11px] font-semibold">
              v{contract.version} ·
            </span>
            <ContractStatusBadge status={contract.status} />
          </span>
          <select
            aria-label="Assign client or partner"
            disabled={!canEdit}
            value={contract.party ?? ""}
            onChange={(event) =>
              dispatch(
                patchActiveContractMeta({
                  party: event.target.value || null,
                }),
              )
            }
            className="max-w-[240px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
          >
            <option value="">No party linked</option>
            {parties.map((party) => (
              <option key={party.id} value={party.id}>
                {party.name} ({party.code})
              </option>
            ))}
          </select>
          {(canCreateContract || canEditContract) && (
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                disabled={!canCreateContract || isDirty || isSaving}
                onClick={() => {
                  setNewVersionLabel(suggestNextVersion(contract.version));
                  setShowVersionDialog(true);
                }}
                title={
                  isDirty
                    ? "Save changes before creating a new version"
                    : "Create a draft version while preserving this version's status"
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <GitBranch className="h-3.5 w-3.5" />
                New draft version
              </button>
              {contract.status !== "active" && (
                <button
                  type="button"
                  disabled={!canEditContract || isSaving}
                  onClick={handlePublishVersion}
                  title={
                    isDirty
                      ? "Save changes before publishing"
                      : "Publish this version and retire the previous published version"
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Publish version
                </button>
              )}
              <button
                type="button"
                disabled={!canCreateContract || isDirty || isSaving}
                title={
                  isDirty
                    ? "Save changes before copying this contract"
                    : "Create a separate draft copy"
                }
                onClick={handleCopyAsDraft}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy as New Contract
              </button>
              <button
                type="button"
                disabled={
                  !canEditContract ||
                  !isDirty ||
                  isSaving ||
                  hasInvalidSheetName ||
                  hasInvalidFormatConfig ||
                  hasInvalidVersion
                }
                onClick={() => dispatch(saveContractTree(contract))}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-40"
              >
                <Save className="h-4 w-4" />
                {isSaving ? "Saving..." : isDirty ? "Save Changes" : "Saved"}
              </button>
            </div>
          )}
        </div>
        <nav
          aria-label="Specification workflow"
          className="mx-auto mt-2 flex max-w-[1440px] items-end gap-5 overflow-x-auto"
        >
          <button
            type="button"
            {...(activeWorkspaceTab === "builder"
              ? { "aria-current": "page" as const }
              : {})}
            onClick={() => setActiveWorkspaceTab("builder")}
            className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-1 pb-2 text-xs font-semibold ${
              activeWorkspaceTab === "builder"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            1. Visual Spec Builder
            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
              {activeRecord?.fields.length ?? 0}
            </span>
          </button>
          <button
            type="button"
            {...(activeWorkspaceTab === "sample"
              ? { "aria-current": "page" as const }
              : {})}
            onClick={() => setActiveWorkspaceTab("sample")}
            className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-1 pb-2 text-xs font-semibold ${
              activeWorkspaceTab === "sample"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            2. Test & Sample Generator
            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
              {activeRecord?.fields.length ?? 0}
            </span>
          </button>

          <button
            type="button"
            {...(activeWorkspaceTab === "versions"
              ? { "aria-current": "page" as const }
              : {})}
            onClick={() => setActiveWorkspaceTab("versions")}
            className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-1 pb-2 text-xs font-semibold ${
              activeWorkspaceTab === "versions"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            3. Versions &amp; History
            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
              {familyVersions.length}
            </span>
          </button>
        </nav>
      </div>
      {/* Top Contract Metadata Bar */}
      <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex flex-wrap items-center gap-3">
            <FormInput
              type="text"
              disabled={!canEdit}
              value={contract.title}
              onChange={(e) =>
                dispatch(patchActiveContractMeta({ title: e.target.value }))
              }
              className="max-w-full rounded-lg border-transparent px-1.5 py-1 text-lg font-semibold"
            />

            <label className="space-y-1">
              <span className="block text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                Status
              </span>
              <ContractStatusBadge status={contract.status} />
            </label>
            <div className="space-y-1">
              <span className="block text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                Version
              </span>
              {familyVersions.length > 1 ? (
                <select
                  aria-label="Select contract version"
                  value={contract.id}
                  onChange={(event) => {
                    if (
                      isDirty &&
                      !window.confirm(
                        "Discard your unsaved changes and switch versions?",
                      )
                    ) {
                      return;
                    }
                    navigate(`/contracts/${event.target.value}`);
                  }}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-700"
                >
                  {familyVersions.map((item) => (
                    <option key={item.id} value={item.id}>
                      v{item.version} · {getContractStatusLabel(item.status)}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="block rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-700">
                  v{contract.version}
                </span>
              )}
            </div>
            <FormField label="File format" className="space-y-1">
              <FormSelect
                aria-label="File format"
                disabled={!canEdit}
                value={contract.format}
                onChange={(event) =>
                  dispatch(
                    patchActiveContractMeta({
                      format: event.target.value as ContractFormat,
                    }),
                  )
                }
                options={options?.formats ?? []}
                className="px-2.5 py-1.5 text-xs font-semibold"
              />
            </FormField>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFileSettings((visible) => !visible)}
              className={`inline-flex max-w-full items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                showFileSettings
                  ? "border-amber-300 bg-amber-50 text-amber-900"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <FileCode2 className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span className="max-w-[280px] truncate font-mono">
                {contract.filename_pattern || "Configure filename pattern"}
              </span>
              <span aria-hidden="true">{showFileSettings ? "−" : "+"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRecordNotes((visible) => !visible)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                showRecordNotes
                  ? "border-indigo-300 bg-indigo-50 text-indigo-900"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <MessageSquareText className="h-3.5 w-3.5 text-indigo-600" />
              Sheet notes
            </button>
            <button
              type="button"
              onClick={() => setShowContractDetails((visible) => !visible)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                showContractDetails
                  ? "border-slate-300 bg-white text-slate-900"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              Specification details
              <span aria-hidden="true">{showContractDetails ? "−" : "+"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowDeliverySettings((visible) => !visible)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                showDeliverySettings
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Upload className="h-3.5 w-3.5 text-emerald-600" />
              Delivery
              <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] text-slate-600">
                {schedules.length}
              </span>
              <span aria-hidden="true">{showDeliverySettings ? "−" : "+"}</span>
            </button>
            {contract.description && (
              <span className="min-w-0 flex-1 truncate text-xs text-slate-500">
                {contract.description}
              </span>
            )}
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

          {showRecordNotes && activeRecord && (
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

          {(showContractDetails || showDeliverySettings) && (
            <div className="mt-3 space-y-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              {showContractDetails && (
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
                      {options?.encodings.map((option) => (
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
                      {options?.delivery_methods.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              {showContractDetails &&
                (contract.format === "csv" || contract.format === "txt") &&
                activeRecord && (
                  <DelimitedTextSettings
                    record={activeRecord}
                    canEdit={canEdit}
                    onUpdateRecord={updateActiveRecord}
                  />
                )}
              {showContractDetails &&
                (contract.format === "csv" ||
                  contract.format === "txt" ||
                  contract.format === "json") && (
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
                      {options?.line_endings.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

              {showDeliverySettings && (
                <section
                  aria-labelledby="delivery-schedules-heading"
                  className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2
                        id="delivery-schedules-heading"
                        className="text-sm font-semibold text-slate-800"
                      >
                        Delivery schedule
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        Set when this contract should be delivered or checked.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={handleAddSchedule}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add schedule
                    </button>
                  </div>
                  {schedules.length === 0 ? (
                    <p className="rounded-md border border-dashed border-slate-300 bg-white px-3 py-4 text-center text-xs text-slate-500">
                      No schedule configured. Add one if delivery is expected on
                      a recurring cadence.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {schedules.map((schedule) => (
                        <div
                          key={schedule.id}
                          className="grid gap-2 rounded-md border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-4"
                        >
                          <label className="space-y-1">
                            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                              Name
                            </span>
                            <input
                              disabled={!canEdit}
                              value={schedule.name}
                              onChange={(event) =>
                                updateSchedule(schedule.id, {
                                  name: event.target.value,
                                })
                              }
                              className="w-full rounded border border-slate-200 px-2 py-1.5 text-xs disabled:bg-slate-50"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                              Cadence
                            </span>
                            <select
                              disabled={!canEdit}
                              value={schedule.cadence}
                              onChange={(event) =>
                                updateSchedule(schedule.id, {
                                  cadence: event.target
                                    .value as ContractSchedule["cadence"],
                                })
                              }
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs disabled:bg-slate-50"
                            >
                              {options?.cadences.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="space-y-1">
                            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                              Timezone
                            </span>
                            <input
                              disabled={!canEdit}
                              value={schedule.timezone}
                              onChange={(event) =>
                                updateSchedule(schedule.id, {
                                  timezone: event.target.value,
                                })
                              }
                              placeholder="UTC"
                              className="w-full rounded border border-slate-200 px-2 py-1.5 text-xs disabled:bg-slate-50"
                            />
                          </label>
                          <div className="flex items-end justify-between gap-2">
                            {schedule.cadence === "cron" ? (
                              <label className="min-w-0 flex-1 space-y-1">
                                <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                  Cron expression
                                </span>
                                <input
                                  disabled={!canEdit}
                                  value={schedule.cron_expression ?? ""}
                                  onChange={(event) =>
                                    updateSchedule(schedule.id, {
                                      cron_expression: event.target.value,
                                    })
                                  }
                                  placeholder="0 8 * * 1"
                                  className="w-full rounded border border-slate-200 px-2 py-1.5 font-mono text-xs disabled:bg-slate-50"
                                />
                              </label>
                            ) : (
                              <span className="min-w-0 flex-1" />
                            )}
                            <label className="flex shrink-0 items-center gap-2 pb-1 text-xs text-slate-700">
                              <input
                                type="checkbox"
                                disabled={!canEdit}
                                checked={schedule.is_active}
                                onChange={(event) =>
                                  updateSchedule(schedule.id, {
                                    is_active: event.target.checked,
                                  })
                                }
                              />
                              Enabled
                            </label>
                            <button
                              type="button"
                              disabled={!canEdit}
                              aria-label={`Remove ${schedule.name}`}
                              onClick={() => removeSchedule(schedule.id)}
                              className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
          {(hasInvalidVersion ||
            hasInvalidSheetName ||
            hasInvalidFormatConfig) && (
            <p
              role="alert"
              className="mt-1 text-[11px] font-medium text-red-700"
            >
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

      {activeWorkspaceTab === "builder" && (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
            {activeRecord &&
              (contract.format === "json" ? (
                <JsonSchemaBuilder
                  record={activeRecord}
                  canEdit={canEdit}
                  onUpdateRecord={updateActiveRecord}
                  onUpdateField={(fieldId, patch) =>
                    dispatch(
                      updateFieldInActiveContract({
                        recordId: activeRecord.id,
                        fieldId,
                        patch,
                      }),
                    )
                  }
                  onDeleteField={(fieldId) =>
                    dispatch(
                      removeFieldFromRecord({
                        recordId: activeRecord.id,
                        fieldId,
                      }),
                    )
                  }
                  onAddField={handleAddField}
                />
              ) : contract.format === "txt" || contract.format === "csv" ? (
                <DelimitedTextBuilder
                  record={activeRecord}
                  canEdit={canEdit}
                  onUpdateField={(fieldId, patch) =>
                    dispatch(
                      updateFieldInActiveContract({
                        recordId: activeRecord.id,
                        fieldId,
                        patch,
                      }),
                    )
                  }
                  onDeleteField={(fieldId) =>
                    dispatch(
                      removeFieldFromRecord({
                        recordId: activeRecord.id,
                        fieldId,
                      }),
                    )
                  }
                  onAddField={handleAddField}
                  onReorderFields={(orderedFieldIds) =>
                    dispatch(
                      reorderFieldsInRecord({
                        recordId: activeRecord.id,
                        orderedFieldIds,
                      }),
                    )
                  }
                />
              ) : (
                <SpecificationFieldTable
                  record={activeRecord}
                  canEdit={canEdit}
                  onUpdateField={(fieldId, patch) =>
                    dispatch(
                      updateFieldInActiveContract({
                        recordId: activeRecord.id,
                        fieldId,
                        patch,
                      }),
                    )
                  }
                  onDeleteField={(fieldId) =>
                    dispatch(
                      removeFieldFromRecord({
                        recordId: activeRecord.id,
                        fieldId,
                      }),
                    )
                  }
                  onAddField={handleAddField}
                  onReorderFields={(orderedFieldIds) =>
                    dispatch(
                      reorderFieldsInRecord({
                        recordId: activeRecord.id,
                        orderedFieldIds,
                      }),
                    )
                  }
                />
              ))}
          </div>
        </div>
      )}

      {activeWorkspaceTab === "versions" ? (
        <ContractVersionHistory
          contract={contract}
          versions={familyVersions}
          isDirty={isDirty}
        />
      ) : activeWorkspaceTab === "sample" ? (
        <TestSampleGeneratorTab
          contract={contract}
          canEdit={canEdit}
          onGenerateSample={handleGenerateSample}
        />
      ) : null}
      {showVersionDialog && (
        <DraftVersionDialog
          version={newVersionLabel}
          onChangeVersion={setNewVersionLabel}
          onClose={() => setShowVersionDialog(false)}
          onSubmit={handleCreateDraftVersion}
        />
      )}
    </div>
  );
};
