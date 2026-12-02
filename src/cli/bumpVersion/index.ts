#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import {
  bumpPackageJsonFile,
  bumpSemver,
  formatCommitMessage,
  isBumpType,
  isValidSemver,
  parseCliArgs,
  resolvePackageJsonPath,
} from "./core";

const HELP_TEXT = `Usage: bump-version [release] [options]

Bump the version in package.json so a new package release can be published on commit/push.

Arguments:
  release                 patch | minor | major | prepatch | preminor | premajor | prerelease | <x.y.z>
                          Omit in an interactive terminal to choose from a prompt.

Options:
  --preid <id>            Prerelease identifier (e.g. alpha, beta, rc)
  -s, --stage             Stage package.json with git add
  -c, --commit            Stage and commit package.json
  -m, --message <msg>     Commit message (use %s for the new version)
  -t, --tag               Create a git tag (e.g. v1.2.3)
  --tag-prefix <prefix>   Prefix for git tags (default: "v")
  -p, --push              Push commit (and tag if created) to git remote
  -f, --file <path>       Path to package.json (default: ./package.json)
  --cwd <dir>             Working directory to resolve package.json (default: current directory)
  -d, --dry-run           Preview changes without modifying files or running git commands
  -h, --help              Show this help message

Examples:
  bump-version patch
  bump-version minor --stage
  bump-version patch --commit --tag --push
  bump-version prerelease --preid beta
  bump-version 2.0.0 --dry-run
`;

function runGit(args: string[], cwd: string, dryRun: boolean): void {
  if (dryRun) {
    console.log(`[dry-run] git ${args.join(" ")}`);
    return;
  }
  execFileSync("git", args, { cwd, stdio: "inherit" });
}

async function promptForRelease(filePath: string, preid?: string): Promise<string> {
  const raw = readFileSync(filePath, "utf-8");
  const pkg = JSON.parse(raw) as { name?: string; version?: string };
  if (typeof pkg.version !== "string" || !isValidSemver(pkg.version)) {
    throw new Error(`Missing or invalid "version" field in ${filePath}`);
  }

  const current = pkg.version;
  const label = pkg.name ? `${pkg.name} (current: ${current})` : `current: ${current}`;

  const choices = [
    { key: "1", type: "patch", next: bumpSemver(current, "patch", preid) },
    { key: "2", type: "minor", next: bumpSemver(current, "minor", preid) },
    { key: "3", type: "major", next: bumpSemver(current, "major", preid) },
    { key: "4", type: "prerelease", next: bumpSemver(current, "prerelease", preid) },
  ];

  console.log(`\nBump version for ${label}:`);
  for (const choice of choices) {
    const defaultTag = choice.key === "1" ? " (default)" : "";
    console.log(`  ${choice.key}) ${choice.type.padEnd(11)} ${current} -> ${choice.next}${defaultTag}`);
  }
  console.log("  Or enter an explicit semver version (e.g. 1.2.3)");

  const rl = createInterface({ input, output });
  try {
    const answer = (await rl.question("\nSelect [1-4 or version]: ")).trim();
    if (!answer || answer === "1") return "patch";
    if (answer === "2") return "minor";
    if (answer === "3") return "major";
    if (answer === "4") return "prerelease";
    if (isBumpType(answer) || isValidSemver(answer)) return answer;
    throw new Error(`Invalid selection: "${answer}"`);
  } finally {
    rl.close();
  }
}

async function main(): Promise<void> {
  const options = parseCliArgs(process.argv.slice(2));

  if (options.help) {
    console.log(HELP_TEXT);
    return;
  }

  const filePath = resolvePackageJsonPath(options.cwd, options.file);
  let release = options.release;

  if (!release) {
    if (input.isTTY && output.isTTY) {
      release = await promptForRelease(filePath, options.preid);
    } else {
      console.error("Error: missing release argument (e.g. patch, minor, major, or x.y.z).");
      console.error("Run with --help for usage.");
      process.exitCode = 1;
      return;
    }
  }

  const result = bumpPackageJsonFile(filePath, release, {
    preid: options.preid,
    dryRun: options.dryRun,
  });

  const prefix = result.dryRun ? "[dry-run] Would bump" : "Bumped";
  console.log(`${prefix} ${result.packageName}: ${result.previousVersion} -> ${result.nextVersion}`);

  const gitCwd = dirname(result.filePath);
  const tagName = `${options.tagPrefix}${result.nextVersion}`;

  if (options.stage || options.commit) {
    runGit(["add", result.filePath], gitCwd, options.dryRun);
  }

  if (options.commit) {
    const commitMsg = formatCommitMessage(options.message, result.nextVersion);
    runGit(["commit", "-m", commitMsg, "--", result.filePath], gitCwd, options.dryRun);
  }

  if (options.tag) {
    runGit(["tag", tagName], gitCwd, options.dryRun);
  }

  if (options.push) {
    runGit(["push"], gitCwd, options.dryRun);
    if (options.tag) {
      runGit(["push", "origin", tagName], gitCwd, options.dryRun);
    }
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`Error: ${message}`);
  process.exitCode = 1;
});
