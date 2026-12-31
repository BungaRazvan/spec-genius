import React, { useState } from "react";
import { Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../lib/hooks";
import { createWorkspace } from "../store/auth/ducks";
import {
  selectAuthError,
  selectWorkspaceCreateRequestId,
} from "../store/auth/selectors";

export const WorkspaceSetup: React.FC = () => {
  const dispatch = useAppDispatch();
  const error = useAppSelector(selectAuthError);
  const workspaceCreateRequestId = useAppSelector(
    selectWorkspaceCreateRequestId,
  );
  const [name, setName] = useState("");
  const isCreating = workspaceCreateRequestId !== null;

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    const workspaceName = name.trim();

    if (!workspaceName || isCreating) return;

    const result = await dispatch(createWorkspace(workspaceName));

    if (createWorkspace.fulfilled.match(result)) setName("");
  };

  return (
    <section className="mx-auto mt-12 max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-semibold text-slate-900">
        Create your workspace
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        A workspace is where you manage parties and data contracts. Create one
        to get started.
      </p>
      {error && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}
      <form onSubmit={handleCreate} className="mt-5 flex gap-2">
        <input
          aria-label="Workspace name"
          required
          maxLength={255}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Acme Operations"
          className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={isCreating || !name.trim()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {isCreating ? "Creating..." : "Create workspace"}
        </button>
      </form>
      <p className="mt-4 text-sm text-slate-600">
        Invited to review a client contract?{" "}
        <Link to="/portal" className="font-semibold text-indigo-700">
          See what is shared with you
        </Link>
      </p>
    </section>
  );
};
