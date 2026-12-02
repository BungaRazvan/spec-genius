import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../lib/hooks";
import {
  clearAuthError,
  loginWithEmail,
  signupWithEmail,
} from "../store/auth/ducks";
import { selectAuthError, selectAuthStatus } from "../store/auth/selectors";

export const Login: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const status = useAppSelector(selectAuthStatus);
  const error = useAppSelector(selectAuthError);

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (status === "authenticated") {
      navigate("/contracts", { replace: true });
    }
  }, [status, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "login") {
      await dispatch(loginWithEmail({ email, password }));
    } else {
      await dispatch(signupWithEmail({ email, password, name }));
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#fbfbfe]">
      <div className="absolute left-[-18rem] top-[-24rem] h-[44rem] w-[44rem] rounded-full bg-indigo-100/50 blur-3xl" />
      <nav className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-7">
        <button type="button" onClick={() => navigate("/login")} className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-indigo-600 text-sm font-bold text-white">SG</span>
          <span className="text-lg font-bold tracking-tight text-slate-950">Spec Genius</span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">V1.3</span>
        </button>
        <button type="button" onClick={() => setMode(mode === "login" ? "signup" : "login")} className="text-sm font-semibold text-indigo-600">
          {mode === "login" ? "Create account" : "Sign in"}
        </button>
      </nav>

      <div className="relative mx-auto grid min-h-[calc(100vh-92px)] max-w-6xl grid-cols-1 items-center gap-12 px-6 pb-12 lg:grid-cols-[1.15fr_420px]">
        <section className="pb-10">
          <div className="mb-6 inline-flex items-center rounded-full border border-indigo-100 bg-white px-3 py-1 text-xs font-semibold text-indigo-700 shadow-sm">
            <span className="mr-2 text-indigo-500">✦</span> Data contracts for CSV, Excel & JSON
          </div>
          <h1 className="max-w-3xl text-5xl font-black leading-[1.05] tracking-tight text-slate-950 md:text-[64px]">
            Stop broken spreadsheets
            <span className="block text-indigo-600">from breaking imports.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-600">
            Turn sample files into living data specs in seconds. Give partners a clear contract and validate files before they reach production.
          </p>
          <div className="mt-8 flex flex-wrap gap-6 text-sm text-slate-600">
            <span>✓ No-code visual builder</span>
            <span>✓ CSV, XLSX, JSON exports</span>
            <span>✓ Built for operational teams</span>
          </div>
        </section>

      <div className="w-full rounded-2xl border border-slate-200/80 bg-white p-7 shadow-[0_24px_80px_-24px_rgba(30,41,59,0.22)]">
        <h1 className="text-xl font-bold text-slate-950">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {mode === "login" ? "Sign in to your data contract workspace" : "Start building your workspace"}
        </p>

        {error && (
          <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === "signup" && (
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Full name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={status === "loading"}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-200/60 hover:bg-indigo-700 disabled:opacity-50"
          >
            {status === "loading"
              ? "Please wait..."
              : mode === "login"
                ? "Sign in"
                : "Create account"}
          </button>
        </form>

        <div className="mt-4 text-center text-xs text-slate-500">
          {mode === "login" ? (
            <>
              Need an account?{" "}
              <button
                type="button"
                onClick={() => {
                  dispatch(clearAuthError());
                  setMode("signup");
                }}
                className="font-medium text-slate-900 underline"
              >
                Sign up
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  dispatch(clearAuthError());
                  setMode("login");
                }}
                className="font-medium text-slate-900 underline"
              >
                Sign in
              </button>
            </>
          )}
        </div>
        </div>
      </div>
      </main>
  );
};
