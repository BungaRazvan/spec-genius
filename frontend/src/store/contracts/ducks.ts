import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { apiFetch, ApiError } from "../../lib/api";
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
};

const extractError = (err: unknown): string =>
  err instanceof ApiError ? err.message : "Unexpected contracts error";

const consumeWorkspaceRequest = (
  state: Pick<ContractsState, "workspaceVersion" | "pendingWorkspaceRequests">,
  requestId: string,
): boolean => {
  const version = state.pendingWorkspaceRequests[requestId];
  delete state.pendingWorkspaceRequests[requestId];
  return version === state.workspaceVersion;
};

// --- Party Thunks ---

export const fetchParties = createAsyncThunk<
  Party[],
  void,
  { rejectValue: string }
>("contracts/fetchParties", async (_, { rejectWithValue }) => {
  try {
    return await apiFetch<Party[]>("/api/contracts/parties/");
  } catch (err) {
    return rejectWithValue(extractError(err));
  }
});

export const createParty = createAsyncThunk<
  Party,
  Partial<
    Pick<Party, "name" | "code" | "party_type" | "contact_email" | "notes">
  >,
  { rejectValue: string }
>("contracts/createParty", async (payload, { rejectWithValue }) => {
  try {
    return await apiFetch<Party>("/api/contracts/parties/", {
      method: "POST",
      body: payload,
    });
  } catch (err) {
    return rejectWithValue(extractError(err));
  }
});

export const updateParty = createAsyncThunk<
  Party,
  { id: string; patch: Partial<Party> },
  { rejectValue: string }
>("contracts/updateParty", async ({ id, patch }, { rejectWithValue }) => {
  try {
    return await apiFetch<Party>(`/api/contracts/parties/${id}/`, {
      method: "PATCH",
      body: patch,
    });
  } catch (err) {
    return rejectWithValue(extractError(err));
  }
});

// --- Contract Thunks ---

export const fetchContracts = createAsyncThunk<
  ContractListItem[],
  ContractFilters | undefined,
  { rejectValue: string }
>("contracts/fetchContracts", async (filters = {}, { rejectWithValue }) => {
  try {
    const params = new URLSearchParams();
    if (filters.search) params.set("search", filters.search);
    if (filters.status) params.set("status", filters.status);
    if (filters.format) params.set("format", filters.format);
    if (filters.party) params.set("party", filters.party);
    if (filters.team) params.set("team", filters.team);

    const qs = params.toString();
    return await apiFetch<ContractListItem[]>(
      `/api/contracts/${qs ? `?${qs}` : ""}`,
    );
  } catch (err) {
    return rejectWithValue(extractError(err));
  }
});

export const fetchContractById = createAsyncThunk<
  Contract,
  string,
  { rejectValue: string }
>("contracts/fetchContractById", async (id, { rejectWithValue }) => {
  try {
    return await apiFetch<Contract>(`/api/contracts/${id}/`);
  } catch (err) {
    return rejectWithValue(extractError(err));
  }
});

export const createContract = createAsyncThunk<
  Contract,
  Partial<Contract>,
  { rejectValue: string }
>("contracts/createContract", async (payload, { rejectWithValue }) => {
  try {
    return await apiFetch<Contract>("/api/contracts/", {
      method: "POST",
      body: payload,
    });
  } catch (err) {
    return rejectWithValue(extractError(err));
  }
});

export const saveContractTree = createAsyncThunk<
  Contract,
  Contract,
  { rejectValue: string }
>("contracts/saveContractTree", async (contract, { rejectWithValue }) => {
  try {
    return await apiFetch<Contract>(`/api/contracts/${contract.id}/`, {
      method: "PUT",
      body: contract,
    });
  } catch (err) {
    return rejectWithValue(extractError(err));
  }
});

export const cloneContract = createAsyncThunk<
  Contract,
  string,
  { rejectValue: string }
>("contracts/cloneContract", async (id, { rejectWithValue }) => {
  try {
    return await apiFetch<Contract>(`/api/contracts/${id}/clone/`, {
      method: "POST",
    });
  } catch (err) {
    return rejectWithValue(extractError(err));
  }
});

export const createDraftVersion = createAsyncThunk<
  Contract,
  { id: string; version: string },
  { rejectValue: string }
>("contracts/createDraftVersion", async ({ id, version }, { rejectWithValue }) => {
  try {
    return await apiFetch<Contract>(`/api/contracts/${id}/new-version/`, {
      method: "POST",
      body: { version },
    });
  } catch (err) {
    return rejectWithValue(extractError(err));
  }
});

export const publishContractVersion = createAsyncThunk<
  Contract,
  string,
  { rejectValue: string }
>("contracts/publishContractVersion", async (id, { rejectWithValue }) => {
  try {
    return await apiFetch<Contract>(`/api/contracts/${id}/publish/`, {
      method: "POST",
    });
  } catch (err) {
    return rejectWithValue(extractError(err));
  }
});

export const deleteContract = createAsyncThunk<
  string,
  string,
  { rejectValue: string }
>("contracts/deleteContract", async (id, { rejectWithValue }) => {
  try {
    await apiFetch<void>(`/api/contracts/${id}/`, {
      method: "DELETE",
    });
    return id;
  } catch (err) {
    return rejectWithValue(extractError(err));
  }
});

// --- Slice ---

const contractsSlice = createSlice({
  name: "contracts",
  initialState,
  reducers: {
    setContractFilters(state, action: PayloadAction<ContractFilters>) {
      state.filters = action.payload;
    },
    setActiveRecordId(state, action: PayloadAction<string>) {
      state.activeRecordId = action.payload;
    },
    patchActiveContractMeta(state, action: PayloadAction<Partial<Contract>>) {
      if (!state.activeContract) return;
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
      if (!state.activeContract) return;
      state.activeContract.records = state.activeContract.records.map((rec) =>
        rec.id === action.payload.recordId
          ? { ...rec, ...action.payload.patch }
          : rec,
      );
      state.editVersion += 1;
      state.dirty = true;
    },
    addRecordToActiveContract(state, action: PayloadAction<ContractRecord>) {
      if (!state.activeContract) return;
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
      if (removedIndex < 0) return;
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
      if (!state.activeContract) return;
      state.activeContract.records = state.activeContract.records.map((rec) => {
        if (rec.id !== action.payload.recordId) return rec;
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
      if (!state.activeContract) return;
      const { recordId, orderedFieldIds } = action.payload;
      state.activeContract.records = state.activeContract.records.map((rec) => {
        if (rec.id !== recordId) return rec;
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
        insertAt?: number;
      }>,
    ) {
      if (!state.activeContract) return;
      const { recordId, field, insertAt } = action.payload;
      state.activeContract.records = state.activeContract.records.map((rec) => {
        if (rec.id !== recordId) return rec;
        const next = [...rec.fields];
        const idx = insertAt !== undefined ? insertAt : next.length;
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
      if (!state.activeContract) return;
      const { recordId, fieldId } = action.payload;
      state.activeContract.records = state.activeContract.records.map((rec) => {
        if (rec.id !== recordId) return rec;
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
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) return;
        state.parties.push(action.payload);
      })
      .addCase(createParty.rejected, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) return;
        state.error = action.payload ?? "Failed to create party";
      })
      .addCase(updateParty.pending, (state, action) => {
        state.pendingWorkspaceRequests[action.meta.requestId] =
          state.workspaceVersion;
        state.error = null;
      })
      .addCase(updateParty.fulfilled, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) return;
        state.parties = state.parties.map((p) =>
          p.id === action.payload.id ? action.payload : p,
        );
      })
      .addCase(updateParty.rejected, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) return;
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
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) return;
        state.contracts.unshift(action.payload);
        state.activeContract = action.payload;
        state.activeRecordId = action.payload.records[0]?.id ?? null;
        state.editVersion = 0;
        state.dirty = false;
      })
      .addCase(createContract.rejected, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) return;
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
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) return;
        state.contracts.unshift(action.payload);
      })
      .addCase(cloneContract.rejected, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) return;
        state.error = action.payload ?? "Failed to clone contract";
      })
      .addCase(createDraftVersion.pending, (state, action) => {
        state.pendingWorkspaceRequests[action.meta.requestId] =
          state.workspaceVersion;
        state.error = null;
      })
      .addCase(createDraftVersion.fulfilled, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) return;
        state.contracts.unshift(action.payload);
        state.activeContract = action.payload;
        state.activeRecordId = action.payload.records[0]?.id ?? null;
        state.editVersion = 0;
        state.dirty = false;
      })
      .addCase(createDraftVersion.rejected, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) return;
        state.error = action.payload ?? "Failed to create a draft version";
      })
      .addCase(publishContractVersion.pending, (state, action) => {
        state.pendingWorkspaceRequests[action.meta.requestId] =
          state.workspaceVersion;
        state.error = null;
      })
      .addCase(publishContractVersion.fulfilled, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) return;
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
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) return;
        state.error = action.payload ?? "Failed to publish contract version";
      })
      .addCase(deleteContract.pending, (state, action) => {
        state.pendingWorkspaceRequests[action.meta.requestId] =
          state.workspaceVersion;
        state.error = null;
      })
      .addCase(deleteContract.fulfilled, (state, action) => {
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) return;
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
        if (!consumeWorkspaceRequest(state, action.meta.requestId)) return;
        state.error = action.payload ?? "Failed to archive contract";
      });
  },
});

export const {
  setContractFilters,
  setActiveRecordId,
  patchActiveContractMeta,
  updateRecordInActiveContract,
  addRecordToActiveContract,
  removeRecordFromActiveContract,
  updateFieldInActiveContract,
  reorderFieldsInRecord,
  addFieldToRecord,
  removeFieldFromRecord,
} = contractsSlice.actions;

// --- Selectors ---

export const selectParties = (state: { contracts: ContractsState }) =>
  state.contracts.parties;
export const selectActiveParties = (state: { contracts: ContractsState }) =>
  state.contracts.parties.filter((p) => !p.is_defunct);
export const selectContracts = (state: { contracts: ContractsState }) =>
  state.contracts.contracts;
export const selectActiveContract = (state: { contracts: ContractsState }) =>
  state.contracts.activeContract;
export const selectActiveRecord = (state: {
  contracts: ContractsState;
}): ContractRecord | null => {
  const { activeContract, activeRecordId } = state.contracts;
  if (!activeContract) return null;
  return (
    activeContract.records.find((r) => r.id === activeRecordId) ??
    activeContract.records[0] ??
    null
  );
};
export const selectContractIsDirty = (state: { contracts: ContractsState }) =>
  state.contracts.dirty;
export const selectContractIsSaving = (state: { contracts: ContractsState }) =>
  state.contracts.saving;

export default contractsSlice.reducer;
