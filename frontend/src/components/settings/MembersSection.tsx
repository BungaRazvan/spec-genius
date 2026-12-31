import React from "react";
import { Users } from "lucide-react";

import { useAppSelector } from "@/lib/hooks";
import { selectWorkspaceMembers } from "@/store/auth/selectors";

export const MembersSection = () => {
  const members = useAppSelector(selectWorkspaceMembers);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
        <Users className="h-4 w-4 text-indigo-600" />
        <h2 className="text-sm font-bold text-slate-900">
          Workspace Members ({members.length})
        </h2>
      </div>
      <div className="divide-y divide-slate-100 px-5">
        {members.length ? (
          members.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between gap-3 py-3 text-sm"
            >
              <span className="truncate text-slate-800">
                {member.user?.email ?? member.id}
              </span>
              <span className="shrink-0 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs capitalize text-slate-600">
                {member.role}
              </span>
            </div>
          ))
        ) : (
          <p className="py-4 text-sm text-slate-500">No members found.</p>
        )}
      </div>
    </section>
  );
};
