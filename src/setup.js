const {BrowserWindow,ipcMain}=require('electron')
const path=require('node:path')
module.exports=async function configure(){
 const win=new BrowserWindow({width:540,height:700,autoHideMenuBar:true,title:'Boss Intern 提词器',webPreferences:{preload:path.join(__dirname,'setup-preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false}})
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',e=>e.preventDefault())
 let ready
 const result=new Promise(resolve=>{ready=resolve})
 const cleanup=()=>ipcMain.removeHandler('assistant:configure')
 win.once('closed',()=>{cleanup();ready(null)})
 ipcMain.handle('assistant:configure',(event,opts)=>{
  if(event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame)return '窗口无效'
  try{
   require('./utils/provider').configure(opts)
   cleanup()
   ready(win)
   return ''
  }catch(e){return e.message}
 })
 await win.loadFile(path.join(__dirname,'setup.html'))
 return result
}
