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
import { SpecificationFieldTable } from "@/components/specification/builder/SpecificationFieldTable";

import { DraftVersionDialog } from "@/components/specification/DraftVersionDialog";
import { SpecificationDocumentState } from "@/components/specification/SpecificationDocumentState";
import { ContractVersionHistory } from "@/components/specification/versioning/ContractVersionHistory";
import DelimitedTextBuilder from "@/components/specification/builder/DelimitedTextBuilder";

import { JsonSchemaBuilder } from "@/components/specification/builder/JsonSchemaBuilder";
import {
  addFieldToRecord,
  addRecordToActiveContract,
  patchActiveContractMeta,
  removeFieldFromRecord,
  removeRecordFromActiveContract,
  reorderFieldsInRecord,
  setActiveRecordId,
  updateRecordInActiveContract,
  updateFieldInActiveContract,
} from "@/store/contracts/ducks";
import type {
  ContractField,
  ContractRecord,
  ContractSchedule,
} from "@/types/contract";

import {
  createDraftVersion,
  fetchContractById,
} from "@/store/contracts/thunks";

import SpecificationNavbar from "@/components/specification/SpecificationNavbar";
import MetadataHeader from "@/components/specification/navbar/MetadataHeader";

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

  const handleAddField = () => {
    if (!canEdit || !activeRecord) return;
    const newField: ContractField = {
      id: crypto.randomUUID(),
      order: activeRecord.fields.length,
      name: `field_${activeRecord.fields.length + 1}`,
      target_name: "",
      field_type: "string",
      required: false,
      nullable: true,
      sensitivity: "none",
      business_note: "",
      technical_note: "",
      validation_rules: {},
      sample_config: {},
      is_deprecated: false,
    };

    dispatch(
      addFieldToRecord({
        recordId: activeRecord.id,
        field: newField,
        insertAt: null,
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
      />

      {activeWorkspaceTab === "builder" && (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
            {activeRecord &&
              (contract.format === "json" ? (
                <JsonSchemaBuilder
                  record={activeRecord}
                  canEdit={canEdit}
                  onUpdateRecord={updateActiveRecord}
                  onUpdateField={(fieldId, patch) =>
                    dispatch(
                      updateFieldInActiveContract({
                        recordId: activeRecord.id,
                        fieldId,
                        patch,
                      }),
                    )
                  }
                  onDeleteField={(fieldId) =>
                    dispatch(
                      removeFieldFromRecord({
                        recordId: activeRecord.id,
                        fieldId,
                      }),
                    )
                  }
                  onAddField={handleAddField}
                />
              ) : contract.format === "txt" || contract.format === "csv" ? (
                <DelimitedTextBuilder
                  record={activeRecord}
                  canEdit={canEdit}
                  onUpdateField={(fieldId, patch) =>
                    dispatch(
                      updateFieldInActiveContract({
                        recordId: activeRecord.id,
                        fieldId,
                        patch,
                      }),
                    )
                  }
                  onDeleteField={(fieldId) =>
                    dispatch(
                      removeFieldFromRecord({
                        recordId: activeRecord.id,
                        fieldId,
                      }),
                    )
                  }
                  onAddField={handleAddField}
                  onReorderFields={(orderedFieldIds) =>
                    dispatch(
                      reorderFieldsInRecord({
                        recordId: activeRecord.id,
                        orderedFieldIds,
                      }),
                    )
                  }
                />
              ) : (
                <SpecificationFieldTable
                  record={activeRecord}
                  canEdit={canEdit}
                  onUpdateField={(fieldId, patch) =>
                    dispatch(
                      updateFieldInActiveContract({
                        recordId: activeRecord.id,
                        fieldId,
                        patch,
                      }),
                    )
                  }
                  onDeleteField={(fieldId) =>
                    dispatch(
                      removeFieldFromRecord({
                        recordId: activeRecord.id,
                        fieldId,
                      }),
                    )
                  }
                  onAddField={handleAddField}
                  onReorderFields={(orderedFieldIds) =>
                    dispatch(
                      reorderFieldsInRecord({
                        recordId: activeRecord.id,
                        orderedFieldIds,
                      }),
                    )
                  }
                />
              ))}
          </div>
        </div>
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
