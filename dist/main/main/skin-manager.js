"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadSkinImage = uploadSkinImage;
exports.resetSkin = resetSkin;
exports.getSkinConfig = getSkinConfig;
exports.saveSkinConfig = saveSkinConfig;
const electron_1 = require("electron");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const ipc_handlers_1 = require("./ipc-handlers");
const SKINS_DIR = path_1.default.join(electron_1.app.getPath('userData'), 'skins');
const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB
const ALLOWED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif'];
function ensureSkinsDir() {
    if (!fs_1.default.existsSync(SKINS_DIR)) {
        fs_1.default.mkdirSync(SKINS_DIR, { recursive: true });
    }
}
function cleanupOldSkins(keepPaths) {
    ensureSkinsDir();
    const files = fs_1.default.readdirSync(SKINS_DIR);
    for (const file of files) {
        const fullPath = path_1.default.join(SKINS_DIR, file);
        if (!keepPaths.includes(fullPath)) {
            try {
                fs_1.default.unlinkSync(fullPath);
            }
            catch { /* ignore */ }
        }
    }
}
const VALID_MOODS = ['happy', 'playful', 'sleepy', 'worried', 'bored', 'confused', 'sleeping'];
async function uploadSkinImage(mood) {
    if (mood && !VALID_MOODS.includes(mood))
        return { ok: false, error: 'invalid_format' };
    const result = await electron_1.dialog.showOpenDialog({
        title: 'Select Character Image',
        filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif'] }],
        properties: ['openFile'],
    });
    if (result.canceled || result.filePaths.length === 0)
        return null;
    const srcPath = result.filePaths[0];
    const ext = path_1.default.extname(srcPath).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext))
        return { ok: false, error: 'invalid_format' };
    const stat = fs_1.default.statSync(srcPath);
    if (stat.size > MAX_FILE_SIZE)
        return { ok: false, error: 'file_too_large' };
    ensureSkinsDir();
    const fileName = mood
        ? `skin-${mood}-${Date.now()}${ext}`
        : `skin-${Date.now()}${ext}`;
    const destPath = path_1.default.join(SKINS_DIR, fileName);
    fs_1.default.copyFileSync(srcPath, destPath);
    const image = electron_1.nativeImage.createFromPath(destPath);
    const size = image.getSize();
    if (size.width === 0 || size.height === 0) {
        try {
            fs_1.default.unlinkSync(destPath);
        }
        catch { /* ignore */ }
        return { ok: false, error: 'invalid_format' };
    }
    return { ok: true, path: destPath, width: size.width, height: size.height };
}
function resetSkin() {
    const store = (0, ipc_handlers_1.getStore)();
    store.set('skin', { mode: 'default' });
    cleanupOldSkins([]);
}
function getSkinConfig() {
    const store = (0, ipc_handlers_1.getStore)();
    const config = store.get('skin', { mode: 'default' });
    // Normalize spritesheet config for backward compatibility
    if (config.spritesheet) {
        const ss = config.spritesheet;
        if (!ss.imageWidth && ss.frameWidth && ss.columns) {
            ss.imageWidth = ss.frameWidth * ss.columns;
        }
        if (!ss.imageHeight && ss.frameHeight && ss.rows) {
            ss.imageHeight = ss.frameHeight * ss.rows;
        }
        // Migrate old { col, row } moodMap to { startFrame, endFrame, fps }
        if (ss.moodMap) {
            for (const [key, val] of Object.entries(ss.moodMap)) {
                const v = val;
                if (v && typeof v.col === 'number' && typeof v.startFrame !== 'number') {
                    ss.moodMap[key] = { startFrame: v.row * ss.columns + v.col, endFrame: v.row * ss.columns + v.col, fps: 8 };
                }
            }
        }
    }
    return config;
}
function saveSkinConfig(config) {
    const store = (0, ipc_handlers_1.getStore)();
    // Validate spritesheet dimensions
    if (config.spritesheet) {
        config.spritesheet.columns = Math.max(1, Math.min(16, config.spritesheet.columns || 1));
        config.spritesheet.rows = Math.max(1, Math.min(16, config.spritesheet.rows || 1));
    }
    // Collect paths to keep
    const keepPaths = [];
    if (config.singleImagePath)
        keepPaths.push(config.singleImagePath);
    if (config.moodImages) {
        Object.values(config.moodImages).forEach((p) => { if (p)
            keepPaths.push(p); });
    }
    if (config.spritesheet?.imagePath)
        keepPaths.push(config.spritesheet.imagePath);
    cleanupOldSkins(keepPaths);
    store.set('skin', config);
}
