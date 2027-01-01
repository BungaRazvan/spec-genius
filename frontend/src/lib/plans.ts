import { useEffect, useState } from "react";

import { apiFetchRequired } from "@/lib/api";

export type PlanId = "personal" | "team";

export interface PlanPrice {
  id: PlanId;
  /** In pence or cents. Null while billing is not set up. */
  amount: number | null;
  currency: string | null;
  interval: string | null;
}

export const PLAN_COPY: Record<
  PlanId,
  { name: string; summary: string; includes: string[] }
> = {
  personal: {
    name: "Personal",
    summary: "Just me",
    includes: [
      "One person",
      "Version comparison",
      "Test files up to 500 MB",
    ],
  },
  team: {
    name: "Team",
    summary: "My team",
    includes: [
      "As many members as you need",
      "Teams and custom roles",
      "Your own AI provider",
      "Test files up to 2 GB",
    ],
  },
};

export const priceLabel = (price: PlanPrice | undefined): string => {
  if (!price || price.amount === null || !price.currency) return "";
  const amount = new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: price.currency,
  }).format(price.amount / 100);
  const each = price.id === "team" ? " per member" : "";
  return `${amount}${each} a ${price.interval}`;
};

export const daysLeft = (end: string | null | undefined): number =>
  end ? Math.max(0, Math.ceil((Date.parse(end) - Date.now()) / 86_400_000)) : 0;

export const usePlans = () => {
  const [plans, setPlans] = useState<PlanPrice[]>([]);

  useEffect(() => {
    // Without prices the pages still work; they just do not show amounts.
    apiFetchRequired<{ plans: PlanPrice[] }>("/api/billing/plans/")
      .then((data) => setPlans(data.plans))
      .catch(() => setPlans([]));
  }, []);

  return (id: PlanId) => plans.find((plan) => plan.id === id);
};
