import { readdir, stat } from "node:fs/promises";
import path from "node:path";

const exactIncludes = ["relay-switch-plugin.json", "package.json", "README.md", "LICENSE"];
const directoryIncludes = ["dist", "dist-web", "assets"];

export interface PackageFile {
  absolutePath: string;
  packagePath: string;
}

export async function collectPackageFiles(root: string): Promise<PackageFile[]> {
  const files: PackageFile[] = [];

  for (const item of exactIncludes) {
    const absolutePath = path.join(root, item);
    if (await isFile(absolutePath)) {
      files.push({ absolutePath, packagePath: item });
    }
  }

  for (const dir of directoryIncludes) {
    const absoluteDir = path.join(root, dir);
    if (await isDirectory(absoluteDir)) {
      await collectDirectory(root, absoluteDir, files);
    }
  }

  return files
    .filter((file) => !isExcluded(file.packagePath))
    .sort((left, right) => left.packagePath.localeCompare(right.packagePath));
}

async function collectDirectory(root: string, dir: string, files: PackageFile[]) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const absolutePath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await collectDirectory(root, absolutePath, files);
      continue;
    }
    if (entry.isFile()) {
      const packagePath = toPackagePath(path.relative(root, absolutePath));
      files.push({ absolutePath, packagePath });
    }
  }
}

function isExcluded(packagePath: string) {
  const parts = packagePath.split("/");
  if (parts.includes(".git") || parts.includes("node_modules") || parts.includes("src") || parts.includes("coverage")) {
    return true;
  }
  if (packagePath.startsWith("web/src/")) {
    return true;
  }
  const base = parts[parts.length - 1] || "";
  if (base === ".DS_Store" || base === ".env") {
    return true;
  }
  if (base === "pnpm-lock.yaml" || base === "package-lock.json" || base === "yarn.lock") {
    return true;
  }
  if (base === "tsconfig.json" || base.startsWith("tsconfig.") || base.startsWith("vite.config.")) {
    return true;
  }
  return base.includes(".test.");
}

function toPackagePath(value: string) {
  return value.split(path.sep).join("/");
}

async function isFile(target: string) {
  try {
    return (await stat(target)).isFile();
  } catch {
    return false;
  }
}

async function isDirectory(target: string) {
  try {
    return (await stat(target)).isDirectory();
  } catch {
    return false;
  }
}
