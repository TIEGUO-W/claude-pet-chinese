"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QuoteCollectionManager = void 0;
const quote_registry_1 = require("./quote-registry");
/**
 * Manages the quote collection state. Pure logic, no Electron dependencies.
 * Caller is responsible for persisting via electron-store.
 */
class QuoteCollectionManager {
    unlocked;
    constructor(persisted) {
        this.unlocked = new Map(persisted.map((q) => [q.id, q]));
    }
    unlock(id, now) {
        if (this.unlocked.has(id))
            return false;
        if (!(0, quote_registry_1.getQuoteById)(id))
            return false;
        this.unlocked.set(id, { id, unlockedAt: now.toISOString() });
        return true;
    }
    isUnlocked(id) {
        return this.unlocked.has(id);
    }
    getUnlocked() {
        return [...this.unlocked.values()];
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
        const byRarity = {
            common: { unlocked: 0, total: 0 },
            rare: { unlocked: 0, total: 0 },
            legendary: { unlocked: 0, total: 0 },
            secret: { unlocked: 0, total: 0 },
        };
        for (const entry of quote_registry_1.QUOTE_REGISTRY) {
            byRarity[entry.rarity].total++;
            if (this.unlocked.has(entry.id)) {
                byRarity[entry.rarity].unlocked++;
            }
        }
        return {
            unlocked: this.getUnlocked(),
            totalCount: quote_registry_1.QUOTE_REGISTRY.length,
            byRarity,
        };
    }
    serialize() {
        return this.getUnlocked();
    }
}
exports.QuoteCollectionManager = QuoteCollectionManager;
