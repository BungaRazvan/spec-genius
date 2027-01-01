import React from "react";
import { Users } from "lucide-react";

import { useAppSelector } from "@/lib/hooks";
import { selectWorkspaceMembers } from "@/store/auth/selectors";

export const MembersSection = () => {
  const members = useAppSelector(selectWorkspaceMembers);

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex items-center gap-2 border-b border-border px-5 py-4">
        <Users className="h-4 w-4 text-brand-700" />
        <h2 className="text-sm font-bold text-foreground">
          Workspace Members ({members.length})
        </h2>
      </div>
      <div className="divide-y divide-line-faint px-5">
        {members.length ? (
          members.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between gap-3 py-3 text-sm"
            >
              <span className="truncate text-foreground">
                {member.user?.email ?? member.id}
              </span>
              <span className="shrink-0 rounded border border-border bg-subtle px-2 py-0.5 text-xs capitalize text-soft">
                {member.role}
              </span>
            </div>
          ))
        ) : (
          <p className="py-4 text-sm text-muted-foreground">No members found.</p>
        )}
      </div>
    </section>
  );
};
