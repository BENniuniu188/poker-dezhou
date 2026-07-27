/**
 * 存档与持久化系统
 * 使用 localStorage 保存游戏进度、设置和统计数据
 * 命名空间：TP.Save
 */
(function (global) {
    "use strict";

    const TP = global.TP || (global.TP = {});

    const STORAGE_KEYS = {
        GAME_STATE: "texas_save_game_state",
        SETTINGS: "texas_save_settings",
        STATS: "texas_save_stats",
    };

    const SaveManager = {
        // ===== 游戏进度存档 =====

        saveGame(game) {
            try {
                const data = {
                    version: 1,
                    timestamp: Date.now(),
                    config: game.config,
                    handNumber: game.handNumber,
                    dealerIndex: game.dealerIndex,
                    smallBlind: game.smallBlind,
                    bigBlind: game.bigBlind,
                    blindLevel: game.blindLevel,
                    timeRemaining: game.timeRemaining,
                    timeToNextBlind: game.timeToNextBlind,
                    tournamentOver: game.tournamentOver,
                    players: game.players.map((p) => ({
                        id: p.id,
                        name: p.name,
                        isHuman: p.isHuman,
                        characterId: p.character ? p.character.id : null,
                        chips: p.chips,
                        eliminated: p.eliminated,
                        stats: { ...p.stats },
                    })),
                };
                localStorage.setItem(STORAGE_KEYS.GAME_STATE, JSON.stringify(data));
                return true;
            } catch (e) {
                console.error("[存档] 保存失败:", e);
                return false;
            }
        },

        loadGame() {
            try {
                const raw = localStorage.getItem(STORAGE_KEYS.GAME_STATE);
                if (!raw) return null;
                const data = JSON.parse(raw);
                if (data.version !== 1) return null;
                return data;
            } catch (e) {
                console.error("[存档] 读取失败:", e);
                return null;
            }
        },

        hasSave() {
            try {
                const raw = localStorage.getItem(STORAGE_KEYS.GAME_STATE);
                if (!raw) return false;
                const data = JSON.parse(raw);
                return !data.tournamentOver;
            } catch (e) {
                return false;
            }
        },

        clearGame() {
            try {
                localStorage.removeItem(STORAGE_KEYS.GAME_STATE);
                return true;
            } catch (e) {
                return false;
            }
        },

        // ===== 设置存档 =====

        saveSettings(settings) {
            try {
                localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify({
                    version: 1,
                    ...settings,
                }));
                return true;
            } catch (e) {
                return false;
            }
        },

        loadSettings() {
            try {
                const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
                if (!raw) return null;
                return JSON.parse(raw);
            } catch (e) {
                return null;
            }
        },

        // ===== 统计数据存档 =====

        saveStats(stats) {
            try {
                const existing = this.loadStats() || {};
                localStorage.setItem(STORAGE_KEYS.STATS, JSON.stringify({
                    ...existing,
                    ...stats,
                    lastUpdated: Date.now(),
                }));
                return true;
            } catch (e) {
                return false;
            }
        },

        loadStats() {
            try {
                const raw = localStorage.getItem(STORAGE_KEYS.STATS);
                if (!raw) return null;
                return JSON.parse(raw);
            } catch (e) {
                return null;
            }
        },

        clearAll() {
            for (const key of Object.values(STORAGE_KEYS)) {
                try { localStorage.removeItem(key); } catch (e) {}
            }
        },
    };

    TP.Save = SaveManager;
})(window);
