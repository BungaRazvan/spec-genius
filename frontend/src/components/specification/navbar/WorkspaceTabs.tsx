import React from "react";
import { FileSpreadsheet, History, Layers, Users } from "lucide-react";

import { useAppSelector } from "@/lib/hooks";
import {
  selectCanGenerateSample,
  selectCanValidateFile,
  selectHasFeature,
} from "@/store/auth/selectors";

export type WorkspaceTab = "builder" | "sample" | "versions" | "review";

const TABS = [
  { id: "builder", label: "1. Visual Spec Builder", icon: Layers },
  { id: "sample", label: "2. Test & Sample Generator", icon: FileSpreadsheet },
  { id: "versions", label: "3. Versions & History", icon: History },
  { id: "review", label: "4. Client Review", icon: Users },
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
  const tabs = TABS.filter(
    (tab) =>
      (tab.id !== "sample" || canGenerate || canValidate) &&
      (tab.id !== "review" || canReview),
  );

  return (
    <nav
      aria-label="Specification workspace tabs"
      className="mt-2.5 flex items-center gap-6 overflow-x-auto"
    >
      {tabs.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          aria-current={activeTab === id ? "page" : undefined}
          onClick={() => onSelectTab(id)}
          className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-1 pb-2 text-xs font-semibold ${
            activeTab === id
              ? "border-brand-600 text-brand-700"
              : "border-transparent text-muted-foreground hover:border-line-strong hover:text-body"
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
};
