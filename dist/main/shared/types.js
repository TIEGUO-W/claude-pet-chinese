"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IPC_CHANNELS = void 0;
/** IPC channel names */
exports.IPC_CHANNELS = {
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
