import fs from "node:fs/promises";
import path from "node:path";

export const LARGE_FILE_BYTES = 10 * 1024 * 1024;

export function formatSize(bytes) {
  if (bytes === 0) return "0 B";

  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );

  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function formatDaysAgo(date) {
  return Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
}

export function drawProgressBar(current, total, width = 20) {
  if (total === 0) return `[${"-".repeat(width)}] 0/0`;

  const filled = Math.round((current / total) * width);
  return `[${"#".repeat(filled)}${"-".repeat(width - filled)}] ${current}/${total}`;
}

export function formatFileSystemError(error, target) {
  if (!error.code) {
    return error.message;
  }

  if (error.code === "ENOENT") {
    return `Error: Path not found: ${target}`;
  }

  if (error.code === "EACCES" || error.code === "EPERM") {
    return `Error: Permission denied: ${target}`;
  }

  if (error.code === "ENOTDIR") {
    return `Error: Not a directory: ${target}`;
  }

  return `Unexpected error: ${error.message}`;
}

export async function collectFiles(directory) {
  const root = path.resolve(directory);
  const files = [];

  async function walk(currentDirectory) {
    let entries;

    try {
      entries = await fs.readdir(currentDirectory, { withFileTypes: true });
    } catch (error) {
      error.targetPath = currentDirectory;
      throw error;
    }

    for (const entry of entries) {
      const fullPath = path.join(currentDirectory, entry.name);

      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        files.push(fullPath);
      }
    }
  }

  await walk(root);
  return files;
}

export function getExtension(filePath) {
  return path.extname(filePath).toLowerCase() || "(no extension)";
}
