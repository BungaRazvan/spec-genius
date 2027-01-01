import React from "react";

import { useAppDispatch } from "@/lib/hooks";
import { clearAuthError } from "@/store/auth/ducks";

export type AuthMode = "login" | "signup";

interface ModeSwitchProps {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
}

export const ModeSwitch = ({ mode, onModeChange }: ModeSwitchProps) => {
  const dispatch = useAppDispatch();
  const isLogin = mode === "login";

  return (
    <div className="mt-4 text-center text-xs text-muted-foreground">
      {isLogin ? "Need an account?" : "Already have an account?"}{" "}
      <button
        type="button"
        onClick={() => {
          dispatch(clearAuthError());
          onModeChange(isLogin ? "signup" : "login");
        }}
        className="font-medium text-foreground underline"
      >
        {isLogin ? "Sign up" : "Sign in"}
      </button>
    </div>
  );
};
