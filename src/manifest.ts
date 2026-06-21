import { readFile } from "node:fs/promises";
import { UserError } from "./errors.js";

export interface RelaySwitchManifest {
  manifestVersion: number;
  id: string;
  name: string;
  version: string;
  entry: ManifestEntry;
}

export interface ManifestEntry {
  type: string;
  package?: string;
  version?: string;
  bin?: string;
  args?: string[];
}

export async function readManifest(path: string): Promise<RelaySwitchManifest> {
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch (error) {
    throw new UserError(`manifest not found: ${path}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new UserError(`manifest is not valid JSON: ${path}`);
  }

  if (!isObject(parsed)) {
    throw new UserError("manifest must be a JSON object");
  }

  const entry = parsed.entry;
  if (!isObject(entry)) {
    throw new UserError("manifest.entry is required");
  }

  const manifest: RelaySwitchManifest = {
    manifestVersion: numberField(parsed, "manifestVersion"),
    id: stringField(parsed, "id"),
    name: stringField(parsed, "name"),
    version: stringField(parsed, "version"),
    entry: buildEntry(entry)
  };

  if (manifest.manifestVersion !== 1) {
    throw new UserError("manifest.manifestVersion must be 1");
  }
  return manifest;
}

function buildEntry(entry: Record<string, unknown>): ManifestEntry {
  const result: ManifestEntry = {
    type: stringField(entry, "type")
  };
  const packageName = optionalStringField(entry, "package");
  const version = optionalStringField(entry, "version");
  const bin = optionalStringField(entry, "bin");
  const args = optionalStringArrayField(entry, "args");
  if (packageName) {
    result.package = packageName;
  }
  if (version) {
    result.version = version;
  }
  if (bin) {
    result.bin = bin;
  }
  if (args) {
    result.args = args;
  }
  return result;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringField(object: Record<string, unknown>, key: string) {
  const value = object[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new UserError(`manifest.${key} is required`);
  }
  return value.trim();
}

function numberField(object: Record<string, unknown>, key: string) {
  const value = object[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new UserError(`manifest.${key} is required`);
  }
  return value;
}

function optionalStringField(object: Record<string, unknown>, key: string) {
  const value = object[key];
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

function optionalStringArrayField(object: Record<string, unknown>, key: string) {
  const value = object[key];
  if (!Array.isArray(value)) {
    return undefined;
  }
  return value.filter((item): item is string => typeof item === "string");
}
