import { EventEmitter } from "node:events";
import fs from "node:fs/promises";
import path from "node:path";
import { collectFiles, formatDaysAgo, getExtension } from "./utils.js";

export class Scanner extends EventEmitter {
  async scan(directory) {
    const root = path.resolve(directory);
    this.emit("scan-start", { directory: root });

    const filePaths = await collectFiles(root);
    const stats = {
      directory: root,
      totalFiles: 0,
      totalSize: 0,
      byType: new Map(),
      age: {
        last7Days: 0,
        last30Days: 0,
        olderThan90Days: 0,
      },
      largestFiles: [],
      oldestFile: null,
    };

    for (const filePath of filePaths) {
      const fileStats = await fs.stat(filePath);
      const fileData = {
        path: filePath,
        name: path.basename(filePath),
        size: fileStats.size,
        mtime: fileStats.mtime,
        daysOld: formatDaysAgo(fileStats.mtime),
      };

      stats.totalFiles += 1;
      stats.totalSize += fileData.size;

      const extension = getExtension(filePath);
      const typeStats = stats.byType.get(extension) ?? { count: 0, totalSize: 0 };
      typeStats.count += 1;
      typeStats.totalSize += fileData.size;
      stats.byType.set(extension, typeStats);

      if (fileData.daysOld <= 7) stats.age.last7Days += 1;
      if (fileData.daysOld <= 30) stats.age.last30Days += 1;
      if (fileData.daysOld > 90) stats.age.olderThan90Days += 1;

      stats.largestFiles.push(fileData);
      stats.largestFiles.sort((a, b) => b.size - a.size);
      stats.largestFiles = stats.largestFiles.slice(0, 3);

      if (!stats.oldestFile || fileData.mtime < stats.oldestFile.mtime) {
        stats.oldestFile = fileData;
      }

      this.emit("file-found", {
        file: fileData,
        processed: stats.totalFiles,
        total: filePaths.length,
      });
    }

    this.emit("scan-complete", stats);
    return stats;
  }
}
