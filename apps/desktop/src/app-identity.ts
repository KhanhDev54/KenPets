// KenDev: KenPets has its own system identity so it no longer shares a profile
// with an installed OpenPets. Before 4.1.5 the app ran under the package name
// "@open-pets/desktop" (the same profile folder OpenPets uses) and renamed
// itself to "OpenPets" after startup. This module must run before anything
// reads app paths and before the single-instance lock, which is scoped to
// the userData folder.
import { cpSync, existsSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

import { app } from "electron";

export const kenPetsAppName = "KenPets";
export const kenPetsProtocolScheme = "kenpets";

const migrationMarker = ".kenpets-migrated-from";
const stateFileName = "openpets-state.json";
// Chromium caches, locks and crash dumps are rebuilt on demand; copying them
// wastes time and a stale Singleton* lock can block the first launch.
const skippedTopLevelEntries = new Set(["SingletonLock", "SingletonCookie", "SingletonSocket", "Cache", "Code Cache", "GPUCache", "DawnCache", "DawnGraphiteCache", "DawnWebGPUCache", "GrShaderCache", "ShaderCache", "Crashpad", "blob_storage"]);

export type UserDataMigrationResult =
  | { readonly status: "not-needed" }
  | { readonly status: "migrated"; readonly from: string }
  | { readonly status: "failed"; readonly from: string; readonly reason: string };

let migrationResult: UserDataMigrationResult = { status: "not-needed" };

export function getUserDataMigrationResult(): UserDataMigrationResult {
  return migrationResult;
}

/** Profile folders earlier KenPets builds may have used, newest naming first. */
export function legacyUserDataCandidates(appDataPath: string): string[] {
  return [join(appDataPath, "@open-pets", "desktop"), join(appDataPath, "OpenPets")];
}

/**
 * Copies (never moves) the first legacy profile that holds KenPets state into
 * `target`, so OpenPets and older KenPets builds keep working with theirs.
 * The copy goes to a temporary folder first and is renamed into place only
 * when complete, so a crash mid-copy never leaves a half-migrated profile.
 */
export function migrateLegacyUserData(target: string, candidates: readonly string[]): UserDataMigrationResult {
  if (existsSync(join(target, stateFileName))) return { status: "not-needed" };
  const source = candidates.find((candidate) => existsSync(join(candidate, stateFileName)));
  if (!source) return { status: "not-needed" };
  const copyOptions = {
    recursive: true,
    force: false,
    errorOnExist: false,
    filter: (path: string) => !(dirnameIs(path, source) && skippedTopLevelEntries.has(basename(path))),
  };
  const temporary = `${target}.migrating-${process.pid}`;
  try {
    if (existsSync(target)) {
      // A profile folder without KenPets state (e.g. only Chromium files):
      // merge into it without overwriting anything already there.
      cpSync(source, target, copyOptions);
      writeFileSync(join(target, migrationMarker), `${source}\n`, { encoding: "utf8", mode: 0o600 });
    } else {
      rmSync(temporary, { recursive: true, force: true });
      cpSync(source, temporary, copyOptions);
      writeFileSync(join(temporary, migrationMarker), `${source}\n`, { encoding: "utf8", mode: 0o600 });
      renameSync(temporary, target);
    }
    return { status: "migrated", from: source };
  } catch (error) {
    try { rmSync(temporary, { recursive: true, force: true }); } catch { /* best effort */ }
    return { status: "failed", from: source, reason: error instanceof Error ? error.message : String(error) };
  }
}

function dirnameIs(path: string, parent: string): boolean {
  return join(path, "..") === join(parent);
}

/**
 * Packaged builds: name the app "KenPets" and use `<appData>/KenPets` as its
 * profile, migrating an older profile on first launch. Dev builds and
 * screenshot capture sessions keep their own profile untouched.
 */
export function applyKenPetsAppIdentity(): void {
  app.setName(kenPetsAppName);
  if (!app.isPackaged) return;
  const appData = app.getPath("appData");
  const target = join(appData, kenPetsAppName);
  migrationResult = migrateLegacyUserData(target, legacyUserDataCandidates(appData));
  // If the copy failed, keep running on the old profile rather than starting
  // empty; the migration is retried on the next launch.
  app.setPath("userData", migrationResult.status === "failed" ? migrationResult.from : target);
}
