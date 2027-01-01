import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { LoginForm } from "@/components/auth/LoginForm";
import { LoginHero } from "@/components/auth/LoginHero";
import type { AuthMode } from "@/components/auth/ModeSwitch";
import { useAppSelector } from "@/lib/hooks";
import { selectAuthStatus } from "@/store/auth/selectors";

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const status = useAppSelector(selectAuthStatus);
  const [params] = useSearchParams();
  const [mode, setMode] = useState<AuthMode>(
    params.get("mode") === "signup" ? "signup" : "login",
  );

  useEffect(() => {
    if (status === "authenticated") {
      navigate("/contracts", { replace: true });
    }
  }, [status, navigate]);

  return (
    <main className="relative min-h-screen overflow-hidden bg-background">
      <div className="absolute left-[-18rem] top-[-24rem] h-[44rem] w-[44rem] rounded-full bg-brand-100/50 blur-3xl" />
      <nav className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-7">
        <button
          type="button"
          onClick={() => navigate("/login")}
          className="flex items-center gap-2.5"
        >
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-brand-foreground">
            SG
          </span>
          <span className="text-lg font-bold tracking-tight text-foreground">
            Spec Genius
          </span>
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
            V1.3
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMode(mode === "login" ? "signup" : "login")}
          className="text-sm font-semibold text-brand-700"
        >
          {mode === "login" ? "Create account" : "Sign in"}
        </button>
      </nav>

      <div className="relative mx-auto grid min-h-[calc(100vh-92px)] max-w-6xl grid-cols-1 items-center gap-12 px-6 pb-12 lg:grid-cols-[1.15fr_420px]">
        <LoginHero />
        <LoginForm mode={mode} onModeChange={setMode} />
      </div>
    </main>
  );
};
