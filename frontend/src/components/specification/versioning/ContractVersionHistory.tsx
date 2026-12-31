import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../../../lib/api";

import {
  ChangeImpact,
  ContractDiffResponse,
  ContractVersionHistoryProps,
} from "../types";
import { ContractVersionHistoryTimeline } from "../versioning/ContractVersionHistoryTimeline";
import ContractVersionHistoryChanges from "./ContractVersionHistoryChanges";

export const ContractVersionHistory = (props: ContractVersionHistoryProps) => {
  const { contract, versions, isDirty } = props;
  const { id, version, status } = contract;
  const navigate = useNavigate();

  // Latest version at the top
  const orderedVersions = useMemo(
    () =>
      [...versions].sort((a, b) =>
        b.version.localeCompare(a.version, navigator.language, {
          numeric: true,
        }),
      ),
    [versions],
  );

  const initialPreviousId = useMemo(() => {
    const idx = orderedVersions.findIndex((v) => v.id === contract.id);
    const previous =
      idx >= 0 && idx + 1 < orderedVersions.length
        ? orderedVersions[idx + 1]
        : orderedVersions.find((v) => v.id !== contract.id);

    return previous?.id ?? "";
  }, [contract.id, orderedVersions]);

  const [targetId, setTargetId] = useState<string>(contract.id);
  const [baseId, setBaseId] = useState<string>(initialPreviousId);
  const [impactFilter, setImpactFilter] = useState<ChangeImpact | "all">("all");
  const [diffData, setDiffData] = useState<ContractDiffResponse | null>(null);
  const [diffLoading, setDiffLoading] = useState(false);
  const [diffError, setDiffError] = useState<string | null>(null);
  const [copiedGuide, setCopiedGuide] = useState(false);

  useEffect(() => {
    setTargetId(contract.id);
    setBaseId(initialPreviousId);
  }, [contract.id, initialPreviousId]);

  useEffect(() => {
    if (!targetId) return;

    let cancelled = false;
    setDiffLoading(true);
    setDiffError(null);

    const query = baseId ? `?against=${encodeURIComponent(baseId)}` : "";

    apiFetch<ContractDiffResponse>(`/api/contracts/${targetId}/diff/${query}`)
      .then((data) => {
        if (!cancelled) setDiffData(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setDiffError(
            err instanceof Error
              ? err.message
              : "Could not load version changes.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setDiffLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [targetId, baseId]);

  const visibleChanges = useMemo(() => {
    if (!diffData) {
      return [];
    }

    if (impactFilter === "all") {
      return diffData.changes;
    }

    return diffData.changes.filter((c) => c.impact === impactFilter);
  }, [diffData, impactFilter]);

  const handleOpenVersion = (id: string) => {
    if (
      id !== contract.id &&
      isDirty &&
      !window.confirm("Discard your unsaved changes and open this version?")
    ) {
      return;
    }

    navigate(`/contracts/${id}`);
  };

  const handleCopyGuide = async () => {
    if (!diffData) return;

    const lines = [
      `# Changes: ${diffData.base ? `v${diffData.base.version}` : "Initial"} -> v${diffData.target.version}`,
      diffData.target.updated_by
        ? `Last updated by: ${diffData.target.updated_by}`
        : "",
      `Breaking: ${diffData.summary.breaking} | Additive: ${diffData.summary.additive} | Notes: ${diffData.summary.note}`,
      "",
      ...diffData.changes.map(
        (c) =>
          `- [${c.impact.toUpperCase()}] ${
            c.record_name ? `${c.record_name} / ` : ""
          }${c.field_name ? `${c.field_name}: ` : ""}${c.summary}`,
      ),
    ].filter(Boolean);

    await navigator.clipboard.writeText(lines.join("\n"));

    setCopiedGuide(true);
    setTimeout(() => setCopiedGuide(false), 1800);
  };

  return (
    <main className="flex-1 overflow-y-auto bg-slate-50/70 p-4 sm:p-6">
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* Left column: Latest-first Version Timeline */}
        <ContractVersionHistoryTimeline
          contract={contract}
          orderedVersions={orderedVersions}
          handleOpenVersion={handleOpenVersion}
        />

        {/* Right column: Changes & Diff */}
        <ContractVersionHistoryChanges
          baseId={baseId}
          targetId={targetId}
          orderedVersions={orderedVersions}
          diffData={diffData}
          diffLoading={diffLoading}
          diffError={diffError}
          impactFilter={impactFilter}
          setBaseId={setBaseId}
          setTargetId={setTargetId}
          setImpactFilter={setImpactFilter}
          handleCopyGuide={handleCopyGuide}
          copiedGuide={copiedGuide}
          visibleChanges={visibleChanges}
        />
      </div>
    </main>
  );
};
