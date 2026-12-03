import React from "react";
import { getContractStatusLabel } from "../ContractStatusBadge";
import { ContractStatus } from "@/src/types/contract";
import { Check, Copy } from "lucide-react";
import { formatReadableValue, formatValue, hasMeaningfulValue } from "../utils";
import type {
  ContractDiffChange,
  ContractDiffResponse,
  ImpactFilter,
  OrderedVersions,
} from "../types";

interface ContractVersionHistoryChangesProps {
  baseId: string;
  targetId: string;
  orderedVersions: OrderedVersions;
  diffData: ContractDiffResponse | null;
  diffLoading: boolean;
  diffError: string | null;
  impactFilter: ImpactFilter;
  setBaseId: (id: string) => void;
  setTargetId: (id: string) => void;
  setImpactFilter: (filter: ImpactFilter) => void;
  handleCopyGuide: () => void;
  copiedGuide: boolean;
  visibleChanges: ContractDiffChange[];
}

interface CompareVersionsHeaderProps {
  baseId: string;
  targetId: string;
  orderedVersions: OrderedVersions;
  impactFilter: ImpactFilter;
  setBaseId: (id: string) => void;
  setTargetId: (id: string) => void;
  setImpactFilter: (filter: ImpactFilter) => void;
  handleCopyGuide: () => void;
  copiedGuide: boolean;
  diffData: ContractDiffResponse | null;
}

interface ContractDiffProps {
  change: ContractDiffChange;
  idx: number;
}

const CompareVersionsHeader = (props: CompareVersionsHeaderProps) => {
  const {
    baseId,
    targetId,
    orderedVersions,
    impactFilter,
    setBaseId,
    setTargetId,
    setImpactFilter,
    handleCopyGuide,
    copiedGuide,
    diffData,
  } = props;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700">Compare:</span>
          <select
            aria-label="Baseline version"
            value={baseId}
            onChange={(e) => setBaseId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-medium text-slate-800"
          >
            <option value="">Previous version</option>
            {orderedVersions
              .filter((v) => v.id !== targetId)
              .map((v) => (
                <option key={v.id} value={v.id}>
                  v{v.version} ({getContractStatusLabel(v.status)})
                </option>
              ))}
          </select>
          <span className="text-slate-400">→</span>
          <select
            aria-label="Target version"
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-medium text-slate-800"
          >
            {orderedVersions.map((v) => (
              <option key={v.id} value={v.id}>
                v{v.version} ({getContractStatusLabel(v.status)})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleCopyGuide}
            disabled={!diffData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            {copiedGuide ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-500" />
                Copy Migration Guide
              </>
            )}
          </button>
        </div>
      </div>

      {diffData && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
          {(
            [
              ["all", `All Changes (${diffData.summary.total})`],
              ["breaking", `Breaking (${diffData.summary.breaking})`],
              ["additive", `Additive (${diffData.summary.additive})`],
              ["note", `Notes (${diffData.summary.note})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setImpactFilter(key)}
              className={`rounded-full px-3 py-1 font-semibold transition ${
                impactFilter === key
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const ContractDiff = (props: ContractDiffProps) => {
  const { change, idx } = props;

  const isBreaking = change.impact === "breaking";
  const isDocsOnly = change.impact === "note";
  const cardBorder = isBreaking
    ? "border-rose-200 bg-white"
    : isDocsOnly
      ? "border-amber-200 bg-white"
      : "border-emerald-200 bg-white";

  const isRename =
    change.scope === "field_renamed" ||
    change.scope === "record_renamed" ||
    change.scope === "title_renamed";
  const isAdd =
    change.scope === "field_added" || change.scope === "record_added";
  const isRemove =
    change.scope === "field_removed" || change.scope === "record_removed";

  const statusBadge = isRename
    ? {
        text: "~ RENAMED",
        cls: "bg-indigo-100 text-indigo-800",
      }
    : isAdd
      ? {
          text: "+ ADDED",
          cls: "bg-emerald-100 text-emerald-800",
        }
      : isRemove
        ? {
            text: "- REMOVED",
            cls: "bg-rose-100 text-rose-800",
          }
        : {
            text: "~ MODIFIED",
            cls: "bg-amber-100 text-amber-900",
          };

  const impactPill = isBreaking
    ? { text: "Breaking", cls: "bg-rose-600 text-white" }
    : isDocsOnly
      ? {
          text: "Docs / Notes",
          cls: "bg-emerald-700 text-white",
        }
      : { text: "Additive", cls: "bg-sky-700 text-white" };

  const showOld = hasMeaningfulValue(change.old_value);
  const showNew = hasMeaningfulValue(change.new_value);

  return (
    <article
      key={`${change.scope}-${change.field_name ?? idx}`}
      className={`rounded-xl border p-4 shadow-2xs ${cardBorder}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${statusBadge.cls}`}
          >
            {statusBadge.text}
          </span>
          <span className="font-mono text-xs text-slate-500">
            {change.record_name ? `${change.record_name} / ` : ""}
            <strong className="font-semibold text-slate-900">
              {change.field_name || change.scope}
            </strong>
          </span>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${impactPill.cls}`}
        >
          {impactPill.text}
        </span>
      </div>

      <p className="mt-2 text-xs text-slate-700">{change.summary}</p>

      {(showOld || showNew) && (
        <div className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
          {showOld && (
            <div className="space-y-1">
              <span className="inline-block rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-rose-800">
                Before
              </span>
              <div className="rounded border border-rose-200 bg-rose-50/80 px-2.5 py-1.5 font-mono text-[11px] text-rose-900 line-through whitespace-pre-wrap">
                {formatReadableValue(change.old_value, change.scope)}
              </div>
            </div>
          )}
          {showNew && (
            <div className="space-y-1">
              <span className="inline-block rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                After
              </span>
              <div className="rounded border border-emerald-200 bg-emerald-50/80 px-2.5 py-1.5 font-mono text-[11px] text-emerald-950 whitespace-pre-wrap">
                {formatReadableValue(change.new_value, change.scope)}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>
          {change.changed_by_name
            ? `Change Made by: ${change.changed_by_name}`
            : ""}
        </span>
        <span>
          {change.changed_at
            ? `Updated at: ${new Date(change.changed_at).toLocaleString()}`
            : ""}
        </span>
      </div>
    </article>
  );
};

const ContractVersionHistoryChanges = (
  props: ContractVersionHistoryChangesProps,
) => {
  const {
    baseId,
    targetId,
    orderedVersions,
    diffData,
    diffLoading,
    diffError,
    impactFilter,
    setBaseId,
    setTargetId,
    setImpactFilter,
    handleCopyGuide,
    copiedGuide,
    visibleChanges,
  } = props;

  return (
    <section className="space-y-4">
      <CompareVersionsHeader
        baseId={baseId}
        targetId={targetId}
        orderedVersions={orderedVersions}
        impactFilter={impactFilter}
        setBaseId={setBaseId}
        setTargetId={setTargetId}
        setImpactFilter={setImpactFilter}
        handleCopyGuide={handleCopyGuide}
        copiedGuide={copiedGuide}
        diffData={diffData}
      />

      {diffLoading && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
          Comparing versions...
        </div>
      )}

      {diffError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800"
        >
          {diffError}
        </div>
      )}

      {!diffLoading && !diffError && diffData && (
        <>
          {visibleChanges.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              {diffData.base
                ? "No differences found for this selection."
                : "No earlier version to compare against yet."}
            </div>
          ) : (
            <div className="space-y-3">
              {visibleChanges.map((change, idx) => {
                return (
                  <ContractDiff
                    key={`${change.scope}-${change.field_name ?? idx}`}
                    change={change}
                    idx={idx}
                  />
                );
              })}
            </div>
          )}

          {visibleChanges.length < diffData.changes.length && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-center text-xs text-slate-500">
              {`Showing ${visibleChanges.length} of ${diffData.changes.length} changes. Adjust the filter to see more.`}
            </div>
          )}
        </>
      )}
    </section>
  );
};

export default ContractVersionHistoryChanges;
