import React from "react";

import type { ContractProblems } from "@/store/contracts/selectors";
import type { Contract, ContractListItem } from "@/types/contract";

import { ContractActions } from "./ContractActions";
import { ContractSelectors } from "./ContractSelectors";
import { WorkspaceTab, WorkspaceTabs } from "./WorkspaceTabs";

interface SpecificationNavbarProps {
  contract: Contract;
  familyVersions: ContractListItem[];
  problems: ContractProblems;
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onNewDraft: () => void;
}

const SpecificationNavbar = (props: SpecificationNavbarProps) => {
  const {
    contract,
    familyVersions,
    problems,
    activeTab,
    onSelectTab,
    onNewDraft,
  } = props;

  return (
    <div className="sticky top-0 z-30 shrink-0 border-b border-slate-200 bg-white px-4 pt-2.5 sm:px-6">
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <ContractSelectors
            contract={contract}
            familyVersions={familyVersions}
          />
          <ContractActions
            contract={contract}
            problems={problems}
            onNewDraft={onNewDraft}
          />
        </div>

        <WorkspaceTabs activeTab={activeTab} onSelectTab={onSelectTab} />
      </div>
    </div>
  );
};

export default SpecificationNavbar;
