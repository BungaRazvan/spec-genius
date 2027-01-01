import React, { useCallback, useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";

import { apiFetch, apiFetchRequired } from "@/lib/api";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
  extractError,
  fetchMe,
  fetchWorkspaceMembers,
} from "@/store/auth/ducks";
import {
  selectActiveTenant,
  selectCanManageBilling,
  selectWorkspaceMembers,
} from "@/store/auth/selectors";

interface Billing {
  enabled: boolean;
  plan: "personal" | "enterprise" | "demo";
  seats_used: number;
  seat_limit: number | null;
  status: string;
  has_billing_account: boolean;
  current_period_end: string | null;
  cancels_at_period_end: boolean;
}

const PLAN_NAMES = { personal: "Free", enterprise: "Paid", demo: "Demo" };
const card = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm";
const primary =
  "rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50";

export const BillingPage = () => {
  const dispatch = useAppDispatch();
  const allowed = useAppSelector(selectCanManageBilling);
  const tenant = useAppSelector(selectActiveTenant);
  const members = useAppSelector(selectWorkspaceMembers);
  const [params] = useSearchParams();
  const paid = params.get("checkout") === "success";

  const [billing, setBilling] = useState<Billing | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setBilling(await apiFetchRequired<Billing>("/api/billing/"));
      dispatch(fetchWorkspaceMembers());
    } catch (err) {
      setError(extractError(err));
    }
  }, [dispatch]);

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load, tenant?.id]);

  // Stripe tells the server a moment after sending the visitor back.
  const waiting = paid && billing?.plan === "personal";
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [waiting, load]);

  useEffect(() => {
    // Features changed with the plan.
    if (paid && billing?.plan === "enterprise") dispatch(fetchMe(null));
  }, [paid, billing?.plan, dispatch]);

  if (!allowed) return <Navigate to="/contracts" replace />;

  const act = async (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (err) {
      setError(extractError(err));
    } finally {
      setBusy(false);
    }
  };

  const goTo = (page: "checkout" | "portal") =>
    act(async () => {
      const { url } = await apiFetchRequired<{ url: string }>(
        `/api/billing/${page}/`,
        { method: "POST" },
      );
      window.location.assign(url);
    });

  const addMember = (event: React.FormEvent) => {
    event.preventDefault();
    act(async () => {
      await apiFetch("/api/accounts/tenant/members/", {
        method: "POST",
        body: { email, role },
      });
      setEmail("");
      await load();
    });
  };

  const removeMember = (id: string, label: string) => {
    if (!window.confirm(`Remove ${label} from this workspace?`)) return;
    act(async () => {
      await apiFetch(`/api/accounts/tenant/members/${id}/`, {
        method: "DELETE",
      });
      await load();
    });
  };

  const live = ["active", "trialing", "past_due"].includes(
    billing?.status ?? "",
  );

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 overflow-y-auto p-6">
      <h1 className="text-xl font-bold text-slate-900">Plan & Members</h1>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {error}
        </div>
      )}
      {waiting && (
        <p className="text-sm text-slate-600">
          Payment received. Updating your plan…
        </p>
      )}

      {billing && (
        <section className={card}>
          <h2 className="text-sm font-bold text-slate-900">
            {PLAN_NAMES[billing.plan]} plan
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {billing.seats_used}
            {billing.seat_limit !== null && ` of ${billing.seat_limit}`} member
            {(billing.seat_limit ?? billing.seats_used) === 1 ? "" : "s"}.
            {live && " You are billed for each member."}
          </p>
          {billing.status === "past_due" && (
            <p className="mt-2 text-sm text-red-700">
              The last payment failed. Update your payment method.
            </p>
          )}
          {live && billing.current_period_end && (
            <p className="mt-1 text-xs text-slate-500">
              {billing.cancels_at_period_end ? "Ends" : "Renews"} on{" "}
              {new Date(billing.current_period_end).toLocaleDateString()}.
            </p>
          )}
          {billing.enabled && billing.plan !== "demo" && (
            <div className="mt-4 flex gap-3">
              {billing.plan === "personal" && !paid && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => goTo("checkout")}
                  className={primary}
                >
                  Upgrade
                </button>
              )}
              {billing.has_billing_account && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => goTo("portal")}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Manage billing
                </button>
              )}
            </div>
          )}
        </section>
      )}

      <section className={card}>
        <h2 className="text-sm font-bold text-slate-900">Members</h2>
        <ul className="mt-2 divide-y divide-slate-100">
          {members.map((member) => {
            const label = member.user?.email ?? member.id;
            return (
              <li key={member.id} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1 truncate text-sm">{label}</span>
                <span className="text-xs capitalize text-slate-500">
                  {member.role}
                </span>
                {member.role !== "owner" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => removeMember(member.id, label)}
                    className="text-xs font-semibold text-red-700"
                  >
                    Remove
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <form onSubmit={addMember} className="mt-4 flex flex-wrap gap-2">
          <input
            type="email"
            required
            aria-label="Member email"
            placeholder="colleague@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            aria-label="Role"
            value={role}
            onChange={(event) => setRole(event.target.value)}
            className="rounded-md border border-slate-300 px-2 text-sm"
          >
            <option value="admin">Admin</option>
            <option value="editor">Editor</option>
            <option value="viewer">Viewer</option>
          </select>
          <button type="submit" disabled={busy} className={primary}>
            Add member
          </button>
        </form>
        <p className="mt-2 text-xs text-slate-500">
          They need to have created their account first.
        </p>
      </section>
    </div>
  );
};
