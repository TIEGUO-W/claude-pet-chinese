"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
// Channel names inlined to avoid require() in sandboxed preload context.
// Keep in sync with src/shared/types.ts IPC_CHANNELS.
const CHANNELS = {
    PET_STATE_UPDATE: 'pet:state-update',
    PET_STATE_GET: 'pet:state-get',
    SETTINGS_GET: 'pet:settings-get',
    SETTINGS_SET: 'pet:settings-set',
    SHOW_SETTINGS: 'pet:show-settings',
    COLLECTION_GET: 'pet:collection-get',
    COLLECTION_UPDATED: 'pet:collection-updated',
    SHARE_CARD: 'pet:share-card',
    SET_IGNORE_MOUSE: 'pet:set-ignore-mouse',
    SAVE_POSITION: 'pet:save-position',
    MOVE_WINDOW: 'pet:move-window',
    SHOW_CONTEXT_MENU: 'pet:show-context-menu',
    BADGE_GET: 'pet:badge-get',
    BADGE_UNLOCKED: 'pet:badge-unlocked',
    UPLOAD_SKIN: 'pet:upload-skin',
    RESET_SKIN: 'pet:reset-skin',
    GET_SKIN_CONFIG: 'pet:get-skin-config',
    SKIN_CONFIG_UPDATED: 'pet:skin-config-updated',
    DAILY_HISTORY_GET: 'pet:daily-history-get',
};
electron_1.contextBridge.exposeInMainWorld('electronAPI', {
    onPetStateUpdate: (callback) => {
        const listener = (_event, state) => callback(state);
        electron_1.ipcRenderer.on(CHANNELS.PET_STATE_UPDATE, listener);
        return () => electron_1.ipcRenderer.removeListener(CHANNELS.PET_STATE_UPDATE, listener);
    },
    getPetState: () => {
        return electron_1.ipcRenderer.invoke(CHANNELS.PET_STATE_GET);
    },
    getSettings: () => {
        return electron_1.ipcRenderer.invoke(CHANNELS.SETTINGS_GET);
    },
    setSettings: (settings) => {
        return electron_1.ipcRenderer.invoke(CHANNELS.SETTINGS_SET, settings);
    },
    showSettings: () => {
        electron_1.ipcRenderer.send(CHANNELS.SHOW_SETTINGS);
    },
    getCollection: () => {
        return electron_1.ipcRenderer.invoke(CHANNELS.COLLECTION_GET);
    },
    onCollectionUpdated: (callback) => {
        const listener = (_event, state) => callback(state);
        electron_1.ipcRenderer.on(CHANNELS.COLLECTION_UPDATED, listener);
        return () => electron_1.ipcRenderer.removeListener(CHANNELS.COLLECTION_UPDATED, listener);
    },
    shareCard: (quoteId) => {
        return electron_1.ipcRenderer.invoke(CHANNELS.SHARE_CARD, quoteId);
    },
    setIgnoreMouse: (ignore) => {
        electron_1.ipcRenderer.send(CHANNELS.SET_IGNORE_MOUSE, ignore);
    },
    savePosition: (x, y) => {
        electron_1.ipcRenderer.send(CHANNELS.SAVE_POSITION, x, y);
    },
    moveWindow: (x, y) => {
        electron_1.ipcRenderer.send(CHANNELS.MOVE_WINDOW, x, y);
    },
    showContextMenu: () => {
        electron_1.ipcRenderer.send(CHANNELS.SHOW_CONTEXT_MENU);
    },
    getBadges: () => {
        return electron_1.ipcRenderer.invoke(CHANNELS.BADGE_GET);
    },
    onBadgeUnlocked: (callback) => {
        const listener = (_event, ids) => callback(ids);
        electron_1.ipcRenderer.on(CHANNELS.BADGE_UNLOCKED, listener);
        return () => electron_1.ipcRenderer.removeListener(CHANNELS.BADGE_UNLOCKED, listener);
    },
    uploadSkin: (mood) => {
        return electron_1.ipcRenderer.invoke(CHANNELS.UPLOAD_SKIN, mood);
    },
    resetSkin: () => {
        return electron_1.ipcRenderer.invoke(CHANNELS.RESET_SKIN);
    },
    getSkinConfig: () => {
        return electron_1.ipcRenderer.invoke(CHANNELS.GET_SKIN_CONFIG);
    },
    onSkinConfigUpdated: (callback) => {
        const listener = (_event, config) => callback(config);
        electron_1.ipcRenderer.on(CHANNELS.SKIN_CONFIG_UPDATED, listener);
        return () => electron_1.ipcRenderer.removeListener(CHANNELS.SKIN_CONFIG_UPDATED, listener);
    },
    getDailyHistory: () => {
        return electron_1.ipcRenderer.invoke(CHANNELS.DAILY_HISTORY_GET);
    },
});
