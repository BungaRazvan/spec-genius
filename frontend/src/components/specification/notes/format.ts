export type NoteFormat = "bold" | "italic" | "code" | "list" | "link";

export interface Edit {
  value: string;
  start: number;
  end: number;
}

const WRAPS = { bold: "**", italic: "_", code: "`" } as const;

// Applies a format to the selection, returning the text and what to select.
export const applyFormat = (
  value: string,
  start: number,
  end: number,
  format: NoteFormat,
): Edit => {
  const before = value.slice(0, start);
  const selected = value.slice(start, end);
  const after = value.slice(end);

  if (format === "list") {
    const lineStart = before.lastIndexOf("\n") + 1;
    const lines = value.slice(lineStart, end).split("\n");
    const listed = lines.every((line) => line.startsWith("- "));
    const block = lines
      .map((line) => (listed ? line.slice(2) : `- ${line}`))
      .join("\n");

    return {
      value: value.slice(0, lineStart) + block + after,
      start: lineStart + block.length,
      end: lineStart + block.length,
    };
  }

  if (format === "link") {
    const label = selected || "link text";
    const url = "https://";
    const at = start + label.length + 3;

    return {
      value: `${before}[${label}](${url})${after}`,
      start: at,
      end: at + url.length,
    };
  }

  const mark = WRAPS[format];
  return {
    value: `${before}${mark}${selected}${mark}${after}`,
    start: start + mark.length,
    end: end + mark.length,
  };
};
