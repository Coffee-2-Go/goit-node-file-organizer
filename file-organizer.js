import process from "node:process";
import readline from "node:readline";
import { Cleanup } from "./lib/cleanup.js";
import { DuplicateFinder } from "./lib/duplicates.js";
import { Organizer, categories } from "./lib/organizer.js";
import { Scanner } from "./lib/scanner.js";
import {
  drawProgressBar,
  formatDaysAgo,
  formatFileSystemError,
  formatSize,
} from "./lib/utils.js";

const [command, targetPath, ...args] = process.argv.slice(2);

try {
  switch (command) {
    case "scan":
      await runScan(targetPath);
      break;
    case "duplicates":
      await runDuplicates(targetPath);
      break;
    case "organize":
      await runOrganize(targetPath, args);
      break;
    case "cleanup":
      await runCleanup(targetPath, args);
      break;
    default:
      printUsage();
      process.exit(1);
  }
} catch (error) {
  console.error(formatFileSystemError(error, error.targetPath ?? targetPath));
  process.exit(1);
}

async function runScan(directory) {
  requirePath(directory, "Usage: npm run scan -- <path>");

  const scanner = new Scanner();
  scanner.on("scan-start", ({ directory: scanDirectory }) => {
    console.log(`Scanning: ${scanDirectory}`);
  });
  scanner.on("file-found", ({ processed, total }) => {
    writeProgress("Processing", processed, total);
  });
  scanner.on("scan-complete", printScanReport);

  await scanner.scan(directory);
}

async function runDuplicates(directory) {
  requirePath(directory, "Usage: npm run duplicates -- <path>");

  const finder = new DuplicateFinder();
  finder.on("search-start", ({ directory: searchDirectory }) => {
    console.log(`Searching for duplicates in: ${searchDirectory}`);
  });
  finder.on("file-processed", ({ processed, total }) => {
    writeProgress("Calculating hashes", processed, total);
  });
  finder.on("duplicates-found", printDuplicatesReport);

  await finder.find(directory);
}

async function runOrganize(sourceDirectory, args) {
  requirePath(sourceDirectory, "Usage: npm run organize -- <source> --output <target>");
  const outputDirectory = getOptionValue(args, "--output");

  if (!outputDirectory) {
    throw new Error("Missing required --output <target> option");
  }

  const organizer = new Organizer();
  organizer.on("organize-start", ({ source, output }) => {
    console.log(`Organizing: ${source}`);
    console.log(`Target: ${output}`);
    console.log("\nCreating folders...");
    for (const category of Object.keys(categories)) {
      console.log(`Created ${category}/`);
    }
  });
  organizer.on("copy-complete", ({ processed, total }) => {
    writeProgress("Copying files", processed, total);
  });
  organizer.on("copy-error", ({ sourcePath, error }) => {
    console.error(`Could not copy ${sourcePath}: ${error.message}`);
  });
  organizer.on("organize-complete", printOrganizeReport);

  await organizer.organize(sourceDirectory, outputDirectory);
}

async function runCleanup(directory, args) {
  requirePath(directory, "Usage: npm run cleanup -- <path> --older-than <days> [--confirm]");
  const olderThanDays = getOptionValue(args, "--older-than");
  const confirm = args.includes("--confirm");

  const cleanup = new Cleanup();
  cleanup.on("cleanup-start", ({ directory: cleanupDirectory, olderThanDays: days }) => {
    console.log(`Cleanup: ${cleanupDirectory}`);
    console.log(`Looking for files older than ${days} days...\n`);
  });
  cleanup.on("cleanup-preview", printCleanupPreview);
  cleanup.on("file-deleted", ({ processed, total }) => {
    writeProgress("Deleting", processed, total);
  });
  cleanup.on("cleanup-complete", printCleanupComplete);

  await cleanup.cleanup(directory, { olderThanDays, confirm });
}

function printScanReport(stats) {
  endProgress();
  console.log("\nScan Results:");
  console.log("------------------------------");
  console.log(`Total files: ${stats.totalFiles}`);
  console.log(`Total size: ${formatSize(stats.totalSize)}`);

  console.log("\nBy File Type:");
  const fileTypes = [...stats.byType.entries()].sort(
    ([, a], [, b]) => b.totalSize - a.totalSize,
  );
  for (const [extension, data] of fileTypes) {
    console.log(`${extension} ${data.count} files ${formatSize(data.totalSize)}`);
  }

  console.log("\nFile Age:");
  console.log(`Last 7 days: ${stats.age.last7Days} files`);
  console.log(`Last 30 days: ${stats.age.last30Days} files`);
  console.log(`Older than 90: ${stats.age.olderThan90Days} files`);

  console.log("\nLargest files:");
  stats.largestFiles.forEach((file, index) => {
    console.log(`${index + 1}. ${file.name} ${formatSize(file.size)}`);
  });

  if (stats.oldestFile) {
    console.log(
      `\nOldest file: ${stats.oldestFile.name} (modified ${formatDaysAgo(
        stats.oldestFile.mtime,
      )} days ago)`,
    );
  }
}

function printDuplicatesReport(result) {
  endProgress();
  console.log(
    `\nFound ${result.groups.length} duplicate groups (${formatSize(
      result.totalWastedSize,
    )} wasted):`,
  );

  result.groups.forEach((group, index) => {
    console.log("\n------------------------------");
    console.log(
      `Group ${index + 1} (${group.copyCount} copies, ${formatSize(
        group.fileSize,
      )} each):`,
    );
    console.log(`SHA-256: ${group.hash}`);
    for (const file of group.files) {
      console.log(file.path);
    }
    console.log(`Wasted space: ${formatSize(group.wastedSize)}`);
  });

  console.log("\n------------------------------");
  console.log(`Total wasted space: ${formatSize(result.totalWastedSize)}`);
}

function printOrganizeReport(result) {
  endProgress();
  console.log("\nOrganization complete!");
  console.log("\nSummary:");

  for (const [category, data] of Object.entries(result.summary)) {
    console.log(`${category}: ${data.count} files -> ${data.directory}`);
  }

  console.log(`\nTotal copied: ${result.totalFiles} files (${formatSize(result.totalSize)})`);
}

function printCleanupPreview(result) {
  endProgress();
  console.log(`Found ${result.files.length} files to delete:`);

  for (const file of result.files.slice(0, 20)) {
    console.log("\n------------------------------");
    console.log(file.path);
    console.log(`Size: ${formatSize(file.size)}`);
    console.log(
      `Modified: ${file.daysOld} days ago (${file.mtime.toISOString().slice(0, 10)})`,
    );
  }

  if (result.files.length > 20) {
    console.log(`\n... (${result.files.length - 20} more files)`);
  }

  console.log("\n------------------------------");
  console.log(`Total: ${result.files.length} files (${formatSize(result.totalSize)})`);

  if (!result.confirm) {
    console.log("\nDRY RUN MODE: No files were deleted.");
    console.log("To actually delete these files, run with --confirm flag.");
    return;
  }

  console.log(
    `\nDELETING ${result.files.length} files (${formatSize(
      result.totalSize,
    )}). This action cannot be undone!`,
  );
}

function printCleanupComplete(result) {
  if (!result.confirm) return;

  endProgress();
  console.log(
    `Cleanup complete! Deleted: ${result.deletedCount} files (${formatSize(
      result.deletedSize,
    )} free)`,
  );
}

function getOptionValue(args, optionName) {
  const index = args.indexOf(optionName);
  return index === -1 ? undefined : args[index + 1];
}

function requirePath(directory, usage) {
  if (!directory) {
    throw new Error(`Path to directory not specified. ${usage}`);
  }
}

function writeProgress(label, current, total) {
  if (!process.stdout.isTTY) {
    if (current === total) {
      console.log(`${label}... ${drawProgressBar(current, total)}`);
    }
    return;
  }

  readline.clearLine(process.stdout, 0);
  readline.cursorTo(process.stdout, 0);
  process.stdout.write(`${label}... ${drawProgressBar(current, total)}`);
}

function endProgress() {
  if (process.stdout.isTTY) {
    process.stdout.write("\n");
  }
}

function printUsage() {
  console.log("Usage:");
  console.log("  npm run scan -- <path>");
  console.log("  npm run duplicates -- <path>");
  console.log("  npm run organize -- <source> --output <target>");
  console.log("  npm run cleanup -- <path> --older-than <days> [--confirm]");
}
