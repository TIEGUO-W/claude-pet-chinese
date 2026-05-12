"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const path_1 = __importDefault(require("path"));
const fs = __importStar(require("fs"));
const os = __importStar(require("os"));
const ipc_handlers_1 = require("./ipc-handlers");
const settings_window_1 = require("./settings-window");
const usage_tracker_1 = require("../core/usage-tracker");
const pet_state_engine_1 = require("../core/pet-state-engine");
const pet_messages_1 = require("../core/pet-messages");
const types_1 = require("../shared/types");
const contextual_messages_1 = require("../core/contextual-messages");
const badge_manager_1 = require("../core/badge-manager");
const badge_triggers_1 = require("../core/badge-triggers");
const tray_1 = require("./tray");
const auto_launch_1 = require("./auto-launch");
const auto_updater_1 = require("./auto-updater");
const quote_triggers_1 = require("../core/quote-triggers");
const quote_collection_1 = require("../core/quote-collection");
const share_card_1 = require("./share-card");
const event_watcher_1 = require("./event-watcher");
const i18n_1 = require("../shared/i18n");
// __dirname = dist/main/main/ → project root is 3 levels up
const projectRoot = path_1.default.resolve(__dirname, '..', '..', '..');
// In dev mode when not packaged AND no built renderer exists (i.e. vite dev server expected)
const rendererIndex = path_1.default.join(projectRoot, 'dist', 'renderer', 'index.html');
const isDev = !electron_1.app.isPackaged && !fs.existsSync(rendererIndex);
const usageTracker = new usage_tracker_1.UsageTracker();
let lastPetState = null;
let lastUsageInput = null;
let lastPetEvent = null;
let messageRotationTimer = null;
const MESSAGE_ROTATION_MS = 120_000; // 2 minutes
let collectionManager;
let dailyHistory = [];
let installDate;
let firstApiCallSeen;
let badgeManager;
let moodCounts = { happy: 0, playful: 0, sleepy: 0, worried: 0, bored: 0 };
let previousMood = null;
let eventWatcher = null;
const PET_NAME_FILE = path_1.default.join(os.homedir(), '.claude-pet', 'name.txt');
function readPetName() {
    try {
        return fs.readFileSync(PET_NAME_FILE, 'utf-8').trim() || null;
    }
    catch {
        return null;
    }
}
function getPreviousPetState() {
    const storeInstance = (0, ipc_handlers_1.getStore)();
    const saved = storeInstance.get('petState', null);
    if (saved && typeof saved === 'object') {
        return {
            hunger: saved.hunger ?? pet_state_engine_1.DEFAULT_PET_STATE.hunger,
            happiness: saved.happiness ?? pet_state_engine_1.DEFAULT_PET_STATE.happiness,
            energy: saved.energy ?? pet_state_engine_1.DEFAULT_PET_STATE.energy,
            exp: saved.exp ?? pet_state_engine_1.DEFAULT_PET_STATE.exp,
            level: saved.level ?? pet_state_engine_1.DEFAULT_PET_STATE.level,
            growthStage: saved.growthStage ?? pet_state_engine_1.DEFAULT_PET_STATE.growthStage,
        };
    }
    return { ...pet_state_engine_1.DEFAULT_PET_STATE };
}
function broadcastState() {
    // Provide fallback usage input so events can trigger before first API poll
    if (!lastUsageInput) {
        lastUsageInput = {
            weeklyUtilization: null,
            fiveHourUtilization: null,
            error: null,
        };
    }
    // Always read latest locale from store
    const locale = (0, ipc_handlers_1.getStore)().get('locale', i18n_1.DEFAULT_LOCALE);
    const petName = readPetName();
    lastUsageInput = { ...lastUsageInput, locale, petName };
    const previousPetState = getPreviousPetState();
    const state = (0, pet_state_engine_1.computePetState)(lastUsageInput, previousPetState, lastPetEvent);
    lastPetState = state;
    (0, share_card_1.setShareCardState)(state);
    // Persist pet state
    (0, ipc_handlers_1.getStore)().set('petState', {
        hunger: state.hunger,
        happiness: state.happiness,
        energy: state.energy,
        exp: state.exp,
        level: state.level,
        growthStage: state.growthStage,
    });
    // Evaluate triggers
    const now = new Date();
    const ctx = {
        weeklyUtilization: state.utilizationPercent,
        fiveHourUtilization: state.fiveHourPercent,
        dailyHistory,
        installDate,
        firstApiCallSeen,
        now,
        resetsAt: state.resetsAt,
    };
    // Override message with contextual variant if applicable (skip when event is active)
    const hasRecentEvent = lastPetEvent && (Date.now() - new Date(lastPetEvent.timestamp).getTime() < 5 * 60 * 1000);
    const isPetMood = ['happy', 'playful', 'sleepy', 'worried', 'bored'].includes(state.mood);
    if (isPetMood && !state.rateLimited && !hasRecentEvent) {
        const locale = (0, ipc_handlers_1.getStore)().get('locale', i18n_1.DEFAULT_LOCALE);
        const contextualMsg = (0, contextual_messages_1.getContextualMessage)(state.mood, locale, ctx);
        // Append token stats suffix if data source supports it
        const usageData = lastUsageInput;
        if (usageData && (usageData.dataSource === 'jsonl' || usageData.dataSource === 'api')) {
            const fmtTokens = (n) => {
                if (n == null) return '---';
                if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
                if (n >= 1_000) return Math.round(n / 1_000) + 'K';
                return String(n);
            };
            state.message = contextualMsg + ` [5h: ${fmtTokens(usageData.rawTokens5h)} | 7d: ${fmtTokens(usageData.rawTokens7d)}]`;
        } else {
            state.message = contextualMsg;
        }
    }
    // Determine which common quote is currently displayed for collection tracking
    const moodKey = state.mood;
    const currentCommonId = (0, pet_messages_1.getCurrentCommonQuoteId)(moodKey);
    const triggeredIds = (0, quote_triggers_1.evaluateQuoteTriggers)(ctx, currentCommonId);
    const newlyUnlocked = collectionManager.processTriggered(triggeredIds, now);
    if (newlyUnlocked.length > 0) {
        const store = (0, ipc_handlers_1.getStore)();
        store.set('unlockedQuotes', collectionManager.serialize());
        for (const w of electron_1.BrowserWindow.getAllWindows()) {
            if (!w.isDestroyed()) {
                w.webContents.send(types_1.IPC_CHANNELS.COLLECTION_UPDATED, collectionManager.getState());
            }
        }
    }
    // Track mood transitions for badge triggers
    if (previousMood !== state.mood) {
        if (['happy', 'playful', 'sleepy', 'worried', 'bored'].includes(state.mood)) {
            moodCounts[state.mood] = (moodCounts[state.mood] || 0) + 1;
            (0, ipc_handlers_1.getStore)().set('moodCounts', moodCounts);
        }
        previousMood = state.mood;
    }
    // Evaluate badge triggers (BEFORE firstApiCallSeen flip so badge_first_call can trigger)
    const badgeCtx = {
        ...ctx,
        happyCount: moodCounts.happy || 0,
        worriedCount: moodCounts.worried || 0,
    };
    const newBadges = badgeManager.processTriggered((0, badge_triggers_1.evaluateBadgeTriggers)(badgeCtx), now);
    if (newBadges.length > 0) {
        (0, ipc_handlers_1.getStore)().set('unlockedBadges', badgeManager.serialize());
        for (const w of electron_1.BrowserWindow.getAllWindows()) {
            if (!w.isDestroyed()) {
                w.webContents.send(types_1.IPC_CHANNELS.BADGE_UNLOCKED, newBadges);
            }
        }
    }
    if (!firstApiCallSeen && state.utilizationPercent > 0) {
        firstApiCallSeen = true;
        (0, ipc_handlers_1.getStore)().set('firstApiCallSeen', true);
    }
    // Update daily history
    const today = now.toISOString().slice(0, 10);
    const existingIdx = dailyHistory.findIndex((d) => d.date === today);
    if (existingIdx >= 0) {
        dailyHistory[existingIdx].percent = state.utilizationPercent;
        dailyHistory[existingIdx].mood = state.mood;
    }
    else {
        dailyHistory.push({ date: today, percent: state.utilizationPercent, mood: state.mood });
    }
    dailyHistory = dailyHistory.slice(-30); // was -14, increased for badge_streak_30
    (0, ipc_handlers_1.getStore)().set('dailyUtilization', dailyHistory);
    for (const w of electron_1.BrowserWindow.getAllWindows()) {
        if (!w.isDestroyed()) {
            w.webContents.send(types_1.IPC_CHANNELS.PET_STATE_UPDATE, state);
        }
    }
}
function createWindow() {
    const winWidth = 200;
    const winHeight = 250;
    const store = (0, ipc_handlers_1.getStore)();
    const savedPos = store.get('windowPosition', null);
    let x, y;
    if (savedPos) {
        x = savedPos.x;
        y = savedPos.y;
    }
    else {
        const { width, height } = electron_1.screen.getPrimaryDisplay().workAreaSize;
        x = width - winWidth - 16;
        y = height - winHeight - 16;
    }
    const win = new electron_1.BrowserWindow({
        width: winWidth,
        height: winHeight,
        x,
        y,
        transparent: true,
        frame: false,
        alwaysOnTop: store.get('alwaysOnTop', true),
        hasShadow: false,
        resizable: false,
        skipTaskbar: true,
        webPreferences: {
            preload: path_1.default.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
        },
    });
    // Start click-through; renderer hit-test will toggle off when cursor enters character
    win.setIgnoreMouseEvents(true, { forward: true });
    if (isDev) {
        win.loadURL('http://localhost:5173');
        win.webContents.openDevTools({ mode: 'detach' });
    }
    else {
        win.loadFile(path_1.default.join(projectRoot, 'dist/renderer/index.html'));
    }
    // Send state updates to ALL windows on each poll result
    usageTracker.onUpdate((data) => {
        const locale = (0, ipc_handlers_1.getStore)().get('locale', i18n_1.DEFAULT_LOCALE);
        lastUsageInput = { ...data, locale };
        broadcastState();
    });
    // Rotate message every 2 minutes (independent of 5-min poll)
    messageRotationTimer = setInterval(() => {
        if (lastUsageInput) {
            broadcastState();
        }
    }, MESSAGE_ROTATION_MS);
    return win;
}
// Register custom protocol for serving skin images securely
electron_1.protocol.registerSchemesAsPrivileged([
    { scheme: 'skin', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);
electron_1.app.whenReady().then(async () => {
    // Handle skin:// protocol to serve local skin image files from skins directory only
    const skinsDir = path_1.default.join(electron_1.app.getPath('userData'), 'skins');
    electron_1.protocol.handle('skin', (request) => {
        const url = new URL(request.url);
        const fileName = decodeURIComponent(url.pathname.slice(1)); // remove leading /
        const filePath = path_1.default.join(skinsDir, fileName);
        // Security: ensure resolved path stays within skins directory
        if (!filePath.startsWith(skinsDir)) {
            return new Response('Forbidden', { status: 403 });
        }
        return electron_1.net.fetch('file:///' + filePath.replace(/\\/g, '/'));
    });
    // Initialize collection from store
    const storeInstance = (0, ipc_handlers_1.getStore)();
    const persisted = storeInstance.get('unlockedQuotes', []);
    collectionManager = new quote_collection_1.QuoteCollectionManager(persisted);
    installDate = storeInstance.get('installDate', new Date().toISOString());
    if (!storeInstance.get('installDate')) {
        storeInstance.set('installDate', installDate);
    }
    firstApiCallSeen = storeInstance.get('firstApiCallSeen', false);
    dailyHistory = storeInstance.get('dailyUtilization', []);
    const persistedBadges = storeInstance.get('unlockedBadges', []);
    badgeManager = new badge_manager_1.BadgeManager(persistedBadges);
    moodCounts = storeInstance.get('moodCounts', { happy: 0, playful: 0, sleepy: 0, worried: 0, bored: 0 });
    // Start event watcher for slash command interactions
    eventWatcher = new event_watcher_1.EventWatcher((event) => {
        lastPetEvent = event;
        broadcastState();
        // Clear event after 5 minutes
        setTimeout(() => { lastPetEvent = null; }, 5 * 60 * 1000);
    });
    eventWatcher.start();
    const win = createWindow();
    // Register IPC handlers with main window so position changes can be applied
    (0, ipc_handlers_1.registerIpcHandlers)(win, collectionManager, badgeManager);
    (0, ipc_handlers_1.setOnSettingsChanged)(() => broadcastState());
    // Dynamic mouse event switching (hit-test pattern)
    let mouseReleaseTimer = null;
    electron_1.ipcMain.on(types_1.IPC_CHANNELS.SET_IGNORE_MOUSE, (_event, ignore) => {
        if (win && !win.isDestroyed()) {
            if (ignore) {
                win.setIgnoreMouseEvents(true, { forward: true });
                if (mouseReleaseTimer) { clearTimeout(mouseReleaseTimer); mouseReleaseTimer = null; }
            }
            else {
                win.setIgnoreMouseEvents(false);
                // Safety: force re-enable click-through after 5s to prevent sticking
                if (mouseReleaseTimer) clearTimeout(mouseReleaseTimer);
                mouseReleaseTimer = setTimeout(() => {
                    if (win && !win.isDestroyed()) {
                        win.setIgnoreMouseEvents(true, { forward: true });
                        mouseReleaseTimer = null;
                    }
                }, 5000);
            }
        }
    });
    // Reset safety timer on each drag move
    electron_1.ipcMain.on(types_1.IPC_CHANNELS.MOVE_WINDOW, (_event) => {
        if (mouseReleaseTimer) {
            clearTimeout(mouseReleaseTimer);
            mouseReleaseTimer = setTimeout(() => {
                if (win && !win.isDestroyed()) {
                    win.setIgnoreMouseEvents(true, { forward: true });
                    mouseReleaseTimer = null;
                }
            }, 5000);
        }
    });
    // Save window position with multi-monitor bounds clamping
    electron_1.ipcMain.on(types_1.IPC_CHANNELS.SAVE_POSITION, (_event, rawX, rawY) => {
        const display = electron_1.screen.getDisplayNearestPoint({ x: rawX, y: rawY });
        const { x: areaX, y: areaY, width: areaW, height: areaH } = display.workArea;
        const [winW, winH] = [200, 250];
        const x = Math.max(areaX, Math.min(rawX, areaX + areaW - winW));
        const y = Math.max(areaY, Math.min(rawY, areaY + areaH - winH));
        const store = (0, ipc_handlers_1.getStore)();
        store.set('windowPosition', { x, y });
        if (win && !win.isDestroyed() && (x !== rawX || y !== rawY)) {
            win.setPosition(x, y);
        }
    });
    // Move window (manual drag from renderer)
    electron_1.ipcMain.on(types_1.IPC_CHANNELS.MOVE_WINDOW, (_event, x, y) => {
        if (win && !win.isDestroyed()) {
            win.setPosition(Math.round(x), Math.round(y));
        }
    });
    // Clamp window position after every drag move
    win.on('moved', () => {
        if (win.isDestroyed())
            return;
        const [rawX, rawY] = win.getPosition();
        const display = electron_1.screen.getDisplayNearestPoint({ x: rawX, y: rawY });
        const { x: areaX, y: areaY, width: areaW, height: areaH } = display.workArea;
        const [winW, winH] = [200, 250];
        const x = Math.max(areaX, Math.min(rawX, areaX + areaW - winW));
        const y = Math.max(areaY, Math.min(rawY, areaY + areaH - winH));
        if (x !== rawX || y !== rawY) {
            win.setPosition(x, y);
        }
        (0, ipc_handlers_1.getStore)().set('windowPosition', { x, y });
    });
    // Right-click context menu on character (mirrors tray menu)
    electron_1.ipcMain.on(types_1.IPC_CHANNELS.SHOW_CONTEXT_MENU, () => {
        const locale = (0, ipc_handlers_1.getStore)().get('locale', i18n_1.DEFAULT_LOCALE);
        const menu = electron_1.Menu.buildFromTemplate([
            {
                label: win.isVisible() ? 'Hide Pet' : 'Show Pet',
                click: () => { if (win.isVisible())
                    win.hide();
                else {
                    win.show();
                    win.focus();
                } },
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
                label: `v${electron_1.app.isPackaged ? electron_1.app.getVersion() : require(path_1.default.join(projectRoot, 'package.json')).version}`,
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
        menu.popup({ window: win });
    });
    // Return current state on demand (for settings window)
    electron_1.ipcMain.handle(types_1.IPC_CHANNELS.PET_STATE_GET, () => lastPetState);
    // Create system tray
    (0, tray_1.createTray)(win);
    // Sync auto-launch on startup based on stored preference
    const settings = (0, ipc_handlers_1.getStore)().store;
    await (0, auto_launch_1.syncAutoLaunch)(settings.autoStart);
    // Check for updates
    (0, auto_updater_1.initAutoUpdater)();
    // Start polling — use did-finish-load when possible, but fall back to a
    // timeout so the tracker still starts even if the renderer fails to load.
    let trackerStarted = false;
    const startTracker = () => {
        if (trackerStarted)
            return;
        trackerStarted = true;
        usageTracker.start();
    };
    win.webContents.once('did-finish-load', startTracker);
    setTimeout(startTracker, 5000);
    electron_1.app.on('activate', () => {
        if (electron_1.BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});
electron_1.app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        electron_1.app.quit();
    }
});
electron_1.app.on('before-quit', () => {
    usageTracker.stop();
    if (messageRotationTimer) {
        clearInterval(messageRotationTimer);
        messageRotationTimer = null;
    }
    if (eventWatcher) {
        eventWatcher.stop();
        eventWatcher = null;
    }
});
