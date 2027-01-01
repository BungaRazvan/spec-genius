import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";

import { apiFetch } from "@/lib/api";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { PLAN_COPY, PlanId, priceLabel, usePlans } from "@/lib/plans";
import { extractError, fetchMe } from "@/store/auth/ducks";
import { selectActiveRole, selectActiveTenant } from "@/store/auth/selectors";

const input = "w-full rounded-md border border-line-strong px-3 py-2 text-sm";
const primary =
  "w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-brand-foreground hover:bg-brand-hover disabled:opacity-50";

/** Shown once to a new owner: the workspace's name and who it is for. */
export const Welcome = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const tenant = useAppSelector(selectActiveTenant);
  const role = useAppSelector(selectActiveRole);
  const price = usePlans();

  const [name, setName] = useState(tenant?.name ?? "");
  const [choice, setChoice] = useState<PlanId>("personal");
  const [emails, setEmails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Addresses that could not be invited, once the workspace is saved.
  const [failed, setFailed] = useState<string[] | null>(null);

  if (!tenant || role !== "owner" || (!tenant.needs_setup && !failed)) {
    return <Navigate to="/contracts" replace />;
  }

  const finish = async () => {
    await dispatch(fetchMe(null));
    navigate("/contracts", { replace: true });
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await apiFetch("/api/accounts/tenant/setup/", {
        method: "POST",
        body: {
          name,
          intended_plan: choice === "team" ? "team" : "solo",
        },
      });

      const addresses =
        choice === "team" ? emails.split(/[\s,;]+/).filter(Boolean) : [];
      const problems: string[] = [];
      for (const email of addresses) {
        try {
          await apiFetch("/api/accounts/tenant/members/", {
            method: "POST",
            body: { email, role: "editor" },
          });
        } catch (err) {
          problems.push(`${email}: ${extractError(err)}`);
        }
      }

      if (problems.length) setFailed(problems);
      else await finish();
    } catch (err) {
      setError(extractError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-background px-6 py-12">
      <div className="mx-auto w-full max-w-xl rounded-2xl border border-border bg-card p-7 shadow-sm">
        {failed ? (
          <>
            <h1 className="text-xl font-bold text-foreground">
              Some invitations were not sent
            </h1>
            <ul role="alert" className="mt-3 space-y-1 text-sm text-red-700">
              {failed.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-soft">
              You can try again from Plan & Members.
            </p>
            <button type="button" onClick={finish} className={`mt-5 ${primary}`}>
              Continue
            </button>
          </>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <div>
              <h1 className="text-xl font-bold text-foreground">
                Set up your workspace
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Free for 14 days with everything included. No card needed.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {error}
              </div>
            )}

            <label className="block text-sm font-medium text-body">
              Workspace name
              <input
                required
                maxLength={255}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={`mt-1 ${input}`}
              />
            </label>

            <fieldset>
              <legend className="text-sm font-medium text-body">
                Who is it for?
              </legend>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {(["personal", "team"] as PlanId[]).map((id) => (
                  <label
                    key={id}
                    className={`cursor-pointer rounded-xl border p-4 ${
                      choice === id
                        ? "border-brand-600 ring-1 ring-brand-600"
                        : "border-border"
                    }`}
                  >
                    <input
                      type="radio"
                      name="plan"
                      checked={choice === id}
                      onChange={() => setChoice(id)}
                      className="sr-only"
                    />
                    <span className="block text-sm font-bold text-foreground">
                      {PLAN_COPY[id].summary}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {PLAN_COPY[id].name} plan
                      {price(id)?.amount != null &&
                        `, ${priceLabel(price(id))} after the trial`}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {choice === "team" && (
              <label className="block text-sm font-medium text-body">
                Invite your team (optional)
                <textarea
                  rows={3}
                  value={emails}
                  onChange={(event) => setEmails(event.target.value)}
                  placeholder="colleague@company.com, another@company.com"
                  className={`mt-1 ${input}`}
                />
                <span className="text-xs font-normal text-muted-foreground">
                  Up to 4 people during the trial.
                </span>
              </label>
            )}

            <button type="submit" disabled={busy} className={primary}>
              {busy ? "Saving..." : "Start free trial"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
};
