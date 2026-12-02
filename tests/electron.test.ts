import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import { ELECTRON_ENV_VAR, isElectron } from "../src/lib/electron";

describe("isElectron", () => {
  const originalEnvValue = process.env[ELECTRON_ENV_VAR];
  const originalElectronConfig = (globalThis as any).electronConfig;

  beforeEach(() => {
    delete process.env[ELECTRON_ENV_VAR];
    delete (globalThis as any).electronConfig;
  });

  afterEach(() => {
    if (originalEnvValue === undefined) {
      delete process.env[ELECTRON_ENV_VAR];
    } else {
      process.env[ELECTRON_ENV_VAR] = originalEnvValue;
    }

    if (originalElectronConfig === undefined) {
      delete (globalThis as any).electronConfig;
    } else {
      (globalThis as any).electronConfig = originalElectronConfig;
    }
  });

  it("returns false when neither IS_ELECTRON nor electronConfig is set", () => {
    expect(isElectron()).toBe(false);
  });

  it("returns true when IS_ELECTRON environment variable is set to true", () => {
    process.env[ELECTRON_ENV_VAR] = "true";
    expect(isElectron()).toBe(true);
  });

  it("returns false when IS_ELECTRON environment variable is not true", () => {
    process.env[ELECTRON_ENV_VAR] = "false";
    expect(isElectron()).toBe(false);
  });

  it("returns true when preload electronConfig.isElectron is true", () => {
    (globalThis as any).electronConfig = {
      isElectron: true,
      port: 3001,
      backendUrl: "http://localhost:3001",
    };
    expect(isElectron()).toBe(true);
  });
});
