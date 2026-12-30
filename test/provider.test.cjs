const test=require('node:test'),assert=require('node:assert/strict')
const provider=require('../src/utils/provider')
test('compatible vendor, no audio or image by default',()=>{
 provider.configure({vendor:'custom',key:'demo',root:'https://example.org/v1/chat/completions',model:'text'})
 assert.deepEqual(provider.get(),{base:'https://example.org/v1',key:'demo',dash:false,model:'text',audio:'',vision:''})
})
test('invalid URL or credentials rejected',()=>{
 const cfg={vendor:'custom',model:'demo',key:'demo',root:'https://example.org/v1'}
 for(const x of [{root:'http://example.org'},{vendor:'dash'},{model:''},{key:''},{root:'https://example.org/v1?secret=1'}])assert.throws(()=>provider.configure({...cfg,...x}))
})
test('OpenAI-compatible transcription uses selected endpoint and model',async t=>{
 provider.configure({vendor:'oa',model:'test',key:'demo',root:'https://example.org/v1',audio:'speech'})
 t.mock.method(global,'fetch',async(url,o)=>{
  assert.equal(url,'https://example.org/v1/audio/transcriptions')
  assert.equal(o.body.get('model'),'speech')
  assert.equal(o.body.get('file').type,'audio/wav')
  assert.equal(o.redirect,'error')
  return Response.json({text:'你好'})
 })
 assert.equal(await provider.transcribe(Buffer.alloc(16)),'你好')
})
