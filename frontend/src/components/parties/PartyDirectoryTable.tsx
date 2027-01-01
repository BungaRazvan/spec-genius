import React from "react";
import type { ContractDeliveryMethod, ContractListItem, Party } from "../../types/contract";

const deliveryMethodLabels: Record<ContractDeliveryMethod, string> = {
  sftp_pull: "SFTP pull",
  sftp_upload: "SFTP upload",
  manual_upload: "Manual upload",
  api: "API / webhook",
  object_storage: "Object storage",
};

interface PartyDirectoryTableProps {
  parties: Party[];
  contracts: ContractListItem[];
  canEdit: boolean;
  onOpenContract: (contractId: string) => void;
  onToggleDefunct: (party: Party) => void;
}

const getPartyTypeLabel = (party: Party): string => {
  if (party.party_type === "both") return "Sender & Receiver";
  return party.party_type === "sender"
    ? "Sender / Upstream"
    : "Receiver / Downstream";
};

export const PartyDirectoryTable: React.FC<PartyDirectoryTableProps> = ({
  parties,
  contracts,
  canEdit,
  onOpenContract,
  onToggleDefunct,
}) => (
  <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-border bg-subtle text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <th className="whitespace-nowrap px-4 py-3.5">
              Client / Organization
            </th>
            <th className="whitespace-nowrap px-4 py-3.5">
              Client Code &amp; Type
            </th>
            <th className="whitespace-nowrap px-4 py-3.5">
              Transport &amp; File Pattern
            </th>
            <th className="whitespace-nowrap px-4 py-3.5">
              Assigned Contracts
            </th>
            <th className="whitespace-nowrap px-4 py-3.5">Status</th>
            <th className="px-4 py-3.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line-faint">
          {parties.length === 0 ? (
            <tr>
              <td
                colSpan={6}
                className="px-4 py-10 text-center text-sm text-muted-foreground"
              >
                No clients or partners found in this workspace.
              </td>
            </tr>
          ) : (
            parties.map((party) => {
              const assignedContracts = contracts.filter(
                (contract) => contract.party === party.id,
              );
              return (
                <tr
                  key={party.id}
                  className={`transition hover:bg-subtle/80 ${
                    party.is_defunct ? "opacity-50" : ""
                  }`}
                >
                  <td className="px-4 py-4">
                    <div className="font-semibold text-foreground">
                      {party.name}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {getPartyTypeLabel(party)}
                      {party.contact_email && (
                        <>
                          {" · "}
                          {party.contact_email}
                        </>
                      )}
                    </div>
                  </td>
                  <td className="space-y-1 px-4 py-4 font-mono text-xs">
                    <div>
                      <span className="rounded border border-brand-200 bg-brand-50 px-2 py-0.5 font-bold text-brand-700">
                        {party.code || "—"}
                      </span>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Partner code
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    {assignedContracts.length ? (
                      <div className="space-y-1.5">
                        {assignedContracts.map((contract) => (
                          <div key={contract.id} className="min-w-[180px]">
                            <div className="text-xs font-medium text-foreground">
                              {deliveryMethodLabels[contract.delivery_method]}
                            </div>
                            <div className="mt-0.5 max-w-[280px] truncate font-mono text-[11px] text-muted-foreground">
                              {contract.filename_pattern ||
                                "Filename pattern not configured"}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-faint">
                        Configure delivery on an assigned contract
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex flex-wrap gap-1.5">
                      {assignedContracts.length ? (
                        assignedContracts.map((contract) => (
                          <button
                            key={contract.id}
                            type="button"
                            onClick={() => onOpenContract(contract.id)}
                            className="rounded-md border border-border bg-muted px-2.5 py-1 text-xs font-medium text-body transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
                          >
                            {contract.title}
                          </button>
                        ))
                      ) : (
                        <span className="text-xs text-faint">
                          No contracts yet
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        party.is_defunct
                          ? "border-border bg-muted text-muted-foreground"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {party.is_defunct ? "Defunct" : "Active"}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-right">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onToggleDefunct(party)}
                        className="text-xs font-medium text-muted-foreground hover:text-brand-700"
                      >
                        {party.is_defunct ? "Restore" : "Mark defunct"}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  </div>
);
