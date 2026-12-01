import React, { useEffect, useRef, useState } from "react";
import {
  MessageSquare,
  MessageSquareText,
  Send,
  X,
} from "lucide-react";
import { ApiError, apiFetch } from "../../lib/api";
import type {
  ContractField,
  ContractFieldDiscussionComment,
} from "../../types/contract";

interface FieldInspectorProps {
  field: ContractField;
  canEdit: boolean;
  onClose: () => void;
  onUpdate: (patch: Partial<ContractField>) => void;
}

type InspectorTab = "notes" | "rules" | "bindings";

export const FieldInspector: React.FC<FieldInspectorProps> = ({
  field,
  canEdit,
  onClose,
  onUpdate,
}) => {
  const [comments, setComments] = useState<ContractFieldDiscussionComment[]>([]);
  const [commentDraft, setCommentDraft] = useState("");
  const [discussionLoading, setDiscussionLoading] = useState(false);
  const [discussionSaving, setDiscussionSaving] = useState(false);
  const [discussionError, setDiscussionError] = useState<string | null>(null);
  const [discussionUnavailable, setDiscussionUnavailable] = useState(false);
  const [activeTab, setActiveTab] = useState<InspectorTab>("notes");
  const requestId = useRef(0);

  useEffect(() => {
    const currentRequestId = ++requestId.current;
    setComments([]);
    setCommentDraft("");
    setDiscussionError(null);
    setDiscussionUnavailable(false);
    setDiscussionSaving(false);
    setDiscussionLoading(true);

    apiFetch<ContractFieldDiscussionComment[]>(
      `/api/contracts/fields/${field.id}/notes/`,
    )
      .then((loadedComments) => {
        if (currentRequestId === requestId.current) {
          setComments(loadedComments);
        }
      })
      .catch((error: unknown) => {
        if (currentRequestId !== requestId.current) return;
        if (error instanceof ApiError && error.status === 404) {
          setDiscussionUnavailable(true);
          return;
        }
        setDiscussionError(
          error instanceof ApiError
            ? error.message
            : "Could not load the design discussion.",
        );
      })
      .finally(() => {
        if (currentRequestId === requestId.current) {
          setDiscussionLoading(false);
        }
      });

    return () => {
      if (currentRequestId === requestId.current) {
        requestId.current += 1;
      }
    };
  }, [field.id]);

  const handlePostComment = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    const body = commentDraft.trim();
    if (!body || discussionSaving || discussionUnavailable) return;

    const fieldId = field.id;
    const currentRequestId = requestId.current;
    setDiscussionSaving(true);
    setDiscussionError(null);
    try {
      const comment = await apiFetch<ContractFieldDiscussionComment>(
        `/api/contracts/fields/${fieldId}/notes/`,
        { method: "POST", body: { body } },
      );
      if (currentRequestId === requestId.current) {
        setComments((previousComments) => [...previousComments, comment]);
        setCommentDraft("");
      }
    } catch (error) {
      if (currentRequestId === requestId.current) {
        setDiscussionError(
          error instanceof ApiError
            ? error.message
            : "Could not post the design discussion comment.",
        );
      }
    } finally {
      if (currentRequestId === requestId.current) {
        setDiscussionSaving(false);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 lg:static lg:z-0 lg:w-[370px] lg:shrink-0 lg:bg-transparent"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="field-inspector-title"
        className="flex h-full w-full max-w-2xl flex-col overflow-hidden bg-white shadow-2xl sm:my-4 sm:mr-4 sm:h-[calc(100%-2rem)] sm:rounded-2xl lg:my-0 lg:mr-0 lg:h-full lg:w-full lg:max-w-none lg:rounded-none lg:shadow-none"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-700 bg-slate-900 px-5 py-4 text-white sm:px-7">
          <div>
            <h2
              id="field-inspector-title"
              className="text-sm font-bold text-white"
            >
              Field Inspector
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-300">{field.name}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("notes")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700"
            >
              <MessageSquareText className="h-3.5 w-3.5" />
              Notes &amp; discussion
            </button>
            <button
              type="button"
              aria-label="Close field details"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <nav
          aria-label="Field inspector sections"
          className="grid shrink-0 grid-cols-3 border-b border-slate-200 bg-slate-50"
        >
          {(
            [
              ["notes", "Biz & Tech Notes"],
              ["rules", "Rules"],
              ["bindings", "Bindings"],
            ] as const
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              aria-current={activeTab === tab ? "page" : undefined}
              onClick={() => setActiveTab(tab)}
              className={`border-b-2 py-2.5 text-xs font-semibold ${
                activeTab === tab
                  ? "border-indigo-600 bg-white text-indigo-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          <div className="space-y-5 text-sm">
            {activeTab === "bindings" && (
              <label className="block font-medium text-slate-700">
                Target Column / JSON Path
                <input
                  type="text"
                  disabled={!canEdit}
                  placeholder={field.name}
                  value={field.target_name}
                  onChange={(event) =>
                    onUpdate({ target_name: event.target.value })
                  }
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </label>
            )}

            {activeTab === "rules" && (
              <>
                <label className="block font-medium text-slate-700">
                  Regex Pattern
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    Optional text rule that values must match. For example,{" "}
                    <code className="font-mono">^CLM-[0-9]&#123;6&#125;$</code>{" "}
                    accepts <code className="font-mono">CLM-123456</code>.
                  </p>
                  <input
                    type="text"
                    disabled={!canEdit}
                    placeholder="e.g. ^CLM-[0-9]{6}$"
                    value={field.validation_rules.pattern ?? ""}
                    onChange={(event) =>
                      onUpdate({
                        validation_rules: {
                          ...field.validation_rules,
                          pattern: event.target.value || undefined,
                        },
                      })
                    }
                    className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
                  />
                </label>

                {(field.field_type === "date" ||
                  field.field_type === "datetime") && (
                  <label className="block font-medium text-slate-700">
                    {field.field_type === "date"
                      ? "Date Format"
                      : "Date & Time Format"}
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                      Specify how dates are written in the incoming data.
                    </p>
                    <input
                      type="text"
                      disabled={!canEdit}
                      placeholder={
                        field.field_type === "date"
                          ? "e.g. YYYY-MM-DD"
                          : "e.g. YYYY-MM-DDTHH:mm:ssZ"
                      }
                      value={field.validation_rules.format ?? ""}
                      onChange={(event) =>
                        onUpdate({
                          validation_rules: {
                            ...field.validation_rules,
                            format: event.target.value || undefined,
                          },
                        })
                      }
                      className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono"
                    />
                  </label>
                )}

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={field.nullable}
                      onChange={(event) =>
                        onUpdate({ nullable: event.target.checked })
                      }
                    />
                    Nullable
                  </label>
                  <label className="flex items-center gap-2 text-amber-700">
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={field.is_deprecated}
                      onChange={(event) =>
                        onUpdate({ is_deprecated: event.target.checked })
                      }
                    />
                    Deprecated
                  </label>
                </div>
              </>
            )}

            {activeTab === "notes" && (
              <>
                <label className="block font-medium text-slate-700">
                  Context note
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    Explain what this field means or how it is used.
                  </p>
                  <textarea
                    rows={5}
                    disabled={!canEdit}
                    placeholder="Business meaning, workflow context, or partner-specific usage..."
                    value={field.business_note}
                    onChange={(event) =>
                      onUpdate({ business_note: event.target.value })
                    }
                    className="mt-1 w-full rounded border border-slate-300 p-2"
                  />
                </label>

                <label className="block font-medium text-slate-700">
                  Technical note
                  <textarea
                    rows={5}
                    disabled={!canEdit}
                    placeholder="Parsing rules, encoding edge cases, null handling..."
                    value={field.technical_note}
                    onChange={(event) =>
                      onUpdate({ technical_note: event.target.value })
                    }
                    className="mt-1 w-full rounded border border-slate-300 p-2"
                  />
                </label>

                <section
                  id="field-notes"
                  className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 font-semibold text-slate-800">
                      <MessageSquare className="h-3.5 w-3.5" />
                      Design discussion
                    </h3>
                    <span className="text-[10px] text-slate-400">
                      {comments.length}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    Ask questions, propose changes, and keep the design
                    decisions together.
                  </p>

                  {discussionError && (
                    <p role="alert" className="mt-2 text-[11px] text-red-700">
                      {discussionError}
                    </p>
                  )}

                  <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">
                    {discussionLoading ? (
                      <p className="text-[11px] text-slate-400">
                        Loading discussion...
                      </p>
                    ) : discussionUnavailable ? (
                      <p className="rounded-md bg-amber-50 p-2.5 text-[11px] text-amber-800">
                        Save this field before starting a design discussion.
                      </p>
                    ) : comments.length === 0 ? (
                      <p className="rounded-md bg-slate-50 p-2.5 text-[11px] text-slate-500">
                        No design discussion yet.
                      </p>
                    ) : (
                      comments.map((comment) => (
                        <article
                          key={comment.id}
                          className="rounded-md border border-slate-200 bg-slate-50 p-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[11px] font-semibold text-slate-700">
                              {comment.author_name}
                            </span>
                            <time
                              dateTime={comment.created_at}
                              className="shrink-0 text-[9px] text-slate-400"
                            >
                              {new Date(comment.created_at).toLocaleString()}
                            </time>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap break-words text-[11px] leading-relaxed text-slate-600">
                            {comment.body}
                          </p>
                        </article>
                      ))
                    )}
                  </div>

                  <form onSubmit={handlePostComment} className="mt-3 space-y-2">
                    <textarea
                      rows={4}
                      maxLength={5000}
                      value={commentDraft}
                      onChange={(event) => setCommentDraft(event.target.value)}
                      disabled={discussionUnavailable}
                      placeholder="Write a design question or response..."
                      aria-label="Write a design discussion comment"
                      className="w-full resize-y rounded border border-slate-300 p-2 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={
                          !commentDraft.trim() ||
                          discussionSaving ||
                          discussionUnavailable
                        }
                        className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
                      >
                        <Send className="h-3 w-3" />
                        {discussionSaving ? "Posting..." : "Post comment"}
                      </button>
                    </div>
                  </form>
                </section>
              </>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
