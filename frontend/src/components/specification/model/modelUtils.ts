import type { DataModel, ModelField, ModelRecord } from "@/types/features";

export interface Link {
  record: ModelRecord;
  field: ModelField;
  // Missing when the field it pointed at has been removed.
  target: { record: ModelRecord; field: ModelField } | null;
}

export const findLinks = (records: ModelRecord[]): Link[] =>
  records.flatMap((record) =>
    record.fields
      .filter((field) => field.references.field)
      .map((field) => {
        const target = records.find(
          (item) => item.lineage_id === field.references.record,
        );
        const targetField = target?.fields.find(
          (item) => item.lineage_id === field.references.field,
        );

        return {
          record,
          field,
          target:
            target && targetField
              ? { record: target, field: targetField }
              : null,
        };
      }),
  );

export type FieldRef = { record: ModelRecord; field: ModelField };

export const findField = (
  records: ModelRecord[],
  fieldId: string | null | undefined,
): FieldRef | undefined =>
  records
    .flatMap((record) => record.fields.map((field) => ({ record, field })))
    .find(({ field }) => field.id === fieldId);

// One field of a composite primary key does not identify a row by itself.
const identifies = ({ record, field }: FieldRef) =>
  field.is_unique ||
  (field.is_primary_key &&
    record.fields.filter((item) => item.is_primary_key).length === 1);

/**
 * Which of two joined fields holds the link. The one that identifies a row is
 * the one pointed at, so it does not matter which end was dragged from.
 */
export const linkDirection = (
  start: FieldRef,
  end: FieldRef,
): [FieldRef, FieldRef] =>
  identifies(start) && !identifies(end) ? [end, start] : [start, end];

/** What a save of keys rests on, ignoring edits to names and types. */
export const keysOf = (model: DataModel) =>
  model.records.flatMap((record) =>
    record.fields.map((field) => [
      field.id,
      field.is_primary_key,
      field.is_unique,
      field.references,
    ]),
  );

export const COLUMN_WIDTH = 340;
const HEADER_HEIGHT = 40;
const ROW_HEIGHT = 28;
const GAP = 40;

/** Records that others point at go to the right of those pointing. */
export const layout = (records: ModelRecord[]) => {
  const links = findLinks(records);
  const depths = new Map<string, number>();

  const depth = (id: string, seen: Set<string>): number => {
    const known = depths.get(id);
    if (known !== undefined) return known;
    if (seen.has(id)) return 0;

    seen.add(id);
    const value = links
      .filter((link) => link.record.id === id && link.target)
      .reduce(
        (most, link) =>
          link.target!.record.id === id
            ? most
            : Math.max(most, 1 + depth(link.target!.record.id, seen)),
        0,
      );
    seen.delete(id);
    depths.set(id, value);

    return value;
  };

  records.forEach((record) => depth(record.id, new Set()));
  const deepest = Math.max(0, ...Array.from(depths.values()));
  const heights: number[] = [];

  return new Map(
    records.map((record) => {
      const column = deepest - (depths.get(record.id) ?? 0);
      const y = heights[column] ?? 0;
      heights[column] =
        y + HEADER_HEIGHT + record.fields.length * ROW_HEIGHT + GAP;

      return [record.id, { x: column * COLUMN_WIDTH, y }];
    }),
  );
};
