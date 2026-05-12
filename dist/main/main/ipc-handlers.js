"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getStore = getStore;
exports.setOnSettingsChanged = setOnSettingsChanged;
exports.registerIpcHandlers = registerIpcHandlers;
const electron_1 = require("electron");
const electron_store_1 = __importDefault(require("electron-store"));
const types_1 = require("../shared/types");
const settings_window_1 = require("./settings-window");
const auto_launch_1 = require("./auto-launch");
const share_card_1 = require("./share-card");
const i18n_1 = require("../shared/i18n");
const skin_manager_1 = require("./skin-manager");
const defaults = {
    autoStart: true,
    characterVisible: true,
    locale: i18n_1.DEFAULT_LOCALE,
    alwaysOnTop: true,
};
const store = new electron_store_1.default({ defaults });
function getStore() {
    return store;
}
let onSettingsChanged = null;
function setOnSettingsChanged(callback) {
    onSettingsChanged = callback;
}
function registerIpcHandlers(mainWindow, collectionManager, badgeManager) {
    electron_1.ipcMain.handle(types_1.IPC_CHANNELS.SETTINGS_GET, () => {
        return store.store;
    });
    electron_1.ipcMain.handle(types_1.IPC_CHANNELS.SETTINGS_SET, async (_event, settings) => {
        for (const [key, value] of Object.entries(settings)) {
            store.set(key, value);
        }
        // Sync auto-launch preference
        if (typeof settings.autoStart === 'boolean') {
            await (0, auto_launch_1.updateAutoLaunch)(settings.autoStart);
        }
        // Sync always-on-top preference
        if (typeof settings.alwaysOnTop === 'boolean' && mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.setAlwaysOnTop(settings.alwaysOnTop);
        }
        // Save skin config if provided and broadcast to all windows
        if (settings.skin) {
            (0, skin_manager_1.saveSkinConfig)(settings.skin);
            for (const w of electron_1.BrowserWindow.getAllWindows()) {
                if (!w.isDestroyed()) {
                    w.webContents.send(types_1.IPC_CHANNELS.SKIN_CONFIG_UPDATED, settings.skin);
                }
            }
        }
        // Re-broadcast state with updated settings (e.g. locale change)
        onSettingsChanged?.();
        return store.store;
    });
    electron_1.ipcMain.on(types_1.IPC_CHANNELS.SHOW_SETTINGS, () => {
        (0, settings_window_1.showSettingsWindow)();
    });
    // Collection
    electron_1.ipcMain.handle(types_1.IPC_CHANNELS.COLLECTION_GET, () => {
        return collectionManager?.getState() ?? null;
    });
    // Share card
    electron_1.ipcMain.handle(types_1.IPC_CHANNELS.SHARE_CARD, async (_event, quoteId) => {
        return (0, share_card_1.generateShareCard)(quoteId);
    });
    // Badges
    electron_1.ipcMain.handle(types_1.IPC_CHANNELS.BADGE_GET, () => {
        return badgeManager?.getState() ?? null;
    });
    // Skin
    electron_1.ipcMain.handle(types_1.IPC_CHANNELS.UPLOAD_SKIN, async (_event, mood) => {
        return (0, skin_manager_1.uploadSkinImage)(mood);
    });
    electron_1.ipcMain.handle(types_1.IPC_CHANNELS.RESET_SKIN, () => {
        (0, skin_manager_1.resetSkin)();
        return { mode: 'default' };
    });
    electron_1.ipcMain.handle(types_1.IPC_CHANNELS.GET_SKIN_CONFIG, () => {
        return (0, skin_manager_1.getSkinConfig)();
    });
    electron_1.ipcMain.handle(types_1.IPC_CHANNELS.DAILY_HISTORY_GET, () => {
        return store.get('dailyUtilization', []);
    });
}
