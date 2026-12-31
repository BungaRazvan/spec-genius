import React from "react";
import { Users } from "lucide-react";

import { useAppSelector } from "@/lib/hooks";
import { selectWorkspaceTeams } from "@/store/auth/selectors";

export const TeamsSection = () => {
  const teams = useAppSelector(selectWorkspaceTeams);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
        <Users className="h-4 w-4 text-indigo-600" />
        <h2 className="text-sm font-bold text-slate-900">
          Teams ({teams.length})
        </h2>
      </div>
      <div className="divide-y divide-slate-100 px-5">
        {teams.length ? (
          teams.map((team) => (
            <div
              key={team.id}
              className="flex items-center justify-between gap-3 py-3 text-sm"
            >
              <div className="min-w-0">
                <div className="truncate font-medium text-slate-800">
                  {team.name}
                </div>
                {team.description && (
                  <div className="mt-0.5 text-xs text-slate-500">
                    {team.description}
                  </div>
                )}
              </div>
              <span className="shrink-0 font-mono text-xs text-slate-400">
                {team.slug}
              </span>
            </div>
          ))
        ) : (
          <p className="py-4 text-sm text-slate-500">No teams found.</p>
        )}
      </div>
    </section>
  );
};
