import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { track } from "@/lib/telemetry/analytics";
import { selectWorkspaceOptions } from "@/store/auth/selectors";
import { selectContractsError } from "@/store/contracts/selectors";
import { createContract } from "@/store/contracts/thunks";
import type { ContractFormat } from "@/types/contract";

import {
  ContractDetailsFields,
  EMPTY_DETAILS,
  toContractDetails,
} from "./ContractDetailsFields";
import { SelectField } from "./SelectField";

export const NewContractModal = ({ onClose }: { onClose: () => void }) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const options = useAppSelector(selectWorkspaceOptions);
  const error = useAppSelector(selectContractsError);

  const [details, setDetails] = useState(EMPTY_DETAILS);
  const [format, setFormat] = useState<ContractFormat>("csv");

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = await dispatch(
      createContract({
        ...toContractDetails(details),
        description: "",
        version: "1.0.0",
        format,
        encoding: "utf-8",
        delivery_method: "manual_upload",
        format_config: {},
        delivery_config: {},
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
      track("contract_created", { source: "blank", format });
      onClose();
      navigate(`/contracts/${result.payload.id}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h2 className="text-base font-semibold text-slate-900">New Contract</h2>
        {error && (
          <div
            role="alert"
            className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}
        <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
          <ContractDetailsFields value={details} onChange={setDetails}>
            <SelectField
              label="Primary Format"
              value={format}
              onChange={(value) => setFormat(value as ContractFormat)}
              options={options?.formats ?? []}
            />
          </ContractDetailsFields>

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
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
  );
};
