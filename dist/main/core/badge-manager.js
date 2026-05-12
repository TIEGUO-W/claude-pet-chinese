"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BadgeManager = void 0;
const badge_registry_1 = require("./badge-registry");
class BadgeManager {
    unlocked;
    constructor(persisted) {
        this.unlocked = new Map(persisted.map((b) => [b.id, b]));
    }
    unlock(id, now) {
        if (this.unlocked.has(id))
            return false;
        if (!(0, badge_registry_1.getBadgeById)(id))
            return false;
        this.unlocked.set(id, { id, unlockedAt: now.toISOString() });
        return true;
    }
    processTriggered(triggeredIds, now) {
        const newlyUnlocked = [];
        for (const id of triggeredIds) {
            if (this.unlock(id, now)) {
                newlyUnlocked.push(id);
            }
        }
        return newlyUnlocked;
    }
    getState() {
        const byTier = {
            bronze: { unlocked: 0, total: 0 },
            silver: { unlocked: 0, total: 0 },
            gold: { unlocked: 0, total: 0 },
        };
        for (const entry of badge_registry_1.BADGE_REGISTRY) {
            byTier[entry.tier].total++;
            if (this.unlocked.has(entry.id)) {
                byTier[entry.tier].unlocked++;
            }
        }
        return {
            unlocked: [...this.unlocked.values()],
            totalCount: badge_registry_1.BADGE_REGISTRY.length,
            byTier,
        };
    }
    serialize() {
        return [...this.unlocked.values()];
    }
}
exports.BadgeManager = BadgeManager;
