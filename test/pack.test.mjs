import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { packPlugin } from "../dist/pack.js";

const fixtureRoot = path.resolve("test/fixtures/valid-plugin");

test("packs a valid plugin and writes checksum", async () => {
  const outDir = await mkdtemp(path.join(os.tmpdir(), "relay-plugin-pack-"));
  await rm(path.join(fixtureRoot, "dist"), { recursive: true, force: true });

  const result = await packPlugin({
    pluginRoot: fixtureRoot,
    outDir,
    manifestPath: "relay-switch-plugin.json",
    noBuild: false,
    buildCommand: "node build.mjs"
  });

  assert.equal(path.basename(result.packagePath), "relay-switch.fixture-plugin-0.1.0.relay-plugin");
  const packageBytes = await readFile(result.packagePath);
  const checksum = await readFile(result.checksumPath, "utf8");
  assert.equal(checksum, `${createHash("sha256").update(packageBytes).digest("hex")}  ${path.basename(result.packagePath)}\n`);

  const entries = await listZipEntries(result.packagePath);
  assert.deepEqual(entries, [
    "LICENSE",
    "README.md",
    "dist/keep.txt",
    "dist/main.js",
    "package.json",
    "relay-switch-plugin.json"
  ]);
});

test("no-build fails when the entry file is missing", async () => {
  const temp = await copyFixture();
  await rm(path.join(temp, "dist"), { recursive: true, force: true });
  await assert.rejects(
    () =>
      packPlugin({
        pluginRoot: temp,
        outDir: "dist-package",
        manifestPath: "relay-switch-plugin.json",
        noBuild: true
      }),
    /entry file does not exist/
  );
});

test("rejects package version mismatch", async () => {
  const temp = await copyFixture();
  const packagePath = path.join(temp, "package.json");
  const packageJSON = JSON.parse(await readFile(packagePath, "utf8"));
  packageJSON.version = "9.9.9";
  await writeFile(packagePath, JSON.stringify(packageJSON, null, 2));

  await assert.rejects(
    () =>
      packPlugin({
        pluginRoot: temp,
        outDir: "dist-package",
        manifestPath: "relay-switch-plugin.json",
        noBuild: true
      }),
    /manifest.version/
  );
});

test("rejects missing manifests", async () => {
  const temp = await copyFixture();
  await rm(path.join(temp, "relay-switch-plugin.json"), { force: true });

  await assert.rejects(
    () =>
      packPlugin({
        pluginRoot: temp,
        outDir: "dist-package",
        manifestPath: "relay-switch-plugin.json",
        noBuild: true
      }),
    /manifest not found/
  );
});

test("rejects bins not declared in package.json", async () => {
  const temp = await copyFixture();
  const packagePath = path.join(temp, "package.json");
  const packageJSON = JSON.parse(await readFile(packagePath, "utf8"));
  packageJSON.bin = {};
  await writeFile(packagePath, JSON.stringify(packageJSON, null, 2));

  await assert.rejects(
    () =>
      packPlugin({
        pluginRoot: temp,
        outDir: "dist-package",
        manifestPath: "relay-switch-plugin.json",
        noBuild: true
      }),
    /package.json bin is required/
  );
});

test("rejects escaping bin paths", async () => {
  const temp = await copyFixture();
  const packagePath = path.join(temp, "package.json");
  const packageJSON = JSON.parse(await readFile(packagePath, "utf8"));
  packageJSON.bin["fixture-plugin"] = "../outside.js";
  await writeFile(packagePath, JSON.stringify(packageJSON, null, 2));

  await assert.rejects(
    () =>
      packPlugin({
        pluginRoot: temp,
        outDir: "dist-package",
        manifestPath: "relay-switch-plugin.json",
        noBuild: true
      }),
    /must stay inside/
  );
});

async function copyFixture() {
  const temp = await mkdtemp(path.join(os.tmpdir(), "relay-plugin-fixture-"));
  await cp(fixtureRoot, temp, { recursive: true });
  return temp;
}

async function listZipEntries(filePath) {
  const yauzl = await import("yauzl");
  return await new Promise((resolve, reject) => {
    yauzl.open(filePath, { lazyEntries: true }, (error, zipfile) => {
      if (error || !zipfile) {
        reject(error);
        return;
      }
      const entries = [];
      zipfile.readEntry();
      zipfile.on("entry", (entry) => {
        entries.push(entry.fileName);
        zipfile.readEntry();
      });
      zipfile.on("end", () => resolve(entries.sort()));
      zipfile.on("error", reject);
    });
  });
}
