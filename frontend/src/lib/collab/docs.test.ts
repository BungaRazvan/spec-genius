import { describe, expect, it } from "vitest";
import * as Y from "yjs";

import type { Contract, ContractField } from "../../types/contract";

import { Docs, readContract, writeContract, writeText } from "./docs";

const field = (id: string, name: string): ContractField => ({
  id,
  order: 0,
  name,
  target_name: "",
  field_type: "string",
  required: false,
  nullable: true,
  sensitivity: "none",
  business_note: "",
  technical_note: "",
  validation_rules: {},
  sample_config: {},
  is_deprecated: false,
});

const contract = (): Contract =>
  ({
    id: "c1",
    title: "Claims",
    description: "",
    filename_pattern: "",
    format: "csv",
    encoding: "utf-8",
    delivery_method: "manual_upload",
    format_config: {},
    party: null,
    schedules: [],
    records: [
      {
        id: "r1",
        name: "Default",
        description: "",
        order: 0,
        format_settings: {},
        rules: [],
        fields: [
          field("f1", "claim_id"),
          { ...field("f2", "amount"), order: 1 },
        ],
      },
    ],
  }) as unknown as Contract;

/** Two editors of one draft, with a way to exchange what each has done. */
const pair = () => {
  const make = (): Docs => ({ shared: new Y.Doc(), internal: new Y.Doc() });
  const a = make();
  const b = make();
  writeContract(a, contract());
  const sync = () => {
    for (const channel of ["shared", "internal"] as const) {
      const left = a[channel] as Y.Doc;
      const right = b[channel] as Y.Doc;
      Y.applyUpdate(right, Y.encodeStateAsUpdate(left));
      Y.applyUpdate(left, Y.encodeStateAsUpdate(right));
    }
  };
  sync();
  return { a, b, sync };
};

const edit = (docs: Docs, change: (value: Contract) => void) => {
  const value = readContract(docs, contract());
  change(value);
  writeContract(docs, value);
};

const fields = (docs: Docs) => readContract(docs, contract()).records[0].fields;

describe("shared contract documents", () => {
  it("gives back the contract it was given", () => {
    const { b } = pair();

    expect(readContract(b, contract())).toEqual(contract());
  });

  it("merges two people typing in one box", () => {
    const { a, b, sync } = pair();

    edit(a, (value) => {
      value.records[0].fields[0].name = "the_claim_id";
    });
    edit(b, (value) => {
      value.records[0].fields[0].name = "claim_id_number";
    });
    sync();

    expect(fields(a)[0].name).toBe("the_claim_id_number");
    expect(fields(b)[0].name).toBe("the_claim_id_number");
  });

  it("keeps one person's new field while another reorders", () => {
    const { a, b, sync } = pair();

    edit(a, (value) => {
      value.records[0].fields.push(field("f3", "note"));
    });
    edit(b, (value) => {
      value.records[0].fields.reverse();
    });
    sync();

    expect(fields(a)).toEqual(fields(b));
    expect(fields(a).map((item) => item.name).sort()).toEqual([
      "amount",
      "claim_id",
      "note",
    ]);
  });

  it("keeps team settings out of the shared document", () => {
    const { a } = pair();

    edit(a, (value) => {
      value.records[0].fields[0].technical_note = "SECRET";
      value.records[0].fields[0].sensitivity = "pii";
    });
    const shared = JSON.stringify((a.shared as Y.Doc).getMap("fields").toJSON());

    expect(shared).not.toContain("SECRET");
    expect(shared).not.toContain("sensitivity");
    expect(fields(a)[0].technical_note).toBe("SECRET");
  });

  it("restores a removed field's team settings when it comes back", () => {
    const { a } = pair();
    edit(a, (value) => {
      value.records[0].fields[0].technical_note = "keep me";
    });
    const removed = readContract(a, contract()).records[0].fields[0];

    edit(a, (value) => {
      value.records[0].fields.shift();
    });
    expect(fields(a)).toHaveLength(1);

    edit(a, (value) => {
      value.records[0].fields.unshift(removed);
    });
    expect(fields(a)[0].technical_note).toBe("keep me");
  });

  it("never cuts a two-unit character in half", () => {
    const text = new Y.Doc().getText("t");
    text.insert(0, "a😀b");

    writeText(text, "a😁b");

    expect(text.toString()).toBe("a😁b");
  });
});
