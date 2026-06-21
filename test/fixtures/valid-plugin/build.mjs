import { mkdir, writeFile } from "node:fs/promises";

await mkdir("dist", { recursive: true });
await writeFile("dist/main.js", "console.log('fixture');\n");
await writeFile("dist/main.test.js", "console.log('excluded');\n");
await writeFile("dist/keep.txt", "keep\n");
