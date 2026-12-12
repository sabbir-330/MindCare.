const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
    saveFile: (name, text) => ipcRenderer.invoke('save-file', { name, text }),
    notify: (title, body) => ipcRenderer.invoke('notify', { title, body })
});
