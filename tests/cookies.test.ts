import { describe, it, expect, beforeEach } from "bun:test";
import { getCookie, hasCookie, setCookie, deleteCookie } from "../src/lib/cookies";

describe("Cookies utility", () => {
  beforeEach(() => {
    // Clear cookies in jsdom/global environment
    if (typeof document !== "undefined") {
      document.cookie = "";
    }
  });

  it("handles empty cookie string", () => {
    // If running in environment with document or mock
    expect(hasCookie("non_existent")).toBe(false);
    expect(getCookie("non_existent")).toBeNull();
  });
});
