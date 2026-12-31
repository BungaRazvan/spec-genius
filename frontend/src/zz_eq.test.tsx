import React from "react";
import { writeFileSync } from "node:fs";
import { configureStore } from "@reduxjs/toolkit";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { it, vi } from "vitest";

import authReducer from "@/store/auth/ducks";
import contractsReducer from "@/store/contracts/ducks";
import { Dashboard } from "@/pages/Dashboard";
import { Login } from "@/pages/Login";
import { WorkspaceSettingsPage } from "@/pages/WorkspaceSettingsPage";
import LandingHero from "@/components/landing/LandingHero";
import SampleTab from "@/components/specification/sample/SampleGeneratorPanel";
import FieldTable from "@/components/specification/builder/SpecificationFieldTable";
import JsonBuilder from "@/components/specification/builder/JsonSchemaBuilder";
import { ContractVersionHistory } from "@/components/specification/versioning/ContractVersionHistory";
import { MetadataHeader, Sidebar } from "./zz_shim";

const opt = (...v: string[]) => v.map((x) => ({ value: x, label: x.toUpperCase() }));
const field = (id: string, type: string): any => ({
  id, order: 0, name: id, target_name: "", field_type: type, required: true,
  nullable: false, sensitivity: "none", business_note: "b", technical_note: "t",
  validation_rules: { min: 1, max: 2, allowed_values: ["a"], pattern: "x", format: "Y" },
  sample_config: { value: "v" }, is_deprecated: false,
});
const record: any = {
  id: "r1", name: "Claims", description: "d", order: 0, rules: [],
  format_settings: { array_paths: ["f_string"] },
  fields: ["string", "date", "enum", "integer"].map((t) => field(`f_${t}`, t)),
};
const item: any = {
  id: "c1", version_family: "f", title: "Feed", status: "draft", version: "1.0.0",
  format: "excel", domain: "general", direction: "ingest", party: null,
  party_name: "Acme", team: null, filename_pattern: "p", record_count: 1,
};
const contract: any = {
  ...item, records: [record, { ...record, id: "r2", name: "Two" }], encoding: "utf-8",
  delivery_method: "api", format_config: {}, delivery_config: {},
  schedules: [{ id: "s1", name: "S", cadence: "cron", timezone: "UTC", cron_expression: "*", schedule_config: {}, is_active: true }],
};
const tenant: any = {
  id: "t", slug: "t", name: "T", auth_policy: "standard", branding: {},
  allowed_email_domains: ["a.com"], auth_policy_options: opt("standard", "sso"),
};

const makeStore = () => {
  const init = { type: "@@INIT" };
  return configureStore({
    reducer: { auth: authReducer, contracts: contractsReducer },
    preloadedState: {
      auth: {
        ...authReducer(undefined, init),
        user: { name: "U", email: "u@example.com" } as any,
        activeTenant: tenant, activeRole: "owner" as any,
        workspaces: [{ tenant }, { tenant: { ...tenant, id: "2", slug: "2" } }] as any,
        teams: [{ id: "tm", name: "Team", slug: "tm", description: "x" }] as any,
        members: [{ id: "m", role: "owner", user: { email: "m@example.com" } }] as any,
        features: { teams: true, sso_branding: true },
        permissions: ["contracts.view_contract", "contracts.create_contract",
          "contracts.delete_contract", "contracts.edit_contract", "accounts.update_tenant_settings"],
        options: {
          formats: opt("csv", "excel"), domains: opt("general"), statuses: opt("draft"),
          directions: opt("ingest"), field_types: opt("string", "date", "enum", "integer"),
          sensitivities: opt("none"), encodings: opt("utf-8"), delivery_methods: opt("api"),
          line_endings: opt("lf"), cadences: opt("cron", "daily"),
        } as any,
      },
      contracts: {
        ...contractsReducer(undefined, init),
        contracts: [item, { ...item, id: "c0", version: "0.9.0", status: "active" }],
        parties: [{ id: "p", name: "P", code: "PC" } as any],
        activeContract: contract, activeRecordId: "r1",
      },
    },
  });
};

const out: Record<string, string> = {};
const mount = (ui: React.ReactElement, path = "/contracts/c1") => {
  cleanup();
  return render(
    <Provider store={makeStore()}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </Provider>,
  );
};
const snap = (name: string) => {
  out[name] = document.body.innerHTML;
};
const click = (name: RegExp | string, index = 0) =>
  fireEvent.click(screen.getAllByRole("button", { name })[index]);
const noop = () => {};

it("captures markup", async () => {
  const diff = {
    base: { id: "c0", version: "0.9.0" }, target: { id: "c1", version: "1.0.0" },
    summary: { breaking: 1, additive: 1, note: 1, total: 3 },
    changes: ["field_renamed", "field_added", "field_removed"].map((scope, i) => ({
      impact: ["breaking", "additive", "note"][i], scope, field_name: "x", record_name: "R",
      summary: "s", old_value: i ? "" : "old", new_value: "new", changed_by_name: "me",
    })),
  };
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(diff), { headers: { "content-type": "application/json" } })));

  mount(<Dashboard />); snap("dashboard");
  click(/New Contract/); snap("dashboard-modal");
  mount(<WorkspaceSettingsPage />); snap("settings");
  mount(<Login />); snap("login");
  click("Sign up"); snap("signup");
  mount(<Sidebar />); snap("sidebar");
  click("Collapse sidebar"); snap("sidebar-collapsed");
  mount(<LandingHero onEarlyAccess={noop} />); snap("hero");
  click("Show details"); snap("hero-details");
  click(/Live File Validator/); snap("hero-validator");
  click(/Run Compliant/); snap("hero-scanning");
  await act(() => new Promise((r) => setTimeout(r, 600))); snap("hero-clean");
  click(/Partner Spec Doc/); snap("hero-doc");
  mount(<SampleTab contractId="c1" />); snap("sample");
  click(/Test Broken/); snap("sample-findings");
  const props = { record, canEdit: true, onUpdateField: noop, onDeleteField: noop, onAddField: noop, onReorderFields: noop, onUpdateRecord: noop };
  mount(<FieldTable {...props} />); snap("table");
  for (const id of ["f_string", "f_date", "f_enum", "f_integer"]) {
    mount(<FieldTable {...props} />);
    fireEvent.click(screen.getByText(new RegExp(`${["f_string", "f_date", "f_enum", "f_integer"].indexOf(id) + 1} ·`)));
    click(`Inspect ${id}`); snap(`inspector-${id}`);
  }
  mount(<JsonBuilder {...props} />); snap("json");
  mount(<MetadataHeader contract={contract} contracts={[item]} activeRecord={record} canEdit activeWorkspaceTab="builder" showRecordTabs problems={{ version: false, sheetName: false, formatConfig: false }} updateActiveRecord={noop} onUpdateRecord={noop} {...({} as any)} />);
  click(/Delivery/); snap("delivery");
  click(/Rename Claims/); snap("rename");
  mount(<ContractVersionHistory contract={item} versions={[item, { ...item, id: "c0", version: "0.9.0" }]} isDirty={false} />);
  await screen.findAllByText("Change Made by: me"); snap("versions");

  writeFileSync(process.env.EQ_OUT!, JSON.stringify(out));
});
