import React from "react";
import { Trash2 } from "lucide-react";

import { useAppSelector } from "@/lib/hooks";
import { selectWorkspaceOptions } from "@/store/auth/selectors";
import type { ContractSchedule } from "@/types/contract";

const LABEL_CLASS =
  "block text-[10px] font-semibold uppercase tracking-wide text-slate-500";
const CONTROL_CLASS =
  "w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs disabled:bg-slate-50";

const WEEKDAYS = [
  ["mon", "Mon"],
  ["tue", "Tue"],
  ["wed", "Wed"],
  ["thu", "Thu"],
  ["fri", "Fri"],
  ["sat", "Sat"],
  ["sun", "Sun"],
];

interface ScheduleRowProps {
  schedule: ContractSchedule;
  canEdit: boolean;
  onChange: (patch: Partial<ContractSchedule>) => void;
  onRemove: () => void;
}

export const ScheduleRow = (props: ScheduleRowProps) => {
  const { schedule, canEdit, onChange, onRemove } = props;
  const options = useAppSelector(selectWorkspaceOptions);
  const config = schedule.schedule_config ?? {};
  const days = Array.isArray(config.days_of_week)
    ? (config.days_of_week as string[])
    : [];
  const setConfig = (patch: Record<string, unknown>) =>
    onChange({ schedule_config: { ...config, ...patch } });
  const timed = ["hourly", "daily", "weekly", "monthly"].includes(
    schedule.cadence,
  );

  return (
    <div className="grid gap-2 rounded-md border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="space-y-1">
        <span className={LABEL_CLASS}>Name</span>
        <input
          disabled={!canEdit}
          data-collab={`meta:schedules:${schedule.id}:name`}
          value={schedule.name}
          onChange={(event) => onChange({ name: event.target.value })}
          className={CONTROL_CLASS}
        />
      </label>

      <label className="space-y-1">
        <span className={LABEL_CLASS}>Cadence</span>
        <select
          disabled={!canEdit}
          value={schedule.cadence}
          onChange={(event) =>
            onChange({
              cadence: event.target.value as ContractSchedule["cadence"],
            })
          }
          className={CONTROL_CLASS}
        >
          {options?.cadences.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-1">
        <span className={LABEL_CLASS}>Timezone</span>
        <input
          disabled={!canEdit}
          data-collab={`meta:schedules:${schedule.id}:timezone`}
          value={schedule.timezone}
          onChange={(event) => onChange({ timezone: event.target.value })}
          placeholder="UTC"
          className={CONTROL_CLASS}
        />
      </label>

      <div className="flex items-end justify-between gap-2">
        {schedule.cadence === "cron" ? (
          <label className="min-w-0 flex-1 space-y-1">
            <span className={LABEL_CLASS}>Cron expression</span>
            <input
              disabled={!canEdit}
              data-collab={`meta:schedules:${schedule.id}:cron`}
              value={schedule.cron_expression ?? ""}
              onChange={(event) =>
                onChange({ cron_expression: event.target.value })
              }
              placeholder="0 8 * * 1"
              className={`${CONTROL_CLASS} font-mono`}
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
            onChange={(event) => onChange({ is_active: event.target.checked })}
          />
          Enabled
        </label>
        <button
          type="button"
          disabled={!canEdit}
          aria-label={`Remove ${schedule.name}`}
          onClick={onRemove}
          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {timed && (
        <div className="flex flex-wrap items-end gap-3 sm:col-span-2 lg:col-span-4">
          <label className="space-y-1">
            <span className={LABEL_CLASS}>
              {schedule.cadence === "hourly" ? "Minute past (from)" : "Time"}
            </span>
            <input
              type="time"
              disabled={!canEdit}
              value={typeof config.time === "string" ? config.time : ""}
              onChange={(event) => setConfig({ time: event.target.value })}
              className={CONTROL_CLASS}
            />
          </label>
          {schedule.cadence === "monthly" && (
            <label className="space-y-1">
              <span className={LABEL_CLASS}>Day of month</span>
              <input
                type="number"
                min={1}
                max={31}
                disabled={!canEdit}
                value={
                  typeof config.day_of_month === "number"
                    ? config.day_of_month
                    : ""
                }
                onChange={(event) => {
                  const value = Math.trunc(Number(event.target.value));
                  setConfig({
                    day_of_month:
                      value >= 1 && value <= 31 ? value : undefined,
                  });
                }}
                className={CONTROL_CLASS}
              />
            </label>
          )}
          {(schedule.cadence === "weekly" || schedule.cadence === "daily") && (
            <fieldset disabled={!canEdit} className="space-y-1">
              <legend className={LABEL_CLASS}>
                {schedule.cadence === "daily"
                  ? "Only on (all days if none)"
                  : "Days"}
              </legend>
              <div className="flex flex-wrap gap-2 py-1 text-xs text-slate-700">
                {WEEKDAYS.map(([value, name]) => (
                  <label key={value} className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={days.includes(value)}
                      onChange={(event) =>
                        setConfig({
                          days_of_week: event.target.checked
                            ? [...days, value]
                            : days.filter((day) => day !== value),
                        })
                      }
                    />
                    {name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      )}
    </div>
  );
};
