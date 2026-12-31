import React from "react";

import type { Approvals } from "@/types/review";

const SIDES = [
  { side: "team", label: "Team" },
  { side: "client", label: "Client" },
] as const;

export const ApprovalStatus = ({ approvals }: { approvals: Approvals }) => (
  <ul className="space-y-1 text-xs">
    {SIDES.map(({ side, label }) => {
      const approval = approvals[side];

      return (
        <li
          key={side}
          className={
            approval?.current ? "text-emerald-700" : "text-slate-600"
          }
        >
          <strong>{label}:</strong>{" "}
          {!approval
            ? "not approved yet"
            : approval.current
              ? `approved by ${approval.name}`
              : `${approval.name} approved an earlier version; approve again`}
        </li>
      );
    })}
  </ul>
);
