# Tier 2. Module 8: Fullstack Back End Development: Node.js

## Homework 01 - File Organizer CLI

### Instruction

#### Installation instructions and basic startup examples

Installation:

```bash
git clone https://github.com/Coffee-2-Go/goit-pythonweb-hw-12.git
cd goit-node-file-organazer
npm install
```

Supported commands:

1. **scan**: scanning a selected directory;

```bash
npm run scan -- /path
```

2. **duplicates**: searching for files with the same content;

```bash
npm run duplicates -- /path
```

3. **organize**: sorting files in a selected directory by their extension;

```bash
npm run organize -- /path --output /new-path
```

4. **cleanup**: finding or removing files older than a specified number of days;

- dry run mode to show old files

```bash
npm run cleanup -- /path --older-than 90
```

- cleanup of the old files

```bash
npm run cleanup -- ./test --older-than 90 --confirm
```

5. **test**: just an echo.

```bash
npm run test
```

More detailed information is provided in the next chapter.

#### Detailed examples of all commands with explanations of arguments and a description of the project structure

The File Organizer project implements the following structure:

```
goit-node-file-organizer/
├── package.json
├── .gitignore
├── README.md
├── file-organizer.js
└── lib/
    ├── scanner.js
    ├── duplicates.js
    ├── organizer.js
    ├── cleanup.js
    └── utils.js
```

- **file-organizer** is the main entry point of the CLI utility.

- **lib/utils.js** contains constants and functions common to several modules that implement CLI-supported commands, such as drawing the progress bar.

- **lib/scanner.js** is the module that implements logic of the `scan` command - recursive scanning of the directory and collection of detailed statistics about files (number, sizes, types, age).

- **lib/duplicates.js** is the module that implements logic of the `duplicates` command is a search for files with the same content by calculating SHA-256 hashes.

- **lib/organizer.js** is the module that implements logic of the `organize` command - copying and sorting files by category (Documents, Images, Archives, Code, Videos, Other).

- **lib/cleanup.js** is the module that implements logic of the `cleanup` command - searching and deleting files older than the specified number of days with support for preview mode (dry run).

### Technical task

#### General description of the application

For each of us, the Downloads directory turns into real chaos.

Hundreds of files with incomprehensible names, duplicates of the same documents, old files that are no longer needed - all this makes finding the right file a real challenge.

This problem can be solved with automation by creating a CLI application in Node.js that will help analyze the state of the directory, find duplicates, organize files by categories and delete obsolete data.

Your task is to create a full-featured `file-organizer` CLI tool that demonstrates the practical application of all the concepts learned in the first module of the course.

#### What needs to be implemented:

1. The `scan` command - recursive scanning of the directory and collection of detailed statistics about files (number, sizes, types, age).
2. The `duplicates` command is a search for files with the same content by calculating SHA-256 hashes.
3. The `organize` command - copying and sorting files by category (Documents, Images, Archives, Code, Videos, Other).
4. The `cleanup` command - searching and deleting files older than the specified number of days with support for preview mode (dry run).
5. `EventEmitter`-based architecture - each command as a separate class with events to track progress.
6. Error handling via `try...catch` for all file operations with specific messages for different error codes.
7. Using streams to efficiently work with large files (>=10 MB) instead of `fs.readFile()` / `fs.copyFile()`.

#### The `scan` command for directory analysis

The command is called as follows:

```bash
node file-organizer.js scan /path/to/directory
```

The `scan` command recursively goes through the specified directory and all its subdirectories, gathering complete statistics about found files. For each file, the program receives information about its size and the date of the last modification. After the scan is complete, a detailed report is displayed in the console.

The report should include the total number of files found and their total size.

Next, the files are grouped by type (extension), and the number of files and the total size are shown for each type. The distribution of files by age is also displayed: how many files were changed in the last 7 days, in the last 30 days, and how many files are older than 90 days.

The top 3 largest files with their sizes and information about the oldest file in the directory are displayed separately.

Output example:

```
📂 Scanning: /Users/student/Downloads
Processing... ████████████████████ 247/247 files

📊 Scan Results:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Total files: 247
Total size: 1.2 GB

By File Type:
.pdf 89 files 456 MB
.zip 23 files 234 MB
.png 67 files 187 MB
.docx 45 files 123 MB
.js 12 files 15 MB
(other) 11 files 50 MB

File Age:
Last 7 days: 45 files
Last 30 days: 89 files
Older than 90: 56 files

Largest files:
1. video_lecture.mp4 450 MB
2. archive_backup.zip 156 MB
3. presentation.pptx 89 MB

Oldest file: old_report.pdf (modified 365 days ago)
```

##### Technical implementation

To scan a directory, use the `fs.readdir()` method with the `recursive: true` option, which automatically traverses all subdirectories. If you want more control over the process, you can implement your own recursive function that calls itself for each subdirectory found.

For each file found, `fs.stat()` must be called to obtain a statistics object. Two critically important properties are taken from this object: `size` (file size in bytes) and `mtime` (time of last modification). To determine the file type, use `path.extname()`, which extracts the extension from the full file path.

To display scanning progress, create a `Scanner` class that inherits from `EventEmitter`. As each file is processed, call `this.emit('file-found', fileData)`, where `fileData` contains information about the file found. When the scan is complete, call `this.emit('scan-complete', statistics)` with the final statistics. This will allow the main part of the application to update the progress bar and show the user how many files have already been processed.

Use `Map` or regular JavaScript objects to group data. For example, create a `Map<extension, {count, totalSize}>` to store statistics by file type. This will allow you to easily count the number of files of each type and their total size.

#### The `duplicates` command to search for duplicates

The command is called as follows:

```bash
node file-organizer.js duplicates /path/to/directory
```

The `duplicates` command finds files with exactly the same content, even if their names are different. This is possible by computing a SHA-256 cryptographic hash for each file.

Files with the same hash have identical content, so they are duplicates.

After the scan is complete, the program groups the found duplicates and shows how much disk space is wasted by storing them. For each group of duplicates, a hash of the file, a list of all copies with their full paths, and a calculation of "spent" space are displayed.

The wasted space is calculated as the file size multiplied by the number of redundant copies (total number minus one original).

Output example:

```
🔍 Searching for duplicates in: /Users/student/Downloads
Calculating hashes... ████████████████████ 247/247 files

Found 3 duplicate groups (8.7 MB wasted):

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Group 1 (3 copies, 3.2 MB each):
SHA-256: a3f2e1b8c4d5...

📄 Downloads/lecture.pdf
📄 Downloads/lecture(1).pdf
📄 Downloads/backup/lecture_copy.pdf

Wasted space: 6.4 MB

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Group 2 (2 copies, 1.5 MB each):
SHA-256: b8c4d2a7f3e1...

📄 Downloads/image.png
📄 Downloads/screenshots/image(1).png

Wasted space: 1.5 MB

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Group 3 (2 copies, 0.4 MB each):
SHA-256: c7d5e9a2b1f4...

📄 Downloads/report.docx
📄 Downloads/old/report_backup.docx

Wasted space: 0.4 MB

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
💾 Total wasted space: 8.7 MB
```

##### Technical implementation

To calculate the hash, use the `crypto` module and its `createHash('sha256')` method. It is critical not to use `fs.readFile()` to read files, because large files do not fit in RAM.

Instead, use `fs.createReadStream()`, which reads the file in chunks.

This is how the hash calculation works via stream. First you create a hash object via `crypto.createHash('sha256')`. Next, create a readable stream for the file. Each time the stream reads another chunk of data, you pass it to the hash via the `update()` method.

When the stream reaches the end of the file, the `'end'` event fires and you can get the final hash via the `digest('hex')` method, which returns the hash as a hex string.

An example of a function to calculate a hash:

```JS
import crypto from 'crypto';
import fs from 'fs';

function calculateHash(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);

    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}
```

The function returns a `Promise` because the hash calculation process is asynchronous. You subscribe to stream events: `'data'` is called for each chunk (and we update the hash), `'end'` means success (and we return the final hash), `'error'` means an error (and we reject it with reject).

After calculating hashes for all files, group them by hash value. Use the `Map<hash, Array<filePath>>` data structure. If the array of paths for a particular hash contains more than one element, duplicates are found. Show only those groups where `filePaths.length > 1`.

Implement a class `DuplicateFinder` that extends `EventEmitter` with events `'file-processed'` to update the progress of the hash calculation and `'duplicates-found'` to display the final results.

#### The `organize` command to sort files by category

The command is called as follows:

```bash
node file-organizer.js organize /source/directory --output /target/directory
```

The `organize` command copies files from the source directory to the target directory, sorting them by category into separate directories. Categories are defined based on the file extension.

It is important that the original files are kept in their places - the command does not delete anything from the source directory.

In the target directory, directories are created for each category: Documents, Images, Archives, Code, Videos, and Other. Files with unknown extensions fall into the Other category.

After copying is complete, summary statistics about the number of files in each category are displayed.

Output example:

```
📦 Organizing: /Users/student/Downloads
Target: /Users/student/Organized

Creating folders...
✓ Documents/
✓ Images/
✓ Archives/
✓ Code/
✓ Videos/
✓ Other/

Copying files... ██████████████████████ 247/247

✅ Organization complete!

Summary:
Documents: 134 files → Organized/Documents/
Images: 67 files → Organized/Images/
Archives: 23 files → Organized/Archives/
Code: 12 files → Organized/Code/
Videos: 8 files → Organized/Videos/
Other: 3 files → Organized/Other/

Total copied: 247 files (1.2 GB)
```

##### Technical implementation

First define the mapping of extensions to categories.

Create an object where keys are category names and values are arrays of extensions:

```JS
const categories = {
  Documents: ['.pdf', '.docx', '.doc', '.txt', '.md', '.xlsx', '.pptx'],
  Images: ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.bmp'],
  Archives: ['.zip', '.rar', '.tar', '.gz', '.7z'],
  Code: ['.js', '.py', '.java', '.cpp', '.html', '.css', '.json'],
  Videos: ['.mp4', '.avi', '.mkv', '.mov', '.webm'],
  Other: []
};
```

The Other category is for all unrecognized extensions.

When you define a category for a file, you extract its extension via `path.extname()` and then look up which array it's in. If the extension is not found in any category, the file goes to Other.

Before copying the files, create all category directories in the target directory. Use `fs.mkdir(path, { recursive: true })` with the `recursive` option, which automatically creates all intermediate directories in the path if they do not exist. This is important because otherwise an attempt to create a subdirectory will result in an error if the parent directory does not already exist.

To copy files, use two different approaches depending on the size of the file. Copy small files (less than 10 MB) via `fs.copyFile(source, target)` - this is a simple and fast method for small amounts of data.

Copy large files (10 MB or more) via streams using `pipeline()`:

```JS
import { pipeline } from 'stream/promises';
import fs from 'fs';

await pipeline(
  fs.createReadStream(sourcePath),
  fs.createWriteStream(targetPath)
);
```

Why exactly?

The `fs.copyFile()` method is useful for small files, but it loads the entire file into memory before copying. For a large video file of 500 MB, this means the consumption of 500 MB of RAM. Streams solve this problem by processing the file in small chunks.

The `pipeline()` function from the `stream/promises` module handles backpressure and errors automatically, making it the best choice for copying large files.

If a file with that name already exists in the target directory, do not overwrite it. Instead, suffix the name with a number: `file.pdf` → `file(1).pdf` → `file(2).pdf` and so on, as the operating system does. To do this, check for the existence of the file via `fs.access()` or `fs.stat()`, and if the file exists, generate a new name with the next sequence number.

Create a class `Organizer` that extends `EventEmitter` with events `'copy-start'` (when file copying starts), `'copy-complete'` (when file is successfully copied) and `'copy-error'` (if an error occurs). This will show a progress bar and update statistics in real time.

#### The `cleanup` command to delete old files

Commands are called as follows.

To show a list of old files without deleting them (dry run mode)

```bash
node file-organizer.js cleanup /path/to/directory --older-than 90
```

But show the list and automatically delete with confirmation

```bash
node file-organizer.js cleanup /path/to/directory --older-than 90 --confirm
```

The `cleanup` command finds files older than the specified number of days and optionally deletes them. The age of a file is determined by the date of the last modification. If the command is called without the `--confirm` flag, it only shows a list of files that can be deleted, but does not actually delete them (this is called "dry run mode"). If the `--confirm` flag is present, the files will be deleted after the list is displayed.

This behavior makes the team more secure. The user can first preview what exactly will be deleted, and only then perform the actual deletion.

This prevents accidental loss of important data.

Example of output without `--confirm` (dry run)

```
🧹 Cleanup: /Users/student/Downloads
Looking for files older than 90 days...

Found 45 files to delete:

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
old_report.pdf
Size: 2.3 MB
Modified: 120 days ago (2024-09-05)

ancient_screenshot.png
Size: 0.8 MB
Modified: 365 days ago (2023-01-05)

backup_2023.zip
Size: 45 MB
Modified: 180 days ago (2023-07-08)

... (42 more files)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Total: 45 files (156 MB)

⚠️ DRY RUN MODE: No files were deleted.
To actually delete these files, run with --confirm flag.
```

Example output from `--confirm`

```
🧹 Cleanup: /Users/student/Downloads
Looking for files older than 90 days...

Found 45 files to delete:

... (list of files) ...

⚠️ DELETING 45 files (156 MB). This action cannot be undone!

Deleting... ████████████████████ 45/45

✅ Cleanup complete!
Deleted: 45 files (156 MB free)
```

##### Technical implementation

To parse command line arguments, use `process.argv`. The `process.argv` structure looks like this: the first element is the path to Node.js, the second is the path to your script, the third and so on are the arguments passed by the user. So, if the command is called as `node file-organizer.js cleanup /path --older-than 90 --confirm`, then `process.argv[2]` will be `'cleanup'`, `process.argv[3]` will be `'/path'`, followed by flags.

For each file, get the statistics via `fs.stat(filePath)`. From the statistics object, take the `mtime` (modification time) property - this is a Date object indicating the time of the last modification of the file.

Calculate the age of a file in days:

```JS
const stats = await fs.stat(filePath);
const fileAge = Date.now() - stats.mtime.getTime();
const daysOld = fileAge / (1000 * 60 * 60 * 24);

if (daysOld > threshold) {
  // add the file to the list for deletion
}
```

Here, `Date.now()` returns the current time in milliseconds since January 1, 1970, and `stats.mtime.getTime()` returns the modification time of the file in the same format. The difference gives the age of the file in milliseconds. Divide by 1000 (seconds), then by 60 (minutes), then by 60 (hours), then by 24 (days) to get the age in days.

If the `--confirm` flag is not present, only list the files and summary statistics, then show a message about dry run mode. If the `--confirm` flag is present, perform the actual unlink via `fs.unlink(filePath)` for each file in the list.

Create a class `Cleanup` that extends `EventEmitter` with events `'file-found'` (when a file to be deleted is found), `'file-deleted'` (when a file is successfully deleted) and `'cleanup-complete'` (when all operations are completed). This will show the progress of the removal and update the processed files counter.

#### The project structure

Organize your code into a logical file and directory structure. The root directory of the project will be `goit-node-file-organizer/`, where all the application files will be stored.

At the root of the project should be files `package.json` (with project configuration and dependencies), `.gitignore` (to exclude redundant files from Git), `README.md` (with documentation) and `file-organizer.js` (entry point to the program).

Create a subdirectory of `lib/` to store individual modules for each command. The file `lib/scanner.js` contains the implementation of the `scan` command, `lib/duplicates.js` the `duplicates` command, `lib/organizer.js` the `organize` command, and `lib/cleanup.js` the `cleanup` command.

The complete structure looks like this:

```
goit-node-file-organizer/
├── package.json
├── .gitignore
├── README.md
├── file-organizer.js
└── lib/
    ├── scanner.js
    ├── duplicates.js
    ├── organizer.js
    └── cleanup.js
```

The `package.json` file must contain the correct structure with fields `name`, `version` and necessarily `"type": "module"` to enable ES Modules support (import/export instead of require). Also add npm scripts for convenient command calling:

```json
{
  "name": "file-organizer",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "scan": "node file-organizer.js scan",
    "duplicates": "node file-organizer.js duplicates",
    "organize": "node file-organizer.js organize",
    "cleanup": "node file-organizer.js cleanup"
  }
}
```

Now, instead of the long `node file-organizer.js scan /path command`, you can call `npm run scan -- /path`. Double hyphen `--` passes all subsequent arguments directly to the script.

#### Error handling

All operations with the file system can end with an error, so be sure to wrap them in `try...catch` blocks. Node.js uses error codes to identify the type of problem, and you can provide an understandable explanation to the user based on that code.

An example of proper error handling:

```JS
try {
  const files = await fs.readdir(directory);
  // file processing
} catch (error) {
  if (error.code === 'ENOENT') {
    console.error(`❌ Error: Directory not found: ${directory}`);
  } else if (error.code === 'EACCES') {
    console.error(`❌ Error: Permission denied: ${directory}`);
  } else {
    console.error(`❌ Unexpected error: ${error.message}`);
  }
  process.exit(1);
}
```

Notice the call to `process.exit(1)` after the error is thrown. An exit code of 1 tells the operating system that the program terminated with an error.

This is important if your script is called from other scripts or automation systems - they will be able to determine what went wrong and react accordingly.

#### Using EventEmitter

Each command must be implemented as a class that inherits from `EventEmitter`. This allows for a clear separation between business logic (what is happening) and presentation (how to show progress to the user).

Here is an example of the structure of the `Scanner` class:

```JS
import { EventEmitter } from 'events';
import fs from 'fs/promises';

class Scanner extends EventEmitter {
  async scan(directory) {
    this.emit('scan-start', { directory });

    const files = await fs.readdir(directory, { recursive: true });

    for (const file of files) {
      const stats = await fs.stat(file);
      this.emit('file-found', { path: file, size: stats.size });
    }

    this.emit('scan-complete', { totalFiles: files.length });
  }
}
```

In the main `file-organizer.js` file, you create an instance of the class and subscribe to its events:

```JS
const scanner = new Scanner();

scanner.on('scan-start', (data) => {
  console.log(`📂 Scanning: ${data.directory}`);
});

scanner.on('file-found', (data) => {
  // update the progress bar
});

scanner.on('scan-complete', (data) => {
  console.log(`Found ${data.totalFiles} files`);
});

await scanner.scan('/path/to/directory');
```

This architecture makes the code modular and easy for future testing. The `Scanner` class is only responsible for scanning - it does not know how to output data to the console or draw a progress bar.

This makes it possible to reuse the same class in different contexts, such as in an application GUI or a web server.

#### Additional technical details

##### Parsing command line arguments

For basic parsing, `process.argv` is enough, but if you want to make the interface more professional, you can use the `commander` or `yargs` libraries.

They automatically generate help (`--help`), validate arguments, and provide a convenient API for working with options.

Example with `commander`:

```JS
import { Command } from 'commander';

const program = new Command();

program
  .name('file-organizer')
  .description('CLI tool to organize files')
  .version('1.0.0');

program
  .command('scan <directory>')
  .description('Scan directory and show statistics')
  .action((directory) => {
    // perform scan
});

program.parse();
```

However, the use of such libraries is not mandatory for this task. Basic parsing through `process.argv` is enough to demonstrate your skills.

##### Formatting file sizes

It is better to display the file sizes in a human-friendly format: instead of "1234567890 bytes", display "1.2 GB".

Write a helper function that converts bytes to MB or GB:

```JS
function formatSize(bytes) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  } else if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  } else {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
}
```

##### Progress bar in the console

Simple ASCII characters can be used to show the progress of file processing. For example, the progress bar can be drawn with `█` symbols:

```JS
function drawProgressBar(current, total, width = 20) {
  const percentage = current / total;
  const filled = Math.round(percentage * width);
  const bar = '█'.repeat(filled) + '░'.repeat(width - filled);
  return `${bar} ${current}/${total}`;
}
```

Calling `drawProgressBar(123, 247)` will return a string of type `███████████░░░░░░░░░ 123/247`.
