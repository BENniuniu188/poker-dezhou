/**
 * 游戏主逻辑与状态机
 * 包含：玩家管理、下注流程、位置轮转、锦标赛模式
 * 命名空间：TP.Game
 */
(function (global) {
    "use strict";

    const TP = global.TP || (global.TP = {});

    // 游戏阶段
    const STAGES = ["preflop", "flop", "turn", "river", "showdown"];

    // 盲注递增表
    const BLIND_SCHEDULE = [
        { small: 25, big: 50 },
        { small: 50, big: 100 },
        { small: 100, big: 200 },
        { small: 200, big: 400 },
        { small: 400, big: 800 },
        { small: 800, big: 1600 },
        { small: 1500, big: 3000 },
        { small: 3000, big: 6000 },
    ];

    // ===== 玩家类 =====
    class Player {
        constructor(id, name, isHuman, character, chips) {
            this.id = id;
            this.name = name;
            this.isHuman = isHuman;
            this.character = character; // AI 角色配置 (人类为 null)
            this.chips = chips;
            this.holeCards = [];
            this.folded = false;
            this.allIn = false;
            this.actedThisRound = false;
            this.lastAction = null;
            this.betThisRound = 0;
            this.totalBetThisHand = 0;
            this.eliminated = false;
            this.handResult = null;
            this.stats = {
                handsWon: 0,
                handsPlayed: 0,
                vpip: 0,
                raises: 0,
                bestHand: null,
                biggestPot: 0,
                eliminations: 0,
            };
        }

        resetForHand() {
            this.holeCards = [];
            this.folded = false;
            this.allIn = false;
            this.actedThisRound = false;
            this.lastAction = null;
            this.betThisRound = 0;
            this.totalBetThisHand = 0;
            this.handResult = null;
        }

        resetForRound() {
            this.actedThisRound = false;
            this.betThisRound = 0;
        }
    }

    // ===== 游戏主类 =====
    class Game {
        constructor(config) {
            this.config = config; // {playerCount, timeLimit, difficulty, startingChips}
            this.players = [];
            this.deck = null;
            this.communityCards = [];
            this.potManager = new TP.PotManager();
            this.stage = null;
            this.dealerIndex = 0;
            this.currentPlayerIndex = 0;
            this.smallBlind = 25;
            this.bigBlind = 50;
            this.blindLevel = 0;
            this.handNumber = 0;
            this.lastRaiserId = null;
            this.preflopRaiserId = null;
            this.minRaise = 50;

            // 锦标赛
            this.timeLimit = config.timeLimit; // 秒, 0 = 无限
            this.timeRemaining = config.timeLimit;
            this.blindInterval = 300; // 5 分钟升一次盲注
            this.timeToNextBlind = 300;
            this.tournamentOver = false;
            this.startTime = 0;

            // 事件
            this.listeners = new Map();

            // AI 引擎
            this.aiEngines = new Map();
        }

        // ===== 事件系统 =====
        on(event, callback) {
            if (!this.listeners.has(event)) this.listeners.set(event, []);
            this.listeners.get(event).push(callback);
        }

        emit(event, data) {
            const cbs = this.listeners.get(event);
            if (cbs) for (const cb of cbs) cb(data);
        }

        // ===== 初始化 =====
        init() {
            // 创建玩家：玩家 0 是人类，其余是 AI
            let aiChars = [];
            if (this.config.selectedAIs && this.config.selectedAIs.length > 0) {
                // 使用玩家选择的角色
                for (const id of this.config.selectedAIs) {
                    const char = TP.AI.CHARACTERS.find(c => c.id === id);
                    if (char) aiChars.push(char);
                }
            } else {
                // 随机选择
                const pool = [...TP.AI.CHARACTERS];
                for (let i = 0; i < this.config.playerCount - 1; i++) {
                    const idx = Math.floor(Math.random() * pool.length);
                    aiChars.push(pool.splice(idx, 1)[0]);
                }
            }
            // 打乱 AI 顺序，随机座位
            for (let i = aiChars.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [aiChars[i], aiChars[j]] = [aiChars[j], aiChars[i]];
            }

            for (let i = 0; i < this.config.playerCount; i++) {
                if (i === 0) {
                    this.players.push(new Player(i, "你", true, null, this.config.startingChips));
                } else {
                    const char = aiChars[i - 1];
                    const player = new Player(i, char.name, false, char, this.config.startingChips);
                    this.players.push(player);
                    this.aiEngines.set(
                        i,
                        new TP.AI.DecisionEngine(char, this.config.difficulty)
                    );
                }
            }

            // 随机庄家位
            this.dealerIndex = Math.floor(Math.random() * this.config.playerCount);
            this.startTime = Date.now();
            this.emit("init", { players: this.players });
        }

        // ===== 从存档恢复 =====
        loadFromSave(saveData) {
            // 恢复基本状态
            this.handNumber = saveData.handNumber;
            this.dealerIndex = saveData.dealerIndex;
            this.smallBlind = saveData.smallBlind;
            this.bigBlind = saveData.bigBlind;
            this.blindLevel = saveData.blindLevel;
            this.timeRemaining = saveData.timeRemaining;
            this.timeToNextBlind = saveData.timeToNextBlind;
            this.tournamentOver = saveData.tournamentOver;

            // 恢复玩家筹码和统计
            for (const savedPlayer of saveData.players) {
                const p = this.players.find(pp => pp.id === savedPlayer.id);
                if (p) {
                    p.chips = savedPlayer.chips;
                    p.eliminated = savedPlayer.eliminated;
                    if (savedPlayer.stats) {
                        p.stats = { ...p.stats, ...savedPlayer.stats };
                    }
                }
            }

            this.emit("init", { players: this.players });
        }

        // ===== 保存游戏 =====
        saveGame() {
            if (TP.Save && TP.Save.saveGame) {
                return TP.Save.saveGame(this);
            }
            return false;
        }

        // ===== 开始新一手牌 =====
        startNewHand() {
            if (this.tournamentOver) return;

            // 检查是否结束（仅剩 1 人有筹码）
            const alive = this.players.filter((p) => !p.eliminated && p.chips > 0);
            if (alive.length <= 1) {
                this.endTournament();
                return;
            }

            this.handNumber++;
            console.log(`[游戏] 第 ${this.handNumber} 手开始，庄家: ${this.players[this.dealerIndex]?.name}`);
            this.deck = new TP.Deck();
            this.communityCards = [];
            this.potManager.reset();
            this.stage = "preflop";
            this.lastRaiserId = null;
            this.preflopRaiserId = null;
            this.minRaise = this.bigBlind;

            // 重置玩家状态
            for (const p of this.players) {
                if (!p.eliminated) p.resetForHand();
            }

            // 移动庄家位到下一个活跃玩家
            this.dealerIndex = this._nextAliveIndex(this.dealerIndex);

            // 发底牌
            for (const p of this.players) {
                if (!p.eliminated) {
                    p.holeCards = this.deck.deal(2);
                }
            }

            // 收盲注
            this._postBlinds();

            this.emit("handStart", {
                handNumber: this.handNumber,
                dealerIndex: this.dealerIndex,
                players: this.players,
            });

            // 设置第一个行动玩家 (pre-flop: 大盲下一位)
            const sbIndex = this._smallBlindIndex();
            const bbIndex = this._bigBlindIndex();
            this.currentPlayerIndex = this._nextAliveIndex(bbIndex);

            this.emit("stageChange", { stage: this.stage, communityCards: this.communityCards });
            this.emit("playerTurn", { playerIndex: this.currentPlayerIndex });

            // 如果当前是 AI，自动行动
            this._maybeAITurn();
        }

        // ===== 盲注 =====
        _postBlinds() {
            const sbIndex = this._smallBlindIndex();
            const bbIndex = this._bigBlindIndex();
            const sb = this.players[sbIndex];
            const bb = this.players[bbIndex];

            const sbAmount = Math.min(sb.chips, this.smallBlind);
            const bbAmount = Math.min(bb.chips, this.bigBlind);

            sb.chips -= sbAmount;
            sb.betThisRound = sbAmount;
            sb.totalBetThisHand = sbAmount;
            sb.lastAction = "sb";
            this.potManager.addBet(sb.id, sbAmount);
            if (sb.chips === 0) sb.allIn = true;

            bb.chips -= bbAmount;
            bb.betThisRound = bbAmount;
            bb.totalBetThisHand = bbAmount;
            bb.lastAction = "bb";
            this.potManager.addBet(bb.id, bbAmount);
            if (bb.chips === 0) bb.allIn = true;

            this.emit("blindsPosted", { sbIndex, bbIndex, sbAmount, bbAmount });
        }

        _smallBlindIndex() {
            return this._nextAliveIndex(this.dealerIndex);
        }

        _bigBlindIndex() {
            return this._nextAliveIndex(this._smallBlindIndex());
        }

        _nextAliveIndex(from) {
            let idx = (from + 1) % this.players.length;
            let tries = 0;
            while ((this.players[idx].eliminated || this.players[idx].chips === 0) && tries < this.players.length) {
                idx = (idx + 1) % this.players.length;
                tries++;
            }
            return idx;
        }

        // ===== 玩家操作 =====
        // action: "fold" | "check" | "call" | "bet" | "raise" | "allin"
        playerAction(playerIndex, action, amount = 0) {
            if (playerIndex !== this.currentPlayerIndex) return false;
            if (this.tournamentOver) return false;

            const player = this.players[playerIndex];
            if (player.folded || player.allIn) {
                this._advanceTurn();
                return true;
            }

            const toCall = this.potManager.toCall(player.id);
            const maxBet = this.potManager.maxBet();

            switch (action) {
                case "fold":
                    player.folded = true;
                    player.lastAction = "fold";
                    player.actedThisRound = true;
                    this.emit("playerAction", { playerIndex, action: "fold" });
                    break;

                case "check":
                    if (toCall > 0) return false;
                    player.lastAction = "check";
                    player.actedThisRound = true;
                    this.emit("playerAction", { playerIndex, action: "check" });
                    break;

                case "call": {
                    const callAmt = Math.min(toCall, player.chips);
                    player.chips -= callAmt;
                    player.betThisRound += callAmt;
                    player.totalBetThisHand += callAmt;
                    this.potManager.addBet(player.id, callAmt);
                    if (player.chips === 0) player.allIn = true;
                    player.lastAction = "call";
                    player.actedThisRound = true;
                    if (player.isHuman && this.stage === "preflop" && callAmt > 0) {
                        player.stats.vpip++;
                    }
                    this.emit("playerAction", { playerIndex, action: "call", amount: callAmt });
                    break;
                }

                case "bet":
                case "raise": {
                    // amount 是本轮总下注金额（达到此金额）
                    let target = Math.max(amount, maxBet + this.minRaise);
                    if (action === "bet") target = Math.max(amount, this.bigBlind);
                    // 确保不超过玩家筹码
                    target = Math.min(target, player.betThisRound + player.chips);
                    let need = target - player.betThisRound;
                    if (need <= 0) {
                        // 无法加注，转为跟注
                        const callAmt = Math.min(toCall, player.chips);
                        if (callAmt > 0) {
                            player.chips -= callAmt;
                            player.betThisRound += callAmt;
                            player.totalBetThisHand += callAmt;
                            this.potManager.addBet(player.id, callAmt);
                            if (player.chips === 0) player.allIn = true;
                            player.lastAction = "call";
                        } else {
                            player.lastAction = "check";
                        }
                        player.actedThisRound = true;
                        this.emit("playerAction", { playerIndex, action: player.lastAction, amount: player.betThisRound });
                        break;
                    }
                    player.chips -= need;
                    player.betThisRound += need;
                    player.totalBetThisHand += need;
                    this.potManager.addBet(player.id, need);
                    if (player.chips === 0) player.allIn = true;

                    // 更新最小加注
                    const raiseDiff = player.betThisRound - maxBet;
                    if (raiseDiff > this.minRaise) this.minRaise = raiseDiff;
                    this.lastRaiserId = player.id;
                    if (this.stage === "preflop") {
                        this.preflopRaiserId = player.id;
                    }

                    // 重置其他玩家的 actedThisRound（他们需要再次行动）
                    for (const p of this.players) {
                        if (p.id !== player.id && !p.folded && !p.allIn && !p.eliminated) {
                            p.actedThisRound = false;
                        }
                    }

                    player.lastAction = action === "bet" ? "bet" : "raise";
                    player.actedThisRound = true;
                    player.stats.raises++;
                    if (player.isHuman) player.stats.vpip++;
                    this.emit("playerAction", {
                        playerIndex,
                        action: player.lastAction,
                        amount: player.betThisRound,
                    });
                    break;
                }

                case "allin": {
                    const allInAmt = player.chips;
                    player.chips = 0;
                    player.betThisRound += allInAmt;
                    player.totalBetThisHand += allInAmt;
                    this.potManager.addBet(player.id, allInAmt);
                    player.allIn = true;
                    player.lastAction = "allin";
                    player.actedThisRound = true;

                    // 如果全押金额超过当前最大注，则视为加注
                    if (player.betThisRound > maxBet) {
                        const raiseDiff = player.betThisRound - maxBet;
                        if (raiseDiff > this.minRaise) this.minRaise = raiseDiff;
                        this.lastRaiserId = player.id;
                    if (this.stage === "preflop") {
                        this.preflopRaiserId = player.id;
                    }
                        for (const p of this.players) {
                            if (p.id !== player.id && !p.folded && !p.allIn && !p.eliminated) {
                                p.actedThisRound = false;
                            }
                        }
                    }
                    if (player.isHuman) player.stats.vpip++;
                    this.emit("playerAction", {
                        playerIndex,
                        action: "allin",
                        amount: player.betThisRound,
                    });
                    break;
                }
            }

            // 记录对手行为给 AI
            for (const [pid, engine] of this.aiEngines) {
                if (pid !== player.id) engine.recordOpponent(player.id, action);
            }

            // 前进到下一玩家
            this._advanceTurn();
            return true;
        }

        // ===== 前进到下一玩家或阶段 =====
        _advanceTurn() {
            // 检查本轮是否结束
            if (this._isRoundOver()) {
                this._endRound();
                return;
            }

            // 找下一个需要行动的玩家
            this.currentPlayerIndex = this._nextActivePlayer(this.currentPlayerIndex);
            this.emit("playerTurn", { playerIndex: this.currentPlayerIndex });

            this._maybeAITurn();
        }

        _nextActivePlayer(from) {
            let idx = (from + 1) % this.players.length;
            let tries = 0;
            while (tries < this.players.length) {
                const p = this.players[idx];
                if (!p.folded && !p.allIn && !p.eliminated && !p.actedThisRound) {
                    return idx;
                }
                idx = (idx + 1) % this.players.length;
                tries++;
            }
            return from;
        }

        _isRoundOver() {
            const active = this.players.filter((p) => !p.folded && !p.eliminated);
            if (active.length <= 1) return true;

            // 所有未弃牌、未全押的玩家都已行动且下注相等
            const needAct = active.filter((p) => !p.allIn);
            const allActed = needAct.every((p) => p.actedThisRound);
            if (!allActed) return false;

            const maxBet = this.potManager.maxBet();
            const allMatched = needAct.every((p) => p.betThisRound === maxBet);
            return allMatched;
        }

        // ===== 结束本轮 =====
        _endRound() {
            // 收集下注到底池
            const activePlayerIds = this.players
                .filter((p) => !p.folded && !p.eliminated)
                .map((p) => p.id);
            this.potManager.collectBets(activePlayerIds);

            // 重置玩家本轮状态
            for (const p of this.players) {
                if (!p.eliminated) p.resetForRound();
            }
            this.lastRaiserId = null;
            this.preflopRaiserId = null;
            this.minRaise = this.bigBlind;

            // 检查是否仅剩 1 人
            const stillIn = this.players.filter((p) => !p.folded && !p.eliminated);
            if (stillIn.length <= 1) {
                this._showdown();
                return;
            }

            // 进入下一阶段
            const stageIdx = STAGES.indexOf(this.stage);
            const nextStage = STAGES[stageIdx + 1];

            if (nextStage === "showdown") {
                this._showdown();
                return;
            }

            this.stage = nextStage;

            // 发公共牌
            if (nextStage === "flop") {
                this.communityCards.push(...this.deck.deal(3));
            } else if (nextStage === "turn" || nextStage === "river") {
                this.communityCards.push(...this.deck.deal(1));
            }
            console.log(`[游戏] 进入 ${nextStage}，公共牌: ${this.communityCards.map(c => c.toString()).join(" ")}`);

            this.emit("stageChange", { stage: this.stage, communityCards: this.communityCards });
            this.emit("roundEnd", { pot: this.potManager.totalPot() });

            // 检查所有活跃玩家是否都全押
            const canAct = this.players.filter((p) => !p.folded && !p.eliminated && !p.allIn);
            if (canAct.length === 0) {
                // 直接发完剩余公共牌并摊牌
                setTimeout(() => this._fastForward(), 800);
                return;
            }

            // 下一轮第一个行动者：庄家下一位活跃玩家
            this.currentPlayerIndex = this._nextAliveIndex(this.dealerIndex);
            // 跳过全押/弃牌的（限制循环次数避免死循环）
            let safety = 0;
            while ((this.players[this.currentPlayerIndex].allIn || this.players[this.currentPlayerIndex].folded) && safety < this.players.length * 2) {
                this.currentPlayerIndex = this._nextAliveIndex(this.currentPlayerIndex);
                safety++;
            }

            this.emit("playerTurn", { playerIndex: this.currentPlayerIndex });
            this._maybeAITurn();
        }

        // 快速发完剩余公共牌
        _fastForward() {
            while (this.communityCards.length < 5) {
                this.communityCards.push(...this.deck.deal(1));
                this.emit("stageChange", {
                    stage: STAGES[this.communityCards.length === 3 ? 1 : this.communityCards.length === 4 ? 2 : 3],
                    communityCards: this.communityCards,
                });
            }
            setTimeout(() => this._showdown(), 1000);
        }

        // ===== 摊牌 =====
        _showdown() {
            this.stage = "showdown";
            const stillIn = this.players.filter((p) => !p.folded && !p.eliminated);

            let evals = [];
            let winnings = new Map();
            let potDetails = [];
            let winners = [];

            if (stillIn.length === 1) {
                const winner = stillIn[0];
                const totalPot = this.potManager.totalPot();
                winner.chips += totalPot;
                if (winner.isHuman) winner.stats.handsWon++;
                winnings.set(winner.id, totalPot);
                potDetails = [{
                    index: 0,
                    name: "主池",
                    amount: totalPot,
                    eligibleCount: 1,
                    winners: [{ playerId: winner.id, hand: null, amount: totalPot }],
                }];
                this.potManager.pots = [];
                evals = [{ playerId: winner.id, hand: null }];
                winners = [{ playerId: winner.id, hand: null }];
                console.log(`[游戏] ${winner.isHuman ? "你" : winner.name} 直接赢得 ${totalPot}（其他人全部弃牌）`);
            } else {
                // 评估每位玩家最佳手牌
                for (const p of stillIn) {
                    const hand = TP.HandEvaluator.evaluate([...p.holeCards, ...this.communityCards]);
                    p.handResult = hand;
                    evals.push({ playerId: p.id, hand });
                    if (p.isHuman && (!p.stats.bestHand || (hand && hand.rank > p.stats.bestHand.rank))) {
                        p.stats.bestHand = hand;
                    }
                }
                evals.sort((a, b) => {
                    if (!a.hand && !b.hand) return 0;
                    if (!a.hand) return 1;
                    if (!b.hand) return -1;
                    return TP.compareHand(b.hand, a.hand);
                });
                const distResult = this.potManager.distributePots(evals);
                winnings = distResult.results;
                potDetails = distResult.potDetails;
                for (const [pid, amount] of winnings) {
                    const p = this.players.find(pp => pp.id === pid);
                    if (!p) continue;
                    p.chips += amount;
                    if (p.isHuman) {
                        p.stats.handsWon++;
                        if (amount > p.stats.biggestPot) p.stats.biggestPot = amount;
                    }
                }
                winners = evals.filter(
                    (e) => winnings.has(e.playerId) && winnings.get(e.playerId) > 0
                );
                for (const w of winners) {
                    const p = this.players.find(pp => pp.id === w.playerId);
                    const amt = winnings.get(w.playerId);
                    console.log(`[游戏] ${p.isHuman ? "你" : p.name} 以 ${w.hand ? w.hand.name : "弃牌赢"} 赢得 ${amt}`);
                }
            }

            // 触发摊牌事件（UI 显示获胜动画）
            this.emit("showdown", {
                evals,
                winners,
                winnings,
                communityCards: this.communityCards,
            });

            // 检查淘汰
            let humanEliminated = false;
            for (const p of this.players) {
                if (!p.eliminated && p.chips === 0) {
                    p.eliminated = true;
                    this.emit("playerEliminated", { playerId: p.id });
                    if (p.isHuman) humanEliminated = true;
                }
            }

            // 检查是否结束锦标赛：仅剩 1 人或人类玩家被淘汰
            const alive = this.players.filter((p) => !p.eliminated && p.chips > 0);
            if (alive.length <= 1 || humanEliminated) {
                this.endTournament();
            }

            // 结束本手
            this.emit("handEnd", { winners, winnings });

            // 自动保存
            if (!this.tournamentOver) {
                setTimeout(() => this.saveGame(), 100);
            }

            // 延迟弹出结算面板（让获胜动画先播放）
            setTimeout(() => {
                if (this.tournamentOver) return;
                // 构造结算数据
                const settlementData = {
                    communityCards: this.communityCards,
                    handNumber: this.handNumber,
                    potDetails,
                    players: this.players.map(p => {
                        const won = winnings.get(p.id) || 0;
                        return {
                            id: p.id,
                            name: p.name,
                            isHuman: p.isHuman,
                            character: p.character,
                            folded: p.folded,
                            eliminated: p.eliminated,
                            holeCards: p.holeCards,
                            handResult: p.handResult,
                            chipsAfter: p.chips,
                            totalBet: p.totalBetThisHand,
                            won,
                            delta: won - p.totalBetThisHand,
                            isWinner: won > 0,
                        };
                    }),
                };
                this.emit("settlement", settlementData);
            }, 1500);
        }

        // ===== 开始下一手（由 UI 触发） =====
        nextHand() {
            if (this.tournamentOver) return;
            this.startNewHand();
        }

        // ===== AI 自动行动 =====
        _maybeAITurn() {
            const player = this.players[this.currentPlayerIndex];
            if (!player || player.isHuman || player.folded || player.allIn || player.eliminated) return;

            // AI 思考延迟
            const delay = 800 + Math.random() * 1500;
            setTimeout(() => {
                if (this.tournamentOver) return;
                if (this.currentPlayerIndex !== this.players.indexOf(player)) return;
                if (player.folded || player.allIn) return;

                try {
                    const engine = this.aiEngines.get(player.id);
                    if (!engine) {
                        console.error("No AI engine for player", player.id);
                        return;
                    }
                    const activeOpponents = this.players.filter(
                        (p) => !p.folded && !p.eliminated && p.id !== player.id
                    ).length;

                    // 估算对手激进度（用于适应型 AI）
                    let opponentAggression = 0.5;
                    const humanStats = this.players[0].stats;
                    if (humanStats.handsPlayed > 0) {
                        opponentAggression = Math.min(1, humanStats.raises / Math.max(1, humanStats.handsPlayed));
                    }

                    const decision = engine.decide({
                        holeCards: player.holeCards,
                        communityCards: this.communityCards,
                        potManager: this.potManager,
                        stage: this.stage,
                        activeOpponents,
                        bigBlind: this.bigBlind,
                        myChips: player.chips,
                        playerId: player.id,
                        position: this._getPosition(player.id),
                        opponentAggression,
                        wasRaiser: this.preflopRaiserId === player.id,
                    });

                    // 执行决策
                    let action = decision.action;
                    let amount = decision.amount || 0;

                    // 调整 action 名以匹配 playerAction
                    if (action === "bet") {
                        if (this.potManager.maxBet() > 0) {
                            action = "raise";
                        }
                    }

                    this.playerAction(this.currentPlayerIndex, action, amount);
                } catch (err) {
                    console.error("AI decision error for player", player.id, player.name, err);
                    // 出错时默认过牌/弃牌，避免卡住
                    const toCall = this.potManager.toCall(player.id);
                    const fallback = toCall === 0 ? "check" : "fold";
                    this.playerAction(this.currentPlayerIndex, fallback);
                }
            }, delay);
        }

        _getPosition(playerId) {
            const total = this.players.filter((p) => !p.eliminated).length;
            const idx = this.players.findIndex((p) => p.id === playerId);
            const offset = (idx - this.dealerIndex + this.players.length) % this.players.length;
            if (offset === 0) return "BTN";
            if (offset === 1) return "SB";
            if (offset === 2) return "BB";
            if (offset === total - 1) return "CO";
            return "MP";
        }

        // ===== 锦标赛管理 =====
        tick(deltaSeconds) {
            if (this.tournamentOver) return;
            if (this.timeLimit > 0) {
                this.timeRemaining -= deltaSeconds;
                if (this.timeRemaining <= 0) {
                    this.timeRemaining = 0;
                    this.endTournament();
                    return;
                }
            }

            this.timeToNextBlind -= deltaSeconds;
            if (this.timeToNextBlind <= 0) {
                this._increaseBlinds();
                this.timeToNextBlind = this.blindInterval;
            }

            this.emit("tick", {
                timeRemaining: this.timeRemaining,
                timeToNextBlind: this.timeToNextBlind,
                smallBlind: this.smallBlind,
                bigBlind: this.bigBlind,
            });
        }

        _increaseBlinds() {
            this.blindLevel++;
            if (this.blindLevel < BLIND_SCHEDULE.length) {
                const next = BLIND_SCHEDULE[this.blindLevel];
                this.smallBlind = next.small;
                this.bigBlind = next.big;
                this.emit("blindsIncreased", {
                    smallBlind: this.smallBlind,
                    bigBlind: this.bigBlind,
                    level: this.blindLevel,
                });
            }
        }

        endTournament() {
            this.tournamentOver = true;
            // 按筹码排名
            const ranked = [...this.players].sort((a, b) => b.chips - a.chips);
            this.emit("tournamentEnd", { rankings: ranked });
        }

        // ===== 排名 =====
        getRankings() {
            return [...this.players].sort((a, b) => b.chips - a.chips);
        }
    }

    // ===== 导出 =====
    TP.Game = Game;
    TP.Player = Player;
    TP.BLIND_SCHEDULE = BLIND_SCHEDULE;
    TP.STAGES = STAGES;
})(window);
