import React, { useState } from "react";
import { FileCode2, MessageSquareText, Upload } from "lucide-react";

import type { ContractProblems } from "@/store/contracts/selectors";
import type { Contract, ContractRecord } from "@/types/contract";

import { ContractDetailsPanel } from "./ContractDetailsPanel";
import { ContractIdentityBar } from "./ContractIdentityBar";
import { DeliverySchedule } from "./DeliverySchedule";
import { FilenamePatternPanel } from "./FilenamePatternPanel";
import { MetadataButton } from "./MetadataButton";
import { RecordNotesPanel } from "./RecordNotesPanel";
import { RecordTabs } from "./RecordTabs";
import { ValidationAlert } from "./ValidationAlert";

interface MetadataHeaderProps {
  contract: Contract;
  activeRecord: ContractRecord | null;
  canEdit: boolean;
  problems: ContractProblems;
  showRecordTabs: boolean;
  onUpdateRecord: (patch: Partial<ContractRecord>) => void;
}

type Panel = "filename" | "notes" | "details" | "delivery";

const MetadataHeader = (props: MetadataHeaderProps) => {
  const {
    contract,
    activeRecord,
    canEdit,
    problems,
    showRecordTabs,
    onUpdateRecord,
  } = props;

  const [openPanels, setOpenPanels] = useState<Partial<Record<Panel, boolean>>>(
    {},
  );

  const toggle = (panel: Panel) =>
    setOpenPanels((open) => ({ ...open, [panel]: !open[panel] }));

  return (
    <header className="shrink-0 border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
      <div className="mx-auto max-w-[1440px]">
        <ContractIdentityBar contract={contract} canEdit={canEdit} />

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <MetadataButton
            isOpen={Boolean(openPanels.filename)}
            onToggle={() => toggle("filename")}
            color="amber"
          >
            <FileCode2 className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span className="max-w-[280px] truncate font-mono">
              {contract.filename_pattern || "Configure filename pattern"}
            </span>
          </MetadataButton>

          <MetadataButton
            isOpen={Boolean(openPanels.notes)}
            onToggle={() => toggle("notes")}
            color="indigo"
          >
            <MessageSquareText className="h-3.5 w-3.5 text-indigo-600" />
            Contract notes
          </MetadataButton>

          <MetadataButton
            isOpen={Boolean(openPanels.details)}
            onToggle={() => toggle("details")}
            color="slate"
          >
            Specification details
          </MetadataButton>

          <MetadataButton
            isOpen={Boolean(openPanels.delivery)}
            onToggle={() => toggle("delivery")}
            color="emerald"
          >
            <Upload className="h-3.5 w-3.5 text-emerald-600" />
            Delivery
          </MetadataButton>
        </div>

        {openPanels.filename && (
          <FilenamePatternPanel contract={contract} canEdit={canEdit} />
        )}

        {openPanels.notes && activeRecord && (
          <RecordNotesPanel
            format={contract.format}
            record={activeRecord}
            canEdit={canEdit}
            onUpdateRecord={onUpdateRecord}
          />
        )}

        {openPanels.details && (
          <ContractDetailsPanel
            contract={contract}
            activeRecord={activeRecord}
            canEdit={canEdit}
            onUpdateRecord={onUpdateRecord}
          />
        )}

        {openPanels.delivery && (
          <DeliverySchedule contract={contract} canEdit={canEdit} />
        )}

        <ValidationAlert problems={problems} />
      </div>

      {showRecordTabs && (
        <RecordTabs
          contract={contract}
          activeRecord={activeRecord}
          canEdit={canEdit}
        />
      )}
    </header>
  );
};

export default MetadataHeader;
