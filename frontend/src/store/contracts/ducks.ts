import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type {
  Contract,
  ContractField,
  ContractFilters,
  ContractListItem,
  ContractRecord,
  Party,
} from "../../types/contract";
import {
  authContextResolved,
  loginWithEmail,
  logoutUser,
  signupWithEmail,
  setActiveTenantSlug,
} from "../auth/ducks";

import sampleReducer from "@/components/specification/sample/ducks";
import type { SampleState } from "@/components/specification/sample/types";

import {
  fetchParties,
  createParty,
  updateParty,
  fetchContracts,
  fetchContractById,
  createContract,
  saveContractTree,
  cloneContract,
  createDraftVersion,
  publishContractVersion,
  deleteContract,
} from "./thunks";

export interface ContractsState {
  tenantSlug: string | null;
  userId: string | null;
  workspaceVersion: number;
  pendingWorkspaceRequests: Record<string, number>;
  parties: Party[];
  partiesLoading: boolean;
  partiesRequestId: string | null;
  contracts: ContractListItem[];
  contractsLoading: boolean;
  contractsRequestId: string | null;
  filters: ContractFilters;
  activeContract: Contract | null;
  activeRecordId: string | null;
  activeContractLoading: boolean;
  activeContractRequestId: string | null;
  saving: boolean;
  savingRequestId: string | null;
  editVersion: number;
  saveVersion: number;
  dirty: boolean;
  error: string | null;

  sample: SampleState;
}

const initialState: ContractsState = {
  tenantSlug: null,
  userId: null,
  workspaceVersion: 0,
  pendingWorkspaceRequests: {},
  parties: [],
  partiesLoading: false,
  partiesRequestId: null,
  contracts: [],
  contractsLoading: false,
  contractsRequestId: null,
  filters: {},
  activeContract: null,
  activeRecordId: null,
  activeContractLoading: false,
  activeContractRequestId: null,
  saving: false,
  savingRequestId: null,
  editVersion: 0,
  saveVersion: 0,
  dirty: false,
  error: null,

  sample: sampleReducer(undefined, { type: "@@INIT" }),
};

const consumeWorkspaceRequest = (
  state: Pick<ContractsState, "workspaceVersion" | "pendingWorkspaceRequests">,
  requestId: string,
): boolean => {
  const version = state.pendingWorkspaceRequests[requestId];
  delete state.pendingWorkspaceRequests[requestId];

  return version === state.workspaceVersion;
};

// --- Slice ---

const contractsSlice = createSlice({
  name: "contracts",
  initialState,
  reducers: {
    setContractFilters(state, action: PayloadAction<ContractFilters>) {
      state.filters = action.payload;
    },
    // Someone else's edit, already saved by the shared document.
    remoteContractApplied(state, action: PayloadAction<Contract>) {
      if (state.activeContract?.id !== action.payload.id) {
        return;
      }

      state.activeContract = action.payload;

      if (
        !action.payload.records.some(
          (record) => record.id === state.activeRecordId,
        )
      ) {
        state.activeRecordId = action.payload.records[0]?.id ?? null;
      }
    },
    // The shared document has taken the local edits.
    localEditsShared(state) {
      state.dirty = false;
    },
    setActiveRecordId(state, action: PayloadAction<string>) {
      state.activeRecordId = action.payload;
    },
    patchActiveContractMeta(state, action: PayloadAction<Partial<Contract>>) {
      if (!state.activeContract) {
        return;
      }

      state.activeContract = { ...state.activeContract, ...action.payload };
      state.editVersion += 1;
      state.dirty = true;
    },
    updateRecordInActiveContract(
      state,
      action: PayloadAction<{
        recordId: string;
        patch: Partial<ContractRecord>;
      }>,
    ) {
      if (!state.activeContract) {
        return;
      }

      state.activeContract.records = state.activeContract.records.map((rec) =>
        rec.id === action.payload.recordId
          ? { ...rec, ...action.payload.patch }
          : rec,
      );
      state.editVersion += 1;
      state.dirty = true;
    },
    addRecordToActiveContract(state, action: PayloadAction<ContractRecord>) {
      if (!state.activeContract) {
        return;
      }

      const record = {
        ...action.payload,
        order: state.activeContract.records.length,
      };
      state.activeContract.records.push(record);
      state.activeRecordId = record.id;
      state.editVersion += 1;
      state.dirty = true;
    },
    removeRecordFromActiveContract(
      state,
      action: PayloadAction<{ recordId: string }>,
    ) {
      if (!state.activeContract || state.activeContract.records.length <= 1) {
        return;
      }
      const removedIndex = state.activeContract.records.findIndex(
        (record) => record.id === action.payload.recordId,
      );
      if (removedIndex < 0) {
        return;
      }

      state.activeContract.records = state.activeContract.records
        .filter((record) => record.id !== action.payload.recordId)
        .map((record, order) => ({ ...record, order }));

      if (state.activeRecordId === action.payload.recordId) {
        state.activeRecordId =
          state.activeContract.records[
            Math.min(removedIndex, state.activeContract.records.length - 1)
          ]?.id ?? null;
      }

      state.editVersion += 1;
      state.dirty = true;
    },
    updateFieldInActiveContract(
      state,
      action: PayloadAction<{
        recordId: string;
        fieldId: string;
        patch: Partial<ContractField>;
      }>,
    ) {
      if (!state.activeContract) {
        return;
      }

      state.activeContract.records = state.activeContract.records.map((rec) => {
        if (rec.id !== action.payload.recordId) {
          return rec;
        }

        return {
          ...rec,
          fields: rec.fields.map((f) =>
            f.id === action.payload.fieldId
              ? { ...f, ...action.payload.patch }
              : f,
          ),
        };
      });
      state.editVersion += 1;
      state.dirty = true;
    },
    reorderFieldsInRecord(
      state,
      action: PayloadAction<{ recordId: string; orderedFieldIds: string[] }>,
    ) {
      if (!state.activeContract) {
        return;
      }

      const { recordId, orderedFieldIds } = action.payload;
      state.activeContract.records = state.activeContract.records.map((rec) => {
        if (rec.id !== recordId) {
          return rec;
        }

        const fieldMap = new Map(rec.fields.map((f) => [f.id, f]));
        const reordered = orderedFieldIds
          .map((id) => fieldMap.get(id))
          .filter((f): f is ContractField => Boolean(f))
          .map((f, idx) => ({ ...f, order: idx }));

        return { ...rec, fields: reordered };
      });
      state.editVersion += 1;
      state.dirty = true;
    },
    addFieldToRecord(
      state,
      action: PayloadAction<{
        recordId: string;
        field: ContractField;
        insertAt: number | null;
      }>,
    ) {
      if (!state.activeContract) {
        return;
      }

      const { recordId, field, insertAt } = action.payload;

      state.activeContract.records = state.activeContract.records.map((rec) => {
        if (rec.id !== recordId) {
          return rec;
        }

        const next = [...rec.fields];
        const idx = insertAt ?? next.length;
        next.splice(idx, 0, field);

        return {
          ...rec,
          fields: next.map((f, order) => ({ ...f, order })),
        };
      });
      state.editVersion += 1;
      state.dirty = true;
    },
    removeFieldFromRecord(
      state,
      action: PayloadAction<{ recordId: string; fieldId: string }>,
    ) {
      if (!state.activeContract) {
        return;
      }

      const { recordId, fieldId } = action.payload;
      state.activeContract.records = state.activeContract.records.map((rec) => {
        if (rec.id !== recordId) {
          return rec;
        }

        return {
          ...rec,
          fields: rec.fields
            .filter((f) => f.id !== fieldId)
            .map((f, order) => ({ ...f, order })),
        };
      });
      state.editVersion += 1;
      state.dirty = true;
    },
  },
  extraReducers: (builder) => {
    builder
      // Reset workspace-scoped contracts state whenever tenant switches
      .addCase(setActiveTenantSlug, (state, action) => ({
        ...initialState,
        tenantSlug: action.payload,
        userId: state.userId,
        workspaceVersion: state.workspaceVersion + 1,
      }))
      .addCase(authContextResolved, (state, action) => {
        const { tenantSlug, userId } = action.payload;
        if (state.tenantSlug !== tenantSlug || state.userId !== userId) {
          return {
            ...initialState,
            tenantSlug,
            userId,
            workspaceVersion: state.workspaceVersion + 1,
          };
        }
      })
      .addCase(loginWithEmail.pending, (state) => ({
        ...initialState,
        workspaceVersion: state.workspaceVersion + 1,
      }))
      .addCase(signupWithEmail.pending, (state) => ({
        ...initialState,
        workspaceVersion: state.workspaceVersion + 1,
      }))
      .addCase(logoutUser.fulfilled, (state) => ({
        ...initialState,
        workspaceVersion: state.workspaceVersion + 1,
      }))

      // Parties
      .addCase(fetchParties.pending, (state, action) => {
        state.partiesLoading = true;
        state.partiesRequestId = action.meta.requestId;
        state.error = null;
        state.pendingWorkspaceRequests[action.meta.requestId] =
          state.workspaceVersion;
      })
      .addCase(fetchParties.fulfilled, (state, action) => {
        if (
          !consumeWorkspaceRequest(state, action.meta.requestId) ||
          state.partiesRequestId !== action.meta.requestId
        ) {
          return;
        }

        state.partiesLoading = false;
        state.partiesRequestId = null;
        state.parties = action.payload;
      })
      .addCase(fetchParties.rejected, (state, action) => {
        if (
          !consumeWorkspaceRequest(state, action.meta.requestId) ||
          state.partiesRequestId !== action.meta.requestId
        ) {
          return;
        }

        state.partiesLoading = false;
        state.partiesRequestId = null;
        state.error = action.payload ?? "Failed to load parties";
      })
      .addCase(createParty.pending, (state, action) => {
        state.pendingWorkspaceRequests[action.meta.requestId] =
          state.workspaceVersion;
        state.error = null;
      })
      .addCase(createParty.fulfilled, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) {
          return;
        }

        state.parties.push(action.payload);
      })
      .addCase(createParty.rejected, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) {
          return;
        }

        state.error = action.payload ?? "Failed to create party";
      })
      .addCase(updateParty.pending, (state, action) => {
        state.pendingWorkspaceRequests[action.meta.requestId] =
          state.workspaceVersion;
        state.error = null;
      })
      .addCase(updateParty.fulfilled, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) {
          return;
        }

        state.parties = state.parties.map((p) =>
          p.id === action.payload.id ? action.payload : p,
        );
      })
      .addCase(updateParty.rejected, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) {
          return;
        }

        state.error = action.payload ?? "Failed to update party";
      })

      // Contracts list
      .addCase(fetchContracts.pending, (state, action) => {
        state.contractsLoading = true;
        state.contractsRequestId = action.meta.requestId;
        state.pendingWorkspaceRequests[action.meta.requestId] =
          state.workspaceVersion;
        state.error = null;
      })
      .addCase(fetchContracts.fulfilled, (state, action) => {
        if (
          !consumeWorkspaceRequest(state, action.meta.requestId) ||
          state.contractsRequestId !== action.meta.requestId
        ) {
          return;
        }

        state.contractsLoading = false;
        state.contractsRequestId = null;
        state.contracts = action.payload;
      })
      .addCase(fetchContracts.rejected, (state, action) => {
        if (
          !consumeWorkspaceRequest(state, action.meta.requestId) ||
          state.contractsRequestId !== action.meta.requestId
        ) {
          return;
        }

        state.contractsLoading = false;
        state.contractsRequestId = null;
        state.error = action.payload ?? "Failed to load contracts";
      })

      // Active contract
      .addCase(fetchContractById.pending, (state, action) => {
        state.activeContractLoading = true;
        state.activeContractRequestId = action.meta.requestId;
        state.pendingWorkspaceRequests[action.meta.requestId] =
          state.workspaceVersion;
        state.error = null;
      })
      .addCase(fetchContractById.fulfilled, (state, action) => {
        if (
          !consumeWorkspaceRequest(state, action.meta.requestId) ||
          state.activeContractRequestId !== action.meta.requestId
        ) {
          return;
        }

        state.activeContractLoading = false;
        state.activeContractRequestId = null;
        state.activeContract = action.payload;
        state.activeRecordId = action.payload.records[0]?.id ?? null;
        state.editVersion = 0;
        state.dirty = false;
      })
      .addCase(fetchContractById.rejected, (state, action) => {
        if (
          !consumeWorkspaceRequest(state, action.meta.requestId) ||
          state.activeContractRequestId !== action.meta.requestId
        ) {
          return;
        }

        state.activeContractLoading = false;
        state.activeContractRequestId = null;
        state.error = action.payload ?? "Failed to load contract";
      })
      .addCase(createContract.pending, (state, action) => {
        state.pendingWorkspaceRequests[action.meta.requestId] =
          state.workspaceVersion;
        state.error = null;
      })
      .addCase(createContract.fulfilled, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) {
          return;
        }

        state.contracts.unshift(action.payload);
        state.activeContract = action.payload;
        state.activeRecordId = action.payload.records[0]?.id ?? null;
        state.editVersion = 0;
        state.dirty = false;
      })
      .addCase(createContract.rejected, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) {
          return;
        }

        state.error = action.payload ?? "Failed to create contract";
      })
      .addCase(saveContractTree.pending, (state, action) => {
        state.saving = true;
        state.savingRequestId = action.meta.requestId;
        state.saveVersion = state.editVersion;
        state.pendingWorkspaceRequests[action.meta.requestId] =
          state.workspaceVersion;
        state.error = null;
      })
      .addCase(saveContractTree.fulfilled, (state, action) => {
        if (
          !consumeWorkspaceRequest(state, action.meta.requestId) ||
          state.savingRequestId !== action.meta.requestId
        ) {
          return;
        }

        state.saving = false;
        state.savingRequestId = null;

        if (
          state.activeContract?.id === action.payload.id &&
          state.editVersion === state.saveVersion
        ) {
          state.dirty = false;
          state.activeContract = action.payload;
        } else if (state.activeContract?.id === action.payload.id) {
          // Edited while saving: keep the edits, on top of the saved revision.
          state.activeContract.revision = action.payload.revision;
        }
        state.contracts = state.contracts.map((c) =>
          c.id === action.payload.id ? action.payload : c,
        );
      })
      .addCase(saveContractTree.rejected, (state, action) => {
        if (
          !consumeWorkspaceRequest(state, action.meta.requestId) ||
          state.savingRequestId !== action.meta.requestId
        ) {
          return;
        }
        state.saving = false;
        state.savingRequestId = null;
        state.error = action.payload ?? "Failed to save contract";
      })
      .addCase(cloneContract.pending, (state, action) => {
        state.pendingWorkspaceRequests[action.meta.requestId] =
          state.workspaceVersion;
        state.error = null;
      })
      .addCase(cloneContract.fulfilled, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) {
          return;
        }

        state.contracts.unshift(action.payload);
      })
      .addCase(cloneContract.rejected, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) {
          return;
        }

        state.error = action.payload ?? "Failed to clone contract";
      })
      .addCase(createDraftVersion.pending, (state, action) => {
        state.pendingWorkspaceRequests[action.meta.requestId] =
          state.workspaceVersion;
        state.error = null;
      })
      .addCase(createDraftVersion.fulfilled, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) {
          return;
        }

        state.contracts.unshift(action.payload);
        state.activeContract = action.payload;
        state.activeRecordId = action.payload.records[0]?.id ?? null;
        state.editVersion = 0;
        state.dirty = false;
      })
      .addCase(createDraftVersion.rejected, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) {
          return;
        }

        state.error = action.payload ?? "Failed to create a draft version";
      })
      .addCase(publishContractVersion.pending, (state, action) => {
        state.pendingWorkspaceRequests[action.meta.requestId] =
          state.workspaceVersion;
        state.error = null;
      })
      .addCase(publishContractVersion.fulfilled, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) {
          return;
        }

        const published = action.payload;
        state.contracts = state.contracts.map((contract) => {
          if (contract.version_family !== published.version_family) {
            return contract;
          }

          if (contract.id === published.id) return published;
          return contract.status === "active"
            ? { ...contract, status: "deprecated" }
            : contract;
        });
        if (state.activeContract?.id === published.id) {
          state.activeContract = published;
        }
      })
      .addCase(publishContractVersion.rejected, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) {
          return;
        }

        state.error = action.payload ?? "Failed to publish contract version";
      })
      .addCase(deleteContract.pending, (state, action) => {
        state.pendingWorkspaceRequests[action.meta.requestId] =
          state.workspaceVersion;
        state.error = null;
      })
      .addCase(deleteContract.fulfilled, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) {
          return;
        }

        state.contracts = state.contracts.filter(
          (contract) => contract.id !== action.payload,
        );

        if (state.activeContract?.id === action.payload) {
          state.activeContract = null;
          state.activeRecordId = null;
          state.dirty = false;
        }
      })
      .addCase(deleteContract.rejected, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) {
          return;
        }

        state.error = action.payload ?? "Failed to archive contract";
      });
  },
});

export const {
  setContractFilters,
  setActiveRecordId,
  remoteContractApplied,
  localEditsShared,
  patchActiveContractMeta,
  updateRecordInActiveContract,
  addRecordToActiveContract,
  removeRecordFromActiveContract,
  updateFieldInActiveContract,
  reorderFieldsInRecord,
  addFieldToRecord,
  removeFieldFromRecord,
} = contractsSlice.actions;

const baseContractsReducer = contractsSlice.reducer;

export default function contractsReducer(
  state: ContractsState | undefined,
  action: { type: string },
): ContractsState {
  const nextState = baseContractsReducer(state, action);
  return {
    ...nextState,
    sample: sampleReducer(nextState.sample, action),
  };
}
