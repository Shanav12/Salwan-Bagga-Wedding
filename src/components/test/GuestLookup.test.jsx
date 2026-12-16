import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import WeddingLogistics from "../WeddingLogistics";
import { makeSnap, makeDoc, fillStep1, clickYes } from "./rsvpTestHelpers";

vi.mock("react-confetti", () => ({ default: () => null }));
vi.mock("react-use", () => ({
  useWindowSize: () => ({ width: 1024, height: 768 }),
}));
vi.mock("../../assets/saveTheDateBack.png", () => ({
  default: "saveTheDateBack.png",
}));
vi.mock("react-phone-number-input", () => ({
  default: ({ placeholder, onChange, value }) => (
    <input
      placeholder={placeholder}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
  parsePhoneNumber: () => null,
}));

const mockLookupGuest = vi.fn();
const mockLookupExistingRsvps = vi.fn();
vi.mock("../../api/rsvp", () => ({
  lookupGuest: (...args) => mockLookupGuest(...args),
  lookupExistingRsvps: (...args) => mockLookupExistingRsvps(...args),
  saveRsvps: vi.fn(),
  notifyGoogleSheets: vi.fn(),
  updateGuestPartyMembers: vi.fn(),
  upsertGuestForMember: vi.fn().mockResolvedValue(null),
}));

describe("Guest lookup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLookupExistingRsvps.mockResolvedValue({});
    render(<WeddingLogistics />);
  });

  describe("guest not on the list", () => {
    beforeEach(() => mockLookupGuest.mockResolvedValue(null));

    it("lets them RSVP instead of showing an error", async () => {
      await fillStep1("Ghost", "Person");
      await clickYes();

      expect(screen.queryByText(/can't be found/i)).toBeNull();
      expect(await screen.findByText("Ghost Person")).toBeInTheDocument();
    });

    it("allows adding exactly one guest", async () => {
      await fillStep1("Ghost", "Person");
      await clickYes();

      fireEvent.click(
        await screen.findByRole("button", { name: /add guest/i }),
      );

      expect(
        screen.getByPlaceholderText("Guest 2 Full Name"),
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /add guest/i })).toBeNull();
      expect(
        screen.getByText(/only 2 guests can be added/i),
      ).toBeInTheDocument();
    });
  });

  it("does not offer Add guest to guests on the list", async () => {
    mockLookupGuest.mockResolvedValue(makeSnap([makeDoc({ guestCount: 2 })]));

    await fillStep1("Sam", "Singh");
    await clickYes();

    await screen.findByText(/party rsvp/i);
    expect(screen.queryByRole("button", { name: /add guest/i })).toBeNull();
  });

  it("passes the entered names to lookupGuest", async () => {
    mockLookupGuest.mockResolvedValue(makeSnap([makeDoc({ guestCount: 1 })]));

    await fillStep1("Jane", "Smith");

    await waitFor(() => expect(mockLookupGuest).toHaveBeenCalledTimes(1));
    expect(mockLookupGuest).toHaveBeenCalledWith("Jane", "Smith");
  });

  it("uses the first doc when multiple docs share a name", async () => {
    mockLookupGuest.mockResolvedValue(
      makeSnap([makeDoc({ guestCount: 2 }), makeDoc({ guestCount: 3 })]),
    );

    await fillStep1("Sam", "Singh");
    await clickYes();

    expect(await screen.findByText(/party rsvp/i)).toBeInTheDocument();
  });
});
