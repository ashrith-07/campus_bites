/**
 * Unit Tests – session expiry (AuthContext) and post-login redirects (lib/navigation)
 */
import { render, screen, act } from "@testing-library/react";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { safeNext, loginUrl } from "@/lib/navigation";

const b64url = (obj) =>
  btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const makeToken = (expSecondsFromNow) =>
  `${b64url({ alg: "HS256" })}.${b64url({ id: 1, exp: Math.floor(Date.now() / 1000) + expSecondsFromNow })}.sig`;

const USER = { id: 1, name: "Asha", email: "asha@test.com", role: "CUSTOMER" };

function Probe() {
  const { user, sessionExpired, loading } = useAuth();
  if (loading) return <p>loading</p>;
  return (
    <p>
      {user ? `signed-in:${user.name}` : "signed-out"} | {sessionExpired ? "expired" : "active"}
    </p>
  );
}

const renderWithSession = (token) => {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(USER));
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
};

describe("AuthContext – session expiry", () => {
  beforeEach(() => {
    localStorage.clear();
    jest.useFakeTimers();
  });
  afterEach(() => jest.useRealTimers());

  test("restores a valid session from storage", () => {
    renderWithSession(makeToken(3600));
    expect(screen.getByText(/signed-in:Asha \| active/)).toBeInTheDocument();
  });

  test("drops an already-expired session on load", () => {
    renderWithSession(makeToken(-10));
    expect(screen.getByText(/signed-out/)).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();
  });

  test("signs out and flags the session as expired when the token runs out", () => {
    renderWithSession(makeToken(60));
    expect(screen.getByText(/signed-in:Asha/)).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(61_000);
    });

    expect(screen.getByText(/signed-out \| expired/)).toBeInTheDocument();
    expect(localStorage.getItem("token")).toBeNull();
  });

  test("signs out when the API reports a rejected token (auth:expired)", () => {
    renderWithSession(makeToken(3600));
    act(() => {
      window.dispatchEvent(new CustomEvent("auth:expired"));
    });
    expect(screen.getByText(/signed-out \| expired/)).toBeInTheDocument();
  });

  test("follows a sign-out made in another tab", () => {
    renderWithSession(makeToken(3600));
    act(() => {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.dispatchEvent(new StorageEvent("storage", { key: "token", newValue: null }));
    });
    expect(screen.getByText(/signed-out \| active/)).toBeInTheDocument();
  });
});

describe("lib/navigation – safe post-login redirects", () => {
  test.each([
    ["/checkout", "/checkout"],
    ["/order-tracking?orderId=5", "/order-tracking?orderId=5"],
    ["https://evil.example", null],
    ["//evil.example", null],
    ["/\\evil.example", null],
    ["/auth/login", null],
    [undefined, null],
  ])("safeNext(%p) -> %p", (input, expected) => {
    expect(safeNext(input)).toBe(expected);
  });

  test("loginUrl encodes the return path and skips it for home", () => {
    expect(loginUrl("/checkout")).toBe("/auth/login?next=%2Fcheckout");
    expect(loginUrl("/")).toBe("/auth/login");
    expect(loginUrl("https://evil.example")).toBe("/auth/login");
  });
});
