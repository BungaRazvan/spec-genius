import React from "react";

import { DiffValues } from "@/components/specification/versioning/DiffValues";
import { getDiffStyles } from "@/components/specification/versioning/diffStyles";
import type { ReviewChange } from "@/types/review";

const STATUS_TEXT: Record<ReviewChange["status"], string> = {
  pending: "Waiting",
  conflict: "Conflict: the draft changed here too",
  applied: "Already in the draft",
  accepted: "Accepted",
  declined: "Declined",
};

export const ChangeCard = ({
  change,
  children,
}: {
  change: ReviewChange;
  children?: React.ReactNode;
}) => {
  const styles = getDiffStyles({ ...change, category: "field" });

  return (
    <article className={`rounded-xl border p-4 ${styles.cardBorder}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${styles.statusBadge.cls}`}
        >
          {styles.statusBadge.text}
        </span>
        <span
          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${styles.impactPill.cls}`}
        >
          {styles.impactPill.text}
        </span>
        <span
          className={`text-[11px] font-semibold ${
            change.status === "conflict" ? "text-rose-700" : "text-muted-foreground"
          }`}
        >
          {STATUS_TEXT[change.status]}
        </span>
      </div>
      <p className="mt-2 text-xs font-semibold text-foreground">
        {change.record_name ? `${change.record_name}: ` : ""}
        {change.summary}
      </p>
      <DiffValues change={{ ...change, category: "field" }} />
      {children && <div className="mt-3 flex gap-2">{children}</div>}
    </article>
  );
};
