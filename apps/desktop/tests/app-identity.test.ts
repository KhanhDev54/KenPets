import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const electronMock = `export const app = { setName() {}, setPath() {}, getPath() { return "/unused"; }, isPackaged: false };`;
const electronUrl = `data:text/javascript,${encodeURIComponent(electronMock)}`;
register(`data:text/javascript,${encodeURIComponent(`
  export async function resolve(specifier, context, nextResolve) {
    if (specifier === "electron") return { url: ${JSON.stringify(electronUrl)}, shortCircuit: true };
    return nextResolve(specifier, context);
  }
`)}`, import.meta.url);

const { legacyUserDataCandidates, migrateLegacyUserData } = await import("../src/app-identity.js");

const root = mkdtempSync(join(tmpdir(), "kenpets-identity-"));
try {
  const appData = join(root, "appData");
  const [legacy, older] = legacyUserDataCandidates(appData);
  assert.equal(legacy, join(appData, "@open-pets", "desktop"));
  assert.equal(older, join(appData, "OpenPets"));
  const target = join(appData, "KenPets");

  // Nothing to migrate: no legacy profile with state.
  assert.deepEqual(migrateLegacyUserData(target, [legacy, older]), { status: "not-needed" });
  assert.equal(existsSync(target), false);

  // A legacy profile with state, pets, a Chromium lock and a cache is copied without the lock and cache.
  mkdirSync(join(legacy, "pets", "mimi"), { recursive: true });
  writeFileSync(join(legacy, "openpets-state.json"), "{\"v\":1}\n");
  writeFileSync(join(legacy, "pets", "mimi", "pet.json"), "{}\n");
  writeFileSync(join(legacy, "SingletonLock"), "lock");
  mkdirSync(join(legacy, "GPUCache"));
  writeFileSync(join(legacy, "GPUCache", "data"), "x");
  const result = migrateLegacyUserData(target, [legacy, older]);
  assert.deepEqual(result, { status: "migrated", from: legacy });
  assert.equal(readFileSync(join(target, "openpets-state.json"), "utf8"), "{\"v\":1}\n");
  assert.ok(existsSync(join(target, "pets", "mimi", "pet.json")), "pets must be migrated");
  assert.equal(existsSync(join(target, "SingletonLock")), false, "Chromium locks must not be copied");
  assert.equal(existsSync(join(target, "GPUCache")), false, "Chromium caches must not be copied");
  assert.equal(readFileSync(join(target, ".kenpets-migrated-from"), "utf8").trim(), legacy);
  assert.ok(existsSync(join(legacy, "openpets-state.json")), "the legacy profile must be left in place");

  // Second launch: the KenPets profile already has state, so nothing is copied over it.
  writeFileSync(join(target, "openpets-state.json"), "{\"v\":2}\n");
  assert.deepEqual(migrateLegacyUserData(target, [legacy, older]), { status: "not-needed" });
  assert.equal(readFileSync(join(target, "openpets-state.json"), "utf8"), "{\"v\":2}\n");

  // A KenPets folder without state is merged into without overwriting existing files.
  const target2 = join(appData, "KenPets2");
  mkdirSync(target2, { recursive: true });
  writeFileSync(join(target2, "keep.txt"), "mine");
  writeFileSync(join(legacy, "keep.txt"), "legacy");
  assert.deepEqual(migrateLegacyUserData(target2, [legacy, older]), { status: "migrated", from: legacy });
  assert.equal(readFileSync(join(target2, "keep.txt"), "utf8"), "mine");
  assert.ok(existsSync(join(target2, "openpets-state.json")));
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log("KenPets app identity migration verified.");
