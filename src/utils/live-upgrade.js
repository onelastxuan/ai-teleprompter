const { BrowserWindow, ipcMain, screen, shell } = require('electron');
const path = require('node:path');
const { blockZoomKeys } = require('./window-size');
const { dashboardUrl } = require('./backend-config');

const BAR_HEIGHT = 64;
const BAR_GAP = 8;

function resolveBillingUrl(rawUrl) {
    const fallback = `${dashboardUrl}?view=billing`;
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) return fallback;
    try {
        const parsed = new URL(rawUrl);
        const expected = new URL(dashboardUrl);
        if (parsed.origin !== expected.origin) return fallback;
        return parsed.toString();
    } catch {
        return fallback;
    }
}

function sanitizePayload(input) {
    const src = input && typeof input === 'object' ? input : {};
    return {
        title: typeof src.title === 'string' && src.title.trim() ? src.title.trim().slice(0, 120) : 'Free session ending soon',
        subtitle: typeof src.subtitle === 'string' ? src.subtitle.trim().slice(0, 180) : '',
        ctaLabel: typeof src.ctaLabel === 'string' && src.ctaLabel.trim() ? src.ctaLabel.trim().slice(0, 40) : 'Upgrade now',
        url: resolveBillingUrl(src.url),
    };
}

function setupLiveUpgrade(getMainWindow) {
    let panel = null;
    let activePayload = null;

    const close = () => {
        activePayload = null;
        if (panel && !panel.isDestroyed()) panel.close();
    };

    const isPanel = event => panel && !panel.isDestroyed() && event.sender === panel.webContents && event.senderFrame === panel.webContents.mainFrame;

    ipcMain.on('view-changed', (event, view) => {
        if (event.sender === getMainWindow()?.webContents && view !== 'assistant') {
            close();
        }
    });

    ipcMain.on('live-upgrade-hide', event => {
        if (event.sender === getMainWindow()?.webContents) close();
    });

    ipcMain.on('live-upgrade-show', (event, rawPayload) => {
        const main = getMainWindow();
        if (!main || main.isDestroyed() || event.sender !== main.webContents) return;

        const payload = sanitizePayload(rawPayload);
        activePayload = payload;
        const publicPayload = { title: payload.title, subtitle: payload.subtitle, ctaLabel: payload.ctaLabel };

        if (panel && !panel.isDestroyed()) {
            panel.webContents.send('live-upgrade-update', publicPayload);
            if (!panel.isVisible() && main.isVisible() && !main.isMinimized()) {
                panel.showInactive();
            }
            return;
        }

        const getDockedBounds = () => {
            const b = main.getBounds();
            const a = screen.getDisplayMatching(b).workArea;
            const width = Math.min(b.width, a.width);
            const x = Math.round(Math.max(a.x, Math.min(b.x, a.x + a.width - width)));
            const belowY = b.y + b.height + BAR_GAP;
            const y = belowY + BAR_HEIGHT <= a.y + a.height ? belowY : Math.max(a.y, b.y - BAR_HEIGHT - BAR_GAP);
            return { x, y: Math.round(y), width: Math.round(width), height: BAR_HEIGHT };
        };

        const initial = getDockedBounds();
        panel = new BrowserWindow({
            ...initial,
            parent: main,
            frame: false,
            show: false,
            resizable: false,
            minimizable: false,
            maximizable: false,
            fullscreenable: false,
            transparent: true,
            backgroundColor: '#00000000',
            hasShadow: false,
            skipTaskbar: true,
            alwaysOnTop: true,
            webPreferences: {
                preload: path.join(__dirname, 'live-upgrade-preload.js'),
                sandbox: true,
                contextIsolation: true,
                nodeIntegration: false,
            },
        });

        const current = panel;
        current.setContentProtection(true);
        current.setAlwaysOnTop(true, 'screen-saver');
        current.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        if (process.platform === 'darwin') current.setHiddenInMissionControl(true);

        const position = () => {
            if (!current || current.isDestroyed() || main.isDestroyed()) return;
            current.setBounds(getDockedBounds());
        };
        const onHide = () => {
            if (current && !current.isDestroyed() && current.isVisible()) current.hide();
        };
        const onShow = () => {
            if (!activePayload || !current || current.isDestroyed() || main.isDestroyed()) return;
            position();
            if (!current.isVisible()) current.showInactive();
        };

        main.on('move', position);
        main.on('resize', position);
        main.on('hide', onHide);
        main.on('minimize', onHide);
        main.on('show', onShow);
        main.on('restore', onShow);
        main.on('closed', close);

        current.once('closed', () => {
            main.removeListener('move', position);
            main.removeListener('resize', position);
            main.removeListener('hide', onHide);
            main.removeListener('minimize', onHide);
            main.removeListener('show', onShow);
            main.removeListener('restore', onShow);
            main.removeListener('closed', close);
            if (panel === current) panel = null;
        });

        blockZoomKeys(current.webContents);
        current
            .loadFile(path.join(__dirname, '../live-upgrade.html'))
            .then(() => {
                if (!current.isDestroyed() && activePayload && !main.isDestroyed() && main.isVisible() && !main.isMinimized()) {
                    position();
                    current.showInactive();
                }
            })
            .catch(close);
    });

    ipcMain.handle('live-upgrade-get', event => {
        if (!isPanel(event) || !activePayload) return null;
        return { title: activePayload.title, subtitle: activePayload.subtitle, ctaLabel: activePayload.ctaLabel };
    });

    ipcMain.handle('live-upgrade-action', async event => {
        if (!isPanel(event) || !activePayload) return false;
        const target = activePayload.url;
        close();
        await shell.openExternal(target);
        return true;
    });
}

module.exports = { setupLiveUpgrade };
