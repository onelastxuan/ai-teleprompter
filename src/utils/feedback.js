const { app, ipcMain } = require('electron');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { apiUrl, backendApiBase } = require('./backend-config');

const MAX_QUERY_CHARS = 5000;

function formatOs() {
    const platform = process.platform;
    const version = (typeof process.getSystemVersion === 'function' ? process.getSystemVersion() : '') || os.release();
    const arch = os.arch();
    const name = platform === 'darwin' ? 'macOS' : platform === 'win32' ? 'Windows' : platform === 'linux' ? 'Linux' : platform;
    return `${name} ${version} (${arch})`.slice(0, 120);
}

function setupFeedbackIpc(cloudAuth, getMainWindow) {
    const trustedUrl = pathToFileURL(path.join(__dirname, '../index.html')).href;
    const trusted = event => {
        const win = getMainWindow();
        return (
            win &&
            !win.isDestroyed() &&
            event.sender === win.webContents &&
            event.senderFrame === win.webContents.mainFrame &&
            event.senderFrame.url === trustedUrl
        );
    };

    ipcMain.handle('feedback:meta', async event => {
        if (!trusted(event)) return { success: false, error: 'Feedback is unavailable in this window.' };
        return {
            success: true,
            data: {
                os: formatOs(),
                appVersion: app.getVersion(),
            },
        };
    });

    ipcMain.handle('feedback:submit', async (event, payload) => {
        if (!trusted(event)) return { success: false, error: 'Feedback is unavailable in this window.' };
        try {
            if (!backendApiBase) throw new Error('Feedback service is not configured in this build.');
            const query = typeof payload?.query === 'string' ? payload.query.trim() : '';
            if (!query) throw new Error('Enter your feedback before sending.');
            if (query.length > MAX_QUERY_CHARS) throw new Error(`Feedback must be under ${MAX_QUERY_CHARS.toLocaleString()} characters.`);

            let token = null;
            try {
                token = await cloudAuth.accessToken();
            } catch {
                token = null;
            }

            const body = {
                query,
                os: formatOs(),
                appVersion: app.getVersion(),
            };
            if (!token && typeof payload?.email === 'string' && payload.email.trim()) {
                body.email = payload.email.trim();
            }

            const headers = { 'Content-Type': 'application/json' };
            if (token) headers.Authorization = `Bearer ${token}`;

            let response;
            try {
                response = await fetch(apiUrl('/v1/feedback'), {
                    method: 'POST',
                    headers,
                    body: JSON.stringify(body),
                    redirect: 'error',
                    signal: AbortSignal.timeout(20000),
                });
            } catch {
                throw new Error('Could not reach server. Check your connection and try again.');
            }

            const data = await response.json().catch(() => null);
            if (!response.ok) {
                throw new Error(data?.error?.message || 'Could not send feedback. Please try again.');
            }
            return { success: true, data: { id: data?.id || null } };
        } catch (error) {
            return { success: false, error: error.message || 'Could not send feedback. Please try again.' };
        }
    });
}

module.exports = { setupFeedbackIpc };
