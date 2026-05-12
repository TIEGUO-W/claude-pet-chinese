"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTray = createTray;
const path_1 = __importDefault(require("path"));
const electron_1 = require("electron");
const auto_updater_1 = require("./auto-updater");
const settings_window_1 = require("./settings-window");
const share_card_1 = require("./share-card");
const ipc_handlers_1 = require("./ipc-handlers");
const i18n_1 = require("../shared/i18n");
let trayInstance = null;
function createTray(mainWindow) {
    const icon = buildTrayIcon();
    trayInstance = new electron_1.Tray(icon);
    trayInstance.setToolTip('Claude Pet');
    updateContextMenu(mainWindow);
    trayInstance.on('double-click', () => {
        toggleWindowVisibility(mainWindow);
    });
    // Re-build menu when window visibility changes so label stays in sync
    mainWindow.on('show', () => updateContextMenu(mainWindow));
    mainWindow.on('hide', () => updateContextMenu(mainWindow));
    return trayInstance;
}
function buildTrayIcon() {
    const iconName = 'tray-icon.png';
    const iconPath = electron_1.app.isPackaged
        ? path_1.default.join(process.resourcesPath, iconName)
        : path_1.default.resolve(__dirname, '..', '..', '..', 'build', iconName);
    return electron_1.nativeImage.createFromPath(iconPath);
}
function toggleWindowVisibility(win) {
    if (win.isVisible()) {
        win.hide();
    }
    else {
        win.show();
        win.focus();
    }
}
function updateContextMenu(mainWindow) {
    if (!trayInstance)
        return;
    const isVisible = mainWindow.isVisible();
    const locale = (0, ipc_handlers_1.getStore)().get('locale', i18n_1.DEFAULT_LOCALE);
    const contextMenu = electron_1.Menu.buildFromTemplate([
        {
            label: isVisible ? 'Hide Pet' : 'Show Pet',
            click: () => toggleWindowVisibility(mainWindow),
        },
        {
            label: (0, i18n_1.t)(locale, 'always_on_top'),
            type: 'checkbox',
            checked: mainWindow.isAlwaysOnTop(),
            click: (menuItem) => {
                mainWindow.setAlwaysOnTop(menuItem.checked);
                (0, ipc_handlers_1.getStore)().set('alwaysOnTop', menuItem.checked);
            },
        },
        { type: 'separator' },
        {
            label: (0, i18n_1.t)(locale, 'tray_share'),
            click: () => { void (0, share_card_1.generateShareCard)(); },
        },
        {
            label: 'Settings...',
            click: () => (0, settings_window_1.showSettingsWindow)(),
        },
        { type: 'separator' },
        {
            label: `v${electron_1.app.isPackaged ? electron_1.app.getVersion() : require(path_1.default.resolve(__dirname, '..', '..', '..', 'package.json')).version}`,
            enabled: false,
        },
        {
            label: (0, i18n_1.t)(locale, 'tray_check_update'),
            click: () => { void (0, auto_updater_1.checkForUpdatesManual)(); },
        },
        { type: 'separator' },
        {
            label: 'Quit',
            click: () => electron_1.app.quit(),
        },
    ]);
    trayInstance.setContextMenu(contextMenu);
}
