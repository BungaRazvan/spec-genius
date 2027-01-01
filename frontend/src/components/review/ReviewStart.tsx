import React from "react";

import type { Contract } from "@/types/contract";

interface ReviewStartProps {
  contract: Contract;
  canManage: boolean;
  busy: boolean;
  onStart: () => void;
}

export const ReviewStart = (props: ReviewStartProps) => {
  const { contract, canManage, busy, onStart } = props;
  const isDraft = contract.status === "draft";

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="text-sm font-bold text-foreground">Client review</h2>
      <p className="mt-1 text-xs text-soft">
        Invite your client to comment, suggest changes, test sample files and
        sign off this draft. They see only this contract, without team notes or
        delivery settings.
      </p>

      {canManage && isDraft ? (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={onStart}
            className="mt-3 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-brand-foreground disabled:opacity-50"
          >
            Start review
          </button>
        </>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">
          {isDraft
            ? "You do not have permission to start a review."
            : "Create a draft version to start a review."}
        </p>
      )}
    </section>
  );
};
