import { createSelector } from "@reduxjs/toolkit";
import find from "lodash/find";
import reject from "lodash/reject";
import type { RootState } from "../../store";
import type { Contract, ContractRecord } from "../../types/contract";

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

  if (!activeContract) {
    return null;
  }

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

// Every version of the active contract (the active one included), oldest first.
export const selectFamilyVersions = createSelector(
  [selectContracts, selectActiveContract],
  (contracts, active) => {
    if (!active) {
      return [];
    }

    const versions = contracts.filter(
      (item) => item.version_family === active.version_family,
    );

    if (!versions.some((item) => item.id === active.id)) {
      versions.push(active);
    }

    return versions.sort((a, b) =>
      a.version.localeCompare(b.version, navigator.language, {
        numeric: true,
      }),
    );
  },
);

const hasInvalidJsonPaths = (record: ContractRecord) => {
  const paths = record.fields.map((field) => field.target_name || field.name);

  return (
    paths.some((path) => !path.trim()) || new Set(paths).size !== paths.length
  );
};

const hasInvalidDelimiters = (record: ContractRecord | null) => {
  const config = record?.format_settings ?? {};
  const characters = [
    config.delimiter ?? ",",
    config.quote ?? '"',
    config.escape ?? '"',
  ];

  return !characters.every(
    (value) => typeof value === "string" && value.length === 1,
  );
};

const getHasInvalidFormatConfig = (
  contract: Contract | null,
  record: ContractRecord | null,
) => {
  switch (contract?.format) {
    case "json":
      return record ? hasInvalidJsonPaths(record) : false;
    case "csv":
    case "txt":
      return hasInvalidDelimiters(record);
    default:
      return false;
  }
};

// What stops the active contract from being saved or published.
export const selectContractProblems = createSelector(
  [selectActiveContract, selectActiveRecord],
  (contract, record) => ({
    version: Boolean(contract && !contract.version.trim()),
    sheetName: Boolean(
      contract?.format === "excel" &&
      contract.records.some((item) => !item.name.trim()),
    ),
    formatConfig: getHasInvalidFormatConfig(contract, record),
  }),
);

export type ContractProblems = ReturnType<typeof selectContractProblems>;
