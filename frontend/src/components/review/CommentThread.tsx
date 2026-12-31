import React, { useState } from "react";

import type { ContractRecord } from "@/types/contract";
import type { ReviewComment } from "@/types/review";

export interface CommentAnchor {
  record_lineage: string | null;
  field_lineage: string | null;
}

export const FILE_ANCHOR: CommentAnchor = {
  record_lineage: null,
  field_lineage: null,
};

const anchorValue = (anchor: CommentAnchor) =>
  `${anchor.record_lineage ?? ""}|${anchor.field_lineage ?? ""}`;

type AnchoredRecord = ContractRecord & { lineage_id?: string };

/** The whole file, each record, and each field, as choices for a comment. */
const anchorChoices = (records: AnchoredRecord[]) => [
  { label: "Whole file", anchor: FILE_ANCHOR },
  ...records.flatMap((record) => [
    {
      label: `${record.name} (record)`,
      anchor: {
        record_lineage: record.lineage_id ?? null,
        field_lineage: null,
      },
    },
    ...record.fields.map((field) => ({
      label: `${record.name} · ${field.name}`,
      anchor: {
        record_lineage: record.lineage_id ?? null,
        field_lineage:
          (field as typeof field & { lineage_id?: string }).lineage_id ?? null,
      },
    })),
  ]),
];

interface CommentThreadProps {
  comments: ReviewComment[];
  records: AnchoredRecord[];
  anchor: CommentAnchor;
  onAnchorChange: (anchor: CommentAnchor) => void;
  /** Offer "share with the client"; a client's comments are always shared. */
  canShare?: boolean;
  canPost: boolean;
  onPost: (
    body: string,
    anchor: CommentAnchor,
    shared: boolean,
  ) => Promise<void>;
}

export const CommentThread = (props: CommentThreadProps) => {
  const { comments, records, anchor, canShare, canPost } = props;
  const [body, setBody] = useState("");
  const [shared, setShared] = useState(false);
  const [posting, setPosting] = useState(false);
  const choices = anchorChoices(records);

  const label = (comment: ReviewComment) =>
    choices.find(
      (choice) =>
        choice.anchor.field_lineage === comment.field_lineage &&
        (comment.field_lineage !== null ||
          choice.anchor.record_lineage === comment.record_lineage),
    )?.label ?? "Removed item";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!body.trim() || posting) return;

    setPosting(true);

    try {
      await props.onPost(body.trim(), anchor, shared);
      setBody("");
    } finally {
      setPosting(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="text-sm font-bold text-slate-900">Comments</h2>

      <ul className="mt-3 space-y-2">
        {comments.length === 0 && (
          <li className="text-xs text-slate-500">No comments yet.</li>
        )}
        {comments.map((comment) => (
          <li
            key={comment.id}
            className="rounded-lg border border-slate-200 bg-slate-50 p-3"
          >
            <p className="text-[11px] text-slate-500">
              <strong className="text-slate-800">{comment.author_name}</strong>
              {comment.from_client ? " (client)" : ""} on {label(comment)}
              {canShare && comment.visibility === "internal"
                ? " · team only"
                : ""}
              {" · "}
              {new Date(comment.created_at).toLocaleString()}
            </p>
            <p className="mt-1 whitespace-pre-wrap text-xs text-slate-800">
              {comment.body}
            </p>
          </li>
        ))}
      </ul>

      {canPost && (
        <form onSubmit={submit} className="mt-3 space-y-2">
          <select
            aria-label="Comment about"
            value={anchorValue(anchor)}
            onChange={(event) =>
              props.onAnchorChange(
                choices.find(
                  (choice) =>
                    anchorValue(choice.anchor) === event.target.value,
                )?.anchor ?? FILE_ANCHOR,
              )
            }
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            {choices.map((choice) => (
              <option
                key={anchorValue(choice.anchor)}
                value={anchorValue(choice.anchor)}
              >
                {choice.label}
              </option>
            ))}
          </select>
          <textarea
            aria-label="Comment"
            rows={3}
            maxLength={5000}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            className="block w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
          />
          <div className="flex items-center justify-between gap-2">
            {canShare ? (
              <label className="flex items-center gap-1.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={shared}
                  onChange={(event) => setShared(event.target.checked)}
                />
                Share with the client
              </label>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={!body.trim() || posting}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              Post comment
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
