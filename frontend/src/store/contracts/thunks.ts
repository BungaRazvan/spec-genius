import { apiFetch, apiFetchRequired } from "@/lib/api";
import {
  Contract,
  ContractFilters,
  ContractListItem,
  ImportPreview,
  Party,
} from "@/types/contract";
import { createAsyncThunk } from "@reduxjs/toolkit";

import { extractError } from "@/lib/utils";

export const fetchParties = createAsyncThunk<
  Party[],
  void,
  { rejectValue: string }
>("contracts/fetchParties", async (_, { rejectWithValue }) => {
  try {
    return await apiFetchRequired<Party[]>("/api/contracts/parties/");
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
    return await apiFetchRequired<Party>("/api/contracts/parties/", {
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
    return await apiFetchRequired<Party>(`/api/contracts/parties/${id}/`, {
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
  ContractFilters | null,
  { rejectValue: string }
>("contracts/fetchContracts", async (filters = null, { rejectWithValue }) => {
  try {
    const params = new URLSearchParams();
    if (filters?.search) {
      params.set("search", filters.search);
    }

    if (filters?.status) {
      params.set("status", filters.status);
    }

    if (filters?.format) {
      params.set("format", filters.format);
    }

    if (filters?.party) {
      params.set("party", filters.party);
    }

    if (filters?.team) {
      params.set("team", filters.team);
    }

    const qs = params.toString();
    return await apiFetchRequired<ContractListItem[]>(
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
    return await apiFetchRequired<Contract>(`/api/contracts/${id}/`);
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
    return await apiFetchRequired<Contract>("/api/contracts/", {
      method: "POST",
      body: payload,
    });
  } catch (err) {
    return rejectWithValue(extractError(err));
  }
});

export const previewImport = createAsyncThunk<
  ImportPreview,
  { file: File; hasHeader: boolean },
  { rejectValue: string }
>(
  "contracts/previewImport",
  async ({ file, hasHeader }, { rejectWithValue }) => {
    const body = new FormData();
    body.set("file", file);
    body.set("has_header", String(hasHeader));

    try {
      return await apiFetchRequired<ImportPreview>(
        "/api/contracts/import-preview/",
        { method: "POST", body },
      );
    } catch (err) {
      return rejectWithValue(extractError(err));
    }
  },
);

export const saveContractTree = createAsyncThunk<
  Contract,
  Contract,
  { rejectValue: string }
>("contracts/saveContractTree", async (contract, { rejectWithValue }) => {
  try {
    return await apiFetchRequired<Contract>(`/api/contracts/${contract.id}/`, {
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
    return await apiFetchRequired<Contract>(`/api/contracts/${id}/clone/`, {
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
>(
  "contracts/createDraftVersion",
  async ({ id, version }, { rejectWithValue }) => {
    try {
      return await apiFetchRequired<Contract>(
        `/api/contracts/${id}/new-version/`,
        {
          method: "POST",
          body: { version },
        },
      );
    } catch (err) {
      return rejectWithValue(extractError(err));
    }
  },
);

export const publishContractVersion = createAsyncThunk<
  Contract,
  string,
  { rejectValue: string }
>("contracts/publishContractVersion", async (id, { rejectWithValue }) => {
  try {
    return await apiFetchRequired<Contract>(`/api/contracts/${id}/publish/`, {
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
