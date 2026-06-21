import { readFile } from "node:fs/promises";
import { UserError } from "./errors.js";

export interface PackageJSON {
  name: string;
  version: string;
  bin: Record<string, string>;
}

export async function readPackageJSON(path: string): Promise<PackageJSON> {
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch (error) {
    throw new UserError(`package.json not found: ${path}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new UserError(`package.json is not valid JSON: ${path}`);
  }

  if (!isObject(parsed)) {
    throw new UserError("package.json must be a JSON object");
  }

  const name = stringField(parsed, "name");
  const version = stringField(parsed, "version");
  const bin = normalizeBin(parsed.bin, name);

  if (Object.keys(bin).length === 0) {
    throw new UserError("package.json bin is required");
  }

  return { name, version, bin };
}

function normalizeBin(value: unknown, packageName: string): Record<string, string> {
  if (typeof value === "string" && value.trim() !== "") {
    return { [unscopedName(packageName)]: value.trim() };
  }
  if (!isObject(value)) {
    return {};
  }

  const result: Record<string, string> = {};
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === "string" && item.trim() !== "") {
      result[key] = item.trim();
    }
  }
  return result;
}

function unscopedName(packageName: string) {
  const parts = packageName.split("/");
  return parts[parts.length - 1] || packageName;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringField(object: Record<string, unknown>, key: string) {
  const value = object[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new UserError(`package.json ${key} is required`);
  }
  return value.trim();
}
