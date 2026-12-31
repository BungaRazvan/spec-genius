import React from "react";
import {
  Database,
  FileSpreadsheet,
  History,
  Layers,
  Users,
  Workflow,
} from "lucide-react";

import { useAppSelector } from "@/lib/hooks";
import {
  selectCanGenerateSample,
  selectCanValidateFile,
  selectCanViewDataModel,
  selectCanViewWorkflow,
  selectHasFeature,
} from "@/store/auth/selectors";

export type WorkspaceTab =
  | "builder"
  | "model"
  | "workflow"
  | "sample"
  | "versions"
  | "review";

const TABS = [
  { id: "builder", label: "Visual Spec Builder", icon: Layers },
  { id: "model", label: "Data Model", icon: Database },
  { id: "workflow", label: "Workflow", icon: Workflow },
  { id: "sample", label: "Test & Sample Generator", icon: FileSpreadsheet },
  { id: "versions", label: "Versions & History", icon: History },
  { id: "review", label: "Client Review", icon: Users },
] as const;

interface WorkspaceTabsProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
}

export const WorkspaceTabs = ({
  activeTab,
  onSelectTab,
}: WorkspaceTabsProps) => {
  const canGenerate = useAppSelector(selectCanGenerateSample);
  const canValidate = useAppSelector(selectCanValidateFile);
  const canReview = useAppSelector(selectHasFeature("client_review"));
  const canViewModel = useAppSelector(selectCanViewDataModel);
  const canViewWorkflow = useAppSelector(selectCanViewWorkflow);
  const tabs = TABS.filter(
    (tab) =>
      (tab.id !== "model" || canViewModel) &&
      (tab.id !== "workflow" || canViewWorkflow) &&
      (tab.id !== "sample" || canGenerate || canValidate) &&
      (tab.id !== "review" || canReview),
  );

  return (
    <nav
      aria-label="Specification workspace tabs"
      className="mt-2.5 flex items-center gap-6 overflow-x-auto"
    >
      {tabs.map(({ id, label, icon: Icon }, index) => (
        <button
          key={id}
          type="button"
          aria-current={activeTab === id ? "page" : undefined}
          onClick={() => onSelectTab(id)}
          className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-1 pb-2 text-xs font-semibold ${
            activeTab === id
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
          <span>
            {index + 1}. {label}
          </span>
        </button>
      ))}
    </nav>
  );
};
