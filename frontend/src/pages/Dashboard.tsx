import React, { useState } from "react";

import { ContractFilterBar } from "@/components/dashboard/ContractFilterBar";
import { ContractGrid } from "@/components/dashboard/ContractGrid";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { ImportContractModal } from "@/components/dashboard/ImportContractModal";
import { NewContractModal } from "@/components/dashboard/NewContractModal";
import { WorkspaceSetup } from "@/components/WorkspaceSetup";
import { useAppSelector } from "@/lib/hooks";
import {
  selectActiveTenant,
  selectCanCreateContract,
  selectCanViewContract,
  selectPlanLocked,
} from "@/store/auth/selectors";
import {
  selectContracts,
  selectContractsError,
} from "@/store/contracts/selectors";
import type { ContractDomain } from "@/types/contract";

export const Dashboard: React.FC = () => {
  const contracts = useAppSelector(selectContracts);
  const activeTenant = useAppSelector(selectActiveTenant);
  const canCreateContract = useAppSelector(selectCanCreateContract);
  // The layout's banner explains a lapsed plan; a role would not help.
  const planLocked = useAppSelector(selectPlanLocked);
  const canViewContract = useAppSelector(selectCanViewContract);
  const error = useAppSelector(selectContractsError);

  const [showNewModal, setShowNewModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [domainFilter, setDomainFilter] = useState<ContractDomain | "">("");

  if (!activeTenant) {
    return (
      <div className="p-6">
        <WorkspaceSetup />
      </div>
    );
  }

  if (!canViewContract) {
    return <p>You do not have permission to view contracts.</p>;
  }

  const visibleContracts = contracts.filter(
    (contract) => !domainFilter || contract.domain === domainFilter,
  );

  return (
    <div className="mx-auto w-full max-w-[1360px] space-y-6 px-4 py-8 sm:px-8">
      <DashboardHeader
        canCreate={canCreateContract}
        onNewContract={() => setShowNewModal(true)}
        onImportContract={() => setShowImportModal(true)}
      />

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {!canCreateContract && !planLocked && (
        <p className="mt-4 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">
          You have read-only access to this workspace. Ask an owner or admin for
          editor access to create or change contracts.
        </p>
      )}

      <ContractFilterBar
        domainFilter={domainFilter}
        onDomainFilterChange={setDomainFilter}
      />

      <ContractGrid contracts={visibleContracts} />

      {showNewModal && (
        <NewContractModal onClose={() => setShowNewModal(false)} />
      )}

      {showImportModal && (
        <ImportContractModal onClose={() => setShowImportModal(false)} />
      )}
    </div>
  );
};
