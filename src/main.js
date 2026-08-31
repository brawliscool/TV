const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const VIDEO_EXTENSIONS = new Set(['.mp4', '.mkv', '.avi', '.mov', '.m4v', '.webm']);
const BOOK_EXTENSIONS = new Set(['.pdf', '.epub', '.mobi', '.azw3', '.cbz', '.cbr']);

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 980,
    minHeight: 680,
    backgroundColor: '#0b0f14',
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.loadFile(path.join(__dirname, 'index.html'));
}

function cleanTitle(fileName) {
  const ext = path.extname(fileName);
  return path.basename(fileName, ext)
    .replace(/[._]+/g, ' ')
    .replace(/\b(480p|720p|1080p|2160p|4k|x264|x265|h264|h265|hevc|bluray|web[- ]?dl|webrip|hdr|dvdrip)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyVideo(fileName) {
  const name = cleanTitle(fileName);
  const episodeMatch = name.match(/\bS(\d{1,2})E(\d{1,3})\b/i) || name.match(/\b(\d{1,2})x(\d{1,3})\b/i);
  if (episodeMatch) {
    return {
      type: 'show',
      season: Number(episodeMatch[1]),
      episode: Number(episodeMatch[2]),
      title: name.replace(episodeMatch[0], '').replace(/[-–—]+$/g, '').trim()
    };
  }
  return { type: 'movie', title: name };
}

function scanDirectory(root) {
  const items = [];

  function walk(dir) {
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        continue;
      }

      const ext = path.extname(entry.name).toLowerCase();
      if (!VIDEO_EXTENSIONS.has(ext) && !BOOK_EXTENSIONS.has(ext)) continue;

      const stat = fs.statSync(fullPath);
      if (VIDEO_EXTENSIONS.has(ext)) {
        const info = classifyVideo(entry.name);
        items.push({
          id: fullPath,
          path: fullPath,
          fileName: entry.name,
          title: info.title || cleanTitle(entry.name),
          type: info.type,
          season: info.season || null,
          episode: info.episode || null,
          extension: ext.slice(1).toUpperCase(),
          size: stat.size,
          modifiedAt: stat.mtimeMs
        });
      } else {
        items.push({
          id: fullPath,
          path: fullPath,
          fileName: entry.name,
          title: cleanTitle(entry.name),
          type: 'book',
          extension: ext.slice(1).toUpperCase(),
          size: stat.size,
          modifiedAt: stat.mtimeMs
        });
      }
    }
  }

  walk(root);
  return items;
}

ipcMain.handle('library:choose-folder', async () => {
  const result = await dialog.showOpenDialog({ properties: ['openDirectory'] });
  if (result.canceled || !result.filePaths[0]) return null;
  const folder = result.filePaths[0];
  return { folder, items: scanDirectory(folder) };
});

ipcMain.handle('library:rescan', async (_event, folder) => {
  if (!folder || !fs.existsSync(folder)) return [];
  return scanDirectory(folder);
});

ipcMain.handle('library:open', async (_event, filePath) => {
  if (!filePath) return false;
  const error = await shell.openPath(filePath);
  return !error;
});

ipcMain.handle('library:reveal', async (_event, filePath) => {
  if (!filePath) return false;
  shell.showItemInFolder(filePath);
  return true;
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
