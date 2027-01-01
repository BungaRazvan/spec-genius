import React from "react";
import { Plus, Upload } from "lucide-react";

interface DashboardHeaderProps {
  canCreate: boolean;
  onNewContract: () => void;
  onImportContract: () => void;
}

export const DashboardHeader = (props: DashboardHeaderProps) => {
  const { canCreate, onNewContract, onImportContract } = props;

  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Data &amp; File Contracts Directory
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage contract schemas, partner details, and file formats.
        </p>
      </div>

      {canCreate && (
        <div className="flex gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onImportContract}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-body shadow-sm transition hover:bg-subtle"
          >
            <Upload className="h-4 w-4" />
            <span>Import contract</span>
          </button>
          <button
            type="button"
            onClick={onNewContract}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-brand-foreground shadow-sm transition hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" />
            <span>New Contract</span>
          </button>
        </div>
      )}
    </div>
  );
};
