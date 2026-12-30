const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('assistant',{configure:opts=>ipcRenderer.invoke('assistant:configure',opts)})
