import React from "react";
import { useNavigate } from "react-router-dom";
import { Building2, GitBranch } from "lucide-react";

import { FormSelect } from "@/components/form";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { selectCanEditContract } from "@/store/auth/selectors";
import { patchActiveContractMeta } from "@/store/contracts/ducks";
import {
  selectContractIsDirty,
  selectContractIsSaving,
  selectContracts,
  selectParties,
} from "@/store/contracts/selectors";
import type { Contract, ContractListItem } from "@/types/contract";

// Radix Select rejects an empty string as an item value.
const NO_PARTY = "none";

interface ContractSelectorsProps {
  contract: Contract;
  familyVersions: ContractListItem[];
}

export const ContractSelectors = (props: ContractSelectorsProps) => {
  const { contract, familyVersions } = props;

  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const contracts = useAppSelector(selectContracts);
  const parties = useAppSelector(selectParties);
  const isDirty = useAppSelector(selectContractIsDirty);
  const isSaving = useAppSelector(selectContractIsSaving);
  const canEdit = useAppSelector(selectCanEditContract) && !isSaving;

  const partyOptions = [
    { id: NO_PARTY, name: "No party linked", code: "" },
    // A defunct party stays listed only while this contract still uses it.
    ...parties.filter(
      (party) => !party.is_defunct || party.id === contract.party,
    ),
  ];

  const openContract = (id: string, warning: string) => {
    if (isDirty && !window.confirm(warning)) {
      return;
    }

    navigate(`/contracts/${id}`);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <FormSelect
        aria-label="Select specification contract"
        options={contracts}
        labelKey="title"
        valueKey="id"
        value={contract.id}
        onChange={(event) =>
          openContract(
            event.target.value,
            "Discard your unsaved changes and switch contracts?",
          )
        }
        className="bg-slate-50 font-semibold text-slate-800"
      />

      <FormSelect
        aria-label="Select contract version"
        options={familyVersions}
        labelKey="version"
        valueKey="id"
        value={contract.id}
        onChange={(event) =>
          openContract(
            event.target.value,
            "Discard your unsaved changes and switch versions?",
          )
        }
        className="border-indigo-200 bg-indigo-50/60 text-indigo-950 hover:bg-indigo-50"
        optionComponent={({ option }) => (
          <span className="flex items-center gap-1.5 font-mono text-xs">
            <GitBranch className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
            <span>
              {option.version} ({option.status})
            </span>
          </span>
        )}
      />

      <FormSelect
        aria-label="Assign client or partner"
        options={partyOptions}
        labelKey="code"
        valueKey="id"
        value={contract.party ?? NO_PARTY}
        disabled={!canEdit}
        onChange={({ target }) =>
          dispatch(
            patchActiveContractMeta({
              party: target.value === NO_PARTY ? null : target.value,
            }),
          )
        }
        className="bg-white text-slate-600"
        optionComponent={({ option }) => (
          <span className="flex items-center gap-1.5 text-xs">
            <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>
              {option.code ? `${option.name} (${option.code})` : option.name}
            </span>
          </span>
        )}
      />
    </div>
  );
};
