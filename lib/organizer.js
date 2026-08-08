import { EventEmitter } from "node:events";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { collectFiles, getExtension, LARGE_FILE_BYTES } from "./utils.js";

export const categories = {
  Documents: [".pdf", ".docx", ".doc", ".txt", ".md", ".xlsx", ".pptx"],
  Images: [".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".bmp"],
  Archives: [".zip", ".rar", ".tar", ".gz", ".7z"],
  Code: [".js", ".py", ".java", ".cpp", ".html", ".css", ".json"],
  Videos: [".mp4", ".avi", ".mkv", ".mov", ".webm"],
  Other: [],
};

export class Organizer extends EventEmitter {
  async organize(sourceDirectory, outputDirectory) {
    const source = path.resolve(sourceDirectory);
    const output = path.resolve(outputDirectory);

    this.emit("organize-start", { source, output });
    await createCategoryDirectories(output);

    const filePaths = await collectFiles(source);
    const summary = createSummary(output);
    let processed = 0;
    let totalSize = 0;

    for (const sourcePath of filePaths) {
      const stats = await fsp.stat(sourcePath);
      const category = getCategory(sourcePath);
      const destinationPath = await createAvailablePath(
        path.join(output, category, path.basename(sourcePath)),
      );

      this.emit("copy-start", {
        sourcePath,
        destinationPath,
        processed,
        total: filePaths.length,
      });

      try {
        if (stats.size >= LARGE_FILE_BYTES) {
          await pipeline(
            fs.createReadStream(sourcePath),
            fs.createWriteStream(destinationPath),
          );
        } else {
          await fsp.copyFile(sourcePath, destinationPath);
        }

        processed += 1;
        totalSize += stats.size;
        summary[category].count += 1;
        summary[category].totalSize += stats.size;

        this.emit("copy-complete", {
          sourcePath,
          destinationPath,
          category,
          processed,
          total: filePaths.length,
        });
      } catch (error) {
        this.emit("copy-error", { sourcePath, destinationPath, error });
      }
    }

    const result = {
      source,
      output,
      totalFiles: processed,
      totalSize,
      summary,
    };

    this.emit("organize-complete", result);
    return result;
  }
}

export function getCategory(filePath) {
  const extension = getExtension(filePath);

  for (const [category, extensions] of Object.entries(categories)) {
    if (extensions.includes(extension)) {
      return category;
    }
  }

  return "Other";
}

async function createCategoryDirectories(output) {
  for (const category of Object.keys(categories)) {
    await fsp.mkdir(path.join(output, category), { recursive: true });
  }
}

function createSummary(output) {
  return Object.fromEntries(
    Object.keys(categories).map((category) => [
      category,
      {
        count: 0,
        totalSize: 0,
        directory: path.join(output, category),
      },
    ]),
  );
}

async function createAvailablePath(filePath) {
  const parsed = path.parse(filePath);
  let candidate = filePath;
  let counter = 1;

  while (await pathExists(candidate)) {
    candidate = path.join(parsed.dir, `${parsed.name}(${counter})${parsed.ext}`);
    counter += 1;
  }

  return candidate;
}

async function pathExists(filePath) {
  try {
    await fsp.access(filePath);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}
