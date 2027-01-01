import React from "react";
import { Users } from "lucide-react";

import { useAppSelector } from "@/lib/hooks";
import { selectWorkspaceTeams } from "@/store/auth/selectors";

export const TeamsSection = () => {
  const teams = useAppSelector(selectWorkspaceTeams);

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex items-center gap-2 border-b border-border px-5 py-4">
        <Users className="h-4 w-4 text-brand-700" />
        <h2 className="text-sm font-bold text-foreground">
          Teams ({teams.length})
        </h2>
      </div>
      <div className="divide-y divide-line-faint px-5">
        {teams.length ? (
          teams.map((team) => (
            <div
              key={team.id}
              className="flex items-center justify-between gap-3 py-3 text-sm"
            >
              <div className="min-w-0">
                <div className="truncate font-medium text-foreground">
                  {team.name}
                </div>
                {team.description && (
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {team.description}
                  </div>
                )}
              </div>
              <span className="shrink-0 font-mono text-xs text-faint">
                {team.slug}
              </span>
            </div>
          ))
        ) : (
          <p className="py-4 text-sm text-muted-foreground">No teams found.</p>
        )}
      </div>
    </section>
  );
};
