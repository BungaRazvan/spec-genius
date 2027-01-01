import React, { createContext, useContext, useEffect, useState } from "react";
import { MessageSquare } from "lucide-react";

import { apiFetchRequired } from "@/lib/api";
import type { ContractField } from "@/types/contract";
import type { ReviewComment } from "@/types/review";

interface FieldCommentsValue {
  // Open comments, by field lineage.
  counts: Record<string, number>;
  open: (lineage: string) => void;
}

export const FieldComments = createContext<FieldCommentsValue | null>(null);

export const useFieldCommentCounts = (
  contractId: string | undefined,
  enabled: boolean,
) => {
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    setCounts({});
    if (!contractId || !enabled) return undefined;

    let current = true;
    apiFetchRequired<ReviewComment[]>(`/api/contracts/${contractId}/comments/`)
      .then((comments) => {
        if (!current || !Array.isArray(comments)) return;

        const resolved = new Set(
          comments.filter((item) => item.resolved_at).map((item) => item.id),
        );
        const next: Record<string, number> = {};

        for (const item of comments) {
          if (!item.field_lineage || resolved.has(item.parent ?? item.id)) {
            continue;
          }
          next[item.field_lineage] = (next[item.field_lineage] ?? 0) + 1;
        }

        setCounts(next);
      })
      // The counts are only a hint, so the builder works without them.
      .catch(() => {});

    return () => {
      current = false;
    };
  }, [contractId, enabled]);

  return counts;
};

/** Shown beside a field that has open comments. */
export const FieldCommentCount = ({ field }: { field: ContractField }) => {
  const comments = useContext(FieldComments);
  const count = field.lineage_id ? comments?.counts[field.lineage_id] : 0;

  if (!comments || !count) return null;

  return (
    <button
      type="button"
      aria-label={`${count} open comments on ${field.name}`}
      onClick={(event) => {
        event.stopPropagation();
        comments.open(field.lineage_id!);
      }}
      className="mt-0.5 inline-flex items-center gap-1 px-1.5 text-[11px] font-semibold text-indigo-700"
    >
      <MessageSquare className="h-3 w-3" />
      {count}
    </button>
  );
};
