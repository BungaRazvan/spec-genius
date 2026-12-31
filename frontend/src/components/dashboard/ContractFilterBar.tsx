import React from "react";
import { Search } from "lucide-react";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
  selectSupportsTeams,
  selectWorkspaceOptions,
  selectWorkspaceTeams,
} from "@/store/auth/selectors";
import { setContractFilters } from "@/store/contracts/ducks";
import {
  selectActiveParties,
  selectContractFilters,
} from "@/store/contracts/selectors";
import { fetchContracts } from "@/store/contracts/thunks";
import type { ContractDomain, ContractStatus } from "@/types/contract";

interface ContractFilterBarProps {
  domainFilter: ContractDomain | "";
  onDomainFilterChange: (domain: ContractDomain | "") => void;
}

export const ContractFilterBar = (props: ContractFilterBarProps) => {
  const { domainFilter, onDomainFilterChange } = props;

  const dispatch = useAppDispatch();
  const filters = useAppSelector(selectContractFilters);
  const parties = useAppSelector(selectActiveParties);
  const options = useAppSelector(selectWorkspaceOptions);
  const supportsTeams = useAppSelector(selectSupportsTeams);
  const teams = useAppSelector(selectWorkspaceTeams);

  const applyFilters = (next: typeof filters) => {
    dispatch(setContractFilters(next));
    dispatch(fetchContracts(next));
  };

  return (
    <div className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
      <div className="relative w-full max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search by contract title, party, or filename pattern..."
          value={filters.search ?? ""}
          onChange={(e) => applyFilters({ ...filters, search: e.target.value })}
          className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <select
          aria-label="Filter by domain"
          value={domainFilter}
          onChange={(e) =>
            onDomainFilterChange(e.target.value as ContractDomain | "")
          }
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
        >
          <option value="">All domains</option>
          {options?.domains.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by client or partner"
          value={filters.party ?? ""}
          onChange={(e) => applyFilters({ ...filters, party: e.target.value })}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
        >
          <option value="">All Clients &amp; Partners</option>
          {parties.map((party) => (
            <option key={party.id} value={party.id}>
              {party.name} ({party.code})
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          value={filters.status ?? ""}
          onChange={(e) =>
            applyFilters({
              ...filters,
              status: e.target.value as ContractStatus | "",
            })
          }
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
        >
          <option value="">All statuses</option>
          {options?.statuses.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {supportsTeams && (
          <select
            aria-label="Filter by team"
            value={filters.team ?? ""}
            onChange={(e) => applyFilters({ ...filters, team: e.target.value })}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            <option value="">All teams</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
};
