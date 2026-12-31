import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import BuildSpecification from "@/components/specification/builder/BuildSpecification";
import { DraftVersionDialog } from "@/components/specification/DraftVersionDialog";
import MetadataHeader from "@/components/specification/header/MetadataHeader";
import SpecificationNavbar from "@/components/specification/navbar/SpecificationNavbar";
import type { WorkspaceTab } from "@/components/specification/navbar/WorkspaceTabs";
import TestSampleGeneratorTab from "@/components/specification/sample/SampleGeneratorPanel";
import { SpecificationDocumentState } from "@/components/specification/SpecificationDocumentState";
import { useDraftVersion } from "@/components/specification/useDraftVersion";
import { ContractVersionHistory } from "@/components/specification/versioning/ContractVersionHistory";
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
  selectParties,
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
  const parties = useAppSelector(selectParties);
  const isDirty = useAppSelector(selectContractIsDirty);
  const isSaving = useAppSelector(selectContractIsSaving);
  const canEditContract = useAppSelector(selectCanEditContract);
  const canViewContract = useAppSelector(selectCanViewContract);
  const isLoading = useAppSelector(selectActiveContractLoading);
  const error = useAppSelector(selectContractsError);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("builder");
  const draft = useDraftVersion(contract);

  const canEdit = canEditContract && !isSaving;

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
    <div className="flex h-full flex-col">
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
        onSelectTab={setActiveTab}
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
        <BuildSpecification
          contract={contract}
          activeRecord={activeRecord}
          canEdit={canEdit}
          onUpdateRecord={updateActiveRecord}
        />
      )}

      {activeTab === "sample" && (
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <TestSampleGeneratorTab
            contractId={contract.id}
            clientCode={
              parties.find((party) => party.id === contract.party)?.code
            }
            versionLabel={`v${contract.version.replace(/^v/, "")}`}
            filenamePattern={contract.filename_pattern || undefined}
          />
        </div>
      )}

      {activeTab === "versions" && (
        <ContractVersionHistory
          contract={contract}
          versions={familyVersions}
          isDirty={isDirty}
        />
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
  );
};
