import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { PortalBrand, PortalFooter } from "@/components/portal/PortalBrand";
import { portalFetch, setPortalToken } from "@/lib/portalApi";
import { useBrandColor } from "@/lib/theme";
import { extractError } from "@/lib/utils";
import type { PortalHome as Home } from "@/types/review";

/** Everything shared with this client, and turning a guest into an account. */
export const PortalHome = () => {
  const [home, setHome] = useState<Home | null>(null);
  const [password, setPassword] = useState("");
  const [created, setCreated] = useState(false);
  const [error, setError] = useState("");

  // Branded only when everything shared comes from one workspace.
  const single =
    new Set(home?.reviews.map((item) => item.workspace)).size === 1
      ? home?.reviews[0]
      : undefined;
  useBrandColor(single?.branding?.primary_color);

  useEffect(() => {
    portalFetch<Home>("reviews/")
      .then(setHome)
      .catch((err) => setError(extractError(err)));
  }, []);

  const createAccount = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    try {
      await portalFetch("account/", { method: "POST", body: { password } });
      setPortalToken(null);
      setCreated(true);
    } catch (err) {
      const data = (err as { data?: { password?: string[] } }).data;
      setError(data?.password?.join(" ") ?? extractError(err));
    }
  };

  if (created) {
    return (
      <main className="mx-auto mt-20 max-w-sm text-center text-sm text-body">
        Your account is ready.{" "}
        <Link to="/login" className="font-semibold text-brand-700">
          Sign in
        </Link>{" "}
        with your email and new password, then visit this page again.
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <PortalBrand branding={single?.branding} workspace={single?.workspace} />
      <h1 className="text-lg font-bold text-foreground">Shared with you</h1>

      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}

      <ul className="space-y-2">
        {home?.reviews.length === 0 && (
          <li className="text-sm text-muted-foreground">
            Nothing is shared with you yet.
          </li>
        )}
        {home?.reviews.map((item) => (
          <li key={item.id}>
            <Link
              to={`/portal/${item.id}`}
              className="block rounded-xl border border-border bg-card p-4 hover:border-brand-300"
            >
              <span className="text-sm font-semibold text-foreground">
                {item.title} · v{item.version}
              </span>
              <span className="block text-xs text-muted-foreground">
                {item.workspace} ·{" "}
                {item.status === "open" ? "In review" : "Published"}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {home && !home.user.has_password && (
        <form
          onSubmit={createAccount}
          className="rounded-xl border border-border bg-card p-4"
        >
          <h2 className="text-sm font-bold text-foreground">
            Create an account
          </h2>
          <p className="mt-1 text-xs text-soft">
            Set a password for {home.user.email} to come back without an invite
            link.
          </p>
          <div className="mt-2 flex gap-2">
            <input
              aria-label="New password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="flex-1 rounded-lg border border-line-strong px-2.5 py-1.5 text-sm"
            />
            <button
              type="submit"
              disabled={!password}
              className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-brand-foreground disabled:opacity-50"
            >
              Create account
            </button>
          </div>
        </form>
      )}
      <PortalFooter branding={single?.branding} />
    </main>
  );
};
