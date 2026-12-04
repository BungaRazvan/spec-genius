import find from "lodash/find";
import reject from "lodash/reject";
import type { RootState } from "../../store";

export const selectParties = (state: RootState) => state.contracts.parties;

export const selectActiveParties = (state: RootState) =>
  reject(state.contracts.parties, "is_defunct");

export const selectContracts = (state: RootState) => state.contracts.contracts;

export const selectActiveContract = (state: RootState) =>
  state.contracts.activeContract;

export const selectActiveContractForId =
  (contractId: string | null) => (state: RootState) =>
    state.contracts.activeContract?.id === contractId
      ? state.contracts.activeContract
      : null;

export const selectRouteContract =
  (contractId: string | null) => (state: RootState) => {
    const contracts = state.contracts.contracts;
    return (
      find(contracts, (contract) => contract.id === contractId) ??
      contracts[0] ??
      null
    );
  };

export const selectActiveRecord = (state: RootState) => {
  const { activeContract, activeRecordId } = state.contracts;
  if (!activeContract) return null;
  return (
    find(activeContract.records, (record) => record.id === activeRecordId) ??
    activeContract.records[0] ??
    null
  );
};

export const selectContractIsDirty = (state: RootState) =>
  state.contracts.dirty;

export const selectContractIsSaving = (state: RootState) =>
  state.contracts.saving;

export const selectContractsLoading = (state: RootState) =>
  state.contracts.contractsLoading;

export const selectContractFilters = (state: RootState) =>
  state.contracts.filters;

export const selectContractsError = (state: RootState) => state.contracts.error;

export const selectActiveContractLoading = (state: RootState) =>
  state.contracts.activeContractLoading;

export const selectSampleSlice = (state: RootState) => state.contracts.sample;
