import React, { useCallback, useEffect, useState } from "react";

import { apiFetch, apiFetchRequired } from "@/lib/api";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { extractError } from "@/lib/utils";
import {
  selectCanEditContract,
  selectCanManageTenantSettings,
} from "@/store/auth/selectors";
import { fetchContractById } from "@/store/contracts/thunks";
import type { Contract } from "@/types/contract";
import type {
  ReviewChange,
  ReviewComment,
  TeamReview,
  TeamReviewResponse,
} from "@/types/review";

import { ApprovalStatus } from "./ApprovalStatus";
import { ChangeCard } from "./ChangeCard";
import { CommentAnchor, CommentThread, FILE_ANCHOR } from "./CommentThread";
import { LiveSessionPanel } from "./LiveSessionPanel";

const BUTTON =
  "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const PRIMARY =
  "rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50";
const INPUT = "rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs";

export const ReviewTab = ({
  contract,
  isDirty,
}: {
  contract: Contract;
  isDirty: boolean;
}) => {
  const dispatch = useAppDispatch();
  const canEdit = useAppSelector(selectCanEditContract);
  const isAdmin = useAppSelector(selectCanManageTenantSettings);
  const base = `/api/contracts/${contract.id}`;

  const [data, setData] = useState<TeamReviewResponse | null>(null);
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [anchor, setAnchor] = useState<CommentAnchor>(FILE_ANCHOR);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [review, list] = await Promise.all([
      apiFetchRequired<TeamReviewResponse>(`${base}/review/`),
      apiFetchRequired<ReviewComment[]>(`${base}/comments/`),
    ]);
    setData(review);
    setComments(list);
  }, [base]);

  useEffect(() => {
    load().catch((err) => setError(extractError(err)));
  }, [load]);

  /** Runs one action, then shows where things stand. */
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError("");

    try {
      await action();
      await load();
    } catch (err) {
      setError(extractError(err));
      await load().catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  const post = (path: string, body?: unknown) =>
    apiFetch(`${base}/${path}`, { method: "POST", body });
  const remove = (path: string) =>
    apiFetch(`${base}/${path}`, { method: "DELETE" });

  const invite = (event: React.FormEvent) => {
    event.preventDefault();
    run(async () => {
      const response = await apiFetchRequired<TeamReviewResponse>(
        `${base}/review/invites/`,
        { method: "POST", body: { email, name } },
      );
      setLink(response.link ?? "");
      setEmail("");
      setName("");
    });
  };

  const decide = (change: ReviewChange, decision: "accepted" | "declined") =>
    run(async () => {
      await post("review/decisions/", {
        key: change.key,
        value_hash: change.value_hash,
        decision,
      });
      // The builder must hold the draft as it now is.
      await dispatch(fetchContractById(contract.id));
    });

  const publishAnyway = () =>
    run(async () => {
      await post("publish/", { override_reason: reason });
      await dispatch(fetchContractById(contract.id));
    });

  if (!data) {
    return (
      <p className="p-6 text-xs text-slate-500">{error || "Loading review…"}</p>
    );
  }

  const { review, can_manage: canManage } = data;
  const open = review?.status === "open";

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4">
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
        >
          {error}
        </p>
      )}
      {isDirty && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          Save your changes before accepting or approving anything.
        </p>
      )}

      {!review && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold text-slate-900">Client review</h2>
          <p className="mt-1 text-xs text-slate-600">
            Invite your client to comment, suggest changes, test sample files
            and sign off this draft. They see only this contract, without team
            notes or delivery settings.
          </p>
          {canManage && contract.status === "draft" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => post("review/"))}
              className={`mt-3 ${PRIMARY}`}
            >
              Start review
            </button>
          ) : (
            <p className="mt-2 text-xs text-slate-500">
              {contract.status === "draft"
                ? "You do not have permission to start a review."
                : "Create a draft version to start a review."}
            </p>
          )}
        </section>
      )}

      {review && (
        <>
          <Sharing review={review} />

          <DiagramSharing
            sharing={review.sharing}
            busy={busy}
            onChange={(name, shown) =>
              run(() =>
                apiFetch(`${base}/review/sharing/`, {
                  method: "PATCH",
                  body: { [name]: shown },
                }),
              )
            }
          />

          {open && canManage && canEdit && contract.status === "draft" && (
            <LiveSessionPanel
              contractId={contract.id}
              onChanged={() => load().catch(() => {})}
            />
          )}

          {open && canManage && (
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h2 className="text-sm font-bold text-slate-900">People</h2>
              <ul className="mt-2 space-y-1">
                {review.participants.map((person) => (
                  <li
                    key={person.id}
                    className="flex items-center justify-between gap-2 text-xs text-slate-700"
                  >
                    <span>
                      {person.name || person.email} · {person.email} ·{" "}
                      {person.revoked
                        ? "access removed"
                        : person.joined
                          ? "joined"
                          : "invited"}
                    </span>
                    {!person.revoked && (
                      <button
                        type="button"
                        disabled={busy}
                        className={BUTTON}
                        onClick={() =>
                          run(() =>
                            remove(`review/participants/${person.id}/`),
                          )
                        }
                      >
                        Remove access
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              <form onSubmit={invite} className="mt-3 flex flex-wrap gap-2">
                <input
                  aria-label="Client email"
                  type="email"
                  required
                  placeholder="client@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={INPUT}
                />
                <input
                  aria-label="Client name"
                  placeholder="Name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className={INPUT}
                />
                <button type="submit" disabled={busy} className={PRIMARY}>
                  Send invite
                </button>
              </form>
              {link && (
                <p className="mt-2 break-all text-xs text-slate-600">
                  Invite sent. The link, if you need to pass it on yourself (it
                  still needs the code emailed to them): {link}
                </p>
              )}
            </section>
          )}

          {review.proposal ? (
            <section className="space-y-2">
              <h2 className="text-sm font-bold text-slate-900">
                Client's changes
              </h2>
              {review.proposal.changes.map((change) => (
                <ChangeCard key={change.key} change={change}>
                  {open &&
                    canManage &&
                    canEdit &&
                    review.proposal?.status === "submitted" &&
                    ["pending", "conflict", "declined"].includes(
                      change.status,
                    ) && (
                      <>
                        <button
                          type="button"
                          disabled={busy || isDirty}
                          className={PRIMARY}
                          onClick={() => decide(change, "accepted")}
                        >
                          {change.status === "conflict"
                            ? "Use client's version"
                            : "Accept"}
                        </button>
                        {change.status !== "declined" && (
                          <button
                            type="button"
                            disabled={busy || isDirty}
                            className={BUTTON}
                            onClick={() => decide(change, "declined")}
                          >
                            Decline
                          </button>
                        )}
                      </>
                    )}
                </ChangeCard>
              ))}
            </section>
          ) : (
            <p className="text-xs text-slate-500">
              The client has not sent any changes.
            </p>
          )}

          {open && canManage && canEdit && (
            <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy || isDirty}
                  className={PRIMARY}
                  onClick={() =>
                    run(() =>
                      post("review/approval/", {
                        content_hash: review.content_hash,
                      }),
                    )
                  }
                >
                  Approve for the team
                </button>
                {review.approvals.team && (
                  <button
                    type="button"
                    disabled={busy}
                    className={BUTTON}
                    onClick={() => run(() => remove("review/approval/"))}
                  >
                    Withdraw team approval
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  className={BUTTON}
                  onClick={() => {
                    if (window.confirm("Close the review for the client?")) {
                      run(() => remove("review/"));
                    }
                  }}
                >
                  Close review
                </button>
              </div>
              {isAdmin && (
                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <input
                    aria-label="Reason for publishing without both approvals"
                    placeholder="Reason for publishing without both approvals"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    className={`min-w-72 flex-1 ${INPUT}`}
                  />
                  <button
                    type="button"
                    disabled={busy || isDirty || !reason.trim()}
                    className={BUTTON}
                    onClick={publishAnyway}
                  >
                    Publish anyway
                  </button>
                </div>
              )}
            </section>
          )}
        </>
      )}

      <CommentThread
        comments={comments}
        records={contract.records}
        anchor={anchor}
        onAnchorChange={setAnchor}
        canShare={open && canManage}
        canPost
        onPost={async (body, about, shared) => {
          await run(() =>
            post("comments/", {
              body,
              ...about,
              visibility: shared ? "shared" : "internal",
            }),
          );
        }}
      />
    </div>
  );
};

const Sharing = ({ review }: { review: TeamReview }) => (
  <section className="rounded-xl border border-slate-200 bg-white p-4">
    <h2 className="text-sm font-bold text-slate-900">
      {review.status === "open" ? "Review open" : "Published after review"}
    </h2>
    {review.override_reason ? (
      <p className="mt-1 text-xs text-amber-800">
        Published without both approvals: {review.override_reason}
      </p>
    ) : (
      <div className="mt-2">
        <ApprovalStatus approvals={review.approvals} />
      </div>
    )}
  </section>
);

const DIAGRAMS = [
  ["data_model", "Show the data model"],
  ["workflow", "Show the workflow"],
] as const;

const DiagramSharing = ({
  sharing,
  busy,
  onChange,
}: {
  sharing: TeamReview["sharing"] | undefined;
  busy: boolean;
  onChange: (name: "data_model" | "workflow", shown: boolean) => void;
}) => {
  if (!sharing?.can_share) return null;

  return (
    <section
      aria-labelledby="diagram-sharing-heading"
      className="rounded-xl border border-slate-200 bg-white p-4"
    >
      <h2
        id="diagram-sharing-heading"
        className="text-sm font-bold text-slate-900"
      >
        Diagrams for the client
      </h2>
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-700">
        {DIAGRAMS.map(([name, label]) => (
          <label key={name} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={sharing[name].shown}
              disabled={
                busy || (!sharing[name].available && !sharing[name].shown)
              }
              onChange={(event) => onChange(name, event.target.checked)}
            />
            {label}
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Clients see them read-only, including workflow step names and notes.
        Partner connection details are never shown.
      </p>
    </section>
  );
};
