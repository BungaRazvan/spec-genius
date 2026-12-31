import React from "react";

import { ContractStatusBadge } from "@/components/specification/ContractStatusBadge";
import { FormInput, FormSelect } from "@/components/form";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { selectWorkspaceOptions } from "@/store/auth/selectors";
import { patchActiveContractMeta } from "@/store/contracts/ducks";
import type { Contract, ContractFormat } from "@/types/contract";

interface ContractIdentityBarProps {
  contract: Contract;
  canEdit: boolean;
}

export const ContractIdentityBar = ({
  contract,
  canEdit,
}: ContractIdentityBarProps) => {
  const dispatch = useAppDispatch();
  const options = useAppSelector(selectWorkspaceOptions);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <FormInput
        aria-label="Contract title"
        disabled={!canEdit}
        data-collab="meta:title"
        value={contract.title}
        onChange={(event) =>
          dispatch(patchActiveContractMeta({ title: event.target.value }))
        }
        className="!w-auto max-w-full rounded-lg !border-transparent px-1.5 py-1 text-lg font-semibold"
      />

      <ContractStatusBadge status={contract.status} />

      <FormSelect
        aria-label="File format"
        options={options?.formats ?? []}
        value={contract.format}
        disabled={!canEdit}
        onChange={(event) =>
          dispatch(
            patchActiveContractMeta({
              format: event.target.value as ContractFormat,
            }),
          )
        }
      />
    </div>
  );
};
