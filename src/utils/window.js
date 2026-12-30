const { app, BrowserWindow, globalShortcut, ipcMain, screen } = require('electron');
const path = require('node:path');
const storage = require('../storage');
const { cancelScreenshot } = require('./screenshot-picker');
const { getWindowBounds, getAutoZoomFactor, manageWindowZoom, rememberWindowSizes } = require('./window-size');
const freeTyping = require('./free-typing');

let mouseEventsIgnored = false;
let shortcutRecording = false;
let liveViewActive = false;

function createWindow(sendToRenderer, geminiSessionRef) {
    const initialMode = !storage.getConfig().onboarded || (!app.isPackaged && app.commandLine.hasSwitch('onboarding')) ? 'onboarding' : 'main';
    const initialBounds = getWindowBounds(storage, initialMode, screen);
    const initialZoom = getAutoZoomFactor(initialBounds.workArea);

    const mainWindow = new BrowserWindow({
        x: initialBounds.x,
        y: initialBounds.y,
        width: initialBounds.width,
        height: initialBounds.height,
        minWidth: initialBounds.minWidth,
        minHeight: initialBounds.minHeight,
        resizable: initialMode !== 'onboarding',
        maximizable: initialMode !== 'onboarding',
        fullscreenable: initialMode !== 'onboarding',
        frame: false,
        transparent: true,
        hasShadow: false,
        alwaysOnTop: process.platform === 'win32',
        ...(process.platform === 'win32' ? { icon: path.join(__dirname, '../assets/logo.ico') } : {}),
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false, // TODO: change to true
            backgroundThrottling: false,
            enableBlinkFeatures: 'GetDisplayMedia',
            webSecurity: true,
            allowRunningInsecureContent: false,
            zoomFactor: initialZoom,
        },
        backgroundColor: '#00000000',
    });

    const { session, desktopCapturer } = require('electron');
    session.defaultSession.setDisplayMediaRequestHandler(
        (request, callback) => {
            desktopCapturer.getSources({ types: ['screen'] }).then(sources => {
                callback({ video: sources[0], audio: 'loopback' });
            });
        },
        { useSystemPicker: true }
    );

    mainWindow.setContentProtection(true);
    if (process.platform === 'win32') {
        mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
        mainWindow.setAlwaysOnTop(true, 'screen-saver', 1);
    }

    // Hide from Windows taskbar
    if (process.platform === 'win32') {
        try {
            mainWindow.setSkipTaskbar(true);
        } catch (error) {
            console.warn('Could not hide from taskbar:', error.message);
        }
    }

    // Keep the window discoverable in Mission Control on macOS
    if (process.platform === 'darwin') {
        try {
            mainWindow.setHiddenInMissionControl(false);
        } catch (error) {
            console.warn('Could not configure Mission Control visibility:', error.message);
        }
    }

    mainWindow.loadFile(path.join(__dirname, '../index.html'));

    // After window is created, initialize keybinds
    mainWindow.webContents.once('dom-ready', () => {
        setTimeout(() => {
            if (mainWindow.isDestroyed()) return;
            const defaultKeybinds = getDefaultKeybinds();
            let keybinds = defaultKeybinds;

            // Load keybinds from storage
            const savedKeybinds = storage.getKeybinds();
            if (savedKeybinds) {
                keybinds = { ...defaultKeybinds, ...savedKeybinds };
            }

            updateGlobalShortcuts(keybinds, mainWindow, sendToRenderer, geminiSessionRef);
        }, 150);
    });

    setupWindowIpcHandlers(mainWindow, sendToRenderer, geminiSessionRef, initialMode);

    return mainWindow;
}

function getDefaultKeybinds() {
    const isMac = process.platform === 'darwin';
    return {
        moveUp: isMac ? 'Alt+Up' : 'Ctrl+Up',
        moveDown: isMac ? 'Alt+Down' : 'Ctrl+Down',
        moveLeft: isMac ? 'Alt+Left' : 'Ctrl+Left',
        moveRight: isMac ? 'Alt+Right' : 'Ctrl+Right',
        toggleVisibility: isMac ? 'Cmd+\\' : 'Ctrl+\\',
        toggleClickThrough: isMac ? 'Cmd+M' : 'Ctrl+M',
        nextStep: isMac ? 'Cmd+Enter' : 'Ctrl+Enter',
        previousResponse: isMac ? 'Cmd+[' : 'Ctrl+[',
        nextResponse: isMac ? 'Cmd+]' : 'Ctrl+]',
        scrollUp: isMac ? 'Cmd+Shift+Up' : 'Ctrl+Shift+Up',
        scrollDown: isMac ? 'Cmd+Shift+Down' : 'Ctrl+Shift+Down',
        emergencyErase: isMac ? 'Cmd+Shift+E' : 'Ctrl+Shift+E',
        freeTyping: isMac ? 'Cmd+Shift+Space' : 'Ctrl+Shift+Space',
    };
}

function updateGlobalShortcuts(keybinds, mainWindow, sendToRenderer, geminiSessionRef) {
    console.log('Updating global shortcuts with:', keybinds);

    // Unregister all existing shortcuts
    freeTyping.release();
    globalShortcut.unregisterAll();
    if (shortcutRecording || !mainWindow || mainWindow.isDestroyed()) return;

    const primaryDisplay = screen.getPrimaryDisplay();
    const { width, height } = primaryDisplay.workAreaSize;
    const moveIncrement = Math.floor(Math.min(width, height) * 0.1);

    const isAlive = () => Boolean(mainWindow && !mainWindow.isDestroyed());

    const movementActions = {
        moveUp: () => {
            if (!isAlive() || !mainWindow.isVisible()) return;
            const [currentX, currentY] = mainWindow.getPosition();
            mainWindow.setPosition(currentX, currentY - moveIncrement);
        },
        moveDown: () => {
            if (!isAlive() || !mainWindow.isVisible()) return;
            const [currentX, currentY] = mainWindow.getPosition();
            mainWindow.setPosition(currentX, currentY + moveIncrement);
        },
        moveLeft: () => {
            if (!isAlive() || !mainWindow.isVisible()) return;
            const [currentX, currentY] = mainWindow.getPosition();
            mainWindow.setPosition(currentX - moveIncrement, currentY);
        },
        moveRight: () => {
            if (!isAlive() || !mainWindow.isVisible()) return;
            const [currentX, currentY] = mainWindow.getPosition();
            mainWindow.setPosition(currentX + moveIncrement, currentY);
        },
    };

    Object.keys(movementActions).forEach(action => {
        const keybind = keybinds[action];
        if (keybind) {
            try {
                globalShortcut.register(keybind, movementActions[action]);
                console.log(`Registered ${action}: ${keybind}`);
            } catch (error) {
                console.error(`Failed to register ${action} (${keybind}):`, error);
            }
        }
    });

    // Register toggle visibility shortcut
    if (keybinds.toggleVisibility) {
        try {
            globalShortcut.register(keybinds.toggleVisibility, () => {
                if (!isAlive()) return;
                if (cancelScreenshot() || mainWindow.isVisible()) {
                    freeTyping.release();
                    mainWindow.hide();
                } else {
                    mainWindow.showInactive();
                }
            });
            console.log(`Registered toggleVisibility: ${keybinds.toggleVisibility}`);
        } catch (error) {
            console.error(`Failed to register toggleVisibility (${keybinds.toggleVisibility}):`, error);
        }
    }

    // Register toggle click-through shortcut
    if (keybinds.toggleClickThrough) {
        try {
            globalShortcut.register(keybinds.toggleClickThrough, () => {
                if (!isAlive()) return;
                mouseEventsIgnored = !mouseEventsIgnored;
                if (mouseEventsIgnored) {
                    mainWindow.setIgnoreMouseEvents(true, { forward: true });
                    console.log('Mouse events ignored');
                } else {
                    mainWindow.setIgnoreMouseEvents(false);
                    console.log('Mouse events enabled');
                }
                if (!mainWindow.webContents.isDestroyed()) {
                    mainWindow.webContents.send('click-through-toggled', mouseEventsIgnored);
                }
            });
            console.log(`Registered toggleClickThrough: ${keybinds.toggleClickThrough}`);
        } catch (error) {
            console.error(`Failed to register toggleClickThrough (${keybinds.toggleClickThrough}):`, error);
        }
    }

    // Register next step shortcut (either starts session or takes screenshot based on view)
    if (keybinds.nextStep) {
        try {
            globalShortcut.register(keybinds.nextStep, async () => {
                if (!isAlive() || mainWindow.webContents.isDestroyed()) return;
                console.log('Next step shortcut triggered');
                try {
                    const isMac = process.platform === 'darwin';
                    const shortcutKey = isMac ? 'cmd+enter' : 'ctrl+enter';
                    await mainWindow.webContents.executeJavaScript(`cheatingDaddy.handleShortcut('${shortcutKey}');`);
                } catch (error) {
                    console.error('Error handling next step shortcut:', error);
                }
            });
            console.log(`Registered nextStep: ${keybinds.nextStep}`);
        } catch (error) {
            console.error(`Failed to register nextStep (${keybinds.nextStep}):`, error);
        }
    }

    // Register previous response shortcut
    if (keybinds.previousResponse) {
        try {
            globalShortcut.register(keybinds.previousResponse, () => {
                if (!isAlive()) return;
                console.log('Previous response shortcut triggered');
                sendToRenderer('navigate-previous-response');
            });
            console.log(`Registered previousResponse: ${keybinds.previousResponse}`);
        } catch (error) {
            console.error(`Failed to register previousResponse (${keybinds.previousResponse}):`, error);
        }
    }

    // Register next response shortcut
    if (keybinds.nextResponse) {
        try {
            globalShortcut.register(keybinds.nextResponse, () => {
                if (!isAlive()) return;
                console.log('Next response shortcut triggered');
                sendToRenderer('navigate-next-response');
            });
            console.log(`Registered nextResponse: ${keybinds.nextResponse}`);
        } catch (error) {
            console.error(`Failed to register nextResponse (${keybinds.nextResponse}):`, error);
        }
    }

    // Register scroll up shortcut
    if (keybinds.scrollUp) {
        try {
            globalShortcut.register(keybinds.scrollUp, () => {
                if (!isAlive()) return;
                console.log('Scroll up shortcut triggered');
                sendToRenderer('scroll-response-up');
            });
            console.log(`Registered scrollUp: ${keybinds.scrollUp}`);
        } catch (error) {
            console.error(`Failed to register scrollUp (${keybinds.scrollUp}):`, error);
        }
    }

    // Register scroll down shortcut
    if (keybinds.scrollDown) {
        try {
            globalShortcut.register(keybinds.scrollDown, () => {
                if (!isAlive()) return;
                console.log('Scroll down shortcut triggered');
                sendToRenderer('scroll-response-down');
            });
            console.log(`Registered scrollDown: ${keybinds.scrollDown}`);
        } catch (error) {
            console.error(`Failed to register scrollDown (${keybinds.scrollDown}):`, error);
        }
    }

    // Focus-free typing: live view only, and only while the window is showing
    if (keybinds.freeTyping) {
        try {
            globalShortcut.register(keybinds.freeTyping, () => {
                if (!isAlive() || !liveViewActive || !mainWindow.isVisible()) return;
                freeTyping.toggle(keybinds.freeTyping);
            });
            console.log(`Registered freeTyping: ${keybinds.freeTyping}`);
        } catch (error) {
            console.error(`Failed to register freeTyping (${keybinds.freeTyping}):`, error);
        }
    }

    // Register emergency erase shortcut
    if (keybinds.emergencyErase) {
        try {
            globalShortcut.register(keybinds.emergencyErase, () => {
                console.log('Emergency Erase triggered!');
                if (mainWindow && !mainWindow.isDestroyed()) {
                    freeTyping.release();
                    cancelScreenshot();
                    mainWindow.hide();

                    if (geminiSessionRef.current) {
                        geminiSessionRef.current.close();
                        geminiSessionRef.current = null;
                    }

                    sendToRenderer('clear-sensitive-data');

                    setTimeout(() => {
                        const { app } = require('electron');
                        app.quit();
                    }, 300);
                }
            });
            console.log(`Registered emergencyErase: ${keybinds.emergencyErase}`);
        } catch (error) {
            console.error(`Failed to register emergencyErase (${keybinds.emergencyErase}):`, error);
        }
    }
}

function setupWindowIpcHandlers(mainWindow, sendToRenderer, geminiSessionRef, initialMode = 'main') {
    const windowSizes = rememberWindowSizes(mainWindow, storage, screen, initialMode);
    manageWindowZoom(mainWindow, screen, () => shortcutRecording);
    const setRecording = recording => {
        shortcutRecording = recording;
        if (!mainWindow.webContents.isDestroyed()) mainWindow.webContents.setIgnoreMenuShortcuts(recording);
        if (recording) {
            freeTyping.release();
            globalShortcut.unregisterAll();
        } else if (!mainWindow.isDestroyed()) {
            updateGlobalShortcuts({ ...getDefaultKeybinds(), ...storage.getKeybinds() }, mainWindow, sendToRenderer, geminiSessionRef);
        }
    };
    // Synchronous acknowledgement ensures shortcuts are suspended before the next key press.
    const onShortcutRecording = (event, recording) => {
        if (
            mainWindow.isDestroyed() ||
            event.sender !== mainWindow.webContents ||
            event.senderFrame !== mainWindow.webContents.mainFrame ||
            typeof recording !== 'boolean'
        ) {
            event.returnValue = false;
            return;
        }
        setRecording(recording);
        event.returnValue = true;
    };
    ipcMain.on('shortcut-recording', onShortcutRecording);

    // Tries a shortcut the user just recorded. Only valid while recording, when every app shortcut is off,
    // so a failure means Electron can't use the key or another app already holds it.
    ipcMain.removeHandler('shortcut-check');
    ipcMain.handle('shortcut-check', (event, accelerator) => {
        if (
            mainWindow.isDestroyed() ||
            event.sender !== mainWindow.webContents ||
            event.senderFrame !== mainWindow.webContents.mainFrame ||
            !shortcutRecording ||
            typeof accelerator !== 'string' ||
            accelerator.length > 64
        ) {
            return { ok: false };
        }
        try {
            if (!globalShortcut.register(accelerator, () => {})) return { ok: false };
            globalShortcut.unregister(accelerator);
            return { ok: true };
        } catch {
            return { ok: false };
        }
    });

    freeTyping.attach({
        isAlive: () => !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed(),
        send: (channel, payload) => mainWindow.webContents.send(channel, payload),
    });
    // Real focus, a reload or a crash ends focus-free typing.
    const endFreeTyping = () => freeTyping.release();
    mainWindow.on('focus', endFreeTyping);
    mainWindow.on('hide', endFreeTyping);
    mainWindow.webContents.on('did-start-loading', endFreeTyping);
    mainWindow.webContents.on('render-process-gone', endFreeTyping);

    const restoreShortcuts = () => {
        if (shortcutRecording) setRecording(false);
    };
    mainWindow.on('blur', restoreShortcuts);
    mainWindow.webContents.on('did-start-loading', restoreShortcuts);
    mainWindow.webContents.on('render-process-gone', restoreShortcuts);

    const onViewChanged = (event, view) => {
        if (!mainWindow.isDestroyed() && event.sender === mainWindow.webContents && typeof view === 'string') {
            if (view !== 'customize') restoreShortcuts();
            const isLiveMode = view === 'assistant';
            liveViewActive = isLiveMode;
            if (!isLiveMode) freeTyping.release();
            windowSizes.setMode(view === 'onboarding' ? 'onboarding' : isLiveMode ? 'live' : 'main');

            if (process.platform !== 'win32') {
                mainWindow.setAlwaysOnTop(isLiveMode);
                mainWindow.setVisibleOnAllWorkspaces(isLiveMode, { visibleOnFullScreen: isLiveMode });
            }

            if (!isLiveMode) {
                mainWindow.setIgnoreMouseEvents(false);
            }
        }
    };
    ipcMain.on('view-changed', onViewChanged);

    ipcMain.removeHandler('window-minimize');
    ipcMain.handle('window-minimize', () => {
        if (!mainWindow.isDestroyed()) {
            mainWindow.minimize();
        }
    });

    ipcMain.removeHandler('window-maximize');
    ipcMain.handle('window-maximize', event => {
        if (mainWindow.isDestroyed() || event.sender !== mainWindow.webContents || !mainWindow.isMaximizable()) return;
        if (mainWindow.isMaximized()) mainWindow.unmaximize();
        else mainWindow.maximize();
    });

    let headerDrag = null;
    const onDragStart = event => {
        if (mainWindow.isDestroyed() || event.sender !== mainWindow.webContents || mainWindow.isMaximized()) return;
        headerDrag = { cursor: screen.getCursorScreenPoint(), position: mainWindow.getPosition() };
    };
    const onDragMove = event => {
        if (mainWindow.isDestroyed() || event.sender !== mainWindow.webContents || !headerDrag) return;
        const cursor = screen.getCursorScreenPoint();
        mainWindow.setPosition(headerDrag.position[0] + cursor.x - headerDrag.cursor.x, headerDrag.position[1] + cursor.y - headerDrag.cursor.y);
    };
    const onDragEnd = event => {
        if (!mainWindow.isDestroyed() && event.sender === mainWindow.webContents) headerDrag = null;
    };
    ipcMain.on('window-drag-start', onDragStart);
    ipcMain.on('window-drag-move', onDragMove);
    ipcMain.on('window-drag-end', onDragEnd);
    mainWindow.on('blur', () => {
        headerDrag = null;
    });

    const onUpdateKeybinds = (event, newKeybinds) => {
        if (!mainWindow.isDestroyed()) {
            updateGlobalShortcuts(newKeybinds, mainWindow, sendToRenderer, geminiSessionRef);
        }
    };
    ipcMain.on('update-keybinds', onUpdateKeybinds);

    ipcMain.removeHandler('toggle-window-visibility');
    ipcMain.handle('toggle-window-visibility', async () => {
        try {
            if (mainWindow.isDestroyed()) {
                return { success: false, error: 'Window has been destroyed' };
            }

            if (cancelScreenshot() || mainWindow.isVisible()) {
                freeTyping.release();
                mainWindow.hide();
            } else {
                mainWindow.showInactive();
            }
            return { success: true };
        } catch (error) {
            console.error('Error toggling window visibility:', error);
            return { success: false, error: error.message };
        }
    });

    mainWindow.once('closed', () => {
        freeTyping.attach(null);
        liveViewActive = false;
        shortcutRecording = false;
        headerDrag = null;
        globalShortcut.unregisterAll();
        ipcMain.removeListener('shortcut-recording', onShortcutRecording);
        ipcMain.removeHandler('shortcut-check');
        ipcMain.removeListener('view-changed', onViewChanged);
        ipcMain.removeListener('window-drag-start', onDragStart);
        ipcMain.removeListener('window-drag-move', onDragMove);
        ipcMain.removeListener('window-drag-end', onDragEnd);
        ipcMain.removeListener('update-keybinds', onUpdateKeybinds);
    });
}

module.exports = {
    createWindow,
    getDefaultKeybinds,
    updateGlobalShortcuts,
    setupWindowIpcHandlers,
};
