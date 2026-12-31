import React from "react";
import { useNavigate } from "react-router-dom";
import { Copy, GitBranch, GitCommitHorizontal, Save } from "lucide-react";

import { ActionButton } from "@/components/ActionButton";
import { isShared, useLive } from "@/components/collab/LiveContext";
import { LiveStatus } from "@/components/collab/LiveStatus";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
  selectCanCreateContract,
  selectCanEditContract,
} from "@/store/auth/selectors";
import {
  ContractProblems,
  selectContractIsDirty,
  selectContractIsSaving,
} from "@/store/contracts/selectors";
import {
  cloneContract,
  publishContractVersion,
  saveContractTree,
} from "@/store/contracts/thunks";
import type { Contract } from "@/types/contract";

interface ContractActionsProps {
  contract: Contract;
  problems: ContractProblems;
  onNewDraft: () => void;
}

export const ContractActions = (props: ContractActionsProps) => {
  const { contract, problems, onNewDraft } = props;

  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const isDirty = useAppSelector(selectContractIsDirty);
  const isSaving = useAppSelector(selectContractIsSaving);
  const canCreateContract = useAppSelector(selectCanCreateContract);
  const canEditContract = useAppSelector(selectCanEditContract);
  const shared = isShared(useLive().status);

  const hasProblems =
    problems.version || problems.sheetName || problems.formatConfig;
  const cannotBranch = !canCreateContract || isDirty || isSaving;

  const handlePublish = async () => {
    if (!canEditContract || isSaving) {
      return;
    }

    if (isDirty) {
      const saved = await dispatch(saveContractTree(contract));
      if (!saveContractTree.fulfilled.match(saved)) return;
    }

    await dispatch(publishContractVersion(contract.id));
  };

  const handleCopy = async () => {
    if (cannotBranch) {
      return;
    }

    const result = await dispatch(cloneContract(contract.id));

    if (cloneContract.fulfilled.match(result)) {
      navigate(`/contracts/${result.payload.id}`);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <LiveStatus />

      {canCreateContract && (
        <>
          <ActionButton
            variant="secondary"
            icon={GitBranch}
            onClick={onNewDraft}
            disabled={cannotBranch}
            title={
              isDirty
                ? "Save changes before creating a new version"
                : "Create a draft version while preserving this version's status"
            }
          >
            New Draft Version
          </ActionButton>
          <ActionButton
            variant="secondary"
            icon={Copy}
            onClick={handleCopy}
            disabled={cannotBranch}
            title={
              isDirty
                ? "Save changes before copying this contract"
                : "Create a separate draft copy"
            }
          >
            Copy as New Contract
          </ActionButton>
        </>
      )}

      {contract.status !== "active" &&
        (canCreateContract || canEditContract) && (
          <ActionButton
            variant="primary"
            icon={GitCommitHorizontal}
            disabled={!canEditContract || isSaving || hasProblems}
            onClick={handlePublish}
            title={
              isDirty
                ? "Save changes and publish this version"
                : "Publish this version and retire the previous published version"
            }
          >
            {isSaving ? "Publishing..." : "Publish Version"}
          </ActionButton>
        )}

      {canEditContract && !shared && (
        <ActionButton
          variant="primary"
          icon={Save}
          disabled={!isDirty || isSaving || hasProblems}
          onClick={() => dispatch(saveContractTree(contract))}
        >
          {isSaving ? "Saving..." : isDirty ? "Save Changes" : "Saved"}
        </ActionButton>
      )}
    </div>
  );
};
