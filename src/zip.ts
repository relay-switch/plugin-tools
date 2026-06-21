import { createWriteStream } from "node:fs";
import path from "node:path";
import yazl from "yazl";
import { UserError } from "./errors.js";
import type { PackageFile } from "./file-list.js";

export async function writeZip(outputPath: string, files: PackageFile[]) {
  const zipFile = new yazl.ZipFile();
  for (const file of files) {
    validatePackagePath(file.packagePath);
    zipFile.addFile(file.absolutePath, file.packagePath);
  }
  zipFile.end();

  await new Promise<void>((resolve, reject) => {
    zipFile.outputStream
      .pipe(createWriteStream(outputPath))
      .on("close", resolve)
      .on("error", reject);
  });
}

function validatePackagePath(packagePath: string) {
  if (path.isAbsolute(packagePath)) {
    throw new UserError(`package path must not be absolute: ${packagePath}`);
  }
  if (packagePath.split("/").includes("..")) {
    throw new UserError(`package path must not contain '..': ${packagePath}`);
  }
  if (packagePath.includes("\\")) {
    throw new UserError(`package path must use forward slashes: ${packagePath}`);
  }
}
