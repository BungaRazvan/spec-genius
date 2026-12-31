import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { errorText } from "@/components/specification/useFeatureDocument";
import { apiFetchRequired } from "@/lib/api";
import { useAppSelector } from "@/lib/hooks";
import {
  selectActiveTenant,
  selectWorkspaceOptions,
} from "@/store/auth/selectors";

interface Delivery {
  contract_id: string;
  title: string;
  version: string;
  status: string;
  party_id: string | null;
  party_name: string | null;
  direction: string;
  method: string;
  profile_name: string | null;
  schedule_name: string;
}

interface Expected extends Delivery {
  schedule_id: string;
  schedule_timezone: string;
  at: string;
  until: string;
  count: number;
}

export interface CalendarData {
  days: { date: string; deliveries: Expected[] }[];
  incomplete: (Delivery & { problem: string })[];
  truncated: boolean;
}

const CONTROL_CLASS =
  "rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";

const today = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");

  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

const dayName = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString([], {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

export const CalendarPage: React.FC = () => {
  const tenant = useAppSelector(selectActiveTenant);
  const methods = useAppSelector(selectWorkspaceOptions)?.delivery_methods;
  const [from, setFrom] = useState(today);
  const [days, setDays] = useState(7);
  const [drafts, setDrafts] = useState(false);
  const [partner, setPartner] = useState("");
  const [data, setData] = useState<CalendarData | null>(null);
  const [error, setError] = useState("");
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  useEffect(() => {
    if (!from) return;

    // An answer to an earlier choice must not replace a later one.
    let current = true;
    const query = new URLSearchParams({
      from,
      days: String(days),
      tz: zone,
      drafts: String(drafts),
    });
    setData(null);
    setError("");
    apiFetchRequired<CalendarData>(`/api/contracts/calendar/?${query}`).then(
      (result) => current && setData(result),
      (reason) => current && setError(errorText(reason)),
    );

    return () => {
      current = false;
    };
  }, [from, days, drafts, zone, tenant?.id]);

  const all: Delivery[] = [
    ...(data?.days.flatMap((day) => day.deliveries) ?? []),
    ...(data?.incomplete ?? []),
  ];
  const partners = new Map(
    all
      .filter((item) => item.party_id)
      .map((item) => [item.party_id!, item.party_name ?? ""]),
  );
  // A partner with nothing in this period must not leave the page filtered.
  const chosen = partners.has(partner) ? partner : "";
  const wanted = (item: Delivery) => !chosen || item.party_id === chosen;
  const shown = (data?.days ?? [])
    .map((day) => ({ ...day, deliveries: day.deliveries.filter(wanted) }))
    .filter((day) => day.deliveries.length);
  const incomplete = (data?.incomplete ?? []).filter(wanted);
  const method = (value: string) =>
    methods?.find((item) => item.value === value)?.label ??
    value.replace(/_/g, " ");

  const about = (item: Delivery) => (
    <>
      <Link
        to={`/contracts/${item.contract_id}`}
        className="font-semibold text-indigo-700 hover:underline"
      >
        {item.title}
      </Link>
      <span className="text-slate-500">
        {" "}
        v{item.version}
        {item.status === "draft" ? " (draft)" : ""}
      </span>
      <p className="text-xs text-slate-600">
        {[
          item.direction === "export"
            ? `To ${item.party_name ?? "no partner"}`
            : item.direction === "ingest"
              ? `From ${item.party_name ?? "no partner"}`
              : `With ${item.party_name ?? "no partner"}`,
          method(item.method),
          item.profile_name,
          item.schedule_name,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
    </>
  );

  return (
    <div className="mx-auto w-full max-w-[960px] space-y-4 px-4 py-8 sm:px-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Delivery calendar
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          When files are expected, from each contract's schedule. Times are in{" "}
          {zone}. Arrivals are not tracked.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3 text-xs font-semibold text-slate-700">
        <label className="space-y-1">
          <span className="block">From</span>
          <input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className={CONTROL_CLASS}
          />
        </label>
        <label className="space-y-1">
          <span className="block">Show</span>
          <select
            value={days}
            onChange={(event) => setDays(Number(event.target.value))}
            className={CONTROL_CLASS}
          >
            <option value={7}>7 days</option>
            <option value={14}>14 days</option>
            <option value={31}>31 days</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="block">Partner</span>
          <select
            value={chosen}
            onChange={(event) => setPartner(event.target.value)}
            className={CONTROL_CLASS}
          >
            <option value="">All partners</option>
            {Array.from(partners, ([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 pb-2">
          <input
            type="checkbox"
            checked={drafts}
            onChange={(event) => setDrafts(event.target.checked)}
          />
          Include drafts
        </label>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {!data && !error && <p className="text-sm text-slate-500">Loading...</p>}
      {data?.truncated && (
        <p role="alert" className="text-sm text-amber-700">
          There are too many deliveries to list them all. Show fewer days.
        </p>
      )}

      {!!incomplete.length && (
        <section
          aria-label="Schedules that cannot be shown"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm"
        >
          <h2 className="font-semibold text-amber-900">
            Not on the calendar: these schedules are incomplete
          </h2>
          <ul className="mt-2 space-y-2">
            {incomplete.map((item, index) => (
              <li key={index}>
                {about(item)}
                <p className="text-xs text-amber-800">{item.problem}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data && !shown.length && (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          Nothing is expected in this period.
        </p>
      )}

      {shown.map((day) => (
        <section
          key={day.date}
          className="rounded-xl border border-slate-200 bg-white"
        >
          <h2 className="border-b border-slate-100 px-4 py-2 text-sm font-bold text-slate-900">
            {dayName(day.date)}
          </h2>
          <ul className="divide-y divide-slate-100">
            {day.deliveries.map((item) => (
              <li
                key={`${item.schedule_id}-${item.contract_id}`}
                className="flex gap-4 px-4 py-2 text-sm"
              >
                <span className="w-28 shrink-0 font-mono text-slate-800">
                  {item.count > 1
                    ? `${clock(item.at)}–${clock(item.until)}`
                    : clock(item.at)}
                  {item.count > 1 && (
                    <span className="block text-xs text-slate-500">
                      {item.count} times
                    </span>
                  )}
                </span>
                <div className="min-w-0">{about(item)}</div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};
