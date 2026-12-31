import { describe, expect, it } from "vitest";

import type { ModelField } from "@/types/features";

import { linkDirection } from "./modelUtils";

const field = (id: string, keys: Partial<ModelField> = {}): ModelField => ({
  id,
  lineage_id: id,
  name: id,
  field_type: "integer",
  is_primary_key: false,
  is_unique: false,
  references: {},
  ...keys,
});

const record = (...fields: ModelField[]) => ({
  id: "r",
  lineage_id: "r",
  name: "r",
  fields,
});

const ids = (pair: ReturnType<typeof linkDirection>) =>
  pair.map((end) => end.field.id);

describe("linkDirection", () => {
  const key = field("id", { is_primary_key: true });
  const plain = field("customer_id");
  const referenced = { record: record(key), field: key };
  const referencing = { record: record(plain), field: plain };

  it("points at the key whichever end the drag started from", () => {
    expect(ids(linkDirection(referencing, referenced))).toEqual([
      "customer_id",
      "id",
    ]);
    expect(ids(linkDirection(referenced, referencing))).toEqual([
      "customer_id",
      "id",
    ]);
  });

  it("keeps the drag order for a part of a composite key", () => {
    const part = field("order_id", { is_primary_key: true });
    const junction = {
      record: record(part, field("line", { is_primary_key: true })),
      field: part,
    };

    expect(ids(linkDirection(junction, referencing))).toEqual([
      "order_id",
      "customer_id",
    ]);
  });
});
