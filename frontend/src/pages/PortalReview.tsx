import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  ClientEditor,
  LiveClientEditor,
  ProposalBody,
} from "@/components/portal/ClientEditor";
import { ClientFileTest } from "@/components/portal/ClientFileTest";
import {
  PortalDataModel,
  PortalWorkflow,
} from "@/components/portal/PortalDiagrams";
import { SpecView } from "@/components/portal/SpecView";
import { ApprovalStatus } from "@/components/review/ApprovalStatus";
import { ChangeCard } from "@/components/review/ChangeCard";
import {
  CommentAnchor,
  CommentThread,
  FILE_ANCHOR,
} from "@/components/review/CommentThread";
import { portalFetch, portalSend } from "@/lib/portalApi";
import { extractError } from "@/lib/utils";
import type {
  PortalDiagrams,
  PortalReview as Review,
  ReviewComment,
} from "@/types/review";

const TABS = [
  { id: "spec", label: "Specification" },
  { id: "mine", label: "Suggest changes" },
  { id: "test", label: "Test a file" },
  { id: "data_model", label: "Data model" },
  { id: "workflow", label: "Workflow" },
] as const;

const BUTTON =
  "rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-50";
const PRIMARY =
  "rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50";

export const PortalReview = () => {
  const { id } = useParams<{ id: string }>();
  const [review, setReview] = useState<Review | null>(null);
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [anchor, setAnchor] = useState<CommentAnchor>(FILE_ANCHOR);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("spec");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState(false);
  const [joined, setJoined] = useState(false);
  const [diagrams, setDiagrams] = useState<PortalDiagrams | null>(null);

  const load = useCallback(async () => {
    const [data, list, shared] = await Promise.all([
      portalFetch<Review>(`reviews/${id}/`),
      portalFetch<ReviewComment[]>(`reviews/${id}/comments/`),
      // The review is still usable if the diagrams cannot be loaded.
      portalFetch<PortalDiagrams>(`reviews/${id}/diagrams/`).catch(() => null),
    ]);
    setDiagrams(shared);
    setReview(data);
    setLive(data.live);
    setComments(list);
  }, [id]);

  useEffect(() => {
    load().catch((err) => setError(extractError(err)));
  }, [load]);

  // Notices the team opening or closing a live session.
  useEffect(() => {
    const timer = setInterval(() => {
      portalFetch<{ live: boolean }>(`reviews/${id}/live/`)
        .then((data) => setLive(data.live))
        .catch(() => {});
    }, 5000);

    return () => clearInterval(timer);
  }, [id]);

  const leave = () => {
    setJoined(false);
    load().catch((err) => setError(extractError(err)));
  };

  const act = async (
    path: string,
    method: "POST" | "PUT" | "DELETE",
    body?: unknown,
  ) => {
    setBusy(true);
    setError("");

    try {
      await portalSend(`reviews/${id}/${path}`, { method, body });
      await load();
    } catch (err) {
      const data = (err as { data?: unknown }).data;
      // Field errors have no "detail"; show what the server said.
      setError(
        data && typeof data === "object" && !("detail" in data)
          ? JSON.stringify(data)
          : extractError(err),
      );
    } finally {
      setBusy(false);
    }
  };

  if (!review) {
    return (
      <main className="mx-auto mt-20 max-w-sm text-center text-sm text-slate-600">
        {error ? `${error} Open the link from your invite email again.` : "Loading…"}
      </main>
    );
  }

  const open = review.status === "open";
  const { proposal } = review;
  const pending = (proposal?.changes ?? []).filter((change) =>
    ["pending", "conflict"].includes(change.status),
  );
  const counts = comments.reduce<Record<string, number>>((result, comment) => {
    const key = comment.field_lineage ?? "";
    result[key] = (result[key] ?? 0) + 1;
    return result;
  }, {});
  const discuss = (about: CommentAnchor) => {
    setAnchor(about);
    document
      .getElementById("portal-comments")
      ?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <main className="h-screen overflow-y-auto bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link to="/portal" className="text-xs font-semibold text-indigo-700">
              ← Shared with you
            </Link>
            <h1 className="text-lg font-bold">
              {review.contract.title} · v{review.contract.version}
            </h1>
            <p className="text-xs text-slate-500">
              {review.workspace} ·{" "}
              {open ? "In review" : "Published: nothing can be changed"}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <ApprovalStatus approvals={review.approvals} />
            {open && (
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  className={PRIMARY}
                  onClick={() =>
                    act("approval/", "POST", {
                      content_hash: review.content_hash,
                    })
                  }
                >
                  Approve this draft
                </button>
                {review.approvals.client && (
                  <button
                    type="button"
                    disabled={busy}
                    className={BUTTON}
                    onClick={() => act("approval/", "DELETE")}
                  >
                    Withdraw
                  </button>
                )}
              </div>
            )}
          </div>
        </header>

        <nav
          className="flex gap-4 border-b border-slate-200"
          hidden={joined}
        >
          {TABS.filter((item) =>
            item.id === "data_model" || item.id === "workflow"
              ? !!diagrams?.[item.id]
              : open || item.id !== "mine",
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={tab === item.id ? "page" : undefined}
              onClick={() => setTab(item.id)}
              className={`border-b-2 px-1 pb-2 text-xs font-semibold ${
                tab === item.id
                  ? "border-indigo-600 text-indigo-600"
                  : "border-transparent text-slate-500"
              }`}
            >
              {item.label}
              {item.id === "mine" && pending.length
                ? ` (${pending.length})`
                : ""}
            </button>
          ))}
        </nav>

        {open && live && !joined && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-xs text-emerald-900">
              The team has started a live session on this draft.
            </p>
            <button
              type="button"
              className={PRIMARY}
              onClick={() => setJoined(true)}
            >
              Join live session
            </button>
          </div>
        )}

        {joined && (
          <div className="space-y-3">
            <div className="flex justify-end gap-2">
              {!live && (
                <p className="text-xs text-slate-600">
                  The live session has ended.
                </p>
              )}
              <button type="button" className={BUTTON} onClick={leave}>
                Leave live session
              </button>
            </div>
            <LiveClientEditor review={review} />
          </div>
        )}

        {error && (
          <p role="alert" className="text-xs text-rose-700">
            {error}
          </p>
        )}

        {!joined && tab === "spec" && (
          <SpecView
            contract={review.contract}
            commentCounts={counts}
            onDiscuss={discuss}
          />
        )}

        {/* Stays mounted, so switching tabs keeps unsaved edits. */}
        {open && !joined && (
          <div className="space-y-3" hidden={tab !== "mine"}>
            <p className="text-xs text-slate-600">
              Change your own version, save it, then send your changes to the
              team. The team decides on each one.
            </p>
            {proposal?.draft_moved_on && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                The team has updated the draft since you started your version.
                Discard yours to start again from the latest draft.
              </p>
            )}
            <ClientEditor
              // Reloads only when the server's copy changes, so posting a
              // comment does not throw away unsaved edits.
              key={JSON.stringify(proposal?.contract ?? review.contract)}
              review={review}
              saving={busy}
              onSave={(body: ProposalBody) => act("proposal/", "PUT", body)}
            />
            {proposal && (
              <section className="space-y-2">
                <h2 className="text-sm font-bold">Your saved changes</h2>
                {proposal.changes.map((change) => (
                  <ChangeCard key={change.key} change={change} />
                ))}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={
                      busy || !pending.length || proposal.status !== "editing"
                    }
                    className={PRIMARY}
                    onClick={() => act("proposal/submit/", "POST")}
                  >
                    Send to the team
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className={BUTTON}
                    onClick={() => {
                      if (window.confirm("Discard your version?")) {
                        act("proposal/", "DELETE");
                      }
                    }}
                  >
                    Discard my version
                  </button>
                  {proposal.status === "submitted" && (
                    <span className="text-xs text-emerald-700">
                      Sent. Waiting for the team.
                    </span>
                  )}
                </div>
              </section>
            )}
          </div>
        )}

        {!joined && tab === "data_model" && diagrams?.data_model && (
          <PortalDataModel records={diagrams.data_model.records} />
        )}
        {!joined && tab === "workflow" && diagrams?.workflow && (
          <PortalWorkflow workflow={diagrams.workflow} />
        )}

        {!joined && tab === "test" && (
          <ClientFileTest review={review} onDiscuss={discuss} />
        )}

        {review.decided.length > 0 && !proposal && (
          <section className="space-y-2">
            <h2 className="text-sm font-bold">The team's answers</h2>
            {review.decided.map((change) => (
              <ChangeCard key={change.key} change={change} />
            ))}
          </section>
        )}

        <div id="portal-comments">
          <CommentThread
            comments={comments}
            records={review.contract.records}
            anchor={anchor}
            onAnchorChange={setAnchor}
            canPost={open}
            onPost={(body, about) =>
              act("comments/", "POST", { body, ...about })
            }
          />
        </div>
      </div>
    </main>
  );
};
