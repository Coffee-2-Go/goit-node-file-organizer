import { EventEmitter } from "node:events";
import fs from "node:fs/promises";
import path from "node:path";
import { collectFiles, formatDaysAgo } from "./utils.js";

export class Cleanup extends EventEmitter {
  async cleanup(directory, options = {}) {
    const root = path.resolve(directory);
    const olderThanDays = Number(options.olderThanDays);
    const confirm = Boolean(options.confirm);

    if (!Number.isFinite(olderThanDays) || olderThanDays <= 0) {
      throw new Error("--older-than must be a positive number of days");
    }

    this.emit("cleanup-start", {
      directory: root,
      olderThanDays,
      confirm,
    });

    const filePaths = await collectFiles(root);
    const candidates = [];

    for (const filePath of filePaths) {
      const stats = await fs.stat(filePath);
      const daysOld = formatDaysAgo(stats.mtime);

      if (daysOld > olderThanDays) {
        const file = {
          path: filePath,
          name: path.basename(filePath),
          size: stats.size,
          mtime: stats.mtime,
          daysOld,
        };

        candidates.push(file);
        this.emit("file-found", file);
      }
    }

    const preview = {
      directory: root,
      olderThanDays,
      confirm,
      files: candidates,
      totalSize: candidates.reduce((sum, file) => sum + file.size, 0),
      deletedCount: 0,
      deletedSize: 0,
    };

    this.emit("cleanup-preview", preview);

    let deletedCount = 0;
    let deletedSize = 0;

    if (confirm) {
      for (const file of candidates) {
        await fs.unlink(file.path);
        deletedCount += 1;
        deletedSize += file.size;
        this.emit("file-deleted", {
          file,
          processed: deletedCount,
          total: candidates.length,
        });
      }
    }

    const result = {
      directory: root,
      olderThanDays,
      confirm,
      files: candidates,
      totalSize: candidates.reduce((sum, file) => sum + file.size, 0),
      deletedCount,
      deletedSize,
    };

    this.emit("cleanup-complete", result);
    return result;
  }
}
