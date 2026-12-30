const test=require('node:test'),assert=require('node:assert/strict')
const {endpoint,context}=require('../src/utils/qwen-config')
test('default and custom workspace',()=>{
 assert.equal(endpoint(),'https://dashscope.aliyuncs.com/compatible-mode/v1')
 const base='https://ws-example.cn-beijing.maas.aliyuncs.com/compatible-mode/v1'
 assert.equal(endpoint(base+'/'),base)
})
test('reject misdirected credentials',()=>{
 for(const value of ['http://dashscope.aliyuncs.com/compatible-mode/v1','https://dashscope.aliyuncs.com.example.org/compatible-mode/v1','https://example.org','https://dashscope.aliyuncs.com/compatible-mode/v1?key=x'])assert.throws(()=>endpoint(value))
})
test('no private context required',()=>assert.match(context(__dirname),/通用/))
