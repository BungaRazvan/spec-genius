import React from "react";
import { Plus } from "lucide-react";

interface DashboardHeaderProps {
  canCreate: boolean;
  onNewContract: () => void;
}

export const DashboardHeader = (props: DashboardHeaderProps) => {
  const { canCreate, onNewContract } = props;

  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Data &amp; File Contracts Directory
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage contract schemas, partner details, and file formats.
        </p>
      </div>

      {canCreate && (
        <button
          type="button"
          onClick={onNewContract}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>New Contract</span>
        </button>
      )}
    </div>
  );
};
