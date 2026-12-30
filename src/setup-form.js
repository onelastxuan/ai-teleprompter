const form=document.querySelector('form'),fields=form.elements
const presets={
 dash:['https://dashscope.aliyuncs.com/compatible-mode/v1','qwen-plus','qwen3-asr-flash','qwen-vl-plus'],
 ds:['https://api.deepseek.com/v1','deepseek-chat','',''],
 oa:['https://api.openai.com/v1','gpt-4o-mini','whisper-1','gpt-4o-mini'],
 custom:['','','','']
}
fields.vendor.onchange=()=>{
 const preset=presets[fields.vendor.value]
 ;['root','model','audio','vision'].forEach((name,i)=>fields[name].value=preset[i])
 fields.key.value=''
}
fields.root.oninput=()=>fields.key.value=''
fields.vendor.onchange()
form.onsubmit=async e=>{
 e.preventDefault()
 const output=form.querySelector('output')
 try{
  output.textContent=await window.assistant.configure(Object.fromEntries(new FormData(form)))
  if(!output.textContent)fields.key.value=''
 }catch{output.textContent='启动未完成，请重新打开程序'}
}
