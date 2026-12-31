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
  // Absent when the user may not see delivery methods.
  onDeliveryMethods?: (party: Party) => void;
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
  onDeliveryMethods,
}) => (
  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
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
        <tbody className="divide-y divide-slate-100">
          {parties.length === 0 ? (
            <tr>
              <td
                colSpan={6}
                className="px-4 py-10 text-center text-sm text-slate-500"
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
                  className={`transition hover:bg-slate-50/80 ${
                    party.is_defunct ? "opacity-50" : ""
                  }`}
                >
                  <td className="px-4 py-4">
                    <div className="font-semibold text-slate-900">
                      {party.name}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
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
                      <span className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-bold text-indigo-700">
                        {party.code || "—"}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Partner code
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    {assignedContracts.length ? (
                      <div className="space-y-1.5">
                        {assignedContracts.map((contract) => (
                          <div key={contract.id} className="min-w-[180px]">
                            <div className="text-xs font-medium text-slate-800">
                              {deliveryMethodLabels[contract.delivery_method]}
                            </div>
                            <div className="mt-0.5 max-w-[280px] truncate font-mono text-[11px] text-slate-500">
                              {contract.filename_pattern ||
                                "Filename pattern not configured"}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">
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
                            className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                          >
                            {contract.title}
                          </button>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">
                          No contracts yet
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        party.is_defunct
                          ? "border-slate-200 bg-slate-100 text-slate-500"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {party.is_defunct ? "Defunct" : "Active"}
                    </span>
                  </td>
                  <td className="space-y-1 px-4 py-4 text-right">
                    {onDeliveryMethods && (
                      <button
                        type="button"
                        onClick={() => onDeliveryMethods(party)}
                        className="block w-full whitespace-nowrap text-right text-xs font-medium text-indigo-700 hover:underline"
                      >
                        Delivery methods
                      </button>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onToggleDefunct(party)}
                        className="text-xs font-medium text-slate-500 hover:text-indigo-700"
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
