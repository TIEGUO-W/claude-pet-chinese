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
Object.defineProperty(exports, "__esModule", { value: true });
exports.EventWatcher = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const os = __importStar(require("os"));
const EVENTS_DIR = path.join(os.homedir(), '.claude-pet');
const EVENTS_FILE = path.join(EVENTS_DIR, 'events.jsonl');
class EventWatcher {
    callback;
    watcher = null;
    pollInterval = null;
    lastReadPosition = 0;
    debounceTimer = null;
    constructor(callback) {
        this.callback = callback;
    }
    start() {
        // Ensure events directory exists
        fs.mkdirSync(EVENTS_DIR, { recursive: true });
        // Create events file if it doesn't exist
        if (!fs.existsSync(EVENTS_FILE)) {
            fs.writeFileSync(EVENTS_FILE, '');
        }
        // Record initial file size
        const stat = fs.statSync(EVENTS_FILE);
        this.lastReadPosition = stat.size;
        // Try fs.watch with debounce
        let watchFired = false;
        try {
            this.watcher = fs.watch(EVENTS_FILE, () => {
                watchFired = true;
                if (this.debounceTimer) {
                    clearTimeout(this.debounceTimer);
                }
                this.debounceTimer = setTimeout(() => {
                    this.readNewEvents();
                }, 200);
            });
            // Test write to verify fs.watch works
            const testTimeout = setTimeout(() => {
                if (!watchFired) {
                    // fs.watch didn't fire — fall back to polling
                    if (this.watcher) {
                        this.watcher.close();
                        this.watcher = null;
                    }
                    this.startPolling();
                }
            }, 2000);
            // Perform test write
            fs.appendFileSync(EVENTS_FILE, '');
            // If watcher errors out, fall back to polling
            this.watcher.on('error', () => {
                clearTimeout(testTimeout);
                if (this.watcher) {
                    this.watcher.close();
                    this.watcher = null;
                }
                this.startPolling();
            });
        }
        catch {
            // fs.watch not supported — fall back to polling
            this.startPolling();
        }
    }
    stop() {
        if (this.watcher) {
            this.watcher.close();
            this.watcher = null;
        }
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
            this.pollInterval = null;
        }
        if (this.debounceTimer) {
            clearTimeout(this.debounceTimer);
            this.debounceTimer = null;
        }
    }
    startPolling() {
        this.pollInterval = setInterval(() => {
            this.readNewEvents();
        }, 3000);
    }
    readNewEvents() {
        try {
            const stat = fs.statSync(EVENTS_FILE);
            // File was trimmed/truncated — reset position
            if (stat.size < this.lastReadPosition) {
                this.lastReadPosition = 0;
            }
            // No new data
            if (stat.size === this.lastReadPosition) {
                return;
            }
            // Read only the new portion of the file
            const fd = fs.openSync(EVENTS_FILE, 'r');
            const bufferSize = stat.size - this.lastReadPosition;
            const buffer = Buffer.alloc(bufferSize);
            fs.readSync(fd, buffer, 0, bufferSize, this.lastReadPosition);
            fs.closeSync(fd);
            this.lastReadPosition = stat.size;
            const newContent = buffer.toString('utf-8');
            const lines = newContent.split('\n').filter((line) => line.trim().length > 0);
            for (const line of lines) {
                try {
                    const parsed = JSON.parse(line);
                    if (parsed &&
                        typeof parsed === 'object' &&
                        typeof parsed.type === 'string' &&
                        typeof parsed.timestamp === 'string' &&
                        ['feed', 'play', 'pet'].includes(parsed.type)) {
                        this.callback(parsed);
                    }
                }
                catch {
                    // Invalid JSON line — skip silently
                }
            }
            this.trimIfNeeded();
        }
        catch {
            // File read error — log but never throw
        }
    }
    trimIfNeeded() {
        try {
            const content = fs.readFileSync(EVENTS_FILE, 'utf-8');
            const lines = content.split('\n').filter(l => l.trim());
            if (lines.length > 100) {
                const trimmed = lines.slice(-50).join('\n') + '\n';
                fs.writeFileSync(EVENTS_FILE, trimmed);
                this.lastReadPosition = Buffer.byteLength(trimmed);
            }
        }
        catch { /* ignore */ }
    }
}
exports.EventWatcher = EventWatcher;
