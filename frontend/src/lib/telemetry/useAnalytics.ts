import { useEffect, useRef } from "react";
import { matchPath, useLocation } from "react-router-dom";

import { useAppSelector } from "@/lib/hooks";

import { identify, reset, trackPage } from "./analytics";

const ROUTES = [
  "/",
  "/login",
  "/contracts",
  "/contracts/:id",
  "/parties",
  "/billing",
  "/settings",
];

/** Page views, and who is signed in. */
export const useAnalytics = () => {
  const { pathname } = useLocation();
  const userId = useAppSelector((state) => state.auth.user?.id);
  const accountType = useAppSelector(
    (state) => state.auth.activeTenant?.account_type,
  );
  const role = useAppSelector((state) => state.auth.activeRole);
  const identified = useRef(false);

  useEffect(() => {
    const route = ROUTES.find((pattern) => matchPath(pattern, pathname));
    if (route) trackPage(route);
  }, [pathname]);

  useEffect(() => {
    if (userId) {
      identify(userId, {
        account_type: accountType,
        role: role ?? undefined,
      });
      identified.current = true;
    } else if (identified.current) {
      reset();
      identified.current = false;
    }
  }, [userId, accountType, role]);
};
