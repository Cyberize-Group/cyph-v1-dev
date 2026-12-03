/** @jest-environment jsdom */
// Customer feedback repair (CF-08, CF-12): a signed-in person with no permitted pharmacy is told so plainly. The notice
// names no pharmacy, account or person and gives no reason (none is known to this screen).
import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";

const ctx = { filters: { pbms: [] }, clearFilters: jest.fn(), service: {}, scopeReady: false, scopeLoading: false, refreshTick: 0, refresh: jest.fn(), optionsError: null,
  stores: [] as { id: string; name: string }[], storeId: undefined as string | undefined, selectStore: jest.fn(), scopeError: null as string | null };
jest.mock("@/services/tenantScope", () => ({ isDemoMode: () => false }));
jest.mock("@/components/owedbook/OwedBookContext", () => ({ useOwedBook: () => ctx, countActiveFilters: () => 0 }));
jest.mock("@/components/owedbook/AccessBanner", () => ({ AccessBanner: () => null }));

import OwedBookScreen from "@/components/owedbook/OwedBookScreen";

describe("no permitted pharmacy (CF-08)", () => {
  beforeEach(() => Object.assign(ctx, { stores: [], storeId: undefined, scopeReady: false, scopeLoading: false, scopeError: null }));

  it("explains the state, offers the two safe next steps, and exposes nothing about a former pharmacy or why access ended", () => {
    render(<OwedBookScreen />);
    const notice = screen.getByTestId("no-stores-notice");
    expect(notice).toHaveAttribute("role", "status");
    expect(notice).toHaveTextContent("You don't have access to any pharmacy right now");
    expect(notice).toHaveTextContent(/it can also be removed by them/);
    expect(screen.getByRole("link", { name: "your invitations" })).toHaveAttribute("href", "/invitations");
    expect(screen.getByRole("link", { name: "support@pharmacybooks.com" })).toHaveAttribute("href", "mailto:support@pharmacybooks.com");
    expect(notice.textContent).not.toMatch(/was removed|removed you|removed by [A-Z]|Pharmacy\b.*\bPharmacy/);
    // the older bare lines are not repeated beside the explanation
    expect(screen.queryByText("Select a permitted store to view KPIs.")).toBeNull();
    expect(screen.queryByText(/No store data is available/)).toBeNull();
  });

  it("the selector keeps its accessible name in the empty state (CF-12)", () => {
    render(<OwedBookScreen />);
    const select = screen.getByRole("combobox", { name: "Store" });
    expect(select).toBeDisabled();
    expect(select).toHaveDisplayValue("No permitted stores");
  });

  it("not shown while stores are loading, when the read failed, or when a pharmacy is available", () => {
    Object.assign(ctx, { scopeLoading: true });
    const a = render(<OwedBookScreen />); expect(screen.queryByTestId("no-stores-notice")).toBeNull(); a.unmount();
    Object.assign(ctx, { scopeLoading: false, scopeError: "Store access unavailable. Retry to reload your permitted stores." });
    const b = render(<OwedBookScreen />); expect(screen.queryByTestId("no-stores-notice")).toBeNull(); expect(screen.getByRole("alert")).toHaveTextContent("Store access unavailable"); b.unmount();
    Object.assign(ctx, { scopeError: null, stores: [{ id: "a", name: "Main Street Pharmacy" }], storeId: "a" });
    render(<OwedBookScreen />);
    expect(screen.queryByTestId("no-stores-notice")).toBeNull();
    expect(screen.getByRole("combobox", { name: "Store" })).toHaveDisplayValue("Main Street Pharmacy");
  });
});
