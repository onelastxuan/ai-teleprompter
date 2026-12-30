const {endpoint}=require('./qwen-config')
let active
function configure({key,root,vendor,model,audio='',vision=''}){
 if(!key?.trim()||/\s/.test(key.trim())||!model?.trim())throw Error('请检查模型名和密钥')
 let url
 try{url=new URL(root.trim())}catch{throw Error('请填写完整的接口地址')}
 if(url.username||url.password||url.hash||url.search||url.protocol!=='https:'&&!(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)))throw Error('请使用 HTTPS 接口或本机服务')
 const base=url.href.replace(/\/+$/,'').replace(/\/chat\/completions$/,'')
 active={key:key.trim(),base:vendor==='dash'?endpoint(base):base,dash:vendor==='dash',model:model.trim(),audio:audio.trim(),vision:vision.trim()}
}
function get(){
 if(!active)configure({key:process.env.DASHSCOPE_API_KEY,root:endpoint(process.env.DASHSCOPE_BASE_URL),vendor:'dash',model:'qwen-plus',audio:'qwen3-asr-flash',vision:'qwen-vl-plus'})
 return active
}
async function transcribe(pcm){
 const {audio,base,key}=get()
 const body=new FormData()
 body.append('model',audio)
 body.append('file',new Blob([pcm],{type:'audio/wav'}),'question.wav')
 const res=await fetch(base+'/audio/transcriptions',{method:'POST',headers:{Authorization:'Bearer '+key},body,redirect:'error',signal:AbortSignal.timeout(45000)})
 if(!res.ok)throw Error('语音识别 HTTP '+res.status)
 return (await res.json()).text.trim()
}
module.exports={configure,get,transcribe}
