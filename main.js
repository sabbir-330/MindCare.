const { app, BrowserWindow, ipcMain, dialog, Notification, shell } = require('electron');
const path = require('path');
const fs = require('fs');

if (app.isPackaged) {
    process.env.MINDCARE_DATA_DIR = path.join(app.getPath('userData'), 'Storage');
}

const server = require('./server.js');

function readServerUrl() {
    try {
        const file = JSON.parse(fs.readFileSync(path.join(__dirname, 'desktop.json'), 'utf8'));

        return String(file.serverUrl || '').trim().replace(/\/+$/, '');
    } catch (e) {
        return '';
    }
}

const SERVER_URL = readServerUrl();

function createWindow() {
    const win = new BrowserWindow({
        width: 1280,
        height: 800,
        minWidth: 380,
        minHeight: 600,
        title: 'MindCare',
        center: true,
        resizable: true,
        autoHideMenuBar: true,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true
        }
    });

    const address = SERVER_URL || `http://localhost:${server.PORT}`;

    win.webContents.session.webRequest.onBeforeSendHeaders((details, callback) => {
        details.requestHeaders['ngrok-skip-browser-warning'] = 'true';
        callback({ requestHeaders: details.requestHeaders });
    });

    win.loadURL(address);

    win.webContents.on('did-fail-load', (event, code, description, url, isMainFrame) => {
        if (isMainFrame && code !== -3) {
            win.loadFile(path.join(__dirname, 'offline.html'), { query: { url: address } });
        }
    });

    win.webContents.setWindowOpenHandler(({ url }) => {
        shell.openExternal(url);
        return { action: 'deny' };
    });
}

ipcMain.handle('save-file', async (event, data) => {
    const name = String(data.name || 'mindcare-report.csv');
    const text = String(data.text || '');

    const result = await dialog.showSaveDialog({
        title: 'Save report',
        defaultPath: name,
        filters: [{ name: 'CSV file', extensions: ['csv'] }]
    });

    if (result.canceled || !result.filePath) {
        return { saved: false };
    }

    fs.writeFileSync(result.filePath, text);

    return { saved: true };
});

ipcMain.handle('notify', (event, data) => {
    if (!Notification.isSupported()) {
        return false;
    }

    new Notification({
        title: String(data.title || 'MindCare'),
        body: String(data.body || '').slice(0, 200)
    }).show();

    return true;
});

app.whenReady().then(() => {
    if (SERVER_URL) {
        createWindow();
    } else {
        server.start(() => {
            createWindow();
        });
    }

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
