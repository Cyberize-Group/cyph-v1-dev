/** @jest-environment jsdom */
// Customer feedback repair (CF-10, CF-12; 2 Dec 2026): the staff panel in real mode. An invitation's status is history and
// is never rewritten; whether the person has access now comes only from the current people list. No network (fakes only).
import "@testing-library/jest-dom";
import { render, screen, waitFor, within } from "@testing-library/react";
import LiveStaffPanel from "@/components/admin-portal/LiveStaffPanel";

let members: () => Promise<unknown> = async () => [];
jest.mock("@/services/adminDemo", () => ({ storeMemberService: { listMembers: () => members() } }));

describe("CF-10 — invitation history and current access are two different statements", () => {
  const STORE = "6a6a650d-844e-4734-9674-e91a831d73f8";
  const invites = [
    { id: "i1", email: "still@x.invalid", role: "member", status: "accepted", expires_at: "2026-12-09T00:00:00Z", attempts_remaining: 4, former_admin_disposition: null },
    { id: "i2", email: "Removed@x.invalid", role: "member", status: "accepted", expires_at: "2026-12-09T00:00:00Z", attempts_remaining: 4, former_admin_disposition: null },
    { id: "i3", email: "new@x.invalid", role: "member", status: "pending", expires_at: "2026-12-09T00:00:00Z", attempts_remaining: 4, former_admin_disposition: null },
    { id: "i4", email: "gone@x.invalid", role: "member", status: "revoked", expires_at: "2026-12-09T00:00:00Z", attempts_remaining: 4, former_admin_disposition: null },
  ];
  const mount = async (listMembers: () => Promise<unknown>) => {
    members = listMembers;
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ data: invites }) })) as unknown as typeof fetch;
    render(<LiveStaffPanel storeId={STORE} storeName="Main" canAppointAdmin />);
    await waitFor(() => expect(screen.getByTestId("invite-i1")).toBeInTheDocument());
  };

  it("accepted and still on the people list; accepted and since removed; pending and revoked unchanged", async () => {
    await mount(async () => [{ memberId: "u1", storeId: STORE, name: "", email: "still@x.invalid", role: "member" }, { memberId: "u0", storeId: STORE, name: "Olive Owner", email: "olive@x.invalid", role: "admin", isOwner: true }]);
    await waitFor(() => expect(screen.getByTestId("invite-i1")).toHaveTextContent("accepted · has access now"));
    expect(screen.getByTestId("invite-i2")).toHaveTextContent("Removed@x.invalid · Member · accepted earlier · does not have access now");
    expect(screen.getByTestId("invite-i3")).toHaveTextContent("pending · 4 sends left");
    expect(screen.getByTestId("invite-i4")).toHaveTextContent(/revoked$/);
    // history is not rewritten: the removed person's invitation still says it was accepted
    expect(screen.getByTestId("invite-i2")).toHaveTextContent(/accepted/);
  });

  it("when the people list could not be read, nothing is claimed about current access", async () => {
    await mount(async () => { throw new Error("offline"); });
    expect(screen.getByTestId("invite-i1")).toHaveTextContent(/Member · accepted$/);
    expect(screen.getByTestId("invite-i2")).toHaveTextContent(/Member · accepted$/);
  });

  it("CF-12: the role and admin-outcome choices are named groups of named radios, with their checked state", async () => {
    await mount(async () => [{ memberId: "u9", storeId: STORE, name: "Ada Admin", email: "ada@x.invalid", role: "admin" }]);
    const role = screen.getByRole("group", { name: "Role" });
    const member = within(role).getByRole("radio", { name: "Member" }), admin = within(role).getByRole("radio", { name: "Store admin" });
    expect(member).toBeChecked(); expect(admin).not.toBeChecked();
    admin.click();
    await waitFor(() => expect(admin).toBeChecked());
    const outcome = screen.getByRole("group", { name: /Ada Admin is the current store admin/ });
    expect(within(outcome).getByRole("radio", { name: "Stay as a member" })).toBeChecked();
    expect(within(outcome).getByRole("radio", { name: "Lose access to Main" })).not.toBeChecked();
    expect(screen.getByRole("textbox", { name: "Email address" })).toBeRequired();
  });
});
