/** @jest-environment jsdom */
// Customer feedback repair (EC-13) — no billing or removal instant is in the HTML the SERVER sends. These screens are
// rendered on the server first, but they load their data in the browser afterwards, so the first paint is a loading state
// with no date in it; the date is formatted only in the browser, in the viewer's own timezone.
import { renderToString } from "react-dom/server";

jest.mock("@/services/tenantScope", () => ({ isDemoMode: () => false, listTenantStores: async () => [], readRpc: async () => ({ rows: [] }) }));
jest.mock("@/services/adminDemo", () => ({ billingService: { listBilling: () => new Promise(() => {}) }, BillingOwnerOnlyError: class extends Error {}, storeMemberService: { listMembers: () => new Promise(() => {}) } }));
jest.mock("@/services/auditLog", () => ({ loadAuditPage: () => new Promise(() => {}) }));
jest.mock("@/lib/appIdentity", () => ({ peerOrigin: () => "http://localhost:3001" }));

import BillingScreen from "@/components/admin-portal/BillingScreen";
import LiveAuditLog from "@/components/admin-portal/LiveAuditLog";
import LiveStaffPanel from "@/components/admin-portal/LiveStaffPanel";
import InvitationsScreen from "@/components/invitations/InvitationsScreen";

const INSTANT = /\b(20\d\d)\b|\b\d{1,2}:\d{2}\b|GMT|UTC|\b[A-Z]{2,4}T\b/;   // a year, a clock time or a zone label
describe("server HTML carries no instant", () => {
  it.each([
    ["OwedBook Billing", () => <BillingScreen />, /billing-skeleton/],
    ["Audit log", () => <LiveAuditLog />, /audit-skeleton/],
    ["People and invitations", () => <LiveStaffPanel storeId="6a6a650d-844e-4734-9674-e91a831d73f8" canAppointAdmin />, /No invitations\./],
    ["Your invitations", () => <InvitationsScreen />, /./],
  ])("%s", (_n, ui, marker) => {
    const html = renderToString(ui());
    expect(html).toMatch(marker);
    expect(html.replace(/<[^>]+>/g, " ")).not.toMatch(INSTANT);
  });

  it("the audit log does not even name the viewer's timezone until the browser is in charge", () => {
    expect(renderToString(<LiveAuditLog />)).not.toMatch(/Times are shown in your timezone/);
  });
});
