import React from "react";

import type { ReviewMember, TeamReview, WaitingOn } from "@/types/review";

export const WAITING: Record<WaitingOn, { label: string; style: string }> = {
  team: { label: "Waiting on your team", style: "bg-amber-100 text-amber-900" },
  client: { label: "Waiting on the client", style: "bg-sky-100 text-sky-900" },
  nobody: { label: "Both approved", style: "bg-emerald-100 text-emerald-900" },
};

interface ReviewHeaderProps {
  review: TeamReview;
  members: ReviewMember[];
  disabled: boolean;
  onOwner: (id: string) => void;
}

export const ReviewHeader = (props: ReviewHeaderProps) => {
  const { review, members, disabled, onOwner } = props;
  const waiting = WAITING[review.waiting_on];

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-bold text-slate-900">
          {review.status === "open" ? "Review open" : "Published after review"}
        </h2>
        {review.status === "open" && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${waiting.style}`}
          >
            {waiting.label}
          </span>
        )}
      </div>
      <label className="flex items-center gap-2 text-xs text-slate-600">
        Owner
        <select
          value={review.owner ?? ""}
          disabled={disabled}
          onChange={(event) => onOwner(event.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
        >
          {!review.owner && <option value="">No one</option>}
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </select>
      </label>
    </header>
  );
};
