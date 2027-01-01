import React, { useState } from "react";

import type { ContractRecord } from "@/types/contract";
import type { ReviewComment, ReviewMember } from "@/types/review";

import { MentionInput, mentionedIds } from "./MentionInput";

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

export interface PostExtra {
  parent?: string;
  mentions?: string[];
}

interface CommentThreadProps {
  comments: ReviewComment[];
  records: AnchoredRecord[];
  anchor: CommentAnchor;
  onAnchorChange: (anchor: CommentAnchor) => void;
  /** Offer "share with the client"; a client's comments are always shared. */
  canShare?: boolean;
  canPost: boolean;
  /** Teammates who can be mentioned; none for a client. */
  members?: ReviewMember[];
  /** Show only this field's threads to begin with. */
  initialField?: string | null;
  /** Left out for a client, who only sees what is resolved. */
  onResolve?: (comment: ReviewComment, resolved: boolean) => void;
  onDelete?: (comment: ReviewComment) => void;
  /** Answering false keeps what was typed. */
  onPost: (
    body: string,
    anchor: CommentAnchor,
    shared: boolean,
    extra: PostExtra,
  ) => Promise<boolean | void>;
}

const SHOW = [
  { value: "open", label: "Open" },
  { value: "resolved", label: "Resolved" },
  { value: "all", label: "All" },
] as const;

const SELECT =
  "rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700";
const SEND =
  "rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50";

export const CommentThread = (props: CommentThreadProps) => {
  const { comments, records, anchor, canShare, canPost } = props;
  const members = props.members ?? [];
  const [body, setBody] = useState("");
  const [shared, setShared] = useState(false);
  const [posting, setPosting] = useState(false);
  const [show, setShow] = useState<(typeof SHOW)[number]["value"]>("open");
  const [field, setField] = useState(props.initialField ?? "");
  // The thread being replied to, and the reply so far.
  const [replyingTo, setReplyingTo] = useState("");
  const [reply, setReply] = useState("");
  const choices = anchorChoices(records);

  const label = (comment: ReviewComment) =>
    choices.find(
      (choice) =>
        choice.anchor.field_lineage === comment.field_lineage &&
        (comment.field_lineage !== null ||
          choice.anchor.record_lineage === comment.record_lineage),
    )?.label ?? "Removed item";

  const ids = new Set(comments.map((comment) => comment.id));
  // A reply whose first comment is not visible here stands on its own.
  const roots = comments.filter(
    (comment) => !comment.parent || !ids.has(comment.parent),
  );
  const shown = roots.filter(
    (root) =>
      (show === "all" || Boolean(root.resolved_at) === (show === "resolved")) &&
      (!field || root.field_lineage === field),
  );

  const post = async (
    text: string,
    extra: PostExtra,
    clear: () => void,
    share: boolean,
  ) => {
    if (!text.trim() || posting) return;

    setPosting(true);

    try {
      const sent = await props.onPost(text.trim(), anchor, share, {
        ...extra,
        mentions: mentionedIds(text, members),
      });
      if (sent !== false) clear();
    } finally {
      setPosting(false);
    }
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    post(body, {}, () => setBody(""), shared);
  };

  const message = (comment: ReviewComment) => (
    <div>
      <p className="text-[11px] text-slate-500">
        <strong className="text-slate-800">{comment.author_name}</strong>
        {comment.from_client ? " (client)" : ""}
        {" · "}
        {new Date(comment.created_at).toLocaleString()}
      </p>
      <p className="mt-0.5 whitespace-pre-wrap text-xs text-slate-800">
        {comment.body}
      </p>
      {props.onDelete && comment.is_own && (
        <button
          type="button"
          className="text-[11px] font-semibold text-rose-700"
          onClick={() => props.onDelete?.(comment)}
        >
          Delete
        </button>
      )}
    </div>
  );

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-slate-900">Comments</h2>
        <div className="flex gap-2">
          <select
            aria-label="Show comments"
            value={show}
            onChange={(event) => setShow(event.target.value as typeof show)}
            className={SELECT}
          >
            {SHOW.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by field"
            value={field}
            onChange={(event) => setField(event.target.value)}
            className={SELECT}
          >
            <option value="">All fields</option>
            {choices
              .filter((choice) => choice.anchor.field_lineage)
              .map((choice) => (
                <option
                  key={anchorValue(choice.anchor)}
                  value={choice.anchor.field_lineage!}
                >
                  {choice.label}
                </option>
              ))}
          </select>
        </div>
      </div>

      <ul className="mt-3 space-y-2">
        {shown.length === 0 && (
          <li className="text-xs text-slate-500">
            {comments.length === 0 ? "No comments yet." : "Nothing matches."}
          </li>
        )}
        {shown.map((root) => (
          <li
            key={root.id}
            className="rounded-lg border border-slate-200 bg-slate-50 p-3"
          >
            <p className="mb-1.5 text-[11px] font-semibold text-slate-600">
              {label(root)}
              {canShare
                ? root.visibility === "internal"
                  ? " · team only"
                  : " · visible to client"
                : ""}
              {root.resolved_at ? " · resolved" : ""}
            </p>
            {message(root)}

            <ul className="ml-3 mt-2 space-y-2 border-l-2 border-slate-200 pl-3 empty:hidden">
              {comments
                .filter((comment) => comment.parent === root.id)
                .map((comment) => (
                  <li key={comment.id}>{message(comment)}</li>
                ))}
            </ul>

            {replyingTo === root.id ? (
              <div className="mt-2 space-y-1.5">
                <MentionInput
                  label="Reply"
                  value={reply}
                  members={members}
                  onChange={setReply}
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    className="text-xs text-slate-600"
                    onClick={() => setReplyingTo("")}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!reply.trim() || posting}
                    className={SEND}
                    onClick={() =>
                      post(
                        reply,
                        { parent: root.id },
                        () => {
                          setReply("");
                          setReplyingTo("");
                        },
                        root.visibility === "shared",
                      )
                    }
                  >
                    Send reply
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-2 flex gap-3 text-[11px] font-semibold text-indigo-700">
                {canPost && (
                  <button
                    type="button"
                    onClick={() => {
                      setReplyingTo(root.id);
                      setReply("");
                    }}
                  >
                    Reply
                  </button>
                )}
                {props.onResolve && (
                  <button
                    type="button"
                    onClick={() => props.onResolve?.(root, !root.resolved_at)}
                  >
                    {root.resolved_at ? "Reopen" : "Resolve"}
                  </button>
                )}
              </div>
            )}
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
            className={SELECT}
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
          <MentionInput
            label="Comment"
            value={body}
            members={members}
            onChange={setBody}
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
              className={SEND}
            >
              Post comment
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
