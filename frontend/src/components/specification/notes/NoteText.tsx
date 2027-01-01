import React from "react";
import Markdown from "react-markdown";
import remarkBreaks from "remark-breaks";

const STYLES = [
  "space-y-2 break-words",
  "[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5",
  "[&_a]:font-medium [&_a]:text-brand-700 [&_a]:underline",
  "[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono",
  "[&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-2",
  "[&_h1]:font-bold [&_h2]:font-bold [&_h3]:font-bold",
].join(" ");

// A note as formatted text. Raw HTML shows as typed, and images are left out:
// clients write notes too, and a remote image would report who opened it.
export const NoteText = ({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) => (
  <div className={`${STYLES} ${className}`}>
    <Markdown
      remarkPlugins={[remarkBreaks]}
      disallowedElements={["img"]}
      components={{
        a: ({ node: _node, ...props }) => (
          <a {...props} target="_blank" rel="noreferrer noopener" />
        ),
      }}
    >
      {text}
    </Markdown>
  </div>
);
