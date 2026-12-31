import type { Contract } from "@/types/contract";
import {
  Outcome,
  STEP_TYPES,
  StepType,
  Workflow,
  WorkflowStep,
} from "@/types/features";

export const newStep = (
  type: StepType,
  x: number,
  y: number,
  note = "",
): WorkflowStep => ({
  id: crypto.randomUUID(),
  type,
  label: STEP_TYPES[type],
  note,
  x,
  y,
});

/**
 * A first draft of the steps. How and when the file travels is not written into
 * them: those steps show it live from the contract.
 */
export const starterWorkflow = (contract: Contract): Workflow => {
  const fields = contract.records.reduce(
    (total, record) => total + record.fields.length,
    0,
  );

  const arrives = newStep("file_arrives", 0, 0);
  const validate = newStep(
    "validate",
    260,
    0,
    `${fields} field(s) in ${contract.records.length} record(s)`,
  );
  const load = newStep("load", 520, 0);
  const quarantine = newStep("quarantine", 520, 220);
  const notify = newStep("notify", 780, 220);
  const deliver =
    contract.direction === "ingest" ? null : newStep("deliver", 780, 0);

  const link = (
    source: WorkflowStep,
    target: WorkflowStep,
    outcome: Outcome = "",
  ) => ({
    id: crypto.randomUUID(),
    source: source.id,
    target: target.id,
    outcome,
  });

  return {
    nodes: [
      arrives,
      validate,
      load,
      quarantine,
      notify,
      ...(deliver ? [deliver] : []),
    ],
    edges: [
      link(arrives, validate),
      link(validate, load, "success"),
      link(validate, quarantine, "failure"),
      link(quarantine, notify),
      ...(deliver ? [link(load, deliver, "success")] : []),
    ],
  };
};
