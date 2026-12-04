import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { useAppDispatch, useAppSelector } from "@/lib/hooks";

import {
  selectCanCreateContract,
  selectCanEditContract,
  selectCanViewContract,
} from "@/store/auth/selectors";

import {
  selectActiveContractForId,
  selectActiveContractLoading,
  selectActiveRecord,
  selectContractIsDirty,
  selectContractIsSaving,
  selectContracts,
  selectContractsError,
} from "@/store/contracts/selectors";

import { DraftVersionDialog } from "@/components/specification/DraftVersionDialog";
import { SpecificationDocumentState } from "@/components/specification/SpecificationDocumentState";
import { ContractVersionHistory } from "@/components/specification/versioning/ContractVersionHistory";

import {
  addFieldToRecord,
  updateRecordInActiveContract,
} from "@/store/contracts/ducks";
import type { ContractField, ContractRecord } from "@/types/contract";

import {
  createDraftVersion,
  fetchContractById,
} from "@/store/contracts/thunks";

import SpecificationNavbar from "@/components/specification/SpecificationNavbar";
import MetadataHeader from "@/components/specification/navbar/MetadataHeader";

import BuildSpecification from "@/components/specification/builder/BuildSpecification";

export const SpecificationDocument: React.FC<{ contractId?: string }> = ({
  contractId,
}) => {
  const { id: routeId } = useParams<{ id: string }>();
  const id = contractId ?? routeId;
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const contract = useAppSelector(selectActiveContractForId(id ?? null));
  const activeRecord = useAppSelector(selectActiveRecord);
  const contracts = useAppSelector(selectContracts);
  const isDirty = useAppSelector(selectContractIsDirty);
  const isSaving = useAppSelector(selectContractIsSaving);
  const canCreateContract = useAppSelector(selectCanCreateContract);
  const canEditContract = useAppSelector(selectCanEditContract);
  const canViewContract = useAppSelector(selectCanViewContract);
  const activeContractLoading = useAppSelector(selectActiveContractLoading);
  const error = useAppSelector(selectContractsError);

  const canEdit = canEditContract && !isSaving;

  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<
    "builder" | "versions" | "sample"
  >("builder");
  const [showVersionDialog, setShowVersionDialog] = useState(false);
  const [newVersionLabel, setNewVersionLabel] = useState("");

  useEffect(() => {
    if (id) {
      dispatch(fetchContractById(id));
    }
  }, [id, dispatch]);

  if (!contract) {
    return (
      <SpecificationDocumentState
        error={error}
        loading={activeContractLoading}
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

  const hasInvalidVersion = !contract.version.trim();
  const hasInvalidSheetName =
    contract.format === "excel" &&
    contract.records.some((record) => !record.name.trim());

  // todo move familyVersions and hasInvalidFormatConfig into a selector
  const familyVersions = contracts.filter(
    (item) => item.version_family === contract.version_family,
  );

  if (!familyVersions.some((item) => item.id === contract.id)) {
    familyVersions.push(contract);
  }

  familyVersions.sort((a, b) =>
    a.version.localeCompare(b.version, navigator.language, {
      numeric: true,
    }),
  );

  const hasInvalidFormatConfig =
    contract.format === "json"
      ? Boolean(
          activeRecord?.fields.some(
            (field) => !(field.target_name || field.name).trim(),
          ) ||
          (activeRecord &&
            new Set(
              activeRecord.fields.map(
                (field) => field.target_name || field.name,
              ),
            ).size !== activeRecord.fields.length),
        )
      : contract.format === "txt" || contract.format === "csv"
        ? (() => {
            const config = activeRecord?.format_settings ?? {};
            return ![
              [config.delimiter, ","],
              [config.quote, '"'],
              [config.escape, '"'],
            ].every(([value, fallback]) => {
              const effective = value ?? fallback;
              return typeof effective === "string" && effective.length === 1;
            });
          })()
        : false;

  const updateActiveRecord = (patch: Partial<ContractRecord>) => {
    if (!activeRecord) {
      return;
    }

    dispatch(
      updateRecordInActiveContract({
        recordId: activeRecord.id,
        patch,
      }),
    );
  };

  const handleCreateDraftVersion = async (event) => {
    event.preventDefault();
    const version = newVersionLabel.trim();

    if (!version || !canCreateContract || isDirty || isSaving) {
      return;
    }

    const result = await dispatch(
      createDraftVersion({ id: contract.id, version }),
    );

    if (createDraftVersion.fulfilled.match(result)) {
      setShowVersionDialog(false);
      setNewVersionLabel("");
      navigate(`/contracts/${result.payload.id}`);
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
        isDirty={isDirty}
        isSaving={isSaving}
        hasInvalidSheetName={hasInvalidSheetName}
        hasInvalidVersion={hasInvalidVersion}
        activeWorkspaceTab={activeWorkspaceTab}
        canEdit={canEdit}
        canCreateContract={canCreateContract}
        canEditContract={canEditContract}
        canViewContract={canViewContract}
        contract={contract}
        contracts={contracts}
        familyVersions={familyVersions}
        setActiveWorkspaceTab={setActiveWorkspaceTab}
        setShowVersionDialog={setShowVersionDialog}
        hasInvalidFormatConfig={hasInvalidFormatConfig}
      />

      <MetadataHeader
        activeWorkspaceTab={activeWorkspaceTab}
        canEdit={canEdit}
        contract={contract}
        contracts={contracts}
        hasInvalidSheetName={hasInvalidSheetName}
        hasInvalidVersion={hasInvalidVersion}
        activeRecord={activeRecord}
        updateActiveRecord={updateActiveRecord}
        hasInvalidFormatConfig={hasInvalidFormatConfig}
      />

      {activeWorkspaceTab === "builder" && (
        <BuildSpecification
          contract={contract}
          activeRecord={activeRecord}
          canEdit={canEdit}
        />
      )}

      {activeWorkspaceTab === "versions" && (
        <ContractVersionHistory
          contract={contract}
          versions={familyVersions}
          isDirty={isDirty}
        />
      )}

      {showVersionDialog && (
        <DraftVersionDialog
          version={newVersionLabel}
          onChangeVersion={setNewVersionLabel}
          onClose={() => setShowVersionDialog(false)}
          onSubmit={handleCreateDraftVersion}
        />
      )}
    </div>
  );
};
