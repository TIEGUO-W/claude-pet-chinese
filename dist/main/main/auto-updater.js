"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initAutoUpdater = initAutoUpdater;
exports.checkForUpdatesManual = checkForUpdatesManual;
const electron_updater_1 = require("electron-updater");
const electron_1 = require("electron");
const ipc_handlers_1 = require("./ipc-handlers");
const i18n_1 = require("../shared/i18n");
let isManualChecking = false;
function initAutoUpdater() {
    // Don't check for updates in development
    if (!electron_1.app.isPackaged)
        return;
    electron_updater_1.autoUpdater.autoDownload = true;
    electron_updater_1.autoUpdater.autoInstallOnAppQuit = true;
    electron_updater_1.autoUpdater.on('update-available', (info) => {
        console.log(`[auto-updater] Update available: v${info.version}`);
    });
    electron_updater_1.autoUpdater.on('update-downloaded', (info) => {
        console.log(`[auto-updater] Update downloaded: v${info.version}`);
        const locale = (0, ipc_handlers_1.getStore)().get('locale', i18n_1.DEFAULT_LOCALE);
        const win = electron_1.BrowserWindow.getFocusedWindow();
        electron_1.dialog.showMessageBox(win ?? {}, {
            type: 'info',
            title: (0, i18n_1.t)(locale, 'update_ready_title'),
            message: (0, i18n_1.t)(locale, 'update_ready_message').replace('{version}', info.version),
            buttons: [(0, i18n_1.t)(locale, 'update_btn_restart'), (0, i18n_1.t)(locale, 'update_btn_later')],
            defaultId: 0,
        }).then(({ response }) => {
            if (response === 0) {
                electron_updater_1.autoUpdater.quitAndInstall();
            }
        });
    });
    electron_updater_1.autoUpdater.on('error', (err) => {
        console.log(`[auto-updater] Error: ${err.message}`);
    });
    // Check for updates after a short delay to avoid slowing startup
    setTimeout(() => {
        electron_updater_1.autoUpdater.checkForUpdatesAndNotify().catch((err) => {
            console.log(`[auto-updater] Check failed: ${err.message}`);
        });
    }, 10_000);
}
async function checkForUpdatesManual() {
    if (isManualChecking)
        return;
    if (!electron_1.app.isPackaged) {
        electron_1.dialog.showMessageBox({
            type: 'info',
            title: 'Claude Pet',
            message: 'Auto-update is not available in dev mode.',
        });
        return;
    }
    isManualChecking = true;
    const locale = (0, ipc_handlers_1.getStore)().get('locale', i18n_1.DEFAULT_LOCALE);
    // Temporarily disable autoDownload to prevent race condition
    electron_updater_1.autoUpdater.autoDownload = false;
    try {
        const result = await electron_updater_1.autoUpdater.checkForUpdates();
        if (!result || !result.updateInfo || result.updateInfo.version === electron_1.app.getVersion()) {
            await electron_1.dialog.showMessageBox({
                type: 'info',
                title: 'Claude Pet',
                message: (0, i18n_1.t)(locale, 'update_up_to_date'),
                detail: `v${electron_1.app.getVersion()}`,
            });
            return;
        }
        // Update found — ask user to confirm download
        const newVersion = result.updateInfo.version;
        const { response } = await electron_1.dialog.showMessageBox({
            type: 'info',
            title: 'Claude Pet',
            message: (0, i18n_1.t)(locale, 'update_found'),
            detail: `v${electron_1.app.getVersion()} → v${newVersion}`,
            buttons: [(0, i18n_1.t)(locale, 'update_btn_download'), (0, i18n_1.t)(locale, 'update_btn_cancel')],
            defaultId: 0,
        });
        if (response === 0) {
            await electron_updater_1.autoUpdater.downloadUpdate();
            // update-downloaded handler will show restart prompt
        }
    }
    catch (err) {
        await electron_1.dialog.showMessageBox({
            type: 'error',
            title: 'Claude Pet',
            message: (0, i18n_1.t)(locale, 'update_check_failed'),
            detail: err.message,
        });
    }
    finally {
        electron_updater_1.autoUpdater.autoDownload = true;
        isManualChecking = false;
    }
}
