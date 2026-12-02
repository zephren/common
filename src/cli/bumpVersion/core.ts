import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

export type BumpType =
  | "patch"
  | "minor"
  | "major"
  | "prepatch"
  | "preminor"
  | "premajor"
  | "prerelease";

export const BUMP_TYPES: readonly BumpType[] = [
  "patch",
  "minor",
  "major",
  "prepatch",
  "preminor",
  "premajor",
  "prerelease",
] as const;

export interface Semver {
  major: number;
  minor: number;
  patch: number;
  prerelease: Array<string | number>;
  build: string[];
}

export interface BumpPackageOptions {
  preid?: string;
  dryRun?: boolean;
}

export interface BumpResult {
  packageName: string;
  filePath: string;
  previousVersion: string;
  nextVersion: string;
  dryRun: boolean;
}

export interface CliOptions {
  release?: string;
  preid?: string;
  file?: string;
  cwd: string;
  stage: boolean;
  commit: boolean;
  tag: boolean;
  push: boolean;
  message?: string;
  tagPrefix: string;
  dryRun: boolean;
  help: boolean;
}

const SEMVER_REGEX =
  /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

const NUMERIC_ID = /^(0|[1-9]\d*)$/;

export function isBumpType(value: string): value is BumpType {
  return (BUMP_TYPES as readonly string[]).includes(value);
}

export function isValidSemver(version: string): boolean {
  return SEMVER_REGEX.test(version.trim());
}

export function parseSemver(version: string): Semver {
  const match = SEMVER_REGEX.exec(version.trim());
  if (!match) {
    throw new Error(`Invalid semver version: "${version}"`);
  }

  const prerelease = match[4]
    ? match[4].split(".").map((part) => (NUMERIC_ID.test(part) ? Number(part) : part))
    : [];
  const build = match[5] ? match[5].split(".") : [];

  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease,
    build,
  };
}

export function formatSemver(semver: Semver): string {
  const base = `${semver.major}.${semver.minor}.${semver.patch}`;
  const pre = semver.prerelease.length > 0 ? `-${semver.prerelease.join(".")}` : "";
  const build = semver.build.length > 0 ? `+${semver.build.join(".")}` : "";
  return `${base}${pre}${build}`;
}

export function bumpSemver(
  currentVersion: string,
  release: BumpType | string,
  preid?: string,
): string {
  const current = parseSemver(currentVersion);

  if (!isBumpType(release)) {
    const explicit = parseSemver(release);
    return formatSemver(explicit);
  }

  const next: Semver = {
    major: current.major,
    minor: current.minor,
    patch: current.patch,
    prerelease: [...current.prerelease],
    build: [],
  };

  const makePrerelease = (): Array<string | number> => (preid ? [preid, 0] : [0]);

  switch (release) {
    case "major": {
      if (current.minor !== 0 || current.patch !== 0 || current.prerelease.length === 0) {
        next.major += 1;
      }
      next.minor = 0;
      next.patch = 0;
      next.prerelease = [];
      break;
    }
    case "minor": {
      if (current.patch !== 0 || current.prerelease.length === 0) {
        next.minor += 1;
      }
      next.patch = 0;
      next.prerelease = [];
      break;
    }
    case "patch": {
      if (current.prerelease.length === 0) {
        next.patch += 1;
      }
      next.prerelease = [];
      break;
    }
    case "premajor": {
      next.major += 1;
      next.minor = 0;
      next.patch = 0;
      next.prerelease = makePrerelease();
      break;
    }
    case "preminor": {
      next.minor += 1;
      next.patch = 0;
      next.prerelease = makePrerelease();
      break;
    }
    case "prepatch": {
      next.patch += 1;
      next.prerelease = makePrerelease();
      break;
    }
    case "prerelease": {
      if (current.prerelease.length === 0) {
        next.patch += 1;
        next.prerelease = makePrerelease();
      } else if (preid && current.prerelease[0] !== preid) {
        next.prerelease = [preid, 0];
      } else {
        const updated = [...current.prerelease];
        let incremented = false;
        for (let i = updated.length - 1; i >= 0; i -= 1) {
          if (typeof updated[i] === "number") {
            updated[i] = (updated[i] as number) + 1;
            incremented = true;
            break;
          }
        }
        if (!incremented) {
          updated.push(0);
        }
        next.prerelease = updated;
      }
      break;
    }
  }

  return formatSemver(next);
}

export function detectIndentAndNewline(raw: string): {
  indent: string;
  trailingNewline: string;
} {
  const indentMatch = raw.match(/\r?\n([ \t]+)"/);
  const indent = indentMatch ? indentMatch[1] : "  ";
  const trailingNewline = raw.endsWith("\r\n")
    ? "\r\n"
    : raw.endsWith("\n")
      ? "\n"
      : "";
  return { indent, trailingNewline };
}

export function resolvePackageJsonPath(cwd: string, file?: string): string {
  return file ? resolve(cwd, file) : resolve(cwd, "package.json");
}

export function bumpPackageJsonFile(
  filePath: string,
  release: BumpType | string,
  options: BumpPackageOptions = {},
): BumpResult {
  const raw = readFileSync(filePath, "utf-8");
  let pkg: Record<string, unknown>;
  try {
    pkg = JSON.parse(raw) as Record<string, unknown>;
  } catch (err) {
    throw new Error(
      `Failed to parse ${filePath} as JSON: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  if (typeof pkg.version !== "string" || !pkg.version.trim()) {
    throw new Error(`Missing or invalid "version" field in ${filePath}`);
  }

  const previousVersion = pkg.version;
  const nextVersion = bumpSemver(previousVersion, release, options.preid);

  if (nextVersion === previousVersion) {
    throw new Error(`Version is already ${previousVersion}`);
  }

  if (!options.dryRun) {
    const { indent, trailingNewline } = detectIndentAndNewline(raw);
    pkg.version = nextVersion;
    const serialized = `${JSON.stringify(pkg, null, indent)}${trailingNewline}`;
    writeFileSync(filePath, serialized, "utf-8");
  }

  return {
    packageName: typeof pkg.name === "string" ? pkg.name : filePath,
    filePath,
    previousVersion,
    nextVersion,
    dryRun: Boolean(options.dryRun),
  };
}

export function parseCliArgs(argv: string[], defaultCwd = process.cwd()): CliOptions {
  const options: CliOptions = {
    cwd: defaultCwd,
    stage: false,
    commit: false,
    tag: false,
    push: false,
    tagPrefix: "v",
    dryRun: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    switch (arg) {
      case "-h":
      case "--help":
        options.help = true;
        break;
      case "-d":
      case "--dry-run":
        options.dryRun = true;
        break;
      case "-s":
      case "--stage":
        options.stage = true;
        break;
      case "-c":
      case "--commit":
        options.commit = true;
        break;
      case "-t":
      case "--tag":
        options.tag = true;
        break;
      case "-p":
      case "--push":
        options.push = true;
        break;
      case "--preid": {
        const value = argv[++i];
        if (!value) throw new Error("--preid requires a value (e.g. --preid alpha)");
        options.preid = value;
        break;
      }
      case "-m":
      case "--message": {
        const value = argv[++i];
        if (!value) throw new Error(`${arg} requires a commit message`);
        options.message = value;
        break;
      }
      case "--tag-prefix": {
        const value = argv[++i];
        if (value === undefined) throw new Error("--tag-prefix requires a value");
        options.tagPrefix = value;
        break;
      }
      case "-f":
      case "--file": {
        const value = argv[++i];
        if (!value) throw new Error(`${arg} requires a file path`);
        options.file = value;
        break;
      }
      case "--cwd": {
        const value = argv[++i];
        if (!value) throw new Error("--cwd requires a directory path");
        options.cwd = resolve(defaultCwd, value);
        break;
      }
      default: {
        if (arg.startsWith("-")) {
          throw new Error(`Unknown option: ${arg}`);
        }
        if (options.release !== undefined) {
          throw new Error(`Unexpected extra argument: ${arg}`);
        }
        options.release = arg;
        break;
      }
    }
  }

  return options;
}

export function formatCommitMessage(template: string | undefined, version: string): string {
  if (!template) {
    return `chore: bump version to v${version}`;
  }
  return template.includes("%s") ? template.replaceAll("%s", version) : template;
}
