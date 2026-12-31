import React, { useState } from "react";
import { Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
  selectActiveTenant,
  selectCanEditInTenant,
  selectCanViewDeliveryProfiles,
} from "@/store/auth/selectors";
import {
  selectContracts,
  selectContractsError,
  selectParties,
} from "@/store/contracts/selectors";
import { WorkspaceSetup } from "@/components/WorkspaceSetup";
import { AddPartyModal } from "@/components/parties/AddPartyModal";
import type { CreatePartyPayload } from "@/components/parties/AddPartyModal";
import { DeliveryProfilesDialog } from "@/components/parties/DeliveryProfilesDialog";
import { PartyDirectoryTable } from "@/components/parties/PartyDirectoryTable";
import { createParty, updateParty } from "@/store/contracts/thunks";
import type { Party } from "@/types/contract";

export const PartiesPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const parties = useAppSelector(selectParties);
  const contracts = useAppSelector(selectContracts);
  const activeTenant = useAppSelector(selectActiveTenant);
  const canEdit = useAppSelector(selectCanEditInTenant);
  const error = useAppSelector(selectContractsError);

  const [isCreating, setIsCreating] = useState(false);
  const [showAddParty, setShowAddParty] = useState(false);
  const canViewProfiles = useAppSelector(selectCanViewDeliveryProfiles);
  const [profilesFor, setProfilesFor] = useState<Party | null>(null);

  const handleAdd = async (party: CreatePartyPayload) => {
    setIsCreating(true);

    try {
      const result = await dispatch(createParty(party));
      if (createParty.fulfilled.match(result)) setShowAddParty(false);
    } finally {
      setIsCreating(false);
    }
  };

  if (!activeTenant) {
    return (
      <div className="p-6">
        <WorkspaceSetup />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1360px] space-y-6 px-4 py-8 sm:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Clients &amp; Trading Partners
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure partner codes, delivery methods, and the contracts they
            exchange with your workspace.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowAddParty(true)}
            className="inline-flex items-center gap-2 self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            Add Client / Partner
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

      {!canEdit && (
        <p className="mt-4 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">
          You have read-only access to this workspace. Ask an owner or admin for
          editor access to create or change parties.
        </p>
      )}

      <PartyDirectoryTable
        parties={parties}
        contracts={contracts}
        canEdit={canEdit}
        onDeliveryMethods={canViewProfiles ? setProfilesFor : undefined}
        onOpenContract={(contractId) => navigate(`/contracts/${contractId}`)}
        onToggleDefunct={(party) =>
          dispatch(
            updateParty({
              id: party.id,
              patch: { is_defunct: !party.is_defunct },
            }),
          )
        }
      />

      {profilesFor && (
        <DeliveryProfilesDialog
          party={profilesFor}
          onClose={() => setProfilesFor(null)}
        />
      )}

      {showAddParty && (
        <AddPartyModal
          error={error}
          isCreating={isCreating}
          onClose={() => setShowAddParty(false)}
          onSubmit={handleAdd}
        />
      )}
    </div>
  );
};
