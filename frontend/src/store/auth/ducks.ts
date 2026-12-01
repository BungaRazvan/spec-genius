import {
  createAsyncThunk,
  createAction,
  createSelector,
  createSlice,
  PayloadAction,
} from "@reduxjs/toolkit";
import {
  apiFetch,
  ApiError,
  getStoredTenantSlug,
  setStoredTenantSlug,
  setSessionToken,
} from "../../lib/api";
import type {
  MeResponse,
  Team,
  Tenant,
  TenantMembership,
  TenantRole,
  UserProfile,
} from "../../types/accounts";

const EMPTY_WORKSPACES: TenantMembership[] = [];
const EMPTY_TEAMS: Team[] = [];
const EMPTY_MEMBERS: TenantMembership[] = [];

export interface AuthWorkspaceState {
  user: UserProfile | null;
  activeTenant: Tenant | null;
  activeRole: TenantRole | null;
  workspaces: TenantMembership[];
  teams: Team[];
  members: TenantMembership[];
  selectedTenantSlug: string | null;
  fetchMeRequestId: string | null;
  teamsRequestId: string | null;
  membersRequestId: string | null;
  settingsRequestId: string | null;
  workspaceCreateRequestId: string | null;
  status: "idle" | "loading" | "authenticated" | "unauthenticated";
  error: string | null;
}

type AuthThunkConfig = {
  rejectValue: string;
  state: { auth: AuthWorkspaceState };
};

const initialState: AuthWorkspaceState = {
  user: null,
  activeTenant: null,
  activeRole: null,
  workspaces: [],
  teams: [],
  members: [],
  selectedTenantSlug: getStoredTenantSlug(),
  fetchMeRequestId: null,
  teamsRequestId: null,
  membersRequestId: null,
  settingsRequestId: null,
  workspaceCreateRequestId: null,
  status: "idle",
  error: null,
};

const extractError = (err: unknown): string => {
  if (!(err instanceof ApiError)) {
    return err instanceof Error
      ? err.message
      : "Unexpected authentication error";
  }

  const data = err.data;
  if (typeof data === "object" && data !== null) {
    const payload = data as Record<string, unknown>;
    const errors = payload.errors;
    if (Array.isArray(errors)) {
      const messages = errors
        .map((item) =>
          typeof item === "object" && item !== null
            ? String((item as Record<string, unknown>).message ?? "")
            : String(item),
        )
        .filter(Boolean);
      if (messages.length) return messages.join(" ");
    }

    for (const value of Object.values(payload)) {
      if (Array.isArray(value)) {
        const messages = value
          .map((item) =>
            typeof item === "object" && item !== null
              ? String((item as Record<string, unknown>).message ?? "")
              : String(item),
          )
          .filter(Boolean);
        if (messages.length) return messages.join(" ");
      }
    }
  }

  return err.message;
};

// --- Thunks ---

export const authContextResolved = createAction<{
  tenantSlug: string | null;
  userId: string | null;
}>("auth/contextResolved");

export const fetchMe = createAsyncThunk<
  MeResponse,
  string | undefined,
  AuthThunkConfig
>(
  "auth/fetchMe",
  async (overrideSlug, { dispatch, getState, requestId, rejectWithValue }) => {
    try {
      const slug = overrideSlug ?? getStoredTenantSlug() ?? undefined;
      const data = await apiFetch<MeResponse>("/api/accounts/me/", {
        tenantSlug: slug,
      });
      if (getState().auth.fetchMeRequestId === requestId) {
        const tenantSlug = data.active_tenant?.slug ?? null;
        setStoredTenantSlug(tenantSlug);
        dispatch(authContextResolved({ tenantSlug, userId: data.user.id }));
      }
      return data;
    } catch (err) {
      const isCurrentRequest = getState().auth.fetchMeRequestId === requestId;
      if (isCurrentRequest) {
        dispatch(authContextResolved({ tenantSlug: null, userId: null }));
      }
      if (
        err instanceof ApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        if (isCurrentRequest) setSessionToken(null);
        return rejectWithValue("UNAUTHENTICATED");
      }
      return rejectWithValue(extractError(err));
    }
  },
);

export const loginWithEmail = createAsyncThunk<
  MeResponse,
  { email: string; password: string },
  { rejectValue: string }
>("auth/loginWithEmail", async (credentials, { dispatch, rejectWithValue }) => {
  try {
    setSessionToken(null);
    setStoredTenantSlug(null);
    const res = await apiFetch<{ meta?: { session_token?: string } }>(
      "/api/auth/app/v1/auth/login",
      {
        method: "POST",
        body: credentials,
        skipTenantHeader: true,
      },
    );

    const token = res?.meta?.session_token;
    if (!token) {
      throw new Error("Login response did not include a session token");
    }
    setSessionToken(token);

    return await dispatch(fetchMe()).unwrap();
  } catch (err) {
    setSessionToken(null);
    return rejectWithValue(extractError(err));
  }
});
export const signupWithEmail = createAsyncThunk<
  MeResponse,
  { email: string; password: string; name?: string },
  { rejectValue: string }
>("auth/signupWithEmail", async (payload, { dispatch, rejectWithValue }) => {
  try {
    setSessionToken(null);
    setStoredTenantSlug(null);
    const res = await apiFetch<{ meta?: { session_token?: string } }>(
      "/api/auth/app/v1/auth/signup",
      {
        method: "POST",
        body: {
          email: payload.email,
          password1: payload.password,
          password2: payload.password,
          name: payload.name,
        },
        skipTenantHeader: true,
      },
    );
    const token = res?.meta?.session_token;
    if (!token) {
      throw new Error("Signup response did not include a session token");
    }
    setSessionToken(token);
    return await dispatch(fetchMe()).unwrap();
  } catch (err) {
    setSessionToken(null);
    return rejectWithValue(extractError(err));
  }
});

export const logoutUser = createAsyncThunk<void, void, { rejectValue: string }>(
  "auth/logoutUser",
  async (_, { rejectWithValue }) => {
    try {
      await apiFetch("/api/auth/app/v1/auth/session", {
        method: "DELETE",
        skipTenantHeader: true,
      });
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401)) {
        return rejectWithValue(extractError(err));
      }
    }
    setSessionToken(null);
    setStoredTenantSlug(null);
  },
);

export const fetchWorkspaceTeams = createAsyncThunk<
  Team[],
  void,
  { rejectValue: string }
>("auth/fetchWorkspaceTeams", async (_, { rejectWithValue }) => {
  try {
    return await apiFetch<Team[]>("/api/accounts/teams/");
  } catch (err) {
    return rejectWithValue(extractError(err));
  }
});

export const createWorkspace = createAsyncThunk<
  MeResponse,
  string,
  AuthThunkConfig
>("auth/createWorkspace", async (name, { dispatch, rejectWithValue }) => {
  try {
    const membership = await apiFetch<TenantMembership>(
      "/api/accounts/workspaces/",
      {
        method: "POST",
        body: { name },
        skipTenantHeader: true,
      },
    );
    return await dispatch(fetchMe(membership.tenant.slug)).unwrap();
  } catch (err) {
    return rejectWithValue(typeof err === "string" ? err : extractError(err));
  }
});

export const fetchWorkspaceMembers = createAsyncThunk<
  TenantMembership[],
  void,
  { rejectValue: string }
>("auth/fetchWorkspaceMembers", async (_, { rejectWithValue }) => {
  try {
    return await apiFetch<TenantMembership[]>("/api/accounts/tenant/members/");
  } catch (err) {
    return rejectWithValue(extractError(err));
  }
});

export const updateTenantSettings = createAsyncThunk<
  Tenant,
  Partial<
    Pick<Tenant, "name" | "auth_policy" | "allowed_email_domains" | "branding">
  >,
  { rejectValue: string }
>("auth/updateTenantSettings", async (patch, { rejectWithValue }) => {
  try {
    return await apiFetch<Tenant>("/api/accounts/tenant/settings/", {
      method: "PATCH",
      body: patch,
    });
  } catch (err) {
    return rejectWithValue(extractError(err));
  }
});

// --- Slice ---

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setActiveTenantSlug(state, action: PayloadAction<string>) {
      state.selectedTenantSlug = action.payload;
      setStoredTenantSlug(action.payload);
      state.teams = [];
      state.members = [];
      state.teamsRequestId = null;
      state.membersRequestId = null;
      state.settingsRequestId = null;
      const matched = state.workspaces.find(
        (w) => w.tenant.slug === action.payload,
      );
      if (matched) {
        state.activeTenant = matched.tenant;
        state.activeRole = matched.role;
      }
    },
    clearAuthError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMe.pending, (state, action) => {
        state.fetchMeRequestId = action.meta.requestId;
        if (state.status === "idle") state.status = "loading";
        state.error = null;
      })
      .addCase(fetchMe.fulfilled, (state, action) => {
        if (state.fetchMeRequestId !== action.meta.requestId) return;
        state.fetchMeRequestId = null;
        state.status = "authenticated";
        state.user = action.payload.user;
        state.activeTenant = action.payload.active_tenant;
        state.activeRole = action.payload.active_role;
        state.workspaces = action.payload.workspaces;
        state.selectedTenantSlug = action.payload.active_tenant?.slug ?? null;
      })
      .addCase(fetchMe.rejected, (state, action) => {
        if (state.fetchMeRequestId !== action.meta.requestId) return;
        state.fetchMeRequestId = null;
        state.status = "unauthenticated";
        state.user = null;
        state.activeTenant = null;
        state.activeRole = null;
        state.workspaces = [];
        state.teams = [];
        state.members = [];
        state.teamsRequestId = null;
        state.membersRequestId = null;
        if (action.payload && action.payload !== "UNAUTHENTICATED") {
          state.error = action.payload;
        }
      })
      .addCase(loginWithEmail.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(loginWithEmail.rejected, (state, action) => {
        state.status = "unauthenticated";
        state.error = action.payload ?? "Login failed";
      })
      .addCase(signupWithEmail.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(signupWithEmail.rejected, (state, action) => {
        state.status = "unauthenticated";
        state.error = action.payload ?? "Signup failed";
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.status = "unauthenticated";
        state.user = null;
        state.activeTenant = null;
        state.activeRole = null;
        state.workspaces = [];
        state.teams = [];
        state.members = [];
        state.selectedTenantSlug = null;
        state.error = null;
      })
      .addCase(logoutUser.pending, (state) => {
        state.error = null;
      })
      .addCase(logoutUser.rejected, (state, action) => {
        state.error = action.payload ?? "Logout failed";
      })
      .addCase(createWorkspace.pending, (state, action) => {
        state.workspaceCreateRequestId = action.meta.requestId;
        state.error = null;
      })
      .addCase(createWorkspace.fulfilled, (state, action) => {
        if (state.workspaceCreateRequestId !== action.meta.requestId) return;
        state.workspaceCreateRequestId = null;
        state.error = null;
      })
      .addCase(createWorkspace.rejected, (state, action) => {
        if (state.workspaceCreateRequestId !== action.meta.requestId) return;
        state.workspaceCreateRequestId = null;
        state.error = action.payload ?? "Failed to create workspace";
      })
      .addCase(fetchWorkspaceTeams.pending, (state, action) => {
        state.teamsRequestId = action.meta.requestId;
      })
      .addCase(fetchWorkspaceTeams.fulfilled, (state, action) => {
        if (state.teamsRequestId !== action.meta.requestId) return;
        state.teamsRequestId = null;
        state.teams = action.payload;
      })
      .addCase(fetchWorkspaceTeams.rejected, (state, action) => {
        if (state.teamsRequestId !== action.meta.requestId) return;
        state.teamsRequestId = null;
        state.error = action.payload ?? "Failed to load teams";
      })
      .addCase(fetchWorkspaceMembers.pending, (state, action) => {
        state.membersRequestId = action.meta.requestId;
      })
      .addCase(fetchWorkspaceMembers.fulfilled, (state, action) => {
        if (state.membersRequestId !== action.meta.requestId) return;
        state.membersRequestId = null;
        state.members = action.payload;
      })
      .addCase(fetchWorkspaceMembers.rejected, (state, action) => {
        if (state.membersRequestId !== action.meta.requestId) return;
        state.membersRequestId = null;
        state.error = action.payload ?? "Failed to load members";
      })
      .addCase(updateTenantSettings.pending, (state, action) => {
        state.settingsRequestId = action.meta.requestId;
      })
      .addCase(updateTenantSettings.fulfilled, (state, action) => {
        if (state.settingsRequestId !== action.meta.requestId) return;
        state.settingsRequestId = null;
        if (state.activeTenant?.id === action.payload.id) {
          state.activeTenant = action.payload;
        }
        state.workspaces = state.workspaces.map((w) =>
          w.tenant.id === action.payload.id
            ? { ...w, tenant: action.payload }
            : w,
        );
      })
      .addCase(updateTenantSettings.rejected, (state, action) => {
        if (state.settingsRequestId !== action.meta.requestId) return;
        state.settingsRequestId = null;
        state.error = action.payload ?? "Failed to update workspace settings";
      });
  },
});

export const { setActiveTenantSlug, clearAuthError } = authSlice.actions;

// --- Selectors ---

const selectAuthState = (state: { auth: AuthWorkspaceState }) => state.auth;

export const selectCurrentUser = (state: { auth: AuthWorkspaceState }) =>
  state.auth.user;
export const selectActiveTenant = (state: { auth: AuthWorkspaceState }) =>
  state.auth.activeTenant;
export const selectActiveRole = (state: { auth: AuthWorkspaceState }) =>
  state.auth.activeRole;

export const selectWorkspaces = createSelector(
  [selectAuthState],
  (auth) => auth?.workspaces ?? EMPTY_WORKSPACES,
);

export const selectWorkspaceTeams = createSelector(
  [selectAuthState],
  (auth) => auth?.teams ?? EMPTY_TEAMS,
);

export const selectWorkspaceMembers = createSelector(
  [selectAuthState],
  (auth) => auth?.members ?? EMPTY_MEMBERS,
);

export const selectSupportsTeams = (state: { auth: AuthWorkspaceState }) =>
  Boolean(state.auth.activeTenant?.supports_teams);
export const selectSupportsSsoAndBranding = (state: {
  auth: AuthWorkspaceState;
}) => Boolean(state.auth.activeTenant?.supports_sso_and_branding);
export const selectCanManageTenantSettings = (state: {
  auth: AuthWorkspaceState;
}) => ["owner", "admin"].includes(state.auth.activeRole ?? "");
export const selectCanEditInTenant = (state: { auth: AuthWorkspaceState }) =>
  ["owner", "admin", "editor"].includes(state.auth.activeRole ?? "");

export default authSlice.reducer;
