import React from "react";
import { useAppDispatch } from "@/lib/hooks";

import { patchActiveContractMeta } from "@/store/contracts/ducks";

import { Plus, Trash2 } from "lucide-react";

const DeliverySchedule = (props) => {
  const dispatch = useAppDispatch();

  const { contract, workspaceOptions, canEdit } = props;

  const schedules = contract.schedules ?? [];

  const updateSchedule = (scheduleId: string, patch) => {
    dispatch(
      patchActiveContractMeta({
        schedules: schedules.map((schedule) =>
          schedule.id === scheduleId ? { ...schedule, ...patch } : schedule,
        ),
      }),
    );
  };

  const handleAddSchedule = () => {
    if (!canEdit) {
      return;
    }

    const schedule = {
      id: crypto.randomUUID(),
      name: `Schedule ${schedules.length + 1}`,
      cadence: "daily",
      timezone: "UTC",
      cron_expression: "",
      schedule_config: {},
      is_active: true,
    };

    dispatch(patchActiveContractMeta({ schedules: [...schedules, schedule] }));
  };

  const removeSchedule = (scheduleId: string) => {
    const schedule = schedules.find((item) => item.id === scheduleId);
    if (
      schedule &&
      !window.confirm(`Remove the "${schedule.name}" delivery schedule?`)
    ) {
      return;
    }
    dispatch(
      patchActiveContractMeta({
        schedules: schedules.filter((schedule) => schedule.id !== scheduleId),
      }),
    );
  };

  return (
    <section
      aria-labelledby="delivery-schedules-heading"
      className="mt-4 rounded-lg border border-emerald-200 bg-slate-50 p-3"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="delivery-schedules-heading"
            className="text-sm font-semibold text-slate-800"
          >
            Delivery schedule
          </h2>
          <p className="text-[11px] text-slate-500">
            Set when this contract should be delivered or checked.
          </p>
        </div>
        <button
          type="button"
          disabled={!canEdit}
          onClick={handleAddSchedule}
          className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          Add schedule
        </button>
      </div>
      {schedules.length === 0 ? (
        <p className="rounded-md border border-dashed border-emerald-300 bg-white px-3 py-4 text-center text-xs text-slate-500">
          No schedule configured. Add one if delivery is expected on a recurring
          cadence.
        </p>
      ) : (
        <div className="space-y-2">
          {schedules.map((schedule) => (
            <div
              key={schedule.id}
              className="grid gap-2 rounded-md border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <label className="space-y-1">
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Name
                </span>
                <input
                  disabled={!canEdit}
                  value={schedule.name}
                  onChange={(event) =>
                    updateSchedule(schedule.id, {
                      name: event.target.value,
                    })
                  }
                  className="w-full rounded border border-slate-200 px-2 py-1.5 text-xs disabled:bg-slate-50"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Cadence
                </span>
                <select
                  disabled={!canEdit}
                  value={schedule.cadence}
                  onChange={(event) =>
                    updateSchedule(schedule.id, {
                      cadence: event.target.value,
                    })
                  }
                  className="w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs disabled:bg-slate-50"
                >
                  {workspaceOptions?.cadences.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Timezone
                </span>
                <input
                  disabled={!canEdit}
                  value={schedule.timezone}
                  onChange={(event) =>
                    updateSchedule(schedule.id, {
                      timezone: event.target.value,
                    })
                  }
                  placeholder="UTC"
                  className="w-full rounded border border-slate-200 px-2 py-1.5 text-xs disabled:bg-slate-50"
                />
              </label>
              <div className="flex items-end justify-between gap-2">
                {schedule.cadence === "cron" ? (
                  <label className="min-w-0 flex-1 space-y-1">
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                      Cron expression
                    </span>
                    <input
                      disabled={!canEdit}
                      value={schedule.cron_expression ?? ""}
                      onChange={(event) =>
                        updateSchedule(schedule.id, {
                          cron_expression: event.target.value,
                        })
                      }
                      placeholder="0 8 * * 1"
                      className="w-full rounded border border-slate-200 px-2 py-1.5 font-mono text-xs disabled:bg-slate-50"
                    />
                  </label>
                ) : (
                  <span className="min-w-0 flex-1" />
                )}
                <label className="flex shrink-0 items-center gap-2 pb-1 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={schedule.is_active}
                    onChange={(event) =>
                      updateSchedule(schedule.id, {
                        is_active: event.target.checked,
                      })
                    }
                  />
                  Enabled
                </label>
                <button
                  type="button"
                  disabled={!canEdit}
                  aria-label={`Remove ${schedule.name}`}
                  onClick={() => removeSchedule(schedule.id)}
                  className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default DeliverySchedule;
