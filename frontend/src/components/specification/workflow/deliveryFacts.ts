import type { SelectOption } from "@/types/accounts";
import type { Contract } from "@/types/contract";
import type { StepType } from "@/types/features";

type Options = SelectOption[] | undefined;

const words = (value: string) => value.replace(/_/g, " ");
const label = (options: Options, value: string) =>
  options?.find((option) => option.value === value)?.label ?? words(value);
const capital = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1);

/**
 * What the contract says about getting the file in or out, for the steps that do
 * that. Read on every render and never stored with the step.
 */
export const deliveryFacts = (
  type: StepType,
  contract: Contract,
  methods?: Options,
  cadences?: Options,
): string[] => {
  if (type !== "file_arrives" && type !== "deliver") return [];

  const partner =
    contract.party_detail?.name ?? contract.party_name ?? "No partner";
  const profile = contract.delivery_config?.profile_name;
  const schedules = (contract.schedules ?? [])
    .filter((schedule) => schedule.is_active)
    .map((schedule) => {
      const time = schedule.schedule_config?.time;
      const when = [
        label(cadences, schedule.cadence),
        schedule.cadence === "cron" ? schedule.cron_expression : time,
      ]
        .filter(Boolean)
        .join(" ");

      return `${when} (${schedule.timezone})`;
    });

  return [
    `${partner} · ${capital(contract.direction ?? "")}`,
    [label(methods, contract.delivery_method), profile]
      .filter(Boolean)
      .join(": "),
    ...(schedules.length ? schedules : ["No schedule"]),
    ...(type === "file_arrives" && contract.filename_pattern
      ? [contract.filename_pattern]
      : []),
  ];
};
