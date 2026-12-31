import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
  selectSupportsTeams,
  selectWorkspaceOptions,
  selectWorkspaceTeams,
} from "@/store/auth/selectors";
import {
  selectActiveParties,
  selectContractsError,
} from "@/store/contracts/selectors";
import { createContract } from "@/store/contracts/thunks";
import type {
  ContractDirection,
  ContractDomain,
  ContractFormat,
} from "@/types/contract";

import { SelectField } from "./SelectField";

export const NewContractModal = ({ onClose }: { onClose: () => void }) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const parties = useAppSelector(selectActiveParties);
  const teams = useAppSelector(selectWorkspaceTeams);
  const supportsTeams = useAppSelector(selectSupportsTeams);
  const options = useAppSelector(selectWorkspaceOptions);
  const error = useAppSelector(selectContractsError);

  const [title, setTitle] = useState("");
  const [domain, setDomain] = useState<ContractDomain>("general");
  const [direction, setDirection] = useState<ContractDirection>("ingest");
  const [partyId, setPartyId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [format, setFormat] = useState<ContractFormat>("csv");

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = await dispatch(
      createContract({
        title,
        description: "",
        version: "1.0.0",
        domain,
        direction,
        format,
        encoding: "utf-8",
        delivery_method: "manual_upload",
        format_config: {},
        delivery_config: {},
        party: partyId || null,
        team: teamId || null,
        records: [
          {
            id: crypto.randomUUID(),
            name: "MainRecord",
            description: "",
            order: 0,
            format_settings: {},
            rules: [],
            fields: [],
          },
        ],
      }),
    );

    if (createContract.fulfilled.match(result)) {
      onClose();
      navigate(`/contracts/${result.payload.id}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h2 className="text-base font-semibold text-slate-900">New Contract</h2>
        {error && (
          <div
            role="alert"
            className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}
        <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
          <label className="block">
            <span className="block text-xs font-medium text-slate-700">
              Title
            </span>
            <input
              type="text"
              required
              placeholder="e.g. Daily Claims Ingest"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <SelectField
              label="Domain"
              value={domain}
              onChange={(value) => setDomain(value as ContractDomain)}
              options={options?.domains ?? []}
            />
            <SelectField
              label="Direction"
              value={direction}
              onChange={(value) => setDirection(value as ContractDirection)}
              options={options?.directions ?? []}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <SelectField
              label="External Party"
              value={partyId}
              onChange={setPartyId}
              emptyLabel="None"
              options={parties.map((party) => ({
                value: party.id,
                label: party.name,
              }))}
            />
            <SelectField
              label="Primary Format"
              value={format}
              onChange={(value) => setFormat(value as ContractFormat)}
              options={options?.formats ?? []}
            />
          </div>

          {supportsTeams && (
            <SelectField
              label="Team"
              value={teamId}
              onChange={setTeamId}
              emptyLabel="Workspace-wide"
              options={teams.map((team) => ({
                value: team.id,
                label: team.name,
              }))}
            />
          )}

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-3.5 py-1.5 text-sm font-medium text-white"
            >
              Create
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
