import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
  selectCanCreateContract,
  selectCanDeleteContract,
} from "@/store/auth/selectors";
import { selectContractsLoading } from "@/store/contracts/selectors";
import { cloneContract, deleteContract } from "@/store/contracts/thunks";
import type { ContractListItem } from "@/types/contract";

import { ContractCard } from "./ContractCard";

const Notice = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
    {children}
  </div>
);

export const ContractGrid = ({
  contracts,
}: {
  contracts: ContractListItem[];
}) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const isLoading = useAppSelector(selectContractsLoading);
  const canCreate = useAppSelector(selectCanCreateContract);
  const canDelete = useAppSelector(selectCanDeleteContract);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const copyContract = async (id: string) => {
    const result = await dispatch(cloneContract(id));
    if (cloneContract.fulfilled.match(result)) {
      navigate(`/contracts/${result.payload.id}`);
    }
  };

  const archiveContract = async ({ id, title }: ContractListItem) => {
    if (
      !window.confirm(
        `Delete "${title}"? The contract will be archived and removed from this directory, but its data will be retained.`,
      )
    ) {
      return;
    }

    setDeletingId(id);
    await dispatch(deleteContract(id));
    setDeletingId(null);
  };

  if (isLoading) {
    return <Notice>Loading contracts...</Notice>;
  }

  if (contracts.length === 0) {
    return <Notice>No contracts found in this workspace.</Notice>;
  }

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
      {contracts.map((contract) => (
        <ContractCard
          key={contract.id}
          contract={contract}
          canCreate={canCreate}
          canDelete={canDelete}
          deletingId={deletingId}
          onCopy={() => copyContract(contract.id)}
          onDelete={() => archiveContract(contract)}
        />
      ))}
    </div>
  );
};
