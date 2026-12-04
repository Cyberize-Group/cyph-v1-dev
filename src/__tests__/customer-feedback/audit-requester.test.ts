// Customer feedback repair (CF-02, CF-11; 2 Dec 2026) — audit presentation. Rows below have the shape public.admin_audit
// returns: before migration 0072 (no requester, no detail_version) and with it. Stored audit rows are never changed; these
// tests are about which recorded fact is shown, and that one business action is listed once.
import { actorLabel, describeAudit, type RawAuditRow } from "@/components/admin-portal/auditDescribe";
import { loadAuditPage } from "@/services/auditLog";
import type { RpcClient } from "@/services/tenantScope";

const row = (over: Partial<RawAuditRow>): RawAuditRow => ({ id: 1, occurred_at: "2026-12-02T02:53:00Z", action: "update", table_name: "x", business_id: "b1", actor: null, actor_kind: "system", ...over });
const OWNER = { name: "Olive Owner", email: "olive@owner.invalid" };
const visible = (rows: RawAuditRow[]) => rows.map((r) => ({ ...describeAudit(r), who: actorLabel(r) })).filter((d) => d.category !== "views" && d.category !== "system");

// One "schedule removal" as the database records it (store_lifecycle_request + store_lifecycle_commit, 0063).
const removal = (v2: boolean, id: number): RawAuditRow[] => {
  const extra = v2 ? { detailVersion: 2, requester: OWNER } : {};
  const op = v2 ? { requested_by: "u-owner", effective_at: "2027-01-02T02:53:00+00:00" } : {};
  return [
    row({ id, table_name: "store_operations", action: "insert", detail: { kind: "store_removal", state_to: "requested", ...op }, ...extra }),
    row({ id: id + 1, table_name: "store_operations", detail: { kind: "store_removal", state_from: "requested", state_to: "requested", ...op }, ...extra }),   // lease taken
    row({ id: id + 2, table_name: "businesses", detail: { store: "Riverside", removal_to: "2027-01-02T02:53:00+00:00", removal_changed: true, ...(v2 ? { via_operation: true } : {}) }, ...(v2 ? { detailVersion: 2 } : {}) }),
    row({ id: id + 3, table_name: "store_operations", detail: { kind: "store_removal", state_from: "requested", state_to: "completed", ...op }, ...extra }),
  ];
};

describe("one business action is listed once (CF-11)", () => {
  it("before 0072: the pharmacy row (it has the date) is the one listed event; the actor stays System", () => {
    const shown = visible(removal(false, 10));
    expect(shown.map((d) => d.what)).toEqual(["Store removal scheduled"]);
    expect(shown[0].details).toMatch(/^Riverside · leaves on /);
    expect(shown[0].who).toBe("System (billing or scheduler)");
  });

  it("with 0072: the operation outcome is the one listed event, with the requester and the exact cutoff", () => {
    const shown = visible(removal(true, 10));
    expect(shown.map((d) => d.what)).toEqual(["Store removal scheduled"]);
    expect(shown[0].details).toMatch(/^leaves on .*2027/);
    expect(shown[0].who).toBe("Olive Owner (requested) · carried out by System (billing or scheduler)");
  });

  it("a genuinely repeated action is listed each time it happened; nothing is collapsed by wording or time", () => {
    const undo = (id: number): RawAuditRow[] => [
      row({ id, table_name: "store_operations", action: "insert", detailVersion: 2, requester: OWNER, detail: { kind: "store_removal_undo", state_to: "requested" } }),
      row({ id: id + 1, table_name: "businesses", detailVersion: 2, detail: { store: "Riverside", removal_from: "2027-01-02T02:53:00+00:00", removal_changed: true, via_operation: true } }),
      row({ id: id + 2, table_name: "store_operations", detailVersion: 2, requester: OWNER, detail: { kind: "store_removal_undo", state_from: "requested", state_to: "completed" } }),
    ];
    const shown = visible([...removal(true, 10), ...undo(20), ...removal(true, 30)]);
    expect(shown.map((d) => d.what)).toEqual(["Store removal scheduled", "Store kept (removal cancelled)", "Store removal scheduled"]);
  });

  it("every technical row is still there under 'Include views and system steps', worded as a step", () => {
    const all = removal(true, 10).map((r) => describeAudit(r));
    expect(all.map((d) => d.what)).toEqual(["Store removal requested", "Store removal: processing step", "Pharmacy record: removal date set", "Store removal scheduled"]);
    expect(all.filter((d) => d.category === "system")).toHaveLength(3);
  });

  it("a pharmacy row that no stored operation produced is never filed as a step (a miss leaves it listed)", () => {
    const d = describeAudit(row({ table_name: "businesses", detailVersion: 2, detail: { store: "Riverside", removal_to: "2027-01-02T02:53:00+00:00", removal_changed: true } }));
    expect(d).toMatchObject({ what: "Store removal scheduled", category: "stores" });
    expect(describeAudit(row({ table_name: "businesses", action: "insert", detailVersion: 2, detail: { store: "Seeded" } }))).toMatchObject({ what: "Pharmacy added", category: "stores" });
  });
});

describe("registration checkout rows (CF-11): outcomes and failures stay listed, bookkeeping is a step", () => {
  const co = (detail: RawAuditRow["detail"], over: Partial<RawAuditRow> = {}) => row({ table_name: "checkout_operations", detailVersion: 2, requester: OWNER, detail, ...over });
  // What Coach saw at signup: the provisioning update, then two later webhook/status passes that each take and release a lock.
  const signup = [
    co({ status_from: "provisioning", status_to: "provisioned" }, { id: 1 }),
    ...[2, 3, 4, 5].map((id) => co({ status_from: "provisioned", status_to: "provisioned" }, { id })),
  ];

  it("duplicate delivery: five stored rows, one listed event", () => {
    const shown = visible(signup);
    expect(shown).toHaveLength(1);
    expect(shown[0]).toMatchObject({ what: "Registration completed", category: "billing", who: "Olive Owner (requested) · carried out by System (billing)" });
    expect(signup.map((r) => describeAudit(r).what).slice(1)).toEqual(Array(4).fill("Registration checkout: processing step"));
  });

  it("a failure is never hidden as a step", () => {
    expect(describeAudit(co({ status_from: "paid", status_to: "attention", error: "payment_mismatch" }))).toEqual({ what: "Registration needs support attention", details: "Reference: payment_mismatch", category: "billing" });
    expect(describeAudit(co({ status_from: "checkout_open", status_to: "expired_unpaid" }))).toMatchObject({ what: "Registration checkout expired, nothing charged", category: "billing" });
    expect(describeAudit(row({ table_name: "store_operations", detailVersion: 2, detail: { kind: "store_add", store: "S2", state_from: "payment_pending", state_to: "expired_unpaid", error: "deadline_passed" } })))
      .toEqual({ what: "Add pharmacy: not added, nothing charged (payment was not completed in time)", details: "S2", category: "stores" });
    expect(describeAudit(row({ table_name: "store_operations", detailVersion: 2, detail: { kind: "store_add", store: "S2", state_from: "payment_pending", state_to: "attention" } })).category).toBe("stores");
  });

  it("before 0072 the read carries no checkout status, so nothing is reclassified: the generic line stays listed", () => {
    expect(describeAudit(row({ table_name: "checkout_operations", detail: {} }))).toEqual({ what: "Record changed: checkout", details: "", category: "other" });
  });
});

describe("actor and requester are separate facts (CF-02)", () => {
  it("a person who wrote the row is the actor; a requester never replaces them", () => {
    expect(actorLabel(row({ table_name: "store_invitations", actor: { name: "Ada Admin", email: null }, actor_kind: "person", requester: OWNER }))).toBe("Ada Admin");
  });

  it("a system row with no recorded requester stays System: scheduler removal, webhook mirror, and every row before 0072", () => {
    expect(actorLabel(row({ table_name: "businesses", detailVersion: 2, detail: { store: "Riverside", status_from: "active", status_to: "removed" } }))).toBe("System (billing or scheduler)");
    expect(actorLabel(row({ table_name: "subscriptions", detailVersion: 2 }))).toBe("System (billing)");
    expect(actorLabel(row({ table_name: "store_operations" }))).toBe("System (billing or scheduler)");
  });

  it("a requester is used only on the tables whose row records one, never borrowed for another table", () => {
    expect(actorLabel(row({ table_name: "businesses", requester: OWNER }))).toBe("System (billing or scheduler)");
    expect(actorLabel(row({ table_name: "store_operations", requester: { name: null, email: "olive@owner.invalid" } }))).toBe("olive@owner.invalid (requested) · carried out by System (billing or scheduler)");
  });

  it("an accepted invitation names the inviter recorded on the invitation; the actor is the person who accepted", () => {
    const r = row({ table_name: "store_invitations", actor: { name: "Ada Admin", email: null }, actor_kind: "person", requester: OWNER, detail: { email: "ada@x.invalid", role: "admin", status_from: "pending", status_to: "accepted", invited_by: "u-owner" } });
    expect(describeAudit(r)).toEqual({ what: "Invitation accepted", details: "ada@x.invalid as Store admin · invited by Olive Owner", category: "people" });
    expect(actorLabel(r)).toBe("Ada Admin");
  });

  it("delegation: the membership row records no inviter, so none is shown; the sentence says why Who is the person who accepted", () => {
    const r = row({ table_name: "user_businesses", actor: { name: "Ada Admin", email: null }, actor_kind: "person", ownerUserId: "u-owner", detail: { user_id: "u-owner", person_name: "Olive Owner", role_from: "admin", role_to: "member" } });
    const d = describeAudit(r);
    expect(d.what).toBe("Store admin role delegated");
    expect(d.details).toBe('Olive Owner (account owner) delegated the Store admin role by invitation. It took effect when the invited person accepted; Who shows that person. Account ownership and billing are unchanged.');
    expect(d.details).not.toMatch(/invited by/);
    expect(actorLabel(r)).toBe("Ada Admin");
  });
});

describe("a Store admin's view (D-11): the requester by name only, never by email", () => {
  it("a named requester is shown by name; the email the server withholds is not needed", () => {
    expect(actorLabel(row({ table_name: "store_operations", detailVersion: 2, requester: { name: "Olive Owner", email: null } }))).toBe("Olive Owner (requested) · carried out by System (billing or scheduler)");
  });
  it("a requester with no saved name is called the account owner, not shown by email and not dropped", () => {
    expect(actorLabel(row({ table_name: "store_operations", detailVersion: 2, requester: { name: null, email: null } }))).toBe("The account owner (requested) · carried out by System (billing or scheduler)");
  });
  it("a registration checkout row arrives with no detail and no requester: the generic line, credited to the system", () => {
    const r = row({ table_name: "checkout_operations", detailVersion: 2, requester: null, detail: {} });
    expect(describeAudit(r)).toEqual({ what: "Record changed: checkout", details: "", category: "other" });
    expect(actorLabel(r)).toBe("System (billing)");
  });
  it("an invitation whose inviter has no saved name says nothing about who invited (no email fallback)", () => {
    const r = row({ table_name: "store_invitations", actor: { name: "Ada Admin", email: null }, actor_kind: "person", requester: { name: null, email: null }, detail: { email: "m@x.invalid", role: "member", status_from: "pending", status_to: "accepted" } });
    expect(describeAudit(r).details).toBe("m@x.invalid as Member");
  });
});

describe("loadAuditPage keeps paging and marks which read answered", () => {
  const scope = [{ id: "b1", account_id: "a1", name: "Main", capability: "owner" }];
  const client = (answer: unknown): RpcClient & { rpc: jest.Mock } => ({ rpc: jest.fn(async (name: string) => ({ data: name === "tenant_stores" ? scope : answer, error: null })) });

  it("0072 read: rows carry detailVersion 2 and the cursor is the oldest row of a full page", async () => {
    const rows = Array.from({ length: 50 }, (_, i) => row({ id: 200 - i, table_name: "store_operations" }));
    const c = client({ rows, snapshot_id: 200, detail_version: 2 });
    const page = await loadAuditPage({ includeReads: false }, c);
    expect(page.rows.every((r) => r.detailVersion === 2)).toBe(true);
    expect(page.cursors).toEqual({ b1: 151 });
    expect(c.rpc.mock.calls[1]).toEqual(["admin_audit", { p_business_id: "b1", p_limit: 50, p_before: null, p_include_reads: false }]);
  });

  it("0071 read (no detail_version): rows are passed through unmarked, so wording and filing are unchanged", async () => {
    const page = await loadAuditPage({ includeReads: false }, client({ rows: [row({ id: 7, table_name: "store_operations" })], snapshot_id: 7 }));
    expect(page.rows[0].detailVersion).toBeUndefined();
    expect(page.cursors).toEqual({ b1: null });
  });
});
