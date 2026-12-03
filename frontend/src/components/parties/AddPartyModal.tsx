import React, { useState } from "react";
import { Plus } from "lucide-react";
import type { PartyType } from "../../types/contract";

export interface CreatePartyPayload {
  name: string;
  code?: string;
  party_type: PartyType;
  contact_email: string;
}

interface AddPartyModalProps {
  error: string | null;
  isCreating: boolean;
  onClose: () => void;
  onSubmit: (party: CreatePartyPayload) => void;
}

export const AddPartyModal: React.FC<AddPartyModalProps> = ({
  error,
  isCreating,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [partyType, setPartyType] = useState<PartyType>("both");
  const [contactEmail, setContactEmail] = useState("");

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;
    const trimmedCode = code.trim();
    onSubmit({
      name: trimmedName,
      ...(trimmedCode ? { code: trimmedCode } : {}),
      party_type: partyType,
      contact_email: contactEmail.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-party-heading"
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <h2
          id="add-party-heading"
          className="text-lg font-semibold text-slate-900"
        >
          Add Client / Partner
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Create a partner record for contracts in this workspace.
        </p>
        {error && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}
        <form
          onSubmit={handleSubmit}
          className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <label className="sm:col-span-2">
            <span className="block text-xs font-semibold text-slate-700">
              Organization name
            </span>
            <input
              type="text"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </label>
          <label>
            <span className="block text-xs font-semibold text-slate-700">
              Client code
            </span>
            <input
              type="text"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-indigo-500 focus:outline-none"
            />
          </label>
          <label>
            <span className="block text-xs font-semibold text-slate-700">
              Partner type
            </span>
            <select
              value={partyType}
              onChange={(event) =>
                setPartyType(event.target.value as PartyType)
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="both">Sender &amp; Receiver</option>
              <option value="sender">Sender / Upstream</option>
              <option value="receiver">Receiver / Downstream</option>
            </select>
          </label>
          <label className="sm:col-span-2">
            <span className="block text-xs font-semibold text-slate-700">
              Contact email
            </span>
            <input
              type="email"
              value={contactEmail}
              onChange={(event) => setContactEmail(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {isCreating ? "Adding..." : "Add Partner"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
