import { afterEach, describe, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  bumpPackageJsonFile,
  bumpSemver,
  formatCommitMessage,
  isValidSemver,
  parseCliArgs,
  parseSemver,
} from "../src/cli/bumpVersion/core";

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "bump-version-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("bumpVersionCore semver utilities", () => {
  it("validates and parses semver strings", () => {
    expect(isValidSemver("0.1.0")).toBe(true);
    expect(isValidSemver("v1.2.3-beta.1+build.42")).toBe(true);
    expect(isValidSemver("1.2")).toBe(false);
    expect(isValidSemver("not-a-version")).toBe(false);

    expect(parseSemver("v1.2.3-rc.0+exp.sha")).toEqual({
      major: 1,
      minor: 2,
      patch: 3,
      prerelease: ["rc", 0],
      build: ["exp", "sha"],
    });
  });

  it("bumps standard patch, minor, and major versions", () => {
    expect(bumpSemver("0.1.0", "patch")).toBe("0.1.1");
    expect(bumpSemver("0.1.0", "minor")).toBe("0.2.0");
    expect(bumpSemver("0.1.0", "major")).toBe("1.0.0");
    expect(bumpSemver("1.4.9", "minor")).toBe("1.5.0");
    expect(bumpSemver("1.4.9", "major")).toBe("2.0.0");
  });

  it("handles prerelease versions and promotions", () => {
    expect(bumpSemver("0.1.0", "prepatch")).toBe("0.1.1-0");
    expect(bumpSemver("0.1.0", "prepatch", "alpha")).toBe("0.1.1-alpha.0");
    expect(bumpSemver("0.1.0", "preminor", "beta")).toBe("0.2.0-beta.0");
    expect(bumpSemver("0.1.0", "premajor", "rc")).toBe("1.0.0-rc.0");

    expect(bumpSemver("0.1.0", "prerelease")).toBe("0.1.1-0");
    expect(bumpSemver("0.1.1-0", "prerelease")).toBe("0.1.1-1");
    expect(bumpSemver("0.1.1-alpha.0", "prerelease")).toBe("0.1.1-alpha.1");
    expect(bumpSemver("0.1.1-alpha.1", "prerelease", "beta")).toBe("0.1.1-beta.0");
    expect(bumpSemver("0.1.1-alpha", "prerelease")).toBe("0.1.1-alpha.0");

    // Promoting prereleases to stable
    expect(bumpSemver("1.2.3-alpha.0", "patch")).toBe("1.2.3");
    expect(bumpSemver("1.2.0-alpha.0", "minor")).toBe("1.2.0");
    expect(bumpSemver("1.2.3-alpha.0", "minor")).toBe("1.3.0");
    expect(bumpSemver("2.0.0-alpha.0", "major")).toBe("2.0.0");
    expect(bumpSemver("1.2.3-alpha.0", "major")).toBe("2.0.0");
  });

  it("supports explicit semver targets and rejects invalid targets", () => {
    expect(bumpSemver("0.1.0", "2.3.4")).toBe("2.3.4");
    expect(bumpSemver("0.1.0", "v2.3.4-rc.1")).toBe("2.3.4-rc.1");
    expect(() => bumpSemver("0.1.0", "invalid")).toThrow("Invalid semver version");
  });
});

describe("bumpPackageJsonFile", () => {
  it("updates package.json while preserving indentation and trailing newline", () => {
    const dir = createTempDir();
    const pkgPath = join(dir, "package.json");
    const initial = '{\n    "name": "@zephren/demo",\n    "version": "1.2.3"\n}\n';
    writeFileSync(pkgPath, initial, "utf-8");

    const result = bumpPackageJsonFile(pkgPath, "minor");
    expect(result).toEqual({
      packageName: "@zephren/demo",
      filePath: pkgPath,
      previousVersion: "1.2.3",
      nextVersion: "1.3.0",
      dryRun: false,
    });

    const updated = readFileSync(pkgPath, "utf-8");
    expect(updated).toBe('{\n    "name": "@zephren/demo",\n    "version": "1.3.0"\n}\n');
  });

  it("does not modify package.json on dry-run", () => {
    const dir = createTempDir();
    const pkgPath = join(dir, "package.json");
    const initial = '{\n  "name": "@zephren/demo",\n  "version": "0.1.0"\n}\n';
    writeFileSync(pkgPath, initial, "utf-8");

    const result = bumpPackageJsonFile(pkgPath, "patch", { dryRun: true });
    expect(result.nextVersion).toBe("0.1.1");
    expect(result.dryRun).toBe(true);
    expect(readFileSync(pkgPath, "utf-8")).toBe(initial);
  });

  it("throws when bumping to the exact same version", () => {
    const dir = createTempDir();
    const pkgPath = join(dir, "package.json");
    writeFileSync(pkgPath, JSON.stringify({ name: "demo", version: "1.0.0" }, null, 2));

    expect(() => bumpPackageJsonFile(pkgPath, "1.0.0")).toThrow("Version is already 1.0.0");
  });
});

describe("CLI argument parsing and helpers", () => {
  it("parses positional release and flags", () => {
    const parsed = parseCliArgs(
      [
        "minor",
        "--preid",
        "rc",
        "--commit",
        "--tag",
        "--push",
        "-m",
        "release: v%s",
        "--tag-prefix",
        "pkg-",
        "--dry-run",
      ],
      "/tmp/work",
    );

    expect(parsed).toEqual({
      release: "minor",
      preid: "rc",
      file: undefined,
      cwd: "/tmp/work",
      stage: false,
      commit: true,
      tag: true,
      push: true,
      message: "release: v%s",
      tagPrefix: "pkg-",
      dryRun: true,
      help: false,
    });
  });

  it("formats commit messages with default and %s substitution", () => {
    expect(formatCommitMessage(undefined, "1.2.3")).toBe("chore: bump version to v1.2.3");
    expect(formatCommitMessage("Release %s now", "1.2.3")).toBe("Release 1.2.3 now");
    expect(formatCommitMessage("Custom message", "1.2.3")).toBe("Custom message");
  });
});

describe("CLI end-to-end", () => {
  const cliSource = resolve(import.meta.dirname, "../src/cli/bumpVersion/index.ts");

  it("bumps version and commits + tags in a git repository with dirty unrelated files", () => {
    const dir = createTempDir();
    const pkgPath = join(dir, "package.json");
    writeFileSync(
      pkgPath,
      `${JSON.stringify({ name: "@zephren/sample", version: "0.1.0" }, null, 2)}\n`,
      "utf-8",
    );

    execFileSync("git", ["init"], { cwd: dir, stdio: "pipe" });
    execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: dir, stdio: "pipe" });
    execFileSync("git", ["config", "user.name", "Test User"], { cwd: dir, stdio: "pipe" });
    execFileSync("git", ["add", "package.json"], { cwd: dir, stdio: "pipe" });
    execFileSync("git", ["commit", "-m", "initial"], { cwd: dir, stdio: "pipe" });

    // Create an unrelated dirty file to ensure bump-version works on dirty trees
    writeFileSync(join(dir, "notes.txt"), "work in progress\n", "utf-8");

    const stdout = execFileSync(
      "bun",
      [cliSource, "patch", "--cwd", dir, "--commit", "--tag", "-m", "release: v%s"],
      { encoding: "utf-8" },
    );

    expect(stdout).toContain("Bumped @zephren/sample: 0.1.0 -> 0.1.1");

    const updatedPkg = JSON.parse(readFileSync(pkgPath, "utf-8")) as { version: string };
    expect(updatedPkg.version).toBe("0.1.1");

    const lastCommitMsg = execFileSync("git", ["log", "-1", "--pretty=%s"], {
      cwd: dir,
      encoding: "utf-8",
    }).trim();
    expect(lastCommitMsg).toBe("release: v0.1.1");

    const tags = execFileSync("git", ["tag", "--list"], {
      cwd: dir,
      encoding: "utf-8",
    }).trim();
    expect(tags).toBe("v0.1.1");

    // Unrelated file should remain untracked (not accidentally committed)
    const status = execFileSync("git", ["status", "--short"], {
      cwd: dir,
      encoding: "utf-8",
    }).trim();
    expect(status).toBe("?? notes.txt");
  });
});
