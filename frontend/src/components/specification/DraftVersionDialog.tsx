import React from "react";

export const DraftVersionDialog: React.FC<{
  version: string;
  onChangeVersion: (version: string) => void;
  onClose: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}> = ({ version, onChangeVersion, onClose, onSubmit }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
    role="presentation"
    onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}
  >
    <form
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-version-title"
      onSubmit={onSubmit}
      className="w-full max-w-md space-y-4 rounded-xl bg-card p-5 shadow-xl"
    >
      <div>
        <h2 id="new-version-title" className="text-lg font-semibold text-foreground">
          Create a draft version
        </h2>
        <p className="mt-1 text-sm text-soft">
          This copies the current specification into the same version history.
          The current published version stays published.
        </p>
      </div>
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-body">
          New version label
        </span>
        <input
          autoFocus
          required
          value={version}
          onChange={(event) => onChangeVersion(event.target.value)}
          placeholder="e.g. 1.0.1"
          className="w-full rounded-md border border-line-strong px-3 py-2 font-mono text-sm focus:border-brand-500 focus:outline-none"
        />
      </label>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-line-strong px-3 py-2 text-sm font-medium text-body hover:bg-subtle"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!version.trim()}
          className="rounded-md bg-brand-600 px-3 py-2 text-sm font-semibold text-brand-foreground hover:bg-brand-hover disabled:opacity-40"
        >
          Create draft version
        </button>
      </div>
    </form>
  </div>
);
