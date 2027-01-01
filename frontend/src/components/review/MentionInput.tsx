import React, { useRef, useState } from "react";

import type { ReviewMember } from "@/types/review";

interface MentionInputProps {
  label: string;
  value: string;
  members: ReviewMember[];
  onChange: (value: string) => void;
}

/** The people whose @name is in the text. */
export const mentionedIds = (body: string, members: ReviewMember[]) =>
  members
    .filter((member) => body.includes(`@${member.name}`))
    .map((member) => member.id);

/** A text box that suggests teammates after an "@". */
export const MentionInput = (props: MentionInputProps) => {
  const { label, value, members, onChange } = props;
  const box = useRef<HTMLTextAreaElement | null>(null);
  const [cursor, setCursor] = useState(0);
  const typed = /(?:^|\s)@([^@\n]{0,40})$/.exec(value.slice(0, cursor));
  const matches = typed
    ? members
        .filter((member) =>
          member.name.toLowerCase().startsWith(typed[1].toLowerCase()),
        )
        .slice(0, 5)
    : [];

  const pick = (member: ReviewMember) => {
    if (!typed) return;

    const start = cursor - typed[1].length;
    const inserted = `${member.name} `;
    onChange(value.slice(0, start) + inserted + value.slice(cursor));
    setCursor(start + inserted.length);
    box.current?.focus();
  };

  return (
    <div>
      <textarea
        ref={box}
        aria-label={label}
        rows={2}
        maxLength={5000}
        value={value}
        placeholder={
          members.length ? "Write a comment. Type @ to mention." : "Write a comment"
        }
        onChange={(event) => {
          setCursor(event.target.selectionStart);
          onChange(event.target.value);
        }}
        onSelect={(event) => setCursor(event.currentTarget.selectionStart)}
        className="block w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
      />
      {matches.length > 0 && (
        <ul
          aria-label="People to mention"
          className="mt-1 flex flex-wrap gap-1"
        >
          {matches.map((member) => (
            <li key={member.id}>
              <button
                type="button"
                onClick={() => pick(member)}
                className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs text-indigo-800"
              >
                @{member.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
