import { EventEmitter } from "node:events";
import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { collectFiles } from "./utils.js";

export class DuplicateFinder extends EventEmitter {
  async find(directory) {
    const root = path.resolve(directory);
    this.emit("search-start", { directory: root });

    const filePaths = await collectFiles(root);
    const hashes = new Map();
    let processed = 0;

    for (const filePath of filePaths) {
      const [hash, stats] = await Promise.all([
        calculateHash(filePath),
        fsp.stat(filePath),
      ]);
      const group = hashes.get(hash) ?? [];

      group.push({
        path: filePath,
        size: stats.size,
      });
      hashes.set(hash, group);

      processed += 1;
      this.emit("file-processed", {
        file: filePath,
        processed,
        total: filePaths.length,
      });
    }

    const duplicateGroups = [...hashes.entries()]
      .filter(([, files]) => files.length > 1)
      .map(([hash, files]) => ({
        hash,
        files,
        copyCount: files.length,
        fileSize: files[0]?.size ?? 0,
        wastedSize: (files.length - 1) * (files[0]?.size ?? 0),
      }));

    const totalWastedSize = duplicateGroups.reduce(
      (sum, group) => sum + group.wastedSize,
      0,
    );

    const result = {
      directory: root,
      totalFiles: filePaths.length,
      groups: duplicateGroups,
      totalWastedSize,
    };

    this.emit("duplicates-found", result);
    return result;
  }
}

function calculateHash(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);

    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}
