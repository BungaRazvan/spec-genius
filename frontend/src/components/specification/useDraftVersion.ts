import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { selectCanCreateContract } from "@/store/auth/selectors";
import {
  selectContractIsDirty,
  selectContractIsSaving,
} from "@/store/contracts/selectors";
import { createDraftVersion } from "@/store/contracts/thunks";
import type { Contract } from "@/types/contract";

const suggestNextVersion = (version: string): string => {
  const match = /^(v?)(\d+)\.(\d+)\.(\d+)$/.exec(version);

  if (!match) {
    return "";
  }

  return `${match[1]}${match[2]}.${match[3]}.${Number(match[4]) + 1}`;
};

// State and submit handling for the "Create a draft version" dialog.
export const useDraftVersion = (contract: Contract | null) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const canCreateContract = useAppSelector(selectCanCreateContract);
  const isDirty = useAppSelector(selectContractIsDirty);
  const isSaving = useAppSelector(selectContractIsSaving);

  const [isOpen, setIsOpen] = useState(false);
  const [version, setVersion] = useState("");

  const open = () => {
    setVersion(suggestNextVersion(contract?.version ?? ""));
    setIsOpen(true);
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const label = version.trim();

    if (!contract || !label || !canCreateContract || isDirty || isSaving) {
      return;
    }

    const result = await dispatch(
      createDraftVersion({ id: contract.id, version: label }),
    );

    if (createDraftVersion.fulfilled.match(result)) {
      setIsOpen(false);
      setVersion("");
      navigate(`/contracts/${result.payload.id}`);
    }
  };

  return {
    isOpen,
    version,
    setVersion,
    open,
    close: () => setIsOpen(false),
    submit,
  };
};
