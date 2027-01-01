import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { applyFormat } from "./format";
import { NoteEditor } from "./NoteEditor";

const Editor = ({ initial }: { initial: string }) => {
  const [value, setValue] = React.useState(initial);

  return (
    <NoteEditor
      title="Business meaning"
      audience="Clients see this"
      label="Note"
      placeholder=""
      value={value}
      canEdit
      collabKey="a:business_note"
      onChange={setValue}
    />
  );
};

describe("field notes", () => {
  it("formats the selection", () => {
    expect(applyFormat("a paid claim", 2, 6, "bold").value).toBe(
      "a **paid** claim",
    );
    expect(applyFormat("one\ntwo", 0, 7, "list").value).toBe("- one\n- two");
    expect(applyFormat("- one\n- two", 0, 11, "list").value).toBe("one\ntwo");
  });

  it("previews formatting without running HTML or loading images", () => {
    const { container } = render(
      <Editor initial={"**Paid** <claim_id> ![x](http://example.com/p.png)"} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Preview" }));

    expect(container.querySelector("strong")?.textContent).toBe("Paid");
    expect(container.textContent).toContain("<claim_id>");
    expect(container.querySelector("img")).toBeNull();
  });
});
