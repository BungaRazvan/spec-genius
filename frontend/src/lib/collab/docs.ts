/**
 * A contract as two Yjs documents, matching contracts/collab/document.py.
 * `shared` is what a client may see; `internal` holds the team's own settings.
 */
import * as Y from "yjs";

import type {
  Contract,
  ContractField,
  ContractRecord,
} from "../../types/contract";

export type Channel = "shared" | "internal";
export type Docs = Partial<Record<Channel, Y.Doc>>;

type Entry = Y.Map<unknown>;
type Values = Record<string, unknown>;

const META_TEXT = ["title", "description", "filename_pattern"] as const;
const META_VALUES = [
  "format",
  "encoding",
  "delivery_method",
  "format_config",
] as const;
const RECORD_TEXT = ["name", "description"] as const;
const RECORD_VALUES = ["format_settings", "rules", "lineage_id"] as const;
const FIELD_TEXT = ["name", "target_name", "business_note"] as const;
const FIELD_VALUES = [
  "field_type",
  "required",
  "nullable",
  "validation_rules",
  "sample_config",
  "is_deprecated",
  "lineage_id",
] as const;

export const same = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;

  const left = a as Values;
  const right = b as Values;
  const keys = Object.keys(left).filter((key) => left[key] !== undefined);

  return (
    keys.length ===
      Object.keys(right).filter((key) => right[key] !== undefined).length &&
    keys.every((key) => same(left[key], right[key]))
  );
};

const isLowSurrogate = (code: number) => code >= 0xdc00 && code <= 0xdfff;

/** Changes only the span that differs, so others' typing elsewhere survives. */
export const writeText = (text: Y.Text, next: string) => {
  const previous = text.toString();
  if (previous === next) return;

  const limit = Math.min(previous.length, next.length);
  let start = 0;
  while (start < limit && previous[start] === next[start]) start += 1;

  let end = 0;
  while (
    end < limit - start &&
    previous[previous.length - 1 - end] === next[next.length - 1 - end]
  ) {
    end += 1;
  }

  // Never split a character made of two code units.
  if (start && isLowSurrogate(previous.charCodeAt(start))) start -= 1;
  if (end && isLowSurrogate(previous.charCodeAt(previous.length - end))) {
    end -= 1;
  }

  text.delete(start, previous.length - start - end);
  text.insert(start, next.slice(start, next.length - end));
};

const setText = (entry: Entry, key: string, value: unknown) => {
  if (typeof value !== "string") return;

  const current = entry.get(key);

  if (current instanceof Y.Text) {
    writeText(current, value);
  } else {
    entry.set(key, new Y.Text(value));
  }
};

const setValue = (entry: Entry, key: string, value: unknown) => {
  if (value === undefined) return;

  if (!entry.has(key) || !same(entry.get(key), value)) {
    // A plain copy: the store's objects must not be shared with the document.
    entry.set(key, value === null ? null : JSON.parse(JSON.stringify(value)));
  }
};

const child = (root: Y.Map<Entry>, key: string): Entry => {
  let entry = root.get(key);

  if (!entry) {
    entry = new Y.Map<unknown>();
    root.set(key, entry);
  }

  return entry;
};

const drop = (root: Y.Map<Entry>, keep: Set<string>) => {
  Array.from(root.keys())
    .filter((key) => !keep.has(key))
    .forEach((key) => root.delete(key));
};

/** Makes the documents say what the contract says, touching only differences. */
export const writeContract = (docs: Docs, contract: Contract) => {
  const { shared, internal } = docs;

  if (shared) {
    const meta = shared.getMap<unknown>("meta");
    const records = shared.getMap<Entry>("records");
    const fields = shared.getMap<Entry>("fields");
    const values = contract as unknown as Values;

    META_TEXT.forEach((key) => setText(meta, key, values[key]));
    META_VALUES.forEach((key) => setValue(meta, key, values[key]));

    contract.records.forEach((record, order) => {
      const entry = child(records, record.id);
      const data = record as unknown as Values;

      RECORD_TEXT.forEach((key) => setText(entry, key, data[key]));
      RECORD_VALUES.forEach((key) => setValue(entry, key, data[key]));
      setValue(entry, "order", order);

      record.fields.forEach((field, position) => {
        const item = child(fields, field.id);
        const attrs = field as unknown as Values;

        FIELD_TEXT.forEach((key) => setText(item, key, attrs[key]));
        FIELD_VALUES.forEach((key) => setValue(item, key, attrs[key]));
        setValue(item, "record", record.id);
        setValue(item, "order", position);
      });
    });

    drop(records, new Set(contract.records.map((record) => record.id)));
    drop(
      fields,
      new Set(
        contract.records.flatMap((record) =>
          record.fields.map((field) => field.id),
        ),
      ),
    );
  }

  if (internal) {
    const meta = internal.getMap<unknown>("meta");
    const fields = internal.getMap<Entry>("fields");

    setValue(meta, "party", contract.party);
    setValue(meta, "schedules", contract.schedules ?? []);

    // Entries of removed fields stay, so undoing a removal restores them.
    contract.records.forEach((record) =>
      record.fields.forEach((field) => {
        const item = child(fields, field.id);
        setText(item, "technical_note", field.technical_note);
        setValue(item, "sensitivity", field.sensitivity);
      }),
    );
  }
};

const read = (entry: Entry | undefined): Values => {
  const result: Values = {};

  entry?.forEach((value, key) => {
    result[key] = value instanceof Y.Text ? value.toString() : value;
  });

  return result;
};

const inOrder = (root: Y.Map<Entry>) =>
  Array.from(root.keys())
    .map((id) => ({ id, ...read(root.get(id)) }) as Values & { id: string })
    .sort(
      (a, b) =>
        Number(a.order ?? 0) - Number(b.order ?? 0) || a.id.localeCompare(b.id),
    );

/** `base` supplies whatever the documents do not carry. */
export const readContract = (docs: Docs, base: Contract): Contract => {
  const shared = docs.shared;
  if (!shared) return base;

  const internal = docs.internal;
  const team = internal?.getMap<Entry>("fields");
  const allFields = inOrder(shared.getMap<Entry>("fields"));

  const records = inOrder(shared.getMap<Entry>("records")).map(
    (record, order) =>
      ({
        description: "",
        format_settings: {},
        rules: [],
        ...record,
        order,
        fields: allFields
          .filter((field) => field.record === record.id)
          .map(({ record: _record, ...field }, position) => ({
            target_name: "",
            business_note: "",
            validation_rules: {},
            sample_config: {},
            is_deprecated: false,
            required: false,
            nullable: true,
            technical_note: "",
            sensitivity: "none",
            ...field,
            ...read(team?.get(field.id)),
            order: position,
          })) as unknown as ContractField[],
      }) as unknown as ContractRecord,
  );

  return {
    ...base,
    ...read(shared.getMap<unknown>("meta") as Entry),
    ...(internal ? read(internal.getMap<unknown>("meta") as Entry) : {}),
    records,
  } as Contract;
};
