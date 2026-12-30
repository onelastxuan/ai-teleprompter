const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('liveUpgrade', {
    get: () => ipcRenderer.invoke('live-upgrade-get'),
    open: () => ipcRenderer.invoke('live-upgrade-action'),
    onUpdate: callback => {
        ipcRenderer.on('live-upgrade-update', (_event, payload) => callback(payload));
    },
});
