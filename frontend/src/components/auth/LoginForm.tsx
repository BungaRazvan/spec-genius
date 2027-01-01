import React, { useState } from "react";
import { Link } from "react-router-dom";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
  loginWithEmail,
  signupWithEmail,
  VERIFY_EMAIL,
} from "@/store/auth/ducks";
import { selectAuthError, selectAuthStatus } from "@/store/auth/selectors";

import { AuthMode, ModeSwitch } from "./ModeSwitch";
import { TextField } from "./TextField";

interface LoginFormProps {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
}

export const LoginForm = ({ mode, onModeChange }: LoginFormProps) => {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectAuthStatus);
  const error = useAppSelector(selectAuthError);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sentTo, setSentTo] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = await dispatch(
      mode === "login"
        ? loginWithEmail({ email, password })
        : signupWithEmail({ email, password, name }),
    );
    if (result.payload === VERIFY_EMAIL) setSentTo(email);
  };

  if (sentTo) {
    return (
      <div className="w-full rounded-2xl border border-border/80 bg-card p-7 shadow-sm">
        <h1 className="text-xl font-bold text-foreground">Check your email</h1>
        <p className="mt-2 text-sm text-soft">
          We sent a link to <strong>{sentTo}</strong>. Open it to confirm the
          address, then sign in.
        </p>
        <button
          type="button"
          onClick={() => {
            setSentTo("");
            onModeChange("login");
          }}
          className="mt-4 text-sm font-semibold text-brand-700"
        >
          Back to sign in
        </button>
      </div>
    );
  }

  return (
    <div className="w-full rounded-2xl border border-border/80 bg-card p-7 shadow-[0_24px_80px_-24px_rgba(30,41,59,0.22)]">
      <h1 className="text-xl font-bold text-foreground">
        {mode === "login" ? "Welcome back" : "Create your account"}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {mode === "login"
          ? "Sign in to your data contract workspace"
          : "Start building your workspace"}
      </p>

      {error && (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        {mode === "signup" && (
          <TextField
            label="Full name"
            type="text"
            value={name}
            onChange={setName}
          />
        )}
        <TextField
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
        />
        <TextField
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
        />

        {mode === "login" && (
          <div className="text-right">
            <Link
              to="/auth/forgot-password"
              className="text-xs font-medium text-brand-700"
            >
              Forgot or never set a password?
            </Link>
          </div>
        )}

        <button
          type="submit"
          disabled={status === "loading"}
          className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-brand-foreground shadow-lg shadow-brand-200/60 hover:bg-brand-hover disabled:opacity-50"
        >
          {status === "loading"
            ? "Please wait..."
            : mode === "login"
              ? "Sign in"
              : "Create account"}
        </button>
      </form>

      <ModeSwitch mode={mode} onModeChange={onModeChange} />
    </div>
  );
};
