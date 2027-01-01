import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Bold, Code, Italic, Link, List } from "lucide-react";

import { applyFormat, NoteFormat } from "./format";
import { NoteText } from "./NoteText";

// The client portal refuses longer business notes, so everyone gets one limit.
export const NOTE_LIMIT = 5000;

const TOOLS = [
  { format: "bold", label: "Bold (Ctrl+B)", icon: Bold, key: "b" },
  { format: "italic", label: "Italic (Ctrl+I)", icon: Italic, key: "i" },
  { format: "list", label: "Bulleted list", icon: List, key: "" },
  { format: "code", label: "Code", icon: Code, key: "e" },
  { format: "link", label: "Link (Ctrl+K)", icon: Link, key: "k" },
] as const;

interface NoteEditorProps {
  title: string;
  audience: string;
  label: string;
  placeholder: string;
  value: string;
  canEdit: boolean;
  collabKey: string;
  onChange: (value: string) => void;
}

export const NoteEditor = (props: NoteEditorProps) => {
  const { title, audience, label, value, canEdit, onChange } = props;
  const [previewing, setPreviewing] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  // Editing pauses while saving or reconnecting. The box stays, disabled, so
  // the cursor and layout are not swapped out from under someone typing.
  const [wasEditable, setWasEditable] = useState(canEdit);
  useEffect(() => {
    if (canEdit) setWasEditable(true);
  }, [canEdit]);
  const editable = canEdit || wasEditable;
  const showText = !editable || previewing;

  // Grows with what is written.
  useLayoutEffect(() => {
    const element = textarea.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, [value, showText]);

  const format = (kind: NoteFormat) => {
    const element = textarea.current;
    if (!element) return;
    const edit = applyFormat(
      value,
      element.selectionStart,
      element.selectionEnd,
      kind,
    );
    if (edit.value.length > NOTE_LIMIT) return;

    onChange(edit.value);
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(edit.start, edit.end);
    });
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!event.ctrlKey && !event.metaKey) return;
    const tool = TOOLS.find((item) => item.key === event.key.toLowerCase());
    if (!tool) return;
    event.preventDefault();
    format(tool.format);
  };

  return (
    <div className="flex min-w-0 flex-col rounded-lg border border-border bg-card focus-within:border-brand-400">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-faint px-3 py-1.5">
        <div className="flex items-baseline gap-2">
          <span className="text-xs font-semibold text-foreground">{title}</span>
          <span className="text-[11px] text-muted-foreground">{audience}</span>
        </div>
        {editable && (
          <div className="flex items-center gap-0.5">
            {TOOLS.map(({ format: kind, label: name, icon: Icon }) => (
              <button
                key={kind}
                type="button"
                title={name}
                aria-label={`${name}: ${label}`}
                disabled={previewing || !canEdit}
                onClick={() => format(kind)}
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}
            <button
              type="button"
              aria-pressed={previewing}
              onClick={() => setPreviewing((current) => !current)}
              className="ml-1 rounded px-1.5 py-0.5 text-[11px] font-semibold text-brand-700 hover:bg-brand-50"
            >
              {previewing ? "Write" : "Preview"}
            </button>
          </div>
        )}
      </div>

      {showText ? (
        <div className="min-h-32 px-3 py-2 text-sm leading-relaxed text-body">
          {value ? (
            <NoteText text={value} />
          ) : (
            <span className="text-faint">Nothing written yet.</span>
          )}
        </div>
      ) : (
        <textarea
          ref={textarea}
          rows={6}
          disabled={!canEdit}
          maxLength={NOTE_LIMIT}
          data-collab={props.collabKey}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          aria-label={label}
          placeholder={props.placeholder}
          className="block min-h-32 w-full resize-none overflow-hidden bg-transparent px-3 py-2 text-sm leading-relaxed text-body placeholder:text-faint focus:outline-none"
        />
      )}

      {editable && (
        <div className="px-3 pb-1 text-right text-[10px] text-faint">
          {value.length} / {NOTE_LIMIT}
        </div>
      )}
    </div>
  );
};
