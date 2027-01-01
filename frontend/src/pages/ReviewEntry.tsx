import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { portalFetch, setPortalToken } from "@/lib/portalApi";
import { extractError } from "@/lib/utils";

interface Opened {
  requires_login: boolean;
  email?: string;
}

/** Where an invite link lands: confirm the address with an emailed code. */
export const ReviewEntry = () => {
  const token = useLocation().hash.slice(1);
  const navigate = useNavigate();
  const [opened, setOpened] = useState<Opened | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const open = async () => {
    setError("");

    try {
      // Also re-sends the code; the server ignores requests made too quickly.
      setOpened(
        await portalFetch<Opened>("invites/open/", {
          method: "POST",
          body: { token },
        }),
      );
    } catch (err) {
      setError(extractError(err));
    }
  };

  useEffect(() => {
    // An old guest session must not stand in the way of this link.
    setPortalToken(null);
    open();
  }, [token]);

  const verify = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const result = await portalFetch<{
        review_id: string;
        session_token: string | null;
      }>("invites/verify/", { method: "POST", body: { token, code } });
      setPortalToken(result.session_token);
      navigate(`/portal/${result.review_id}`, { replace: true });
    } catch (err) {
      setError(extractError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto mt-20 max-w-sm rounded-xl border border-border bg-card p-6">
      <h1 className="text-base font-bold text-foreground">
        Review a file contract
      </h1>

      {opened?.requires_login && (
        <p className="mt-3 text-sm text-soft">
          You already have an account.{" "}
          <Link to="/login" className="font-semibold text-brand-700">
            Sign in
          </Link>
          , then open the link from your email again.
        </p>
      )}

      {opened && !opened.requires_login && (
        <form onSubmit={verify} className="mt-3 space-y-3">
          <p className="text-sm text-soft">
            We emailed a 6 digit code to {opened.email}.
          </p>
          <input
            aria-label="Code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.trim())}
            className="block w-full rounded-lg border border-line-strong px-3 py-2 text-center font-mono text-lg tracking-widest"
          />
          <button
            type="submit"
            disabled={busy || code.length !== 6}
            className="w-full rounded-lg bg-brand-600 py-2 text-sm font-semibold text-brand-foreground disabled:opacity-50"
          >
            Continue
          </button>
          <button
            type="button"
            onClick={open}
            className="text-xs font-semibold text-brand-700"
          >
            Send a new code
          </button>
        </form>
      )}

      {!opened && !error && (
        <p className="mt-3 text-sm text-muted-foreground">Checking your link…</p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-rose-700">
          {error}
        </p>
      )}
    </main>
  );
};
