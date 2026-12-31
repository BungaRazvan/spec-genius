import { describe, expect, it } from "vitest";

import type { Contract } from "@/types/contract";

import { deliveryFacts } from "./deliveryFacts";
import { starterWorkflow } from "./starter";

const contract = {
  direction: "ingest",
  delivery_method: "sftp_pull",
  delivery_config: {},
  filename_pattern: "orders_{YYYYMMDD}.csv",
  party_detail: { name: "Shop" },
  schedules: [
    {
      cadence: "daily",
      is_active: true,
      timezone: "Europe/London",
      schedule_config: { time: "06:00" },
    },
    { cadence: "weekly", is_active: false, timezone: "UTC" },
  ],
  records: [{ fields: [1, 2] }, { fields: [3] }],
} as unknown as Contract;

describe("starterWorkflow", () => {
  it("has the arrival and checks, with a failure branch", () => {
    const { nodes, edges } = starterWorkflow(contract);

    expect(nodes[0].note).toBe("");
    expect(nodes[1].note).toBe("3 field(s) in 2 record(s)");
    expect(nodes.map((node) => node.type)).not.toContain("deliver");
    expect(edges.map((edge) => edge.outcome)).toContain("failure");
    const ids = new Set(nodes.map((node) => node.id));
    expect(edges.every((e) => ids.has(e.source) && ids.has(e.target))).toBe(
      true,
    );
  });

  it("ends by sending the file when the contract exports", () => {
    const { nodes } = starterWorkflow({ ...contract, direction: "export" });

    expect(nodes.map((node) => node.type)).toContain("deliver");
  });
});

describe("deliveryFacts", () => {
  it("reads the partner, method, profile and active schedules", () => {
    expect(
      deliveryFacts("file_arrives", {
        ...contract,
        delivery_config: { profile_name: "Shop SFTP" },
      }),
    ).toEqual([
      "Shop · Ingest",
      "sftp pull: Shop SFTP",
      "daily 06:00 (Europe/London)",
      "orders_{YYYYMMDD}.csv",
    ]);
  });

  it("is only for the steps that move the file", () => {
    expect(deliveryFacts("validate", contract)).toEqual([]);
  });
});
