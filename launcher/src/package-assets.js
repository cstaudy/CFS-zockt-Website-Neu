"use strict";

const { cp, mkdir, readFile, readdir, stat } = require("node:fs/promises");
const path = require("node:path");
const { createHash } = require("node:crypto");

async function listFiles(directory, relative = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const childRelative = path.join(relative, entry.name);
    const absolute = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Unexpected renderer symlink: ${childRelative}`);
    if (entry.isDirectory()) files.push(...await listFiles(absolute, childRelative));
    else if (entry.isFile()) files.push(childRelative);
  }
  return files;
}

async function sha256(file) {
  return createHash("sha256").update(await readFile(file)).digest("hex");
}

async function stageLauncherBrandAsset(repoRoot, packageResourcesDirectory) {
  const relativePath = path.join("codex_handover", "brand", "cfs-zockt-mark-clean.png");
  const source = path.join(repoRoot, relativePath);
  const destination = path.join(packageResourcesDirectory, relativePath);
  await mkdir(path.dirname(destination), { recursive: true });
  await cp(source, destination, { errorOnExist: true, force: false });
  if (await sha256(source) !== await sha256(destination)) {
    throw new Error("Packaged CFS brand mark does not match the repository master asset.");
  }
  return relativePath;
}

function referencedPaths(content, extension) {
  if (extension === ".html") {
    return [...content.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map(match => match[1]);
  }
  if (extension === ".css") {
    return [...content.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)].map(match => match[1].trim());
  }
  return [];
}

async function verifyRendererAssets(appDirectory, packageResourcesDirectory = path.dirname(appDirectory)) {
  const rendererRoot = path.join(appDirectory, "renderer");
  const files = await listFiles(rendererRoot);
  const localReferences = [];
  for (const relativeFile of files) {
    const extension = path.extname(relativeFile).toLowerCase();
    if (extension !== ".html" && extension !== ".css") continue;
    const absoluteFile = path.join(rendererRoot, relativeFile);
    const content = await readFile(absoluteFile, "utf8");
    for (const reference of referencedPaths(content, extension)) {
      if (!reference || reference.startsWith("#") || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(reference)) continue;
      const cleanReference = decodeURIComponent(reference.split(/[?#]/, 1)[0]);
      const resolved = path.resolve(path.dirname(absoluteFile), cleanReference);
      const relativeToResources = path.relative(packageResourcesDirectory, resolved);
      if (!relativeToResources || relativeToResources === ".." || relativeToResources.startsWith(`..${path.sep}`) || path.isAbsolute(relativeToResources)) {
        throw new Error(`Renderer asset escapes packaged resources: ${reference}`);
      }
      let details;
      try { details = await stat(resolved); }
      catch (error) {
        if (error.code === "ENOENT") throw new Error(`Missing renderer asset: ${relativeFile} -> ${reference}`);
        throw error;
      }
      if (!details.isFile()) throw new Error(`Renderer asset is not a file: ${relativeFile} -> ${reference}`);
      localReferences.push({ source: relativeFile.replaceAll(path.sep, "/"), target: relativeToResources.replaceAll(path.sep, "/") });
    }
  }
  return localReferences;
}

module.exports = { stageLauncherBrandAsset, verifyRendererAssets };
