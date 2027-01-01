import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";

import { LiveContext } from "@/components/collab/LiveContext";
import { PresenceLayer } from "@/components/collab/PresenceLayer";
import {
  FieldComments,
  useFieldCommentCounts,
} from "@/components/review/FieldComments";
import { ReviewTab } from "@/components/review/ReviewTab";
import BuildSpecification from "@/components/specification/builder/BuildSpecification";
import { DraftVersionDialog } from "@/components/specification/DraftVersionDialog";
import MetadataHeader from "@/components/specification/header/MetadataHeader";
import SpecificationNavbar from "@/components/specification/navbar/SpecificationNavbar";
import type { WorkspaceTab } from "@/components/specification/navbar/WorkspaceTabs";
import TestSampleGeneratorTab from "@/components/specification/sample/SampleGeneratorPanel";
import { SpecificationDocumentState } from "@/components/specification/SpecificationDocumentState";
import { useDraftVersion } from "@/components/specification/useDraftVersion";
import { ContractVersionHistory } from "@/components/specification/versioning/ContractVersionHistory";
import { apiFetchRequired } from "@/lib/api";
import { useLiveContract } from "@/lib/collab/useLiveContract";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
  selectCanEditContract,
  selectCanViewContract,
} from "@/store/auth/selectors";
import { updateRecordInActiveContract } from "@/store/contracts/ducks";
import {
  selectActiveContractForId,
  selectActiveContractLoading,
  selectActiveRecord,
  selectContractIsDirty,
  selectContractIsSaving,
  selectContractProblems,
  selectContractsError,
  selectFamilyVersions,
} from "@/store/contracts/selectors";
import { fetchContractById } from "@/store/contracts/thunks";
import type { ContractRecord } from "@/types/contract";

export const SpecificationDocument: React.FC<{ contractId?: string }> = ({
  contractId,
}) => {
  const { id: routeId } = useParams<{ id: string }>();
  const id = contractId ?? routeId;
  const dispatch = useAppDispatch();

  const contract = useAppSelector(selectActiveContractForId(id ?? null));
  const activeRecord = useAppSelector(selectActiveRecord);
  const familyVersions = useAppSelector(selectFamilyVersions);
  const problems = useAppSelector(selectContractProblems);
  const isDirty = useAppSelector(selectContractIsDirty);
  const isSaving = useAppSelector(selectContractIsSaving);
  const canEditContract = useAppSelector(selectCanEditContract);
  const canViewContract = useAppSelector(selectCanViewContract);
  const isLoading = useAppSelector(selectActiveContractLoading);
  const error = useAppSelector(selectContractsError);

  const [search] = useSearchParams();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(
    search.get("tab") === "review" ? "review" : "builder",
  );
  const [focusField, setFocusField] = useState<string | null>(null);
  const commentCounts = useFieldCommentCounts(id, activeTab !== "review");
  const fieldComments = useMemo(
    () => ({
      counts: commentCounts,
      open: (lineage: string) => {
        setFocusField(lineage);
        setActiveTab("review");
      },
    }),
    [commentCounts],
  );
  const draft = useDraftVersion(contract);

  // Drafts are edited together; published versions keep the Save button.
  const getTicket = useCallback(
    async () =>
      (
        await apiFetchRequired<{ ticket: string }>(
          `/api/contracts/${id}/collab-ticket/`,
          { method: "POST" },
        )
      ).ticket,
    [id],
  );
  const live = useLiveContract({
    enabled: canEditContract && contract?.status === "draft",
    contractId: contract?.id,
    getTicket,
  });

  const canEdit =
    canEditContract &&
    !isSaving &&
    live.status !== "connecting" &&
    live.status !== "reconnecting";

  useEffect(() => {
    if (id) {
      dispatch(fetchContractById(id));
    }
  }, [id, dispatch]);

  if (!contract) {
    return (
      <SpecificationDocumentState
        error={error}
        loading={isLoading}
        contractId={id}
        onRetry={() => {
          if (id) dispatch(fetchContractById(id));
        }}
      />
    );
  }

  if (!canViewContract) {
    return (
      <SpecificationDocumentState
        error="You do not have permission to view this contract."
        loading={false}
        onRetry={() => {}}
      />
    );
  }

  const updateActiveRecord = (patch: Partial<ContractRecord>) => {
    if (activeRecord) {
      dispatch(
        updateRecordInActiveContract({ recordId: activeRecord.id, patch }),
      );
    }
  };

  return (
    <LiveContext.Provider value={live}>
    <div className="flex h-full flex-col">
      <PresenceLayer />

      {error && (
        <div
          role="alert"
          className="border-b border-red-200 bg-red-50 px-6 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <SpecificationNavbar
        contract={contract}
        familyVersions={familyVersions}
        problems={problems}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setFocusField(null);
          setActiveTab(tab);
        }}
        onNewDraft={draft.open}
      />

      <MetadataHeader
        contract={contract}
        activeRecord={activeRecord}
        canEdit={canEdit}
        problems={problems}
        showRecordTabs={activeTab === "builder"}
        onUpdateRecord={updateActiveRecord}
      />

      {activeTab === "builder" && (
        <FieldComments.Provider value={fieldComments}>
          <BuildSpecification
            contract={contract}
            activeRecord={activeRecord}
            canEdit={canEdit}
            onUpdateRecord={updateActiveRecord}
          />
        </FieldComments.Provider>
      )}

      {activeTab === "sample" && (
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <TestSampleGeneratorTab contract={contract} isDirty={isDirty} />
        </div>
      )}

      {activeTab === "versions" && (
        <ContractVersionHistory
          contract={contract}
          versions={familyVersions}
          isDirty={isDirty}
        />
      )}

      {activeTab === "review" && (
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <ReviewTab
            key={contract.id}
            contract={contract}
            isDirty={isDirty}
            focusField={focusField}
          />
        </div>
      )}

      {draft.isOpen && (
        <DraftVersionDialog
          version={draft.version}
          onChangeVersion={draft.setVersion}
          onClose={draft.close}
          onSubmit={draft.submit}
        />
      )}
    </div>
    </LiveContext.Provider>
  );
};
