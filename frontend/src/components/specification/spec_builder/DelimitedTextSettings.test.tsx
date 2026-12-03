import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ContractRecord } from "../../../types/contract";
import { DelimitedTextSettings } from "./DelimitedTextSettings";

const record: ContractRecord = {
  id: "record-1",
  name: "Claims",
  description: "",
  order: 0,
  format_settings: {
    delimiter: ",",
    quote: '"',
    escape: '"',
    has_header: true,
  },
  rules: [],
  fields: [],
};

describe("DelimitedTextSettings", () => {
  it("reports invalid delimiter, quote, and escape settings", () => {
    render(
      <DelimitedTextSettings
        record={{
          ...record,
          format_settings: { ...record.format_settings, delimiter: "||" },
        }}
        canEdit
        onUpdateRecord={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "must each be exactly one character",
    );
  });

  it("preserves other settings when a delimiter changes", () => {
    const onUpdateRecord = vi.fn();
    render(
      <DelimitedTextSettings
        record={record}
        canEdit
        onUpdateRecord={onUpdateRecord}
      />,
    );

    fireEvent.change(screen.getByLabelText("Delimiter"), {
      target: { value: ";" },
    });

    expect(onUpdateRecord).toHaveBeenCalledWith({
      format_settings: {
        delimiter: ";",
        quote: '"',
        escape: '"',
        has_header: true,
      },
    });
  });

  it("does not allow edits when editing is disabled", async () => {
    const onUpdateRecord = vi.fn();
    render(
      <DelimitedTextSettings
        record={record}
        canEdit={false}
        onUpdateRecord={onUpdateRecord}
      />,
    );

    expect(screen.getByLabelText("Delimiter")).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Delimiter"), ";");
    expect(onUpdateRecord).not.toHaveBeenCalled();
  });
});
