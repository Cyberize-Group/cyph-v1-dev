/** @jest-environment jsdom */
// Customer feedback repair (2 Dec 2026): CF-03 dates, CF-06 people rows, CF-08 no pharmacy, CF-09 scheduled removal in
// Billing, Real mode, no network (fakes only).
import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { formatChargeDate, formatInstantCutoff, formatInstantDate } from "@/components/admin-portal/format";
import BillingRow from "@/components/admin-portal/BillingRow";
import MemberRow from "@/components/admin-portal/MemberRow";
import { createAdminServices } from "@/services/adminDemo";
import type { StoreMember } from "@/types/adminDemo";

const previous = process.env.NEXT_PUBLIC_APBM_DATA_MODE;
beforeEach(() => { process.env.NEXT_PUBLIC_APBM_DATA_MODE = "real"; });
afterAll(() => { process.env.NEXT_PUBLIC_APBM_DATA_MODE = previous; });

describe("CF-03 — one instant, the viewer's timezone, in every place", () => {
  const CUTOFF = "2027-01-02T02:53:00+00:00";   // Coach's Riverside removal: 1 Jan 2027, 8:53 PM in Chicago
  it("the same instant is the same day for one viewer on every formatter (Billing date, removal cutoff)", () => {
    expect(formatInstantDate(CUTOFF, "America/Chicago")).toBe("Jan 1, 2027");
    expect(formatChargeDate(CUTOFF, "America/Chicago")).toBe("Jan 1, 2027");
    expect(formatInstantCutoff(CUTOFF, "America/Chicago")).toBe("Jan 1, 2027, 8:53 PM CST");
  });
  it("a second timezone sees its own day and the cutoff names that zone", () => {
    expect(formatInstantDate(CUTOFF, "Asia/Dhaka")).toBe("Jan 2, 2027");
    expect(formatInstantCutoff(CUTOFF, "Asia/Dhaka")).toMatch(/^Jan 2, 2027, 8:53 AM GMT\+6$/);
    expect(formatInstantCutoff(CUTOFF, "UTC")).toBe("Jan 2, 2027, 2:53 AM UTC");
  });
  it("midnight boundary: one second apart is two different local days", () => {
    expect(formatInstantDate("2027-01-01T05:59:59Z", "America/Chicago")).toBe("Dec 31, 2026");
    expect(formatInstantDate("2027-01-01T06:00:00Z", "America/Chicago")).toBe("Jan 1, 2027");
  });
  it("daylight saving: the zone label follows the instant (CST before 14 Mar 2027, CDT after)", () => {
    expect(formatInstantCutoff("2027-03-14T07:30:00Z", "America/Chicago")).toBe("Mar 14, 2027, 1:30 AM CST");
    expect(formatInstantCutoff("2027-03-14T08:30:00Z", "America/Chicago")).toBe("Mar 14, 2027, 3:30 AM CDT");
  });
  it("an unreadable value is shown as nothing, never as a wrong date", () => {
    expect(formatInstantDate("not a date")).toBe(""); expect(formatInstantCutoff("")).toBe("");
  });
});

describe("CF-09 — a scheduled removal is visible in OwedBook Billing", () => {
  const STORE = "11111111-1111-4111-8111-111111111111", LEAVING = "33333333-3333-4333-8333-333333333333", ACCOUNT = "22222222-2222-4222-8222-222222222222";
  const CUTOFF = "2027-01-02T02:53:00+00:00";
  const sub = { origin: "stripe", status: "active", quantity: 1, current_period_end: CUTOFF, cancel_at: null, cancel_at_period_end: false, paid_through: CUTOFF };
  const client = (removal: string | null) => {
    const answers: Record<string, unknown> = {
      tenant_stores: [{ id: STORE, account_id: ACCOUNT, name: "Main", capability: "owner" }, { id: LEAVING, account_id: ACCOUNT, name: "Riverside", capability: "owner" }],
      // the field set public.admin_stores returns (0063), including removal_effective_at
      admin_stores: [{ id: STORE, account_id: ACCOUNT, name: "Main", ncpdp: null, npi: "1788401127", status: "active", removal_effective_at: null, subscription_status: "active", member_count: 3 },
        { id: LEAVING, account_id: ACCOUNT, name: "Riverside", ncpdp: null, npi: "1788401135", status: "active", removal_effective_at: removal, subscription_status: "active", member_count: 1 }],
      owner_billing_overview: { account_id: ACCOUNT, subscription: sub },
    };
    return { rpc: jest.fn(async (name: string) => ({ data: answers[name], error: null })) };
  };

  it("the line carries the stored cutoff unchanged, only for the pharmacy that is leaving, using reads the screen already made", async () => {
    const c = client(CUTOFF);
    const lines = await createAdminServices(c).billingService.listBilling();
    expect(lines.map((l) => [l.storeName, l.removalEffectiveAt])).toEqual([["Main", undefined], ["Riverside", CUTOFF]]);
    expect(c.rpc.mock.calls.map(([n]) => n)).toEqual(["tenant_stores", "admin_stores", "owner_billing_overview"]);   // no new read
  });

  it("the row says it is scheduled to leave, keeps Active, and shows the exact cutoff with its timezone", async () => {
    const lines = await createAdminServices(client(CUTOFF)).billingService.listBilling();
    render(<BillingRow line={lines[1]} />);
    const note = screen.getByTestId(`billing-removal-${LEAVING}`);
    expect(note).toHaveTextContent(`Scheduled to leave your subscription on ${formatInstantCutoff(CUTOFF)}.`);
    expect(note).toHaveTextContent("It keeps full access until then");
    expect(screen.getByText("Active")).toBeInTheDocument();   // access has not ended: the status is not changed to anything else
  });

  it("after an undo (the read returns no cutoff) nothing about removal is shown", async () => {
    const lines = await createAdminServices(client(null)).billingService.listBilling();
    expect(lines[1].removalEffectiveAt).toBeUndefined();
    render(<BillingRow line={lines[1]} />);
    expect(screen.queryByTestId(`billing-removal-${LEAVING}`)).toBeNull();
    expect(screen.queryByText(/Scheduled to leave/)).toBeNull();
  });
});

describe("CF-06 — a person is never shown as their own email twice", () => {
  const base: StoreMember = { memberId: "m1", storeId: "s1", name: "", email: "mical+helper@x.invalid", initials: "M", role: "member", accountStatus: "unavailable" };
  it("no saved name: the email once, and no name invented from it", () => {
    const { container } = render(<MemberRow member={base} onChanged={() => {}} />);
    expect(screen.getAllByText("mical+helper@x.invalid")).toHaveLength(1);
    expect(screen.queryByTestId("member-secondary-m1")).toBeNull();
    expect(container.textContent).not.toMatch(/mical\+helper(?!@)/);
    expect(screen.getByText("Member")).toBeInTheDocument();
  });
  it("a saved name: the name, then the email beneath it; Owner stays Owner", () => {
    render(<MemberRow member={{ ...base, name: "Olive Owner", email: "olive@x.invalid", role: "admin", isOwner: true }} onChanged={() => {}} />);
    expect(screen.getByText("Olive Owner")).toBeInTheDocument();
    expect(screen.getByTestId("member-secondary-m1")).toHaveTextContent("olive@x.invalid");
    expect(screen.getByText("Owner")).toBeInTheDocument();
  });
});
