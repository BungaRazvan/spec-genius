import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ContractField, ContractRecord } from "../../../types/contract";
import SpecificationFieldTable from "./SpecificationFieldTable";

vi.mock("../../../lib/hooks", () => ({
  useAppSelector: () => ({
    field_types: [
      { value: "string", label: "String" },
      { value: "enum", label: "Enum" },
    ],
    sensitivities: [
      { value: "none", label: "None" },
      { value: "phi", label: "PHI" },
    ],
  }),
}));

const field: ContractField = {
  id: "field-1",
  order: 0,
  name: "claim_id",
  target_name: "",
  field_type: "string",
  required: true,
  nullable: false,
  sensitivity: "none",
  business_note: "Payer claim reference.",
  technical_note: "Preserve the uppercase identifier.",
  validation_rules: { pattern: "^CLM-[A-Z0-9]+$" },
  sample_config: { value: "CLM-123" },
  is_deprecated: false,
};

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
  fields: [field],
};

describe("SpecificationFieldTable", () => {
  it("allows the field details sidebar to be hidden and reopened", () => {
    render(
      <SpecificationFieldTable
        record={record}
        canEdit
        onUpdateField={vi.fn()}
        onDeleteField={vi.fn()}
        onAddField={vi.fn()}
        onReorderFields={vi.fn()}
      />,
    );

    expect(screen.getByLabelText("Selected field details")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Hide details" }));
    expect(
      screen.queryByLabelText("Selected field details"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show details" }));
    expect(screen.getByLabelText("Selected field details")).toBeInTheDocument();
  });

  it("explains required and nullable and updates both controls", () => {
    const onUpdateField = vi.fn();

    render(
      <SpecificationFieldTable
        record={record}
        canEdit
        onUpdateField={onUpdateField}
        onDeleteField={vi.fn()}
        onAddField={vi.fn()}
        onReorderFields={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("columnheader", { name: "Required" }),
    ).toHaveAttribute(
      "title",
      "The column must be present in the incoming file.",
    );
    expect(
      screen.getByRole("columnheader", { name: "Nullable" }),
    ).toHaveAttribute(
      "title",
      "When enabled, rows may contain a blank value in this column.",
    );

    fireEvent.click(screen.getByLabelText("Required for claim_id"));
    fireEvent.click(screen.getByLabelText("Nullable for claim_id"));

    expect(onUpdateField).toHaveBeenNthCalledWith(1, "field-1", {
      required: false,
    });
    expect(onUpdateField).toHaveBeenNthCalledWith(2, "field-1", {
      nullable: true,
    });
  });

  it("edits notes under the row and validation in the inspector", () => {
    const onUpdateField = vi.fn();

    render(
      <SpecificationFieldTable
        record={record}
        canEdit
        onUpdateField={onUpdateField}
        onDeleteField={vi.fn()}
        onAddField={vi.fn()}
        onReorderFields={vi.fn()}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Notes for claim_id" }),
    );
    fireEvent.change(screen.getByLabelText("Business note for claim_id"), {
      target: { value: "Use this value to reconcile the claim." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Inspect claim_id" }));
    fireEvent.change(screen.getByLabelText("Validation pattern for claim_id"), {
      target: { value: "^CLM-[0-9]+$" },
    });

    expect(onUpdateField).toHaveBeenNthCalledWith(1, "field-1", {
      business_note: "Use this value to reconcile the claim.",
    });
    expect(onUpdateField).toHaveBeenNthCalledWith(2, "field-1", {
      validation_rules: { pattern: "^CLM-[0-9]+$" },
    });
  });
});
