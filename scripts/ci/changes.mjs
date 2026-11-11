// Decides what the CI has to check, based only on the files the PR changed.
// Goal: save GitHub Actions minutes by testing just the modules the PR touches.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** PR label that runs every check, as if the whole project had changed. */
export const LABEL_FULL = 'full-ci';
/** PR label that skips the "docs must change" rule (refactors that don't touch the API). */
export const LABEL_NO_DOCS = 'skip-docs';

// Folders under src/ shared by every module: they are not modules themselves
const SHARED_DIRS = new Set(['common', 'db', 'config']);

// A change here can affect the whole project, so everything runs
const FULL_RUN_FILES = [
  /^package(-lock)?\.json$/,
  /^jest\.config\.ts$/,
  /^tsconfig.*\.json$/,
  /^nest-cli\.json$/,
  /^test\/jest-e2e\.json$/,
  /^\.oxlintrc\.json$/,
  /^\.prettierrc$/,
];

// A change here needs the database checks (migrations from scratch, pending migration, seed)
const DB_FILES = [
  /^src\/db\/schema\//,
  /^drizzle\//,
  /^drizzle\.config\.ts$/,
  /^src\/db\/seed\.ts$/,
];

// A change here changes the API contract or the configuration, so the docs (README.md or docs/) must change too
const DOCS_TRIGGER_FILES = [
  /^src\/.+\.controller\.ts$/,
  /^src\/.+\/dto\/.+\.ts$/,
  /^src\/.+\.module\.ts$/,
  /^\.env\.example$/,
];

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function lines(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseLabels(value) {
  return (value ?? '')
    .split(',')
    .map((label) => label.trim())
    .filter(Boolean);
}

function hasSpecFile(dir) {
  if (!existsSync(dir)) return false;
  return readdirSync(dir).some((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? hasSpecFile(path) : name.endsWith('.spec.ts');
  });
}

/**
 * Lists the files changed since the base branch and turns them into a CI plan.
 * Compares the merge base with the working tree, so it also sees uncommitted
 * and untracked files when run locally.
 */
export function getChanges({
  base = process.env.CI_BASE || 'origin/main',
  labels = parseLabels(process.env.CI_LABELS),
} = {}) {
  const mergeBase = git(['merge-base', base, 'HEAD']);
  const changed = [
    ...new Set([
      ...lines(git(['diff', '--name-only', mergeBase])),
      ...lines(git(['ls-files', '--others', '--exclude-standard'])),
    ]),
  ].sort();
  // Deleted files still count to pick modules, but can't be passed to the tools
  const existing = changed.filter((file) => existsSync(file));

  const full =
    labels.includes(LABEL_FULL) || changed.some((f) => FULL_RUN_FILES.some((re) => re.test(f)));
  const code = full || changed.some((f) => /^(src|test)\//.test(f));

  const modules = new Set();
  const sharedFiles = [];
  for (const file of changed) {
    const match = /^src\/([^/]+)\//.exec(file);
    if (match && !SHARED_DIRS.has(match[1])) {
      modules.add(match[1]);
    } else if (/^src\/.+\.ts$/.test(file) && existsSync(file)) {
      sharedFiles.push(file);
    }
  }

  // A module that doesn't exist on the base branch is new and must ship with tests
  const newModulesWithoutTests = [...modules].filter((name) => {
    const dir = `src/${name}`;
    const existsOnBase = git(['ls-tree', '--name-only', mergeBase, '--', dir]) !== '';
    return !existsOnBase && existsSync(dir) && !hasSpecFile(dir);
  });

  return {
    base,
    labels,
    changed,
    full,
    code,
    // Formatting and lint only look at the TypeScript files the PR touched
    tsFiles: existing.filter((f) => /^(src|test)\/.+\.ts$/.test(f)),
    modules: [...modules].sort(),
    sharedFiles,
    newModulesWithoutTests,
    // The e2e tests boot the whole AppModule: they are the only check that the app starts
    // (missing providers, broken imports). They take seconds, so any code change runs them.
    e2e: code,
    db: full || changed.some((f) => DB_FILES.some((re) => re.test(f))),
    docsTriggers: changed.filter(
      (f) => !f.endsWith('.spec.ts') && DOCS_TRIGGER_FILES.some((re) => re.test(f)),
    ),
    docsChanged: changed.some((f) => f === 'README.md' || /^docs\/.+\.md$/.test(f)),
  };
}
