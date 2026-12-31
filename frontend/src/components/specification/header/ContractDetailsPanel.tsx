import React from "react";

import DelimitedTextSettings from "@/components/specification/builder/DelimitedTextSettings";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
  selectCanViewDeliveryProfiles,
  selectWorkspaceOptions,
} from "@/store/auth/selectors";
import { patchActiveContractMeta } from "@/store/contracts/ducks";
import { DeliveryProfilePicker } from "./DeliveryProfilePicker";
import type {
  Contract,
  ContractDeliveryMethod,
  ContractRecord,
} from "@/types/contract";

const CONTROL_CLASS =
  "w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none disabled:bg-slate-50";

interface ContractDetailsPanelProps {
  contract: Contract;
  activeRecord: ContractRecord | null;
  canEdit: boolean;
  onUpdateRecord: (patch: Partial<ContractRecord>) => void;
}

export const ContractDetailsPanel = (props: ContractDetailsPanelProps) => {
  const { contract, activeRecord, canEdit, onUpdateRecord } = props;
  const dispatch = useAppDispatch();
  const options = useAppSelector(selectWorkspaceOptions);
  const showProfiles = useAppSelector(selectCanViewDeliveryProfiles);

  const isDelimited = contract.format === "csv" || contract.format === "txt";
  const hasLineEndings = isDelimited || contract.format === "json";
  const lineEnding = contract.format_config.line_ending;

  return (
    <div className="mt-3 space-y-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
      <div className="grid gap-3 md:grid-cols-2">
        <label className="space-y-1">
          <span className="block text-xs font-semibold text-slate-700">
            Text encoding
          </span>
          <input
            list="contract-encodings"
            aria-label="Text encoding"
            disabled={!canEdit}
            data-collab="meta:encoding"
            value={contract.encoding}
            onChange={(event) =>
              dispatch(
                patchActiveContractMeta({ encoding: event.target.value }),
              )
            }
            className={CONTROL_CLASS}
          />
          <datalist id="contract-encodings">
            {options?.encodings.map((option) => (
              <option key={option.value} value={option.value} />
            ))}
          </datalist>
        </label>

        <label className="space-y-1">
          <span className="block text-xs font-semibold text-slate-700">
            Delivery method
          </span>
          <select
            aria-label="Delivery method"
            disabled={!canEdit}
            value={contract.delivery_method}
            onChange={(event) =>
              dispatch(
                patchActiveContractMeta({
                  delivery_method: event.target.value as ContractDeliveryMethod,
                }),
              )
            }
            className={CONTROL_CLASS}
          >
            {options?.delivery_methods.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        {showProfiles && (
          <DeliveryProfilePicker contract={contract} canEdit={canEdit} />
        )}
      </div>

      {isDelimited && activeRecord && (
        <DelimitedTextSettings
          record={activeRecord}
          canEdit={canEdit}
          onUpdateRecord={onUpdateRecord}
        />
      )}

      {hasLineEndings && (
        <label className="block space-y-1">
          <span className="block text-xs font-semibold text-slate-700">
            Text line ending
          </span>
          <select
            aria-label="Text line ending"
            disabled={!canEdit}
            value={typeof lineEnding === "string" ? lineEnding : "lf"}
            onChange={(event) =>
              dispatch(
                patchActiveContractMeta({
                  format_config: {
                    ...contract.format_config,
                    line_ending: event.target.value,
                  },
                }),
              )
            }
            className={CONTROL_CLASS}
          >
            {options?.line_endings.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
};
