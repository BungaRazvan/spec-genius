import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Copy, ExternalLink, Plus, Search, Trash2 } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
  selectActiveTenant,
  selectCanCreateContract,
  selectCanViewContract,
  selectHasPermission,
  selectSupportsTeams,
  selectWorkspaceOptions,
  selectWorkspaceTeams,
} from "@/store/auth/selectors";
import {
  selectActiveParties,
  selectContractFilters,
  selectContracts,
  selectContractsError,
  selectContractsLoading,
} from "@/store/contracts/selectors";
import { WorkspaceSetup } from "@/components/WorkspaceSetup";
import {
  cloneContract,
  createContract,
  deleteContract,
  fetchContracts,
} from "@/store/contracts/thunks";

import { setContractFilters } from "@/store/contracts/ducks";

import type {
  ContractDirection,
  ContractDomain,
  ContractFormat,
  ContractStatus,
} from "@/types/contract";

export const Dashboard: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const contracts = useAppSelector(selectContracts);
  const activeTenant = useAppSelector(selectActiveTenant);
  const parties = useAppSelector(selectActiveParties);
  const teams = useAppSelector(selectWorkspaceTeams);
  const supportsTeams = useAppSelector(selectSupportsTeams);
  const canCreateContract = useAppSelector(selectCanCreateContract);
  const canViewContract = useAppSelector(selectCanViewContract);
  const options = useAppSelector(selectWorkspaceOptions);
  const canDelete = useAppSelector(
    selectHasPermission("contracts.delete_contract"),
  );
  const contractsLoading = useAppSelector(selectContractsLoading);
  const filters = useAppSelector(selectContractFilters);
  const error = useAppSelector(selectContractsError);

  const [showNewModal, setShowNewModal] = useState(false);
  const [title, setTitle] = useState("");
  const [domain, setDomain] = useState<ContractDomain>("general");
  const [direction, setDirection] = useState<ContractDirection>("ingest");
  const [partyId, setPartyId] = useState("");
  const [teamId, setTeamId] = useState("");
  const [format, setFormat] = useState<ContractFormat>("csv");
  const [domainFilter, setDomainFilter] = useState<ContractDomain | "">("");
  const [deletingContractId, setDeletingContractId] = useState<string | null>(
    null,
  );

  if (!activeTenant) {
    return (
      <div className="p-6">
        <WorkspaceSetup />
      </div>
    );
  }

  if (!canViewContract) {
    return <p>You do not have permission to view contracts.</p>;
  }

  const applyFilters = (next: typeof filters) => {
    dispatch(setContractFilters(next));
    dispatch(fetchContracts(next));
  };
  const visibleContracts = contracts.filter(
    (contract) => !domainFilter || contract.domain === domainFilter,
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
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
      setShowNewModal(false);
      setTitle("");
      navigate(`/contracts/${result.payload.id}`);
    }
  };

  const handleClone = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const res = await dispatch(cloneContract(id));
    if (cloneContract.fulfilled.match(res)) {
      navigate(`/contracts/${res.payload.id}`);
    }
  };

  const handleDelete = async (
    event: React.MouseEvent,
    id: string,
    contractTitle: string,
  ) => {
    event.stopPropagation();
    if (
      !window.confirm(
        `Delete "${contractTitle}"? The contract will be archived and removed from this directory, but its data will be retained.`,
      )
    ) {
      return;
    }

    setDeletingContractId(id);
    await dispatch(deleteContract(id));
    setDeletingContractId(null);
  };

  return (
    <div className="mx-auto w-full max-w-[1360px] space-y-6 px-4 py-8 sm:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Data &amp; File Contracts Directory
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage contract schemas, partner details, and file formats.
          </p>
        </div>

        {canCreateContract && (
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-2 self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>New Contract</span>
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {!canCreateContract && (
        <p className="mt-4 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">
          You have read-only access to this workspace. Ask an owner or admin for
          editor access to create or change contracts.
        </p>
      )}

      <div className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by contract title, party, or filename pattern..."
            value={filters.search ?? ""}
            onChange={(e) =>
              applyFilters({ ...filters, search: e.target.value })
            }
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by domain"
            value={domainFilter}
            onChange={(e) =>
              setDomainFilter(e.target.value as ContractDomain | "")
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
            value={filters.party ?? ""}
            onChange={(e) =>
              applyFilters({ ...filters, party: e.target.value })
            }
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
              value={filters.team ?? ""}
              onChange={(e) =>
                applyFilters({ ...filters, team: e.target.value })
              }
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

      {contractsLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading contracts...
        </div>
      ) : visibleContracts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No contracts found in this workspace.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visibleContracts.map((contract) => (
            <article
              key={contract.id}
              onClick={() => navigate(`/contracts/${contract.id}`)}
              onKeyDown={(event) => {
                if (event.target !== event.currentTarget) return;
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  navigate(`/contracts/${contract.id}`);
                }
              }}
              role="link"
              tabIndex={0}
              className="group flex cursor-pointer flex-col justify-between space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-400 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="truncate rounded-md bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">
                        {contract.party_name || "No party"}
                      </span>
                    </div>
                    <h2 className="truncate text-base font-semibold text-slate-900 group-hover:text-indigo-700">
                      {contract.title}
                    </h2>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      contract.status === "active"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : contract.status === "deprecated"
                          ? "border-slate-200 bg-slate-100 text-slate-600"
                          : "border-amber-200 bg-amber-50 text-amber-800"
                    }`}
                  >
                    {contract.status === "active"
                      ? "Published"
                      : contract.status === "deprecated"
                        ? "Deprecated"
                        : "Draft"}{" "}
                    · v{contract.version}
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 min-h-10 text-xs leading-5 text-slate-500">
                  {contract.party_name || "No client or partner assigned"}
                  {" · "}
                  <span className="capitalize">{contract.domain}</span>
                  {" · "}
                  <span className="capitalize">{contract.direction}</span>
                </p>
              </div>

              <div className="flex items-end justify-between gap-3 border-t border-slate-100 pt-3">
                <div className="min-w-0 flex-1">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                      Expected file naming pattern
                    </div>
                    <div className="mt-1 truncate font-mono text-[10px] text-slate-700">
                      {contract.filename_pattern || "Not configured"}
                    </div>
                  </div>
                  <div className="mt-2 text-[10px] text-slate-400">
                    <span className="capitalize">{contract.domain}</span>
                    {" · "}
                    <span className="capitalize">{contract.direction}</span>
                    {" · "}
                    {contract.record_count ?? 0} records
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      navigate(`/contracts/${contract.id}`);
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open
                  </button>
                  {canCreateContract && (
                    <button
                      type="button"
                      title="Copy as a separate draft; this does not create version history"
                      onClick={(event) => handleClone(event, contract.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      title="Archive contract"
                      disabled={deletingContractId !== null}
                      onClick={(event) =>
                        handleDelete(event, contract.id, contract.title)
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {deletingContractId === contract.id
                        ? "Archiving..."
                        : "Delete"}
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-slate-900">
              New Contract
            </h2>
            {error && (
              <div
                role="alert"
                className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </div>
            )}
            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Daily Claims Ingest"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Domain
                  </label>
                  <select
                    value={domain}
                    onChange={(e) =>
                      setDomain(e.target.value as ContractDomain)
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                  >
                    {options?.domains.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Direction
                  </label>
                  <select
                    value={direction}
                    onChange={(e) =>
                      setDirection(e.target.value as ContractDirection)
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                  >
                    {options?.directions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    External Party
                  </label>
                  <select
                    value={partyId}
                    onChange={(e) => setPartyId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                  >
                    <option value="">None</option>
                    {parties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Primary Format
                  </label>
                  <select
                    value={format}
                    onChange={(e) =>
                      setFormat(e.target.value as ContractFormat)
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                  >
                    {options?.formats.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {supportsTeams && (
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Team
                  </label>
                  <select
                    value={teamId}
                    onChange={(e) => setTeamId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                  >
                    <option value="">Workspace-wide</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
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
      )}
    </div>
  );
};
