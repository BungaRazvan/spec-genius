import React from "react";
import { Plus } from "lucide-react";

import { useAppDispatch } from "@/lib/hooks";
import { patchActiveContractMeta } from "@/store/contracts/ducks";
import type { Contract, ContractSchedule } from "@/types/contract";

import { ScheduleRow } from "./ScheduleRow";

interface DeliveryScheduleProps {
  contract: Contract;
  canEdit: boolean;
}

export const DeliverySchedule = ({
  contract,
  canEdit,
}: DeliveryScheduleProps) => {
  const dispatch = useAppDispatch();
  const schedules = contract.schedules ?? [];

  const setSchedules = (next: ContractSchedule[]) =>
    dispatch(patchActiveContractMeta({ schedules: next }));

  const addSchedule = () => {
    if (!canEdit) {
      return;
    }

    setSchedules([
      ...schedules,
      {
        id: crypto.randomUUID(),
        name: `Schedule ${schedules.length + 1}`,
        cadence: "daily",
        timezone: "UTC",
        cron_expression: "",
        schedule_config: {},
        is_active: true,
      },
    ]);
  };

  const updateSchedule = (id: string, patch: Partial<ContractSchedule>) =>
    setSchedules(
      schedules.map((schedule) =>
        schedule.id === id ? { ...schedule, ...patch } : schedule,
      ),
    );

  const removeSchedule = ({ id, name }: ContractSchedule) => {
    if (!window.confirm(`Remove the "${name}" delivery schedule?`)) {
      return;
    }

    setSchedules(schedules.filter((schedule) => schedule.id !== id));
  };

  return (
    <section
      aria-labelledby="delivery-schedules-heading"
      className="mt-4 rounded-lg border border-emerald-200 bg-subtle p-3"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="delivery-schedules-heading"
            className="text-sm font-semibold text-foreground"
          >
            Delivery schedule
          </h2>
          <p className="text-[11px] text-muted-foreground">
            Set when this contract should be delivered or checked.
          </p>
        </div>
        <button
          type="button"
          disabled={!canEdit}
          onClick={addSchedule}
          className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-card px-2.5 py-1.5 text-xs font-semibold text-body hover:bg-muted disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          Add schedule
        </button>
      </div>

      {schedules.length === 0 ? (
        <p className="rounded-md border border-dashed border-emerald-300 bg-card px-3 py-4 text-center text-xs text-muted-foreground">
          No schedule configured. Add one if delivery is expected on a recurring
          cadence.
        </p>
      ) : (
        <div className="space-y-2">
          {schedules.map((schedule) => (
            <ScheduleRow
              key={schedule.id}
              schedule={schedule}
              canEdit={canEdit}
              onChange={(patch) => updateSchedule(schedule.id, patch)}
              onRemove={() => removeSchedule(schedule)}
            />
          ))}
        </div>
      )}
    </section>
  );
};
