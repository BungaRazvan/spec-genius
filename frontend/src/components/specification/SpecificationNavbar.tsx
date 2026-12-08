import React, { useState } from "react";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { useNavigate } from "react-router-dom";
import {
  saveContractTree,
  publishContractVersion,
  cloneContract,
} from "@/store/contracts/thunks";
import { selectParties } from "@/store/contracts/selectors";

import { patchActiveContractMeta } from "@/store/contracts/ducks";

import {
  GitBranch,
  FileSpreadsheet,
  History,
  Building2,
  Copy,
  GitCommitHorizontal,
  Layers,
  Save,
} from "lucide-react";

import { FormSelect } from "@/components/form";
import { ActionButton } from "@/components/ActionButton";

interface SpecificationNavbarProps {
  isDirty: boolean;
  isSaving: boolean;
  hasInvalidSheetName: boolean;
  canEdit: boolean;
  activeWorkspaceTab: "builder" | "sample" | "versions";
  setActiveWorkspaceTab: (tab: "builder" | "sample" | "versions") => void;
  canCreateContract: boolean;
  canEditContract: boolean;
  canViewContract: boolean;
}

const suggestNextVersion = (version: string): string => {
  const match = /^(v?)(\d+)\.(\d+)\.(\d+)$/.exec(version);

  if (!match) {
    return "";
  }

  return `${match[1]}${match[2]}.${match[3]}.${Number(match[4]) + 1}`;
};

const TabButton = (props) => {
  const { activeWorkspaceTab, tabName, setActiveWorkspaceTab, children } =
    props;

  return (
    <button
      type="button"
      {...(activeWorkspaceTab === tabName
        ? { "aria-current": "page" as const }
        : {})}
      onClick={() => setActiveWorkspaceTab(tabName)}
      className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-1 pb-2 text-xs font-semibold ${
        activeWorkspaceTab === tabName
          ? "border-indigo-600 text-indigo-600"
          : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
      }`}
    >
      {children}
    </button>
  );
};

const SpecificationNavbar = (props: SpecificationNavbarProps) => {
  const {
    isDirty,
    isSaving,
    hasInvalidSheetName,
    canEdit,
    canCreateContract,
    canEditContract,
    activeWorkspaceTab,
    contract,
    contracts,
    hasInvalidVersion,
    hasInvalidFormatConfig,
    familyVersions,
    setActiveWorkspaceTab,
    setShowVersionDialog,
  } = props;

  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const parties = useAppSelector(selectParties);

  const [newVersionLabel, setNewVersionLabel] = useState("");

  const handlePublishVersion = async () => {
    if (!canEditContract || isSaving) {
      return;
    }

    if (isDirty) {
      const saved = await dispatch(saveContractTree(contract));
      if (!saveContractTree.fulfilled.match(saved)) return;
    }

    await dispatch(publishContractVersion(contract.id));
  };

  const onChangeContract = (event) => {
    if (
      isDirty &&
      !window.confirm("Discard your unsaved changes and switch contracts?")
    ) {
      return;
    }

    navigate(`/contracts/${event.target.value}`);
  };

  const onChangeVersion = (event) => {
    if (
      isDirty &&
      !window.confirm("Discard your unsaved changes and switch versions?")
    ) {
      return;
    }

    navigate(`/contracts/${event.target.value}`);
  };

  const onChangeOrg = (event) => {
    dispatch(
      patchActiveContractMeta({
        party: event.target.value || null,
      }),
    );
  };

  const handleCopyAsDraft = async () => {
    if (!canCreateContract || isDirty || isSaving) {
      return;
    }

    const result = await dispatch(cloneContract(contract.id));

    if (cloneContract.fulfilled.match(result)) {
      navigate(`/contracts/${result.payload.id}`);
    }
  };

  const openDraftDialog = () => {
    setNewVersionLabel(suggestNextVersion(contract.version));
    setShowVersionDialog(true);
  };

  return (
    <div className="sticky top-0 z-30 shrink-0 border-b border-slate-200 bg-white px-4 pt-2.5 sm:px-6">
      <div className="mx-auto max-w-[1440px]">
        {/* ROW 1: Selectors (left) + Action Buttons (right) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <FormSelect
              options={contracts}
              labelKey="title"
              valueKey="id"
              value={contract.id}
              onChange={onChangeContract}
              className="bg-slate-50 font-semibold text-slate-800"
            />

            <FormSelect
              options={familyVersions}
              value={contract.id}
              labelKey="version"
              valueKey="id"
              onChange={onChangeVersion}
              className="border-indigo-200 bg-indigo-50/60 text-indigo-950 hover:bg-indigo-50"
              optionComponent={({ option }) => (
                <span className="flex items-center gap-1.5 font-mono text-xs">
                  <GitBranch className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                  <span>
                    {option.version} ({option.status})
                  </span>
                </span>
              )}
            />

            <FormSelect
              options={parties}
              value={contract.party}
              disabled={!canEdit}
              labelKey="code"
              valueKey="id"
              onChange={onChangeOrg}
              className="bg-white text-slate-600"
              optionComponent={({ option }) => (
                <span className="flex items-center gap-1.5 text-xs">
                  <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span>
                    {option.name} ({option.code})
                  </span>
                </span>
              )}
            />
          </div>

          <div className="flex items-center gap-2">
            {/* <ActionButton
              variant="secondary"
              icon={MessageSquare}
              iconClassName="text-amber-500"
              badge={2}
            >
              Comments
            </ActionButton> */}

            {canCreateContract && (
              <ActionButton
                variant="secondary"
                icon={GitBranch}
                onClick={openDraftDialog}
              >
                New Draft Version
              </ActionButton>
            )}

            {canCreateContract && (
              <ActionButton
                variant="secondary"
                icon={Copy}
                onClick={handleCopyAsDraft}
              >
                Copy as New Contract
              </ActionButton>
            )}

            <ActionButton
              variant="primary"
              icon={GitCommitHorizontal}
              disabled={isSaving || hasInvalidVersion || hasInvalidSheetName}
              onClick={handlePublishVersion}
            >
              {isSaving ? "Publishing..." : "Publish Version"}
            </ActionButton>

            {canEdit && (
              <ActionButton
                variant="primary"
                icon={Save}
                disabled={
                  !isDirty ||
                  isSaving ||
                  hasInvalidSheetName ||
                  hasInvalidVersion ||
                  hasInvalidFormatConfig
                }
                onClick={() => dispatch(saveContractTree(contract))}
              >
                {isSaving ? "Saving..." : isDirty ? "Save Changes" : "Saved"}
              </ActionButton>
            )}
          </div>
        </div>

        {/* ROW 2: Workspace Navigation Tabs on a new line */}
        <nav
          aria-label="Specification workspace tabs"
          className="mt-2.5 flex items-center gap-6 overflow-x-auto"
        >
          <TabButton
            activeWorkspaceTab={activeWorkspaceTab}
            tabName="builder"
            setActiveWorkspaceTab={setActiveWorkspaceTab}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>1. Visual Spec Builder</span>
          </TabButton>

          <TabButton
            activeWorkspaceTab={activeWorkspaceTab}
            tabName="sample"
            setActiveWorkspaceTab={setActiveWorkspaceTab}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>2. Test & Sample Generator</span>
          </TabButton>

          <TabButton
            activeWorkspaceTab={activeWorkspaceTab}
            tabName="versions"
            setActiveWorkspaceTab={setActiveWorkspaceTab}
          >
            <History className="h-3.5 w-3.5" />
            <span>3. Versions &amp; History</span>
          </TabButton>
        </nav>
      </div>
    </div>
  );
};

export default SpecificationNavbar;
