import { spawn } from "node:child_process";
import { access, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { writeSha256File } from "./checksum.js";
import { UserError } from "./errors.js";
import { collectPackageFiles } from "./file-list.js";
import { readManifest, type RelaySwitchManifest } from "./manifest.js";
import { readPackageJSON, type PackageJSON } from "./package-json.js";
import { writeZip } from "./zip.js";

export interface PackOptions {
  pluginRoot: string;
  outDir: string;
  manifestPath: string;
  noBuild: boolean;
  buildCommand?: string;
}

export interface PackResult {
  packagePath: string;
  checksumPath: string;
  fileCount: number;
}

export async function packPlugin(options: PackOptions): Promise<PackResult> {
  const root = path.resolve(options.pluginRoot);
  const manifestPath = path.resolve(root, options.manifestPath);
  const packagePath = path.join(root, "package.json");

  const manifest = await readManifest(manifestPath);
  const packageJSON = await readPackageJSON(packagePath);

  await validateManifestAndPackage(root, manifest, packageJSON, false);
  await runBuildIfNeeded(root, options);
  const entryPath = await validateManifestAndPackage(root, manifest, packageJSON, true);

  const outDir = path.resolve(root, options.outDir);
  await mkdir(outDir, { recursive: true });

  const outputPath = path.join(outDir, `${manifest.id}-${manifest.version}.relay-plugin`);
  await rm(outputPath, { force: true });
  await rm(`${outputPath}.sha256`, { force: true });

  const files = await collectPackageFiles(root);
  if (!files.some((file) => file.packagePath === "relay-switch-plugin.json")) {
    throw new UserError("package file list must include relay-switch-plugin.json");
  }
  if (!files.some((file) => file.packagePath === "package.json")) {
    throw new UserError("package file list must include package.json");
  }
  if (!files.some((file) => path.resolve(root, file.packagePath) === entryPath)) {
    throw new UserError(`package file list must include entry file: ${path.relative(root, entryPath)}`);
  }

  await writeZip(outputPath, files);
  const checksum = await writeSha256File(outputPath);
  return { packagePath: outputPath, checksumPath: checksum.checksumPath, fileCount: files.length };
}

async function runBuildIfNeeded(root: string, options: PackOptions) {
  if (options.noBuild) {
    return;
  }

  const buildCommand = options.buildCommand ?? (await inferBuildCommand(root));
  await runCommand(root, buildCommand);
}

async function inferBuildCommand(root: string) {
  if (await exists(path.join(root, "pnpm-lock.yaml"))) {
    return "pnpm build";
  }
  if (await exists(path.join(root, "package-lock.json"))) {
    return "npm run build";
  }
  if (await exists(path.join(root, "yarn.lock"))) {
    return "yarn build";
  }
  throw new UserError("no lockfile found; pass --build <command> or --no-build");
}

async function runCommand(cwd: string, command: string) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, {
      cwd,
      shell: true,
      stdio: "inherit"
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new UserError(`build command failed with exit code ${code}: ${command}`));
      }
    });
  });
}

async function validateManifestAndPackage(
  root: string,
  manifest: RelaySwitchManifest,
  packageJSON: PackageJSON,
  requireEntryFile: boolean
) {
  if (manifest.version !== packageJSON.version) {
    throw new UserError(`manifest.version (${manifest.version}) must match package.json version (${packageJSON.version})`);
  }
  if (manifest.entry.type !== "nodePackage") {
    throw new UserError(`unsupported manifest.entry.type for pack: ${manifest.entry.type}`);
  }
  if (!manifest.entry.package) {
    throw new UserError("manifest.entry.package is required for nodePackage entries");
  }
  if (manifest.entry.package !== packageJSON.name) {
    throw new UserError(`manifest.entry.package (${manifest.entry.package}) must match package.json name (${packageJSON.name})`);
  }
  if (!manifest.entry.bin) {
    throw new UserError("manifest.entry.bin is required for nodePackage entries");
  }

  const binPath = packageJSON.bin[manifest.entry.bin];
  if (!binPath) {
    throw new UserError(`manifest.entry.bin ${manifest.entry.bin} is not declared in package.json bin`);
  }

  const entryPath = resolvePackagePath(root, binPath, `package.json bin ${manifest.entry.bin}`);
  if (requireEntryFile) {
    return await assertFileExists(entryPath, `entry file does not exist: ${path.relative(root, entryPath)}`);
  }
  return entryPath;
}

function resolvePackagePath(root: string, value: string, label: string) {
  if (path.isAbsolute(value)) {
    throw new UserError(`${label} must be a relative path`);
  }
  const resolved = path.resolve(root, value);
  const relative = path.relative(root, resolved);
  if (relative === "" || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new UserError(`${label} must stay inside the plugin root`);
  }
  return resolved;
}

async function assertFileExists(filePath: string, message: string) {
  try {
    await access(filePath);
    return filePath;
  } catch {
    throw new UserError(message);
  }
}

async function exists(filePath: string) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}
