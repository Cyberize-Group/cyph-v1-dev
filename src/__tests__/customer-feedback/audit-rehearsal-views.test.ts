// Customer feedback repair (EC-8, EC-9, EC-10) — the page's own wording and filing code applied to audit pages that a real
// local database returned (src/testdata/customer-feedback/audit-rehearsal.json, written by scripts/customer-feedback/rehearsal.mjs; synthetic
// data only). For every viewer, with the 0071 read (v1) and the 0072 read (v2):
//   - whenever a row is filed as a technical step, the row that is LISTED for that same action is in the same view;
//   - the three cases Friday named read as recorded below;
//   - the certified build's wording code (src/testdata/customer-feedback/auditDescribe.main-ebb8c6b.ts, a verbatim copy of main) reads the
//     0072 answer without failing, including the owner's new pharmacy-less rows.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { actorLabel, describeAudit, type RawAuditRow } from "@/components/admin-portal/auditDescribe";
import * as certified from "@/testdata/customer-feedback/auditDescribe.main-ebb8c6b";
import fixture from "@/testdata/customer-feedback/audit-rehearsal.json";

type Row = RawAuditRow & { row_id: string | null; actor_user_id?: string | null };
type Page = { rows?: Row[]; refused?: string; detail_version?: number };
type View = { checkpoint: string; viewer: string; version: "v1" | "v2"; rows: (Row & { what: string; details: string; category: string; who: string })[] };
const OWNERS = new Set(["ownerA", "ownerB"]);
const ids = (fixture as unknown as { ids: Record<string, string> }).ids;

const views: View[] = [];
const refusedViews: string[] = [];
for (const [checkpoint, viewers] of Object.entries((fixture as unknown as { checkpoints: Record<string, Record<string, { v1: Page; v2: Page }>> }).checkpoints)) {
  for (const [viewer, pair] of Object.entries(viewers)) for (const version of ["v1", "v2"] as const) {
    const page = pair[version];
    if (!page.rows) { refusedViews.push(`${checkpoint}/${viewer}/${version}:${page.refused}`); continue; }
    // exactly what src/services/auditLog.ts does with a page: stamp detail_version when the read reports one
    const rows = page.rows.map((r) => ({ ...r, ...(typeof page.detail_version === "number" ? { detailVersion: page.detail_version } : {}), ...(OWNERS.has(viewer) ? { ownerUserId: "aaaaaaaa-0000-4000-8000-000000000001" } : {}) }))
      .map((r) => ({ ...r, ...describeAudit(r), who: actorLabel(r) }));
    views.push({ checkpoint, viewer, version, rows });
  }
}
const listed = (v: View) => v.rows.filter((r) => r.category !== "views" && r.category !== "system");
const steps = (v: View) => v.rows.filter((r) => r.category === "system");
const name = (v: View) => `${v.checkpoint}/${v.viewer}/${v.version}`;

describe("the fixture is what the rehearsal wrote", () => {
  it("has every viewer in both versions, and the refusals are the expected ones", () => {
    expect(views.map(name).sort()).toEqual([
      "cp1_before_period_end/adminA2/v1", "cp1_before_period_end/adminA2/v2", "cp1_before_period_end/adminA3/v1", "cp1_before_period_end/adminA3/v2",
      "cp1_before_period_end/ownerA/v1", "cp1_before_period_end/ownerA/v2", "cp1_before_period_end/ownerB/v1", "cp1_before_period_end/ownerB/v2",
      "cp2_after_period_end/ownerA/v1", "cp2_after_period_end/ownerA/v2", "cp2_after_period_end/ownerB/v1", "cp2_after_period_end/ownerB/v2",
      "cp3_after_readd/adminB1/v1", "cp3_after_readd/adminB1/v2", "cp3_after_readd/ownerA/v1", "cp3_after_readd/ownerA/v2", "cp3_after_readd/ownerB/v1", "cp3_after_readd/ownerB/v2",
    ]);
    expect(refusedViews.sort()).toEqual(["cp2_after_period_end/adminA3/v1:42501", "cp2_after_period_end/adminA3/v2:42501"]);   // their only pharmacy was removed
  });
});

describe("EC-8 — a row is filed as a step only when its listed row is in the same view", () => {
  it.each(views.map((v) => [name(v), v] as const))("%s", (_n, v) => {
    const shown = listed(v);
    const orphans: string[] = [];
    for (const s of steps(v)) {
      const d = s.detail ?? {};
      let headline = false;
      if (s.table_name === "businesses" && s.action === "insert") {
        // filed as a step only with via_operation: its event is the operation or registration outcome for this pharmacy
        headline = shown.some((r) => r.business_id === s.business_id && ((r.table_name === "store_operations" && r.detail?.state_to === "activated") || (r.table_name === "checkout_operations" && r.detail?.status_to === "provisioned")));
      } else if (s.table_name === "businesses" && d.status_from === "removed") {
        // restored by a paid re-add: its event is that operation's outcome for this pharmacy, written in the same transaction
        headline = shown.some((r) => r.table_name === "store_operations" && r.business_id === s.business_id && r.occurred_at === s.occurred_at && r.detail?.state_to === "activated");
      } else if (s.table_name === "businesses") {
        // removal date set or cleared: its event is the completed operation written in the same transaction
        headline = shown.some((r) => r.table_name === "store_operations" && r.business_id === s.business_id && r.occurred_at === s.occurred_at && r.detail?.state_to === "completed");
      } else if (s.table_name === "store_operations") {
        const sameOperation = v.rows.filter((r) => r.table_name === "store_operations" && r.row_id === s.row_id);
        const outcome = sameOperation.find((r) => r.detail?.state_to !== r.detail?.state_from && ["completed", "activated", "expired_unpaid", "attention"].includes(String(r.detail?.state_to)));
        // the operation's own outcome row is listed, or (before 0072, removal and undo) the pharmacy row of the same transaction is
        headline = shown.some((r) => r.table_name === "store_operations" && r.row_id === s.row_id)
          || (!!outcome && shown.some((r) => r.table_name === "businesses" && r.business_id === outcome.business_id && r.occurred_at === outcome.occurred_at));
      } else if (s.table_name === "checkout_operations") {
        headline = shown.some((r) => r.table_name === "checkout_operations" && r.row_id === s.row_id && r.detail?.status_to === "provisioned");
      } else if (s.table_name === "subscriptions") {
        headline = true;   // "Subscription record updated": a mirror refresh with no customer-visible change (unchanged rule from main)
      }
      if (!headline) orphans.push(`${s.id} ${s.table_name} ${s.action} "${s.what}" ${JSON.stringify(d)}`);
      void d;
    }
    expect(orphans).toEqual([]);
  });

  it("each completed customer action appears exactly once in the owner's default view with 0072", () => {
    const owner = views.find((v) => name(v) === "cp3_after_readd/ownerA/v2")!;
    const events = listed(owner).filter((r) => ["store_operations", "businesses"].includes(r.table_name));
    const count = (what: RegExp, business?: string) => events.filter((r) => what.test(r.what) && (!business || r.business_id === business)).length;
    expect(count(/^Store removal scheduled$/, ids.A2)).toBe(2);          // scheduled twice
    expect(count(/^Store kept \(removal cancelled\)$/, ids.A2)).toBe(2); // undone twice
    expect(count(/^Store removal cancelled$/)).toBe(0);                  // the pharmacy-row duplicates are steps now
    expect(count(/^Add pharmacy: store added/, ids.A3)).toBe(2);         // added, and later added back
    expect(count(/^Pharmacy added$/, ids.A3)).toBe(0);
    expect(count(/^Add pharmacy: not added, nothing charged/)).toBe(2);  // abandoned, and expired by the scheduler
  });

  it("before 0072 the same actions are also listed once each, by the pharmacy row (which has the date)", () => {
    const owner = views.find((v) => name(v) === "cp1_before_period_end/ownerA/v1")!;
    const events = listed(owner);
    expect(events.filter((r) => r.what === "Store removal scheduled" && r.business_id === ids.A2).map((r) => r.table_name)).toEqual(["businesses", "businesses"]);
    expect(events.filter((r) => r.what === "Store removal cancelled" && r.business_id === ids.A2)).toHaveLength(2);
    expect(events.filter((r) => /^Store kept/.test(r.what))).toHaveLength(0);
  });
});

describe("EC-9 — the three named cases, as each row reads", () => {
  const find = (viewName: string, pick: (r: View["rows"][number]) => boolean) => views.find((v) => name(v) === viewName)!.rows.filter(pick).map((r) => ({ what: r.what, details: r.details.replace(/leaves on .*/, "leaves on <cutoff>"), who: r.who, filed: r.category }));

  it("(a) the real period-end removal: the scheduler's row keeps the removal date, so it reads 'Store removed' (never 'removal cancelled'); with 0072 the Owner sees it at once (R-1), listed once", () => {
    const removedRow = (r: View["rows"][number]) => r.table_name === "businesses" && r.detail?.status_to === "removed";
    // while the three pharmacies are removed (cp2): visible to their Owner with 0072, each exactly once, credited to the system
    expect(new Set(find("cp2_after_period_end/ownerA/v2", removedRow).map((r) => `${r.what} | ${r.who} | ${r.filed}`))).toEqual(new Set(["Store removed | System (billing or scheduler) | stores"]));
    expect(find("cp2_after_period_end/ownerA/v2", removedRow).map((r) => r.details).sort()).toEqual(["A Five", "A Six", "A Three"]);
    // the 0071 read covers live pharmacies only, so nothing of a removed pharmacy is in view there (the behaviour R-1 changes)
    expect(find("cp2_after_period_end/ownerA/v1", (r) => [ids.A3, ids.A5, ids.A6].includes(String(r.business_id)))).toEqual([]);
    // once A Three is live again (cp3) the row is still there, once, in both reads
    for (const v of ["cp3_after_readd/ownerA/v2", "cp3_after_readd/ownerA/v1"]) {
      expect(find(v, (r) => removedRow(r) && r.business_id === ids.A3)).toEqual([{ what: "Store removed", details: "A Three", who: "System (billing or scheduler)", filed: "stores" }]);
    }
    const raw = views.find((v) => name(v) === "cp2_after_period_end/ownerA/v2")!.rows.find((r) => removedRow(r) && r.business_id === ids.A3)!;
    expect(raw.detail?.removal_changed).toBeUndefined();   // the removal date was not cleared by that row
    expect(raw.detail?.via_operation).toBeUndefined();     // and it is not filed under any operation
    expect(raw.requester ?? null).toBeNull();              // a genuine scheduler row: no requester
  });

  it("R-1 and transfers: the seller's Owner keeps the old record's history and its hand-over row; the buyer's Owner sees only the new record; neither sees the other's", () => {
    const a = views.find((v) => name(v) === "cp3_after_readd/ownerA/v2")!, b = views.find((v) => name(v) === "cp3_after_readd/ownerB/v2")!;
    const handover = a.rows.filter((r) => r.business_id === ids.A4 && r.detail?.status_to === "transferred");
    expect(handover.map((r) => ({ what: r.what, who: r.who, filed: r.category }))).toEqual([{ what: "Store status changed", who: "System (billing or scheduler)", filed: "stores" }]);
    expect(a.rows.some((r) => r.business_id === ids.BX || r.row_id === ids.transferAdd)).toBe(false);
    expect(b.rows.some((r) => r.business_id === ids.BX)).toBe(true);
    expect(b.rows.some((r) => [ids.A1, ids.A2, ids.A3, ids.A4, ids.A5, ids.A6].includes(String(r.business_id)))).toBe(false);
    // the 0071 read never showed the seller the old record after the hand-over
    expect(views.find((v) => name(v) === "cp3_after_readd/ownerA/v1")!.rows.some((r) => r.business_id === ids.A4)).toBe(false);
  });

  it("R-2: a store admin of a first pharmacy gets no checkout rows with 0072 (five generic ones before), and 'Pharmacy added' is still their listed event", () => {
    const now = views.find((v) => name(v) === "cp3_after_readd/adminB1/v2")!, old = views.find((v) => name(v) === "cp3_after_readd/adminB1/v1")!;
    expect(old.rows.filter((r) => r.table_name === "checkout_operations").map((r) => r.what)).toEqual(Array(5).fill("Record changed: checkout"));
    expect(now.rows.filter((r) => r.table_name === "checkout_operations")).toEqual([]);
    expect(listed(now).filter((r) => r.table_name === "businesses" && r.action === "insert").map((r) => r.what)).toEqual(["Pharmacy added"]);
    expect(listed(now).some((r) => /checkout/i.test(r.what))).toBe(false);
    // the Owner of that account still sees the registration outcome and its bookkeeping
    const owner = views.find((v) => name(v) === "cp3_after_readd/ownerB/v2")!;
    expect(listed(owner).filter((r) => r.table_name === "checkout_operations").map((r) => r.what)).toEqual(["Registration completed"]);
    expect(steps(owner).filter((r) => r.table_name === "checkout_operations")).toHaveLength(4);
  });

  it("(b) a pharmacy added back after removal: with 0072 the operation outcome is the one listed row and the record's own row is a step worded 'restored' (never 'removal cancelled')", () => {
    const pick = (r: View["rows"][number]) => r.business_id === ids.A3 && (r.row_id === ids.readd || (r.table_name === "businesses" && r.detail?.status_from === "removed"));
    const rows = find("cp3_after_readd/ownerA/v2", pick);
    expect(rows.filter((r) => r.filed !== "system")).toEqual([
      { what: "Add pharmacy: store added (payment confirmed)", details: "A Three", who: "Olive Owner (requested) · carried out by System (billing or scheduler)", filed: "stores" },
    ]);
    expect(rows.filter((r) => r.what === "Pharmacy record: restored")).toEqual([{ what: "Pharmacy record: restored", details: "A Three", who: "System (billing or scheduler)", filed: "system" }]);
    // before 0072 nothing marks the record's row, so both are listed: the outcome, and the record's row worded "restored"
    expect(find("cp3_after_readd/ownerA/v1", pick).filter((r) => r.filed !== "system").map((r) => r.what)).toEqual(["Add pharmacy: store added (payment confirmed)", "Pharmacy restored"]);
    expect(views.flatMap((v) => v.rows).filter((r) => r.business_id === ids.A3 && r.what === "Store removal cancelled")).toEqual([]);
  });

  it("(c) an add the scheduler expired unpaid: requested by the owner, carried out by the system, and said to be unpaid", () => {
    const rows = find("cp3_after_readd/ownerA/v2", (r) => r.row_id === ids.expired && r.category !== "system");
    expect(rows).toEqual([{ what: "Add pharmacy: not added, nothing charged (payment was not completed in time)", details: "A Expired", who: "Olive Owner (requested) · carried out by System (billing or scheduler)", filed: "stores" }]);
    const abandoned = find("cp3_after_readd/ownerA/v2", (r) => r.row_id === ids.abandoned && r.category !== "system");
    expect(abandoned[0].what).toBe("Add pharmacy: not added, nothing charged (cancelled before payment)");
    // before 0072 these rows have no pharmacy and are not in any view at all
    expect(find("cp3_after_readd/ownerA/v1", (r) => r.row_id === ids.expired)).toEqual([]);
  });
});

describe("EC-10 — the certified build's wording code reading a database that has 0072", () => {
  it.each(views.filter((v) => v.version === "v2").map((v) => [name(v), v] as const))("%s: every row is described without failing, and nothing reads blank", (_n, v) => {
    for (const r of v.rows) {
      const { detailVersion: _v, what: _w, details: _d, category: _c, who: _o, ...asReturned } = r as typeof r & { detailVersion?: number };
      const d = certified.describeAudit(asReturned as unknown as certified.RawAuditRow);
      expect(typeof d.what === "string" && d.what.length > 0).toBe(true);
      expect(certified.actorLabel(asReturned as unknown as certified.RawAuditRow)).toMatch(/\S/);
    }
  });

  it("what the certified build shows for the rows it never saw before: the owner's pharmacy-less operations, under 'Account'", () => {
    const owner = views.find((v) => name(v) === "cp3_after_readd/ownerA/v2")!;
    const fresh = owner.rows.filter((r) => r.table_name === "store_operations" && r.business_id === null).map((r) => certified.describeAudit(r as unknown as certified.RawAuditRow).what);
    expect(fresh.length).toBeGreaterThan(0);
    expect(new Set(fresh)).toEqual(new Set(["Add pharmacy started", "Add pharmacy: processing step", "Add pharmacy: waiting for payment", "Add pharmacy: payment received, adding the store", "Add pharmacy: not added, nothing charged"]));
    // and it keeps crediting the system, because it does not know the requester field: unchanged, not wrong
    expect(new Set(owner.rows.filter((r) => r.table_name === "store_operations").map((r) => certified.actorLabel(r as unknown as certified.RawAuditRow)))).toEqual(new Set(["System (billing or scheduler)"]));
  });
});

// Evidence: when EVIDENCE_OUT is set, write the default view of every viewer as plain text (no assertion depends on it).
afterAll(() => {
  const out = process.env.EVIDENCE_OUT;
  if (!out) return;
  const lines: string[] = [];
  for (const v of views) {
    lines.push(`## ${name(v)} — default view (${listed(v).length} listed, ${steps(v).length} steps, ${v.rows.filter((r) => r.category === "views").length} views)`);
    for (const r of listed(v)) lines.push(`  ${String(r.id).padStart(4)} | ${r.what} | ${r.who} | ${r.details}`);
    lines.push("");
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, lines.join("\n"));
});
