import React, { useCallback, useEffect, useRef, useState } from "react";

import { apiFetch, apiFetchRequired } from "@/lib/api";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { track } from "@/lib/telemetry/analytics";
import { extractError } from "@/lib/utils";
import {
  selectCanEditContract,
  selectCanManageTenantSettings,
} from "@/store/auth/selectors";
import { selectParties } from "@/store/contracts/selectors";
import {
  fetchContractById,
  saveContractTree,
} from "@/store/contracts/thunks";
import type { Contract } from "@/types/contract";
import type {
  ReviewChange,
  ReviewComment,
  TeamReviewResponse,
} from "@/types/review";

import { ApprovalStatus } from "./ApprovalStatus";
import { ChangeCard } from "./ChangeCard";
import { CommentAnchor, CommentThread, FILE_ANCHOR } from "./CommentThread";
import { LiveSessionPanel } from "./LiveSessionPanel";
import { ReviewHeader } from "./ReviewHeader";
import { ReviewStart } from "./ReviewStart";

const BUTTON =
  "rounded-lg border border-line-strong bg-card px-3 py-1.5 text-xs font-semibold text-body hover:bg-subtle disabled:opacity-50";
const PRIMARY =
  "rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-brand-foreground disabled:opacity-50";
const INPUT = "rounded-lg border border-line-strong px-2.5 py-1.5 text-xs";
const CARD = "rounded-xl border border-border bg-card p-4";
const HEADING = "text-sm font-bold text-foreground";
// How often to look for what the client has done.
const REFRESH_MS = 15_000;

export const ReviewTab = ({
  contract,
  isDirty,
  focusField,
}: {
  contract: Contract;
  isDirty: boolean;
  // Set when arriving from a field's comment count.
  focusField?: string | null;
}) => {
  const dispatch = useAppDispatch();
  const canEdit = useAppSelector(selectCanEditContract);
  const isAdmin = useAppSelector(selectCanManageTenantSettings);
  const base = `/api/contracts/${contract.id}`;

  const [data, setData] = useState<TeamReviewResponse | null>(null);
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [anchor, setAnchor] = useState<CommentAnchor>(() => {
    const record = contract.records.find((item) =>
      item.fields.some((field) => field.lineage_id === focusField),
    );

    return focusField && record
      ? {
          record_lineage: record.lineage_id ?? null,
          field_lineage: focusField,
        }
      : FILE_ANCHOR;
  });
  // Until someone picks, show the client's changes if any are waiting.
  const [picked, setPicked] = useState<"changes" | "discussion" | null>(
    focusField ? "discussion" : null,
  );
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const party = useAppSelector(selectParties).find(
    (item) => item.id === contract.party,
  );
  // So that a slow, older answer never replaces a newer one.
  const latest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latest.current;
    const [review, list] = await Promise.all([
      apiFetchRequired<TeamReviewResponse>(`${base}/review/`),
      apiFetchRequired<ReviewComment[]>(`${base}/comments/`),
    ]);
    if (request !== latest.current) return;
    setData(review);
    setComments(list);
  }, [base]);

  useEffect(() => {
    load().catch((err) => setError(extractError(err)));
  }, [load]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load().catch(() => {});
    }, REFRESH_MS);

    return () => clearInterval(timer);
  }, [load]);

  const contactEmail = party?.contact_email ?? "";
  const noneInvited = data?.review?.participants.length === 0;

  useEffect(() => {
    if (noneInvited && contactEmail) {
      setEmail((current) => current || contactEmail);
    }
  }, [noneInvited, contactEmail]);

  /** Runs one action, then shows where things stand. */
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError("");

    try {
      await action();
      await load();
      return true;
    } catch (err) {
      setError(extractError(err));
      await load().catch(() => {});
      return false;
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
      track("review_invite_sent");
      setLink(response.link ?? "");
      setEmail("");
      setName("");
    });
  };

  const start = () =>
    run(async () => {
      // The server checks the saved party, not the one on screen.
      if (isDirty) {
        const saved = await dispatch(saveContractTree(contract));

        if (!saveContractTree.fulfilled.match(saved)) {
          throw new Error(saved.payload ?? "Your changes could not be saved.");
        }
      }

      await post("review/");
    });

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
      track("contract_published");
      await dispatch(fetchContractById(contract.id));
    });

  if (!data) {
    return (
      <p className="p-6 text-xs text-muted-foreground">{error || "Loading review…"}</p>
    );
  }

  const { review, can_manage: canManage, members } = data;
  const open = review?.status === "open";
  const proposal = review?.proposal;
  const waitingChanges = (proposal?.changes ?? []).filter((change) =>
    ["pending", "conflict"].includes(change.status),
  ).length;
  const openThreads = comments.filter(
    (comment) => !comment.parent && !comment.resolved_at,
  ).length;
  const tab = picked ?? (waitingChanges ? "changes" : "discussion");

  const discussion = (
    <CommentThread
      comments={comments}
      records={contract.records}
      anchor={anchor}
      onAnchorChange={setAnchor}
      canShare={open && canManage}
      canPost
      members={members}
      initialField={focusField}
      onResolve={(comment, resolved) =>
        run(() =>
          apiFetch(`${base}/comments/${comment.id}/`, {
            method: "PATCH",
            body: { resolved },
          }),
        )
      }
      onDelete={(comment) => {
        if (window.confirm("Delete this comment?")) {
          run(() => remove(`comments/${comment.id}/`));
        }
      }}
      onPost={(body, about, shared, extra) =>
        run(() =>
          post("comments/", {
            body,
            ...about,
            ...extra,
            visibility: shared ? "shared" : "internal",
          }),
        )
      }
    />
  );

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
        >
          {error}
        </p>
      )}
      {review && isDirty && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          Save your changes before accepting or approving anything.
        </p>
      )}

      {!review ? (
        <>
          <ReviewStart
            contract={contract}
            canManage={canManage}
            busy={busy}
            onStart={start}
          />
          {discussion}
        </>
      ) : (
        <>
          <ReviewHeader
            review={review}
            members={members}
            disabled={busy || !open || !canManage}
            onOwner={(owner) =>
              run(() =>
                apiFetch(`${base}/review/`, {
                  method: "PATCH",
                  body: { owner },
                }),
              )
            }
          />

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="min-w-0 space-y-3">
              {open && canManage && canEdit && contract.status === "draft" && (
                <LiveSessionPanel
                  contractId={contract.id}
                  onChanged={() => load().catch(() => {})}
                />
              )}

              <div role="tablist" className="flex gap-4 border-b border-border">
                {(
                  [
                    ["changes", "Client changes", waitingChanges],
                    ["discussion", "Discussion", openThreads],
                  ] as const
                ).map(([id, label, count]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    onClick={() => setPicked(id)}
                    className={`border-b-2 px-1 pb-2 text-xs font-semibold ${
                      tab === id
                        ? "border-brand-600 text-brand-700"
                        : "border-transparent text-muted-foreground"
                    }`}
                  >
                    {label}
                    {count ? ` (${count})` : ""}
                  </button>
                ))}
              </div>

              {tab === "discussion" && discussion}

              {tab === "changes" &&
                (proposal ? (
                  <section className="space-y-2">
                    {proposal.changes.map((change) => (
                      <ChangeCard key={change.key} change={change}>
                        {open &&
                          canManage &&
                          canEdit &&
                          proposal.status === "submitted" &&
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
                  <p className="text-xs text-muted-foreground">
                    The client has not sent any changes.
                  </p>
                ))}
            </div>

            <aside className="space-y-3">
              <section className={CARD}>
                <h2 className={HEADING}>Approvals</h2>
                <div className="mt-2">
                  {review.override_reason ? (
                    <p className="text-xs text-amber-800">
                      Published without both approvals: {review.override_reason}
                    </p>
                  ) : (
                    <ApprovalStatus approvals={review.approvals} />
                  )}
                </div>
                {open && canManage && canEdit && (
                  <div className="mt-3 space-y-2">
                    <button
                      type="button"
                      disabled={busy || isDirty}
                      className={`w-full ${PRIMARY}`}
                      onClick={() =>
                        run(async () => {
                          await post("review/approval/", {
                            content_hash: review.content_hash,
                          });
                          track("review_approved");
                        })
                      }
                    >
                      Approve for the team
                    </button>
                    {review.approvals.team && (
                      <button
                        type="button"
                        disabled={busy}
                        className={`w-full ${BUTTON}`}
                        onClick={() => run(() => remove("review/approval/"))}
                      >
                        Withdraw team approval
                      </button>
                    )}
                    {isAdmin && (
                      <details className="text-xs text-soft">
                        <summary className="cursor-pointer">
                          Publish without both approvals
                        </summary>
                        <div className="mt-2 space-y-2">
                          <input
                            aria-label="Reason for publishing without both approvals"
                            placeholder="Reason"
                            value={reason}
                            onChange={(event) => setReason(event.target.value)}
                            className={`w-full ${INPUT}`}
                          />
                          <button
                            type="button"
                            disabled={busy || isDirty || !reason.trim()}
                            className={`w-full ${BUTTON}`}
                            onClick={publishAnyway}
                          >
                            Publish anyway
                          </button>
                        </div>
                      </details>
                    )}
                  </div>
                )}
              </section>

              {open && canManage && (
                <section className={CARD}>
                  <h2 className={HEADING}>Client contacts</h2>
                  <ul className="mt-2 space-y-2">
                    {review.participants.map((person) => (
                      <li key={person.id} className="text-xs text-body">
                        <p className="break-all font-semibold">
                          {person.name || person.email}
                        </p>
                        <p className="break-all text-muted-foreground">
                          {person.name ? `${person.email} · ` : ""}
                          {person.revoked
                            ? "access removed"
                            : person.joined
                              ? "joined"
                              : "invited"}
                        </p>
                        {!person.revoked && (
                          <button
                            type="button"
                            disabled={busy}
                            className="font-semibold text-rose-700"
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
                  <form onSubmit={invite} className="mt-3 space-y-2">
                    <input
                      aria-label="Client email"
                      type="email"
                      required
                      placeholder="client@example.com"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className={`w-full ${INPUT}`}
                    />
                    <input
                      aria-label="Client name"
                      placeholder="Name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      className={`w-full ${INPUT}`}
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className={`w-full ${BUTTON}`}
                    >
                      Send invite
                    </button>
                  </form>
                  {link && (
                    <p className="mt-2 break-all text-xs text-soft">
                      Invite sent. The link, if you need to pass it on yourself
                      (it still needs the code emailed to them): {link}
                    </p>
                  )}
                </section>
              )}

              {open && canManage && canEdit && (
                <button
                  type="button"
                  disabled={busy}
                  className="text-xs font-semibold text-muted-foreground hover:text-rose-700"
                  onClick={() => {
                    if (window.confirm("Close the review for the client?")) {
                      run(() => remove("review/"));
                    }
                  }}
                >
                  Close review
                </button>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
};
