const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tv', {
  chooseFolder: () => ipcRenderer.invoke('library:choose-folder'),
  rescan: (folder) => ipcRenderer.invoke('library:rescan', folder),
  openFile: (filePath) => ipcRenderer.invoke('library:open', filePath),
  revealFile: (filePath) => ipcRenderer.invoke('library:reveal', filePath)
});
