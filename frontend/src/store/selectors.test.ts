import { describe, expect, it } from "vitest";
import { store } from "../store";
import {
  selectActiveContractForId,
  selectActiveParties,
  selectActiveRecord,
} from "./contracts/selectors";
import {
  selectHasPermission,
  selectSupportsTeams,
} from "./auth/selectors";
import type { RootState } from "../store";
import type { Contract, ContractRecord, Party } from "../types/contract";

const createRecord = (id: string): ContractRecord => ({
  id,
  name: id,
  description: "",
  order: 0,
  format_settings: {},
  rules: [],
  fields: [],
});

const contract: Contract = {
  id: "contract-1",
  version_family: "family-1",
  team: null,
  party: null,
  title: "Claims",
  slug: "claims",
  description: "",
  domain: "general",
  direction: "ingest",
  status: "draft",
  version: "1.0.0",
  format: "csv",
  encoding: "utf-8",
  delivery_method: "manual_upload",
  format_config: {},
  delivery_config: {},
  filename_pattern: "",
  is_defunct: false,
  records: [createRecord("record-1"), createRecord("record-2")],
  created_at: "",
  updated_at: "",
};

const createParty = (id: string, isDefunct: boolean): Party => ({
  id,
  name: id,
  code: id,
  party_type: "sender",
  contact_email: "",
  notes: "",
  is_defunct: isDefunct,
  created_at: "",
  updated_at: "",
});

const createState = (): RootState => {
  const { auth, contracts } = store.getState();

  return {
    auth: {
      ...auth,
      permissions: [...auth.permissions],
      features: { ...auth.features },
    },
    contracts: {
      ...contracts,
      parties: [...contracts.parties],
    },
  };
};

describe("store selectors", () => {
  it("filters archived parties from the active party list", () => {
    const state = createState();
    state.contracts.parties = [
      createParty("active", false),
      createParty("archived", true),
    ];

    expect(selectActiveParties(state).map((party) => party.id)).toEqual([
      "active",
    ]);
  });

  it("selects the requested record and falls back when its id is stale", () => {
    const state = createState();
    state.contracts.activeContract = contract;
    state.contracts.activeRecordId = "record-2";
    expect(selectActiveRecord(state)?.id).toBe("record-2");

    state.contracts.activeRecordId = "removed-record";
    expect(selectActiveRecord(state)?.id).toBe("record-1");
  });

  it("does not return an active contract for a different route id", () => {
    const state = createState();
    state.contracts.activeContract = contract;

    expect(selectActiveContractForId("contract-1")(state)).toBe(contract);
    expect(selectActiveContractForId("contract-2")(state)).toBeNull();
  });

  it("checks permissions and workspace features from auth state", () => {
    const state = createState();
    state.auth.permissions = ["contracts.edit_contract"];
    state.auth.features.teams = true;

    expect(selectHasPermission("contracts.edit_contract")(state)).toBe(true);
    expect(selectHasPermission("contracts.delete_contract")(state)).toBe(
      false,
    );
    expect(selectSupportsTeams(state)).toBe(true);
  });
});
