"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSettingsWindow = createSettingsWindow;
exports.showSettingsWindow = showSettingsWindow;
const electron_1 = require("electron");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const projectRoot = path_1.default.resolve(__dirname, '..', '..', '..');
const rendererIndex = path_1.default.join(projectRoot, 'dist', 'renderer', 'index.html');
const isDev = !electron_1.app.isPackaged && !fs_1.default.existsSync(rendererIndex);
let settingsWin = null;
function createSettingsWindow() {
    settingsWin = new electron_1.BrowserWindow({
        width: 380,
        height: 560,
        transparent: false,
        frame: false,
        resizable: false,
        center: true,
        title: 'Claude Pet',
        webPreferences: {
            preload: path_1.default.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
        },
    });
    if (isDev) {
        settingsWin.loadURL('http://localhost:5173/#/settings');
    }
    else {
        settingsWin.loadFile(path_1.default.join(projectRoot, 'dist/renderer/index.html'), { hash: '/settings' });
    }
    settingsWin.on('closed', () => {
        settingsWin = null;
    });
    return settingsWin;
}
function showSettingsWindow() {
    if (settingsWin && !settingsWin.isDestroyed()) {
        settingsWin.show();
        settingsWin.focus();
    }
    else {
        createSettingsWindow();
    }
}
