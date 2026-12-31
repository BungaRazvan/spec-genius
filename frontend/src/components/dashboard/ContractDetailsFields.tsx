import React from "react";

import { useAppSelector } from "@/lib/hooks";
import {
  selectSupportsTeams,
  selectWorkspaceOptions,
  selectWorkspaceTeams,
} from "@/store/auth/selectors";
import { selectActiveParties } from "@/store/contracts/selectors";
import type { ContractDirection, ContractDomain } from "@/types/contract";

import { SelectField } from "./SelectField";

export interface ContractDetails {
  title: string;
  domain: ContractDomain;
  direction: ContractDirection;
  partyId: string;
  teamId: string;
}

export const EMPTY_DETAILS: ContractDetails = {
  title: "",
  domain: "general",
  direction: "ingest",
  partyId: "",
  teamId: "",
};

export const toContractDetails = (details: ContractDetails) => ({
  title: details.title,
  domain: details.domain,
  direction: details.direction,
  party: details.partyId || null,
  team: details.teamId || null,
});

interface ContractDetailsFieldsProps {
  value: ContractDetails;
  onChange: (value: ContractDetails) => void;
  // Sits beside the party picker.
  children?: React.ReactNode;
}

export const ContractDetailsFields = (props: ContractDetailsFieldsProps) => {
  const { value, onChange, children } = props;
  const parties = useAppSelector(selectActiveParties);
  const teams = useAppSelector(selectWorkspaceTeams);
  const supportsTeams = useAppSelector(selectSupportsTeams);
  const options = useAppSelector(selectWorkspaceOptions);
  const update = (patch: Partial<ContractDetails>) =>
    onChange({ ...value, ...patch });

  return (
    <>
      <label className="block">
        <span className="block text-xs font-medium text-slate-700">Title</span>
        <input
          type="text"
          required
          placeholder="e.g. Daily Claims Ingest"
          value={value.title}
          onChange={(event) => update({ title: event.target.value })}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <SelectField
          label="Domain"
          value={value.domain}
          onChange={(domain) => update({ domain: domain as ContractDomain })}
          options={options?.domains ?? []}
        />
        <SelectField
          label="Direction"
          value={value.direction}
          onChange={(direction) =>
            update({ direction: direction as ContractDirection })
          }
          options={options?.directions ?? []}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <SelectField
          label="External Party"
          value={value.partyId}
          onChange={(partyId) => update({ partyId })}
          emptyLabel="None"
          options={parties.map((party) => ({
            value: party.id,
            label: party.name,
          }))}
        />
        {children}
      </div>

      {supportsTeams && (
        <SelectField
          label="Team"
          value={value.teamId}
          onChange={(teamId) => update({ teamId })}
          emptyLabel="Workspace-wide"
          options={teams.map((team) => ({ value: team.id, label: team.name }))}
        />
      )}
    </>
  );
};
