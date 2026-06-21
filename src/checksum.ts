import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export async function writeSha256File(filePath: string) {
  const content = await readFile(filePath);
  const hash = createHash("sha256").update(content).digest("hex");
  const checksumPath = `${filePath}.sha256`;
  await writeFile(checksumPath, `${hash}  ${path.basename(filePath)}\n`, "utf8");
  return { hash, checksumPath };
}
