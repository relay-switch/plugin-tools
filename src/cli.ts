#!/usr/bin/env node
import { Command } from "commander";
import path from "node:path";
import { UserError } from "./errors.js";
import { packPlugin } from "./pack.js";

const program = new Command();

program
  .name("relay-switch-plugin-tools")
  .description("Relay Switch plugin development tools")
  .version("0.1.0-alpha.0");

program
  .command("pack")
  .description("Build and package a Relay Switch plugin")
  .argument("[pluginRoot]", "plugin project root", ".")
  .option("--out <dir>", "output directory relative to plugin root", "dist-package")
  .option("--manifest <path>", "manifest path relative to plugin root", "relay-switch-plugin.json")
  .option("--no-build", "skip the build step and validate existing artifacts")
  .option("--build <command>", "custom build command to run before packaging")
  .action(async (pluginRoot: string, options: { out: string; manifest: string; build?: string | boolean }) => {
    try {
      const packOptions = {
        pluginRoot,
        outDir: options.out,
        manifestPath: options.manifest,
        noBuild: options.build === false
      };
      const buildCommand = typeof options.build === "string" ? options.build : undefined;
      const result = await packPlugin({
        ...packOptions,
        ...(buildCommand ? { buildCommand } : {})
      });
      console.log(`Created ${path.relative(process.cwd(), result.packagePath)}`);
      console.log(`Created ${path.relative(process.cwd(), result.checksumPath)}`);
      console.log(`Packaged ${result.fileCount} files`);
    } catch (error) {
      if (error instanceof UserError) {
        console.error(`Error: ${error.message}`);
        process.exitCode = 1;
        return;
      }
      throw error;
    }
  });

program.parseAsync(process.argv).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
