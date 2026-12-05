import { beforeEach, describe, expect, it, vi } from "vitest";
import { APIClientError } from "@/lib/api/errors";
import type { Habitat } from "@/lib/api/habitatClient";

vi.mock("@/lib/auth/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/session")>();
  return { ...actual, getSession: vi.fn() };
});

vi.mock("@/lib/api/habitatClient", () => ({
  habitatClient: { setActiveProfile: vi.fn() },
}));

const { getSession } = await import("@/lib/auth/session");
const { habitatClient } = await import("@/lib/api/habitatClient");
const { PATCH } = await import("./route");

function call(habitatId: string, body: unknown) {
  const request = new Request(`http://localhost/api/habitat/${habitatId}/active-profile`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const ctx = { params: Promise.resolve({ habitatId }) };
  return PATCH(request, ctx as Parameters<typeof PATCH>[1]);
}

const habitat: Habitat = {
  id: 1,
  title: "Tent A",
  description: null,
  userId: 7,
  activeProfileId: 3,
  activeProfile: { id: 3, name: "Veg", description: null, ranges: [] },
  effectiveRanges: [],
  createdAt: "2026-11-28T14:30:00.000Z",
  updatedAt: "2026-11-28T14:30:00.000Z",
};

describe("PATCH /api/habitat/:habitatId/active-profile", () => {
  beforeEach(() => {
    vi.mocked(getSession).mockReset().mockResolvedValue({ token: "tok" });
    vi.mocked(habitatClient.setActiveProfile).mockReset();
  });

  it("forwards the profile with the session token and the param habitat", async () => {
    vi.mocked(habitatClient.setActiveProfile).mockResolvedValue(habitat);

    const response = await call("1", { profileId: 3 });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(habitat);
    expect(habitatClient.setActiveProfile).toHaveBeenCalledWith("tok", 1, 3);
  });

  it("forwards null to clear the profile", async () => {
    vi.mocked(habitatClient.setActiveProfile).mockResolvedValue({ ...habitat, activeProfileId: null });
    await call("1", { profileId: null });
    expect(habitatClient.setActiveProfile).toHaveBeenCalledWith("tok", 1, null);
  });

  it("returns 401 without a session", async () => {
    vi.mocked(getSession).mockResolvedValue(null);
    const response = await call("1", { profileId: 3 });
    expect(response.status).toBe(401);
    expect(habitatClient.setActiveProfile).not.toHaveBeenCalled();
  });

  it("rejects a non-numeric habitat ID", async () => {
    const response = await call("12abc", { profileId: 3 });
    expect(response.status).toBe(400);
    expect(habitatClient.setActiveProfile).not.toHaveBeenCalled();
  });

  it.each([
    ["a string profileId", { profileId: "3" }],
    ["a missing profileId", {}],
    ["an extra habitatId", { profileId: 3, habitatId: 2 }],
  ])("rejects %s with Validation failed", async (_, body) => {
    const response = await call("1", body);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ message: "Validation failed" });
    expect(habitatClient.setActiveProfile).not.toHaveBeenCalled();
  });

  it("passes a backend 404 (profile or habitat not owned) through", async () => {
    vi.mocked(habitatClient.setActiveProfile).mockRejectedValue(
      new APIClientError(404, "Not Found", { message: "Environment profile not found" }),
    );
    const response = await call("1", { profileId: 99 });
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      details: { message: "Environment profile not found" },
    });
  });
});
