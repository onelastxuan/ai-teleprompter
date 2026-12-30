const fs = require('node:fs');
const path = require('node:path');

function endpoint(value) {
    const url = new URL(value?.trim() || 'https://dashscope.aliyuncs.com/compatible-mode/v1');
    const allowed = /^(?:dashscope(?:-intl|-us)?\.aliyuncs\.com|ws-[a-z0-9-]+\.[a-z0-9-]+\.maas\.aliyuncs\.com)$/i;
    if (url.protocol !== 'https:' || !allowed.test(url.hostname) || url.username || url.password || url.port ||
        url.hash || url.search || !/^\/compatible-mode\/v1\/?$/.test(url.pathname)) {
        throw Error('请检查百炼的 HTTPS 兼容接口地址');
    }
    return url.origin + '/compatible-mode/v1';
}
function context(folder) {
    const file = path.join(folder, 'context.txt');
    if (!fs.existsSync(file)) return '没有提供个人经历。请给出通用答题思路，避免虚构履历。';
    return fs.readFileSync(file, 'utf8').trim() || '请根据问题给出通用答题思路，不虚构履历。';
}
module.exports = { endpoint, context };
