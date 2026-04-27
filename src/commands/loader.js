import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

export async function registerCommands(bot, cfg) {
  const files = await fs.readdir(currentDir);
  const commandFiles = files
    .filter((file) => file.endsWith(".js"))
    .filter((file) => !["loader.js", "index.js"].includes(file))
    .sort();

  for (const file of commandFiles) {
    const mod = await import(pathToFileURL(path.join(currentDir, file)).href);
    const register = mod.register || mod.default;
    if (typeof register === "function") {
      register(bot, cfg);
    }
  }
}
