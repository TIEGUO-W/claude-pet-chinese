"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.setShareCardState = setShareCardState;
exports.generateShareCard = generateShareCard;
const electron_1 = require("electron");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const ipc_handlers_1 = require("./ipc-handlers");
const i18n_1 = require("../shared/i18n");
const quote_registry_1 = require("../core/quote-registry");
const projectRoot = path_1.default.resolve(__dirname, '..', '..', '..');
let offscreenWin = null;
let isGenerating = false;
let currentPetState = null;
function setShareCardState(state) {
    currentPetState = state;
}
const MOOD_COLORS = {
    happy: '#22c55e',
    playful: '#f59e0b',
    sleepy: '#6b7280',
    worried: '#eab308',
    bored: '#9ca3af',
    confused: '#8b5cf6',
    sleeping: '#6b7280',
};
function getOffscreenWindow() {
    if (offscreenWin && !offscreenWin.isDestroyed()) {
        return offscreenWin;
    }
    const templatePath = electron_1.app.isPackaged
        ? path_1.default.join(projectRoot, 'dist/renderer/share-card-template/card.html')
        : path_1.default.join(projectRoot, 'src/renderer/share-card-template/card.html');
    offscreenWin = new electron_1.BrowserWindow({
        width: 600,
        height: 400,
        show: false,
        webPreferences: {
            offscreen: true,
            contextIsolation: false,
            nodeIntegration: false,
        },
    });
    offscreenWin.loadFile(templatePath);
    offscreenWin.on('closed', () => { offscreenWin = null; });
    return offscreenWin;
}
async function generateShareCard(quoteId) {
    if (isGenerating)
        return false;
    isGenerating = true;
    const locale = (0, ipc_handlers_1.getStore)().get('locale', i18n_1.DEFAULT_LOCALE);
    try {
        if (!currentPetState) {
            new electron_1.Notification({ title: 'Claude Pet', body: (0, i18n_1.t)(locale, 'share_no_data') }).show();
            return false;
        }
        const win = getOffscreenWindow();
        await new Promise((resolve) => {
            if (win.webContents.isLoading()) {
                win.webContents.once('did-finish-load', () => resolve());
            }
            else {
                resolve();
            }
        });
        const charImagePath = electron_1.app.isPackaged
            ? path_1.default.join(projectRoot, 'dist/renderer/assets/claude-pet.png')
            : path_1.default.join(projectRoot, 'src/renderer/assets/claude-pet.png');
        let characterDataUrl = '';
        try {
            const buf = fs_1.default.readFileSync(charImagePath);
            characterDataUrl = `data:image/png;base64,${buf.toString('base64')}`;
        }
        catch { /* fallback: no image */ }
        let rarityBadge = '';
        if (quoteId) {
            const entry = (0, quote_registry_1.getQuoteById)(quoteId);
            if (entry && entry.rarity !== 'common') {
                const rarityKey = `rarity_${entry.rarity}`;
                rarityBadge = (0, i18n_1.t)(locale, rarityKey);
            }
        }
        // Get locale-specific mood name
        const moodKey = `mood_${currentPetState.mood}`;
        const moodName = (0, i18n_1.t)(locale, moodKey);
        // Format generation time in UTC (e.g. "2026-03-10 12:34 UTC")
        const now = new Date();
        const generatedAt = now.getUTCFullYear()
            + '-' + String(now.getUTCMonth() + 1).padStart(2, '0')
            + '-' + String(now.getUTCDate()).padStart(2, '0')
            + ' ' + String(now.getUTCHours()).padStart(2, '0')
            + ':' + String(now.getUTCMinutes()).padStart(2, '0')
            + ' UTC';
        const cardData = {
            mood: currentPetState.mood,
            moodName,
            moodColor: MOOD_COLORS[currentPetState.mood] || '#ec4899',
            message: currentPetState.message,
            weeklyPercent: currentPetState.utilizationPercent,
            fiveHourPercent: currentPetState.fiveHourPercent,
            resetsAt: currentPetState.resetsAt,
            fiveHourResetsAt: currentPetState.fiveHourResetsAt,
            characterDataUrl,
            rarityBadge,
            generatedAt,
        };
        await win.webContents.executeJavaScript(`window.populateCard(${JSON.stringify(cardData)})`);
        await new Promise((resolve) => setTimeout(resolve, 100));
        let image = await win.webContents.capturePage({ x: 0, y: 0, width: 600, height: 400 });
        if (image.isEmpty()) {
            await new Promise((resolve) => setTimeout(resolve, 200));
            image = await win.webContents.capturePage({ x: 0, y: 0, width: 600, height: 400 });
            if (image.isEmpty())
                return false;
        }
        // Show save dialog instead of clipboard copy
        const timestamp = new Date().toISOString().slice(0, 10);
        const { filePath, canceled } = await electron_1.dialog.showSaveDialog({
            title: (0, i18n_1.t)(locale, 'tray_share'),
            defaultPath: path_1.default.join(electron_1.app.getPath('desktop'), `claude-pet-${timestamp}.png`),
            filters: [{ name: 'PNG Image', extensions: ['png'] }],
        });
        if (canceled || !filePath)
            return false;
        fs_1.default.writeFileSync(filePath, image.toPNG());
        return true;
    }
    catch (err) {
        console.error('[share-card] Error generating card:', err);
        return false;
    }
    finally {
        isGenerating = false;
    }
}
