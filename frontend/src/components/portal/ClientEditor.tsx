import React, { useCallback, useState } from "react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";

import { LiveContext } from "@/components/collab/LiveContext";
import { LiveStatus } from "@/components/collab/LiveStatus";
import { PresenceLayer } from "@/components/collab/PresenceLayer";
import BuildSpecification from "@/components/specification/builder/BuildSpecification";
import {
  ClientEditingContext,
  LiveClientContext,
} from "@/components/specification/builder/ClientEditingContext";
import DelimitedTextSettings from "@/components/specification/builder/DelimitedTextSettings";
import { RecordTabs } from "@/components/specification/header/RecordTabs";
import { useLiveContract } from "@/lib/collab/useLiveContract";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { portalFetch } from "@/lib/portalApi";
import authReducer from "@/store/auth/ducks";
import contractsReducer, {
  patchActiveContractMeta,
  updateRecordInActiveContract,
} from "@/store/contracts/ducks";
import { selectActiveRecord } from "@/store/contracts/selectors";
import type { Contract, ContractRecord } from "@/types/contract";
import type { PortalContract, PortalReview } from "@/types/review";

/** The builder expects a whole contract; the rest is never sent back. */
const asContract = (view: PortalContract): Contract =>
  ({
    ...view,
    version_family: view.id,
    team: null,
    party: null,
    slug: "",
    domain: "general",
    delivery_config: {},
    is_defunct: false,
    created_at: "",
    updated_at: "",
    schedules: [],
    records: view.records.map((record) => ({
      ...record,
      fields: record.fields.map((field) => ({
        ...field,
        sensitivity: "none",
        technical_note: "",
      })),
    })),
  }) as unknown as Contract;

/**
 * A store of its own, so the builder can be reused without the client's copy
 * ever mixing with workspace data.
 */
const createEditorStore = (view: PortalContract, review: PortalReview) => {
  const contract = asContract(view);
  const init = { type: "@@INIT" };

  return configureStore({
    reducer: { auth: authReducer, contracts: contractsReducer },
    preloadedState: {
      auth: { ...authReducer(undefined, init), options: review.options },
      contracts: {
        ...contractsReducer(undefined, init),
        activeContract: contract,
        activeRecordId: contract.records[0]?.id ?? null,
      },
    },
  });
};

export interface ProposalBody {
  filename_pattern: string;
  records: ContractRecord[];
}

const EditorBody = ({
  saving,
  onSave,
}: {
  saving: boolean;
  onSave: (body: ProposalBody) => void;
}) => {
  const dispatch = useAppDispatch();
  const contract = useAppSelector((state) => state.contracts.activeContract);
  const dirty = useAppSelector((state) => state.contracts.dirty);
  const record = useAppSelector(selectActiveRecord);

  if (!contract) return null;

  const update = (patch: Partial<ContractRecord>) => {
    if (record) {
      dispatch(updateRecordInActiveContract({ recordId: record.id, patch }));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <label className="min-w-72 flex-1 text-xs font-semibold text-body">
          File name pattern
          <input
            value={contract.filename_pattern}
            maxLength={255}
            onChange={(event) =>
              dispatch(
                patchActiveContractMeta({
                  filename_pattern: event.target.value,
                }),
              )
            }
            className="mt-1 block w-full rounded-lg border border-line-strong px-2.5 py-1.5 font-mono text-xs font-normal"
          />
        </label>
        <button
          type="button"
          disabled={!dirty || saving}
          onClick={() =>
            onSave({
              filename_pattern: contract.filename_pattern,
              records: contract.records,
            })
          }
          className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-brand-foreground disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save my version"}
        </button>
      </div>
      <RecordTabs contract={contract} activeRecord={record} canEdit />
      {record && ["csv", "txt"].includes(contract.format) && (
        <DelimitedTextSettings
          record={record}
          canEdit
          onUpdateRecord={update}
        />
      )}
      <BuildSpecification
        contract={contract}
        activeRecord={record}
        canEdit
        onUpdateRecord={update}
      />
    </div>
  );
};

/** Remount (change `key`) to load a newly saved or discarded version. */
export const ClientEditor = ({
  review,
  saving,
  onSave,
}: {
  review: PortalReview;
  saving: boolean;
  onSave: (body: ProposalBody) => void;
}) => {
  const [store] = useState(() =>
    createEditorStore(review.proposal?.contract ?? review.contract, review),
  );

  return (
    <Provider store={store}>
      <ClientEditingContext.Provider value>
        <EditorBody saving={saving} onSave={onSave} />
      </ClientEditingContext.Provider>
    </Provider>
  );
};

const LiveBody = ({ reviewId }: { reviewId: string }) => {
  const dispatch = useAppDispatch();
  const contract = useAppSelector((state) => state.contracts.activeContract);
  const record = useAppSelector(selectActiveRecord);

  const getTicket = useCallback(
    async () =>
      (
        await portalFetch<{ ticket: string }>(
          `reviews/${reviewId}/collab-ticket/`,
          { method: "POST" },
        )
      ).ticket,
    [reviewId],
  );
  const live = useLiveContract({
    enabled: true,
    contractId: contract?.id,
    getTicket,
  });
  const canEdit = live.status === "live";

  if (!contract) return null;

  const update = (patch: Partial<ContractRecord>) => {
    if (record) {
      dispatch(updateRecordInActiveContract({ recordId: record.id, patch }));
    }
  };

  return (
    <LiveContext.Provider value={live}>
      <PresenceLayer />
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs text-amber-900">
            You are editing the draft together with the team. Changes apply as
            you type.
          </p>
          <LiveStatus />
        </div>
        <RecordTabs
          contract={contract}
          activeRecord={record}
          canEdit={canEdit}
        />
        {record && ["csv", "txt"].includes(contract.format) && (
          <DelimitedTextSettings
            record={record}
            canEdit={canEdit}
            onUpdateRecord={update}
          />
        )}
        <BuildSpecification
          contract={contract}
          activeRecord={record}
          canEdit={canEdit}
          onUpdateRecord={update}
        />
      </div>
    </LiveContext.Provider>
  );
};

/** The draft itself, edited together with the team. */
export const LiveClientEditor = ({ review }: { review: PortalReview }) => {
  const [store] = useState(() => createEditorStore(review.contract, review));

  return (
    <Provider store={store}>
      <ClientEditingContext.Provider value>
        <LiveClientContext.Provider value>
          <LiveBody reviewId={review.id} />
        </LiveClientContext.Provider>
      </ClientEditingContext.Provider>
    </Provider>
  );
};
