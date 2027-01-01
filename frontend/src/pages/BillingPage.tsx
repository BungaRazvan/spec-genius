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
import {
  daysLeft,
  PLAN_COPY,
  PlanId,
  priceLabel,
  usePlans,
} from "@/lib/plans";

interface Invite {
  id: string;
  email: string;
  role: string;
}

interface Billing {
  enabled: boolean;
  plan: "personal" | "enterprise" | "demo";
  state: "unrestricted" | "subscribed" | "trialing" | "locked";
  trial_ends_at: string | null;
  seats_used: number;
  seat_limit: number | null;
  status: string;
  has_billing_account: boolean;
  current_period_end: string | null;
  cancels_at_period_end: boolean;
}

const card = "rounded-xl border border-border bg-card p-5 shadow-sm";
const primary =
  "rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-brand-foreground hover:bg-brand-hover disabled:opacity-50";

export const BillingPage = () => {
  const dispatch = useAppDispatch();
  const allowed = useAppSelector(selectCanManageBilling);
  const tenant = useAppSelector(selectActiveTenant);
  const members = useAppSelector(selectWorkspaceMembers);
  const [params] = useSearchParams();
  const paid = params.get("checkout") === "success";

  const price = usePlans();
  const [billing, setBilling] = useState<Billing | null>(null);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setBilling(await apiFetchRequired<Billing>("/api/billing/"));
      setInvites(
        await apiFetchRequired<Invite[]>("/api/accounts/tenant/invites/"),
      );
      dispatch(fetchWorkspaceMembers());
    } catch (err) {
      setError(extractError(err));
    }
  }, [dispatch]);

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load, tenant?.id]);

  // Stripe tells the server a moment after sending the visitor back.
  const waiting = paid && !!billing && billing.state !== "subscribed";
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [waiting, load]);

  useEffect(() => {
    // Features changed with the plan.
    if (paid && billing?.state === "subscribed") dispatch(fetchMe(null));
  }, [paid, billing?.state, dispatch]);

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

  const goTo = (page: "checkout" | "portal", plan?: PlanId) =>
    act(async () => {
      const { url } = await apiFetchRequired<{ url: string }>(
        `/api/billing/${page}/`,
        { method: "POST", body: plan && { plan } },
      );
      window.location.assign(url);
    });

  const switchTo = (plan: PlanId) => {
    const name = PLAN_COPY[plan].name;
    if (
      !window.confirm(
        `Switch to the ${name} plan? The difference is charged or credited.`,
      )
    )
      return;
    act(async () => {
      await apiFetch("/api/billing/change-plan/", {
        method: "POST",
        body: { plan },
      });
      await load();
      await dispatch(fetchMe(null));
    });
  };

  const addMember = (event: React.FormEvent) => {
    event.preventDefault();
    setNotice("");
    act(async () => {
      const result = await apiFetchRequired<{ invite?: Invite }>(
        "/api/accounts/tenant/members/",
        { method: "POST", body: { email, role } },
      );
      if (result.invite) setNotice(`Invitation sent to ${result.invite.email}.`);
      setEmail("");
      await load();
    });
  };

  const cancelInvite = (id: string) =>
    act(async () => {
      await apiFetch(`/api/accounts/tenant/invites/${id}/`, {
        method: "DELETE",
      });
      await load();
    });

  const removeMember = (id: string, label: string) => {
    if (!window.confirm(`Remove ${label} from this workspace?`)) return;
    act(async () => {
      await apiFetch(`/api/accounts/tenant/members/${id}/`, {
        method: "DELETE",
      });
      await load();
    });
  };

  const live = billing?.state === "subscribed";
  const currentPlan: PlanId =
    billing?.plan === "enterprise" ? "team" : "personal";
  const currentName = PLAN_COPY[currentPlan].name;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 overflow-y-auto p-6">
      <h1 className="text-xl font-bold text-foreground">Plan & Members</h1>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {error}
        </div>
      )}
      {waiting && (
        <p className="text-sm text-soft">
          Payment received. Updating your plan…
        </p>
      )}

      {notice && <p className="text-sm text-emerald-700">{notice}</p>}

      {billing && (
        <section className={card}>
          <h2 className="text-sm font-bold text-foreground">
            {billing.state === "subscribed"
              ? `${currentName} plan`
              : billing.state === "trialing"
                ? "Free trial"
                : billing.state === "locked"
                  ? "No plan"
                  : "Free access"}
          </h2>
          <p className="mt-1 text-sm text-soft">
            {billing.seats_used}
            {billing.seat_limit !== null && ` of ${billing.seat_limit}`} member
            {(billing.seat_limit ?? billing.seats_used) === 1 ? "" : "s"}.
          </p>
          {billing.state === "trialing" && (
            <p className="mt-1 text-sm text-soft">
              {daysLeft(billing.trial_ends_at)} days left. Subscribing ends the trial and charges
              you straight away.
            </p>
          )}
          {billing.state === "locked" && (
            <p className="mt-1 text-sm text-amber-800">
              Your workspace is read-only. Choose a plan to make changes again.
            </p>
          )}
          {billing.status === "past_due" && (
            <p className="mt-2 text-sm text-red-700">
              The last payment failed. Update your payment method.
            </p>
          )}
          {live && billing.current_period_end && (
            <p className="mt-1 text-xs text-muted-foreground">
              {billing.cancels_at_period_end ? "Ends" : "Renews"} on{" "}
              {new Date(billing.current_period_end).toLocaleDateString()}.
            </p>
          )}
          {billing.enabled && billing.plan !== "demo" && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {(["personal", "team"] as PlanId[]).map((id) => {
                const current = live && currentPlan === id;
                // Personal is one person.
                const tooMany = id === "personal" && billing.seats_used > 1;
                return (
                  <div
                    key={id}
                    className={`rounded-lg border p-4 ${current ? "border-brand-600" : "border-border"}`}
                  >
                    <h3 className="text-sm font-bold text-foreground">
                      {PLAN_COPY[id].name}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {priceLabel(price(id))}
                    </p>
                    <ul className="mt-2 space-y-1 text-xs text-soft">
                      {PLAN_COPY[id].includes.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                    {current ? (
                      <p className="mt-3 text-xs font-semibold text-brand-700">
                        Your plan
                      </p>
                    ) : (
                      <button
                        type="button"
                        disabled={busy || tooMany || waiting}
                        onClick={() =>
                          live ? switchTo(id) : goTo("checkout", id)
                        }
                        className={`mt-3 ${primary}`}
                      >
                        {live ? "Switch to" : "Choose"} {PLAN_COPY[id].name}
                      </button>
                    )}
                    {tooMany && !current && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Remove the other members first.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {billing.has_billing_account && (
            <button
              type="button"
              disabled={busy}
              onClick={() => goTo("portal")}
              className="mt-4 rounded-lg border border-line-strong px-4 py-2 text-xs font-semibold text-body"
            >
              Manage payment and invoices
            </button>
          )}
        </section>
      )}

      <section className={card}>
        <h2 className="text-sm font-bold text-foreground">Members</h2>
        <ul className="mt-2 divide-y divide-line-faint">
          {members.map((member) => {
            const label = member.user?.email ?? member.id;
            return (
              <li key={member.id} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1 truncate text-sm">{label}</span>
                <span className="text-xs capitalize text-muted-foreground">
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
        {invites.length > 0 && (
          <ul className="divide-y divide-line-faint border-t border-line-faint">
            {invites.map((invite) => (
              <li key={invite.id} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                  {invite.email}
                </span>
                <span className="text-xs text-faint">Invited</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => cancelInvite(invite.id)}
                  className="text-xs font-semibold text-red-700"
                >
                  Cancel
                </button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={addMember} className="mt-4 flex flex-wrap gap-2">
          <input
            type="email"
            required
            aria-label="Member email"
            placeholder="colleague@company.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="min-w-0 flex-1 rounded-md border border-line-strong px-3 py-2 text-sm"
          />
          <select
            aria-label="Role"
            value={role}
            onChange={(event) => setRole(event.target.value)}
            className="rounded-md border border-line-strong px-2 text-sm"
          >
            <option value="admin">Admin</option>
            <option value="editor">Editor</option>
            <option value="viewer">Viewer</option>
          </select>
          <button type="submit" disabled={busy} className={primary}>
            Add member
          </button>
        </form>
        <p className="mt-2 text-xs text-muted-foreground">
          Someone without an account is emailed an invitation.
        </p>
      </section>
    </div>
  );
};
