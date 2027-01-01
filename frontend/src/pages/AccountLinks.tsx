/** The pages that account emails link to. */
import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { TextField } from "@/components/auth/TextField";
import { ApiError, apiFetch } from "@/lib/api";
import { extractError } from "@/store/auth/ducks";

const post = async (path: string, body: unknown) => {
  try {
    await apiFetch(`/api/auth/app/v1/auth/${path}`, {
      method: "POST",
      body,
      skipTenantHeader: true,
    });
  } catch (err) {
    // 401 means it worked, and the visitor is not signed in.
    if (!(err instanceof ApiError && err.status === 401)) throw err;
  }
};

const useSubmit = (path: string) => {
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (body: unknown) => {
    setBusy(true);
    setError("");
    try {
      await post(path, body);
      setDone(true);
    } catch (err) {
      setError(extractError(err));
    } finally {
      setBusy(false);
    }
  };

  return { done, busy, error, submit };
};

const Card = ({
  title,
  error,
  children,
}: {
  title: string;
  error: string;
  children: React.ReactNode;
}) => (
  <main className="grid min-h-screen place-items-center bg-background px-6">
    <div className="w-full max-w-md rounded-2xl border border-border bg-card p-7 shadow-sm">
      <h1 className="text-xl font-bold text-foreground">{title}</h1>
      {error && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {error}
        </div>
      )}
      <div className="mt-4 space-y-4 text-sm text-soft">{children}</div>
      <Link
        to="/login"
        className="mt-5 inline-block text-sm font-semibold text-brand-700"
      >
        Go to sign in
      </Link>
    </div>
  </main>
);

const button =
  "w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-brand-foreground hover:bg-brand-hover disabled:opacity-50";

export const VerifyEmail = () => {
  const { key } = useParams();
  const { done, busy, error, submit } = useSubmit("email/verify");

  // A button, so that mail scanners opening the link do not use it up.
  return (
    <Card title="Confirm your email" error={error}>
      {done ? (
        <p>Your email is confirmed. You can sign in now.</p>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => submit({ key })}
          className={button}
        >
          Confirm my email
        </button>
      )}
    </Card>
  );
};

export const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const { done, busy, error, submit } = useSubmit("password/request");

  return (
    <Card title="Set a new password" error={error}>
      {done ? (
        <p>Check your email for a link to set your password.</p>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit({ email });
          }}
        >
          <TextField
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
          />
          <button type="submit" disabled={busy} className={button}>
            Send link
          </button>
        </form>
      )}
    </Card>
  );
};

export const ResetPassword = () => {
  const { key } = useParams();
  const [password, setPassword] = useState("");
  const { done, busy, error, submit } = useSubmit("password/reset");

  return (
    <Card title="Choose a password" error={error}>
      {done ? (
        <p>Your password is set. You can sign in now.</p>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit({ key, password });
          }}
        >
          <TextField
            label="New password"
            type="password"
            value={password}
            onChange={setPassword}
          />
          <button type="submit" disabled={busy} className={button}>
            Save password
          </button>
        </form>
      )}
    </Card>
  );
};
