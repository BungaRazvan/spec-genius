import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { WAITING } from "@/components/review/ReviewHeader";
import { apiFetchRequired } from "@/lib/api";
import { useAppSelector } from "@/lib/hooks";
import { extractError } from "@/lib/utils";
import {
  selectActiveTenant,
  selectCurrentUser,
} from "@/store/auth/selectors";
import type { ReviewSummary } from "@/types/review";

export const ReviewsPage = () => {
  const user = useAppSelector(selectCurrentUser);
  const workspace = useAppSelector(selectActiveTenant)?.slug;
  const [reviews, setReviews] = useState<ReviewSummary[] | null>(null);
  const [mine, setMine] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setReviews(null);
    apiFetchRequired<ReviewSummary[]>("/api/contracts/reviews/")
      .then((data) => current && setReviews(data))
      .catch((err) => current && setError(extractError(err)));

    return () => {
      current = false;
    };
  }, [workspace]);

  const shown = (reviews ?? []).filter(
    (item) => !mine || item.owner_id === String(user?.id),
  );

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-bold text-foreground">Reviews</h1>
          <label className="flex items-center gap-2 text-xs text-body">
            <input
              type="checkbox"
              checked={mine}
              onChange={(event) => setMine(event.target.checked)}
            />
            Only the ones I own
          </label>
        </div>

        {error && (
          <p role="alert" className="text-xs text-rose-700">
            {error}
          </p>
        )}
        {!error && !reviews && (
          <p className="text-xs text-muted-foreground">Loading reviews…</p>
        )}
        {reviews && shown.length === 0 && (
          <p className="text-xs text-muted-foreground">
            No open reviews. Start one from a draft contract's review tab.
          </p>
        )}

        {shown.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-left text-xs">
              <thead className="text-muted-foreground">
                <tr>
                  {["Contract", "Party", "Owner", "Status", "Open threads"].map(
                    (title) => (
                      <th key={title} className="px-4 py-2 font-medium">
                        {title}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {shown.map((item) => (
                  <tr key={item.id} className="border-t border-line-faint">
                    <td className="px-4 py-2.5">
                      <Link
                        to={`/contracts/${item.contract_id}?tab=review`}
                        className="font-semibold text-brand-700"
                      >
                        {item.title} · v{item.version}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">{item.party_name ?? "—"}</td>
                    <td className="px-4 py-2.5">{item.owner_name ?? "No one"}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${WAITING[item.waiting_on].style}`}
                      >
                        {WAITING[item.waiting_on].label}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">{item.open_threads}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
