/** @jest-environment jsdom */
// Customer feedback repair: CF-06 "Your name" on Profile (D-5), CF-08 the explicit Member denial (D-7), CF-14 the
// explanation on the sign-in button page (D-8). Fetch is a fake; no server is involved.
import "@testing-library/jest-dom";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { AppRole } from "@/utils/app-role";

const refresh = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: jest.fn(), replace: jest.fn() }), redirect: (to: string) => { throw new Error(`NEXT_REDIRECT:${to}`); } }));
jest.mock("@/utils/supabase/client", () => ({ createClient: () => ({ auth: { updateUser: jest.fn() } }) }));
jest.mock("@/components/ui/use-toast", () => ({ useToast: () => ({ toast: jest.fn() }) }));
const mockScope = { stores: [] as { id: string; account_id: string; name: string; capability: string }[] };
jest.mock("@/utils/supabase/actions", () => ({ protectPage: async () => ({ user: { id: "u1", email: "m@x.invalid", user_metadata: {} }, role: "member" }) }));
jest.mock("@/utils/supabase/server", () => ({ createClient: async () => ({}) }));
jest.mock("@/services/tenantScope", () => ({ isDemoMode: () => false, listTenantStores: async () => mockScope.stores, canAdminister: (s: { capability: string }[]) => s.some((x) => x.capability === "owner" || x.capability === "admin") }));
jest.mock("@/components/layout/AuthedShell", () => ({ __esModule: true, default: ({ children }: { children: React.ReactNode }) => <div data-testid="shell">{children}</div> }));

import ProfileForm from "@/app/profile/ProfileForm";
import AdminLayout from "@/app/(admin)/layout";
import { ConfirmSignIn } from "@/components/auth/AuthPages";

const user = (meta: Record<string, unknown>) => ({ id: "u1", email: "mical+helper@x.invalid", user_metadata: meta }) as unknown as SupabaseUser;

describe("Profile — Your name (D-5)", () => {
  beforeEach(() => { refresh.mockClear(); });

  it("with no saved name: an honest label, an empty field, and nothing derived from the email", () => {
    render(<ProfileForm user={user({})} role={AppRole.MEMBER} accountRole="Member" />);
    expect(screen.getByText("Your account")).toBeInTheDocument();
    expect(screen.getByLabelText("Your name")).toHaveValue("");
    expect(screen.queryByText("mical+helper")).toBeNull();
    expect(screen.getByRole("button", { name: "Save name" })).toBeDisabled();   // nothing to save yet
  });

  it("saving sends only the name to the person's own route, shows it, and refreshes the header", async () => {
    const calls: { url: string; body: unknown }[] = [];
    global.fetch = jest.fn(async (url: string, init?: RequestInit) => { calls.push({ url: String(url), body: JSON.parse(String(init?.body)) }); return { ok: true, json: async () => ({ data: { name: "Mical Helper" } }) }; }) as unknown as typeof fetch;
    render(<ProfileForm user={user({})} role={AppRole.MEMBER} accountRole="Member" />);
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "  Mical   Helper " } });
    await act(async () => { fireEvent.submit(screen.getByTestId("name-form")); });
    expect(calls).toEqual([{ url: "/api/profile/name", body: { name: "Mical Helper" } }]);
    await waitFor(() => expect(screen.getByText("Mical Helper")).toBeInTheDocument());
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("a name with markup is shown as text, never as markup", async () => {
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ data: { name: "<img src=x onerror=alert(1)>" } }) })) as unknown as typeof fetch;
    const { container } = render(<ProfileForm user={user({})} role={AppRole.MEMBER} />);
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "<img src=x onerror=alert(1)>" } });
    await act(async () => { fireEvent.submit(screen.getByTestId("name-form")); });
    await waitFor(() => expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeInTheDocument());
    expect(container.querySelector("img")).toBeNull();
  });

  it("a refusal is shown beside the field and tied to it; typing clears it", async () => {
    global.fetch = jest.fn(async () => ({ ok: false, json: async () => ({ error: { message: "Your name could not be saved right now. Try again." } }) })) as unknown as typeof fetch;
    render(<ProfileForm user={user({ full_name: "Old Name" })} role={AppRole.MEMBER} />);
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "New Name" } });
    await act(async () => { fireEvent.submit(screen.getByTestId("name-form")); });
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("could not be saved right now"));
    expect(screen.getByLabelText("Your name")).toHaveAttribute("aria-describedby", "your-name-help your-name-err");
    expect(screen.getByText("Old Name")).toBeInTheDocument();   // the shown name is still the saved one
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "New Name 2" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  // RB-5b: two places hold the name. The profile row counts; the header copy can fall behind and is brought back by Save.
  it("when the header copy could not be written, the person is told, sees the saved name, and Save stays available to retry", async () => {
    const bodies: unknown[] = []; let headerUpdated = false;
    global.fetch = jest.fn(async (_u: string, init?: RequestInit) => { bodies.push(JSON.parse(String(init?.body))); return { ok: true, json: async () => ({ data: { name: "Mical Helper", headerUpdated } }) }; }) as unknown as typeof fetch;
    render(<ProfileForm user={user({})} role={AppRole.MEMBER} />);
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Mical Helper" } });
    await act(async () => { fireEvent.submit(screen.getByTestId("name-form")); });
    await waitFor(() => expect(screen.getByTestId("name-header-behind")).toHaveTextContent("The header at the top of the page still shows the earlier one"));
    expect(screen.getByText("Mical Helper")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save name" })).toBeEnabled();
    headerUpdated = true;
    await act(async () => { fireEvent.submit(screen.getByTestId("name-form")); });
    await waitFor(() => expect(screen.queryByTestId("name-header-behind")).toBeNull());
    expect(bodies).toEqual([{ name: "Mical Helper" }, { name: "Mical Helper" }]);   // the retry sends the same name again
  });

  it("on a later visit: the profile row's name is the one shown, and a header copy that is behind is offered for repair", () => {
    render(<ProfileForm user={user({ full_name: "Old Header Name" })} role={AppRole.MEMBER} profileName="Mical Helper" />);
    expect(screen.getByLabelText("Your name")).toHaveValue("Mical Helper");
    expect(screen.getByText("Mical Helper")).toBeInTheDocument();
    expect(screen.getByTestId("name-header-behind")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save name" })).toBeEnabled();
  });

  it("when both agree nothing extra is shown", () => {
    render(<ProfileForm user={user({ full_name: "Mical Helper" })} role={AppRole.MEMBER} profileName="Mical Helper" />);
    expect(screen.queryByTestId("name-header-behind")).toBeNull();
    expect(screen.getByRole("button", { name: "Save name" })).toBeDisabled();
  });

  it("email stays read-only and is not offered for change here", () => {
    render(<ProfileForm user={user({ full_name: "Olive Owner" })} role={AppRole.MEMBER} />);
    expect(screen.getByDisplayValue("mical+helper@x.invalid")).toBeDisabled();
    expect(screen.getByText(/Email changes aren't self-service yet/)).toBeInTheDocument();
  });
});

describe("Member on an admin or billing page (D-7)", () => {
  const page = <div data-testid="admin-page">Owner billing: $148</div>;
  it("a Member gets an explicit denial with a way back, and the page itself is not rendered", async () => {
    mockScope.stores = [{ id: "b1", account_id: "a1", name: "Main Street Pharmacy", capability: "member" }];
    render(await AdminLayout({ children: page }));
    const denied = screen.getByTestId("member-denied");
    expect(denied).toHaveAttribute("role", "alert");
    expect(denied).toHaveTextContent("You don't have access to this page");
    expect(screen.getByRole("link", { name: "Back to OwedBook" })).toHaveAttribute("href", "/owedbook");
    expect(screen.queryByTestId("admin-page")).toBeNull();
    // nothing about any pharmacy, account, person or bill
    expect(denied.textContent).not.toMatch(/Main Street|\$|invoice|@/);
  });
  it("a person with no pharmacy at all gets the same denial (not a redirect loop)", async () => {
    mockScope.stores = [];
    render(await AdminLayout({ children: page }));
    expect(screen.getByTestId("member-denied")).toBeInTheDocument();
    expect(screen.queryByTestId("admin-page")).toBeNull();
  });
  it.each(["owner", "admin"])("a %s still gets the page", async (capability) => {
    mockScope.stores = [{ id: "b1", account_id: "a1", name: "Main Street Pharmacy", capability }];
    render(await AdminLayout({ children: page }));
    expect(screen.getByTestId("admin-page")).toBeInTheDocument();
    expect(screen.queryByTestId("member-denied")).toBeNull();
  });
});

describe("Finish signing in (D-8): the step stays, says why, and the button keeps its name", () => {
  it("explains the button and still redeems nothing without it", () => {
    const { container } = render(<ConfirmSignIn csrf={"c".repeat(43)} />);
    expect(screen.getByRole("heading", { name: "Finish signing in" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(container.textContent).toMatch(/email security scanners often open links automatically/);
    const form = container.querySelector("form")!;
    expect(form.getAttribute("method")).toBe("post"); expect(form.getAttribute("action")).toBe("/api/auth/confirm");
    expect(container.querySelector("meta[http-equiv=refresh]")).toBeNull();
    expect(container.innerHTML).not.toMatch(/setTimeout|requestSubmit|autosubmit/i);
  });
});
