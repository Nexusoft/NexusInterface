'use strict';

const path = require('path');

function splitCommandParts(command, { platform } = {}) {
  const parts = [];
  let current = '';
  let quote = null;
  let started = false;
  const windows = platform === 'win32';
  const text = String(command || '');

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (windows && char === '\\') {
      let end = index + 1;
      while (text[end] === '\\') end++;
      const count = end - index;
      index = end - 1;
      if (text[end] === '"') {
        // Windows escapes quotes with an odd number of preceding backslashes.
        current += '\\'.repeat(Math.floor(count / 2));
        if (count % 2) {
          current += '"';
          index++;
        }
      } else {
        current += '\\'.repeat(count);
      }
      started = true;
      continue;
    }
    if (quote) {
      if (char === quote) {
        if (windows && text[index + 1] === '"') {
          current += '"';
          index++;
        } else {
          quote = null;
        }
      } else {
        current += char;
      }
      started = true;
    } else if (char === '"' || (!windows && char === "'")) {
      quote = char;
      started = true;
    } else if (/\s/.test(char)) {
      if (started) {
        parts.push(current);
        current = '';
        started = false;
      }
    } else {
      current += char;
      started = true;
    }
  }

  if (quote && platform) return [];
  if (started) parts.push(current);
  return parts;
}

function normalizeProcessPath(value, platform = process.platform) {
  if (typeof value !== 'string' || !value) return '';

  const pathApi = platform === 'win32' ? path.win32 : path.posix;
  let normalized = pathApi.normalize(value);
  const root = pathApi.parse(normalized).root;
  while (
    normalized.length > root.length &&
    normalized.endsWith(pathApi.sep)
  ) {
    normalized = normalized.slice(0, -1);
  }
  return platform === 'win32' ? normalized.toLowerCase() : normalized;
}

function commandUsesDataDir(command, dataDir, platform = process.platform) {
  const parts = splitCommandParts(command, { platform }).slice(1);
  if (platform === 'win32') return argvUsesDataDir(parts, dataDir, platform);

  // ps can display a path with spaces without quoting it. Do not match just
  // its first word when the next word could still be part of the path.
  const candidates = parts.filter(
    (_argument, index) => index === parts.length - 1 || /^-/.test(parts[index + 1])
  );
  return argvUsesDataDir(candidates, dataDir, platform);
}

function argvUsesDataDir(argv, dataDir, platform = process.platform) {
  const normalizedDataDir = normalizeProcessPath(dataDir, platform);
  return Boolean(
    normalizedDataDir &&
      Array.isArray(argv) &&
      argv.some((argument) => {
        const match = String(argument).match(/^[-/]datadir=(.*)$/i);
        return (
          match && normalizeProcessPath(match[1], platform) === normalizedDataDir
        );
      })
  );
}

module.exports = {
  argvUsesDataDir,
  commandUsesDataDir,
  normalizeProcessPath,
  splitCommandParts,
};
