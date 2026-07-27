/**
 * 德州扑克核心逻辑
 * 包含：牌组、发牌、牌型评估、底池管理
 * 命名空间：TP (Texas Poker)
 */
(function (global) {
    "use strict";

    const TP = (global.TP = global.TP || {});

    // ===== 常量 =====
    const SUITS = ["♠", "♥", "♦", "♣"]; // 0:黑桃 1:红心 2:方块 3:梅花
    const RANKS = ["", "", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
    const HAND_NAMES = [
        "", "高牌", "一对", "两对", "三条", "顺子",
        "同花", "葫芦", "四条", "同花顺", "皇家同花顺"
    ];

    // ===== 卡牌 =====
    class Card {
        constructor(rank, suit) {
            this.rank = rank; // 2-14 (A=14)
            this.suit = suit; // 0-3
        }
        get rankStr() {
            return RANKS[this.rank];
        }
        get suitStr() {
            return SUITS[this.suit];
        }
        get isRed() {
            return this.suit === 1 || this.suit === 2;
        }
        toString() {
            return this.rankStr + this.suitStr;
        }
    }

    // ===== 牌组 =====
    class Deck {
        constructor() {
            this.cards = [];
            this.reset();
        }
        reset() {
            this.cards = [];
            for (let s = 0; s < 4; s++) {
                for (let r = 2; r <= 14; r++) {
                    this.cards.push(new Card(r, s));
                }
            }
            this.shuffle();
        }
        shuffle() {
            for (let i = this.cards.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
            }
        }
        deal(n = 1) {
            const out = [];
            for (let i = 0; i < n && this.cards.length > 0; i++) {
                out.push(this.cards.pop());
            }
            return out;
        }
    }

    // ===== 牌型评估 =====
    // 从 5-7 张牌中找出最佳 5 张组合，返回 {rank, tiebreak, name, cards}
    const HandEvaluator = {
        evaluate(cards) {
            if (!cards || cards.length < 5) return null;
            // 过滤无效卡牌
            const valid = cards.filter(c => c && c.rank && c.suit !== undefined);
            if (valid.length < 5) return null;
            // 从所有 5 张组合中选最佳
            const combos = combinations(valid, 5);
            let best = null;
            for (const c of combos) {
                const r = this.evaluate5(c);
                if (!r) continue;
                if (!best || compareHand(r, best) > 0) {
                    best = r;
                }
            }
            return best;
        },

        // 评估 5 张牌
        evaluate5(cards) {
            // 过滤无效卡牌
            const valid = cards.filter(c => c && c.rank && c.suit !== undefined);
            if (valid.length < 5) return null;
            const sorted = [...valid].sort((a, b) => b.rank - a.rank);
            const ranks = sorted.map((c) => c.rank);
            const suits = sorted.map((c) => c.suit);

            const isFlush = suits.every((s) => s === suits[0]);
            const isStraight = this._isStraight(ranks);

            // 统计点数出现次数
            const counts = {};
            for (const r of ranks) counts[r] = (counts[r] || 0) + 1;
            const countVals = Object.values(counts).sort((a, b) => b - a);
            const groupedRanks = Object.keys(counts)
                .map(Number)
                .sort((a, b) => counts[b] - counts[a] || b - a);

            let rank, tiebreak, name;

            if (isStraight && isFlush && ranks[0] === 14 && ranks[4] === 10) {
                rank = 10; name = HAND_NAMES[10]; tiebreak = [14];
            } else if (isStraight && isFlush) {
                rank = 9; name = HAND_NAMES[9];
                tiebreak = [ranks[0] === 14 && ranks[4] === 2 ? 5 : ranks[0]];
            } else if (countVals[0] === 4) {
                rank = 8; name = HAND_NAMES[8];
                tiebreak = [groupedRanks[0], groupedRanks[1]];
            } else if (countVals[0] === 3 && countVals[1] === 2) {
                rank = 7; name = HAND_NAMES[7];
                tiebreak = [groupedRanks[0], groupedRanks[1]];
            } else if (isFlush) {
                rank = 6; name = HAND_NAMES[6]; tiebreak = ranks;
            } else if (isStraight) {
                rank = 5; name = HAND_NAMES[5];
                tiebreak = [ranks[0] === 14 && ranks[4] === 2 ? 5 : ranks[0]];
            } else if (countVals[0] === 3) {
                rank = 4; name = HAND_NAMES[4];
                tiebreak = [groupedRanks[0], groupedRanks[1], groupedRanks[2]];
            } else if (countVals[0] === 2 && countVals[1] === 2) {
                rank = 3; name = HAND_NAMES[3];
                tiebreak = [
                    Math.max(groupedRanks[0], groupedRanks[1]),
                    Math.min(groupedRanks[0], groupedRanks[1]),
                    groupedRanks[2],
                ];
            } else if (countVals[0] === 2) {
                rank = 2; name = HAND_NAMES[2];
                tiebreak = [groupedRanks[0], groupedRanks[1], groupedRanks[2], groupedRanks[3]];
            } else {
                rank = 1; name = HAND_NAMES[1]; tiebreak = ranks;
            }

            return { rank, tiebreak, name, cards: sorted };
        },

        _isStraight(ranks) {
            const unique = [...new Set(ranks)].sort((a, b) => b - a);
            if (unique.length < 5) return false;
            // 普通顺子
            if (unique[0] - unique[4] === 4) return true;
            // A-2-3-4-5 (轮子)
            if (unique[0] === 14 && unique[1] === 5 && unique[2] === 4 && unique[3] === 3 && unique[4] === 2) return true;
            return false;
        },
    };

    // 比较两手牌，正数表示 a 胜，负数 b 胜，0 平
    function compareHand(a, b) {
        if (a.rank !== b.rank) return a.rank - b.rank;
        for (let i = 0; i < a.tiebreak.length; i++) {
            if (a.tiebreak[i] !== b.tiebreak[i]) return a.tiebreak[i] - b.tiebreak[i];
        }
        return 0;
    }

    // 从数组中取 n 个的所有组合
    function combinations(arr, n) {
        const result = [];
        const helper = (start, combo) => {
            if (combo.length === n) {
                result.push([...combo]);
                return;
            }
            for (let i = start; i < arr.length; i++) {
                combo.push(arr[i]);
                helper(i + 1, combo);
                combo.pop();
            }
        };
        helper(0, []);
        return result;
    }

    // ===== 底池管理 =====
    class PotManager {
        constructor() {
            this.pots = []; // [{amount, eligiblePlayers: [playerId]}]
            this.currentBets = new Map(); // playerId -> 本轮下注
        }

        // 玩家下注
        addBet(playerId, amount) {
            this.currentBets.set(playerId, (this.currentBets.get(playerId) || 0) + amount);
        }

        // 获取玩家本轮下注
        getBet(playerId) {
            return this.currentBets.get(playerId) || 0;
        }

        // 当前轮最高下注
        maxBet() {
            let m = 0;
            for (const v of this.currentBets.values()) if (v > m) m = v;
            return m;
        }

        // 玩家需跟注金额
        toCall(playerId) {
            return this.maxBet() - this.getBet(playerId);
        }

        // 本轮结束后，将下注汇集到底池
        collectBets(activePlayerIds) {
            if (this.currentBets.size === 0) return;
            const bets = Array.from(this.currentBets.entries())
                .filter(([pid, amt]) => amt > 0)
                .sort((a, b) => a[1] - b[1]);

            let prevLevel = 0;
            for (let i = 0; i < bets.length; i++) {
                const level = bets[i][1];
                if (level <= prevLevel) continue;
                const diff = level - prevLevel;
                const eligible = [];
                let participantCount = 0;
                for (const [pid, bet] of bets) {
                    if (bet >= level) {
                        participantCount++;
                        if (activePlayerIds.includes(pid)) eligible.push(pid);
                    }
                }
                const potAmount = diff * participantCount;
                if (potAmount > 0) {
                    this.pots.push({ amount: potAmount, eligiblePlayers: eligible });
                }
                prevLevel = level;
            }
            this.currentBets.clear();
        }

        // 获取底池总额
        totalPot() {
            let total = 0;
            for (const p of this.pots) total += p.amount;
            for (const v of this.currentBets.values()) total += v;
            return total;
        }

        // 分配奖金给赢家
        // winners: [{playerId, hand}] 按牌力降序
        distributePots(winners) {
            const results = new Map(); // playerId -> amount
            const potDetails = []; // 每个池的详细分配
            for (let i = 0; i < this.pots.length; i++) {
                const pot = this.pots[i];
                // 找出此池的合格赢家中最强的
                const potWinners = winners.filter((w) => pot.eligiblePlayers.includes(w.playerId));
                let detail = {
                    index: i,
                    name: i === 0 ? "主池" : `边池 ${i}`,
                    amount: pot.amount,
                    eligibleCount: pot.eligiblePlayers.length,
                    winners: [],
                };
                if (potWinners.length === 0) {
                    potDetails.push(detail);
                    continue;
                }
                const bestHand = potWinners[0].hand;
                const tied = potWinners.filter((w) => compareHand(w.hand, bestHand) === 0);
                const share = Math.floor(pot.amount / tied.length);
                const remainder = pot.amount - share * tied.length;
                for (let j = 0; j < tied.length; j++) {
                    const amt = share + (j === 0 ? remainder : 0);
                    results.set(tied[j].playerId, (results.get(tied[j].playerId) || 0) + amt);
                    detail.winners.push({ playerId: tied[j].playerId, hand: tied[j].hand, amount: amt });
                }
                potDetails.push(detail);
            }
            this.pots = [];
            return { results, potDetails };
        }

        reset() {
            this.pots = [];
            this.currentBets.clear();
        }
    }

    // ===== 导出 =====
    TP.Card = Card;
    TP.Deck = Deck;
    TP.HandEvaluator = HandEvaluator;
    TP.PotManager = PotManager;
    TP.compareHand = compareHand;
    TP.HAND_NAMES = HAND_NAMES;
    TP.SUITS = SUITS;
    TP.RANKS = RANKS;
})(window);
