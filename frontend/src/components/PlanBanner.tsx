import React from "react";
import { Link } from "react-router-dom";

import { useAppSelector } from "@/lib/hooks";
import { daysLeft } from "@/lib/plans";
import {
  selectActiveTenant,
  selectCanManageBilling,
} from "@/store/auth/selectors";

export const PlanBanner = () => {
  const tenant = useAppSelector(selectActiveTenant);
  const canPay = useAppSelector(selectCanManageBilling);
  const state = tenant?.plan_state;

  if (state !== "trialing" && state !== "locked") return null;

  const days = daysLeft(tenant?.trial_ends_at);
  const locked = state === "locked";

  return (
    <div
      role="status"
      className={`border-b px-6 py-2 text-xs ${
        locked
          ? "border-amber-200 bg-amber-50 text-amber-900"
          : "border-indigo-100 bg-indigo-50 text-indigo-900"
      }`}
    >
      {locked
        ? "This workspace is read-only. Nothing has been deleted."
        : `${days} day${days === 1 ? "" : "s"} left in your free trial.`}{" "}
      {canPay ? (
        <Link to="/billing" className="font-semibold underline">
          Choose a plan
        </Link>
      ) : (
        "An owner or admin can choose a plan."
      )}
    </div>
  );
};
