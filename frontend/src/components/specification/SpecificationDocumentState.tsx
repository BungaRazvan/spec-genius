import React from "react";

export const SpecificationDocumentState: React.FC<{
  error: string | null;
  loading: boolean;
  contractId?: string;
  onRetry: () => void;
}> = ({ error, loading, contractId, onRetry }) => (
  <div className="space-y-3 p-6 text-sm">
    {error ? (
      <div className="text-red-700">{error}</div>
    ) : (
      <div className="text-muted-foreground">
        {loading ? "Loading specification..." : "Contract not found."}
      </div>
    )}
    {error && contractId && (
      <button type="button" onClick={onRetry} className="text-body underline">
        Retry
      </button>
    )}
  </div>
);
