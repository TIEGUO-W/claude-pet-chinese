"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateAutoLaunch = updateAutoLaunch;
exports.syncAutoLaunch = syncAutoLaunch;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const AutoLaunch = require('auto-launch');
let petAutoLaunch = null;
function getAutoLaunch() {
    if (petAutoLaunch)
        return petAutoLaunch;
    try {
        petAutoLaunch = new AutoLaunch({ name: 'Claude Pet' });
        return petAutoLaunch;
    }
    catch {
        // Fails in dev/non-packaged mode — no Electron app path available
        return null;
    }
}
async function updateAutoLaunch(enabled) {
    try {
        const al = getAutoLaunch();
        if (!al)
            return;
        const isEnabled = await al.isEnabled();
        if (enabled && !isEnabled) {
            await al.enable();
        }
        else if (!enabled && isEnabled) {
            await al.disable();
        }
    }
    catch (err) {
        console.warn('[auto-launch] failed to update:', err);
    }
}
async function syncAutoLaunch(autoStart) {
    await updateAutoLaunch(autoStart);
}
