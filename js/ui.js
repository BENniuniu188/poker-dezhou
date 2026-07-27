/**
 * UI 渲染层
 * 订阅 Game 事件，更新 DOM
 * 命名空间：TP.UI
 */
(function (global) {
    "use strict";

    const TP = global.TP || (global.TP = {});

    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    class UI {
        constructor(game) {
            this.game = game;
            this.seatElements = [];
            this.actionLog = [];
            this.toastTimer = null;
            this._bindEvents();
        }

        // ===== 绑定游戏事件 =====
        _bindEvents() {
            this.game.on("init", (d) => this._onInit(d));
            this.game.on("handStart", (d) => this._onHandStart(d));
            this.game.on("stageChange", (d) => this._onStageChange(d));
            this.game.on("playerTurn", (d) => this._onPlayerTurn(d));
            this.game.on("playerAction", (d) => this._onPlayerAction(d));
            this.game.on("blindsPosted", (d) => this._onBlindsPosted(d));
            this.game.on("showdown", (d) => this._onShowdown(d));
            this.game.on("handEnd", (d) => this._onHandEnd(d));
            this.game.on("tick", (d) => this._onTick(d));
            this.game.on("blindsIncreased", (d) => this._onBlindsIncreased(d));
            this.game.on("tournamentEnd", (d) => this._onTournamentEnd(d));
            this.game.on("playerEliminated", (d) => this._onPlayerEliminated(d));
            this.game.on("roundEnd", (d) => this._onRoundEnd(d));
            this.game.on("settlement", (d) => this._onSettlement(d));
        }

        // ===== 初始化 =====
        _onInit(data) {
            // 渲染所有玩家座位
            const seats = $$(".seat");
            // 玩家自己放在底部中央 (playerSeat)
            // AI 放在其他座位
            const playerSeatEl = $("#playerSeat");
            this._renderPlayerSeat(playerSeatEl, data.players[0], true);

            // 根据 AI 数量分配座位
            const aiSeats = Array.from($$(".seat--ai"));
            for (let i = 1; i < data.players.length; i++) {
                const seatEl = aiSeats[i - 1];
                if (seatEl) {
                    this._renderPlayerSeat(seatEl, data.players[i], false);
                }
            }
            // 隐藏多余座位
            for (let i = data.players.length - 1; i < aiSeats.length; i++) {
                if (aiSeats[i]) aiSeats[i].style.display = "none";
            }

            this._updateRankings();
            this._updateActionPanel();
        }

        // ===== 渲染玩家座位 =====
        _renderPlayerSeat(seatEl, player, isHuman) {
            const char = player.character;
            const avatar = isHuman ? "🎮" : char.avatar;
            const color = isHuman ? "#ff8c42" : char.color;
            const name = isHuman ? "你" : player.name;

            seatEl.innerHTML = `
                <div class="player-card" data-player-id="${player.id}">
                    <div class="player-card__avatar" style="border-color:${color}">${avatar}</div>
                    <div class="player-card__info">
                        <div class="player-card__name">${name}<span class="player-card__pos" data-pos></span></div>
                        <div class="player-card__chips" data-chips>${player.chips}</div>
                    </div>
                    <div class="player-card__action" data-action-text></div>
                </div>
                <div class="hole-cards" data-hole-cards></div>
                <div class="player-card__bet" data-bet style="display:none"></div>
            `;
        }

        // ===== 更新位置标记 =====
        _updatePositionMarkers(dealerIndex) {
            const sbIndex = this.game._smallBlindIndex();
            const bbIndex = this.game._bigBlindIndex();
            for (const p of this.game.players) {
                const seatEl = document.querySelector(`[data-player-id="${p.id}"]`);
                if (!seatEl) continue;
                const posEl = seatEl.querySelector("[data-pos]");
                if (!posEl) continue;
                let label = "";
                if (p.id === this.game.players[dealerIndex].id) label = "D";
                else if (p.id === this.game.players[sbIndex].id) label = "SB";
                else if (p.id === this.game.players[bbIndex].id) label = "BB";
                posEl.textContent = label;
                posEl.style.display = label ? "inline-block" : "none";
            }
        }

        // ===== 新手牌开始 =====
        _onHandStart(data) {
            // 清空公共牌
            $("#communityCards").innerHTML = "";
            $("#potAmount").textContent = "0";

            // 清空玩家状态
            for (const p of data.players) {
                const seatEl = document.querySelector(`[data-player-id="${p.id}"]`);
                if (!seatEl) continue;
                const card = seatEl.closest(".player-card") || seatEl;
                card.classList.remove("player-card--folded", "player-card--winner", "player-card--active");
                const actionText = card.querySelector("[data-action-text]");
                if (actionText) actionText.textContent = "";
                const betEl = card.parentElement.querySelector("[data-bet]");
                if (betEl) betEl.style.display = "none";

                // 重渲染底牌
                const holeEl = card.parentElement.querySelector("[data-hole-cards]");
                if (holeEl) holeEl.innerHTML = "";

                // 渲染底牌：人类玩家正面，AI 显示牌背
                if (p.holeCards && p.holeCards.length > 0) {
                    this._renderHoleCards(p, p.isHuman);
                    // 玩家自己的牌：触发第一人称翻牌动画
                    if (p.isHuman) {
                        this._playPeekAnimation(p.holeCards);
                    }
                }
            }

            // 发牌音效
            TP.Audio.playDealCards(2);
            // 恢复牌桌 BGM（如果之前是紧张模式）
            TP.Audio.playTableBGM();

            this._updateHandInfo(data.handNumber);
            this._updateRankings();
            this._updatePositionMarkers(data.dealerIndex);
            this._addLog(`第 ${data.handNumber} 手开始`);
        }

        // ===== 盲注 =====
        _onBlindsPosted(data) {
            this._updateChipsDisplay();
            this._updateBetsDisplay();
            this._updatePot();
            TP.Audio.playChip();
        }

        // ===== 阶段变化 =====
        _onStageChange(data) {
            // 渲染公共牌
            const container = $("#communityCards");
            const existing = container.querySelectorAll(".card").length;
            const newCards = data.communityCards.slice(existing);

            for (const card of newCards) {
                const el = this._createCardElement(card, false);
                el.classList.add("card--deal");
                container.appendChild(el);
            }

            // 公共牌音效
            if (newCards.length > 0) {
                TP.Audio.playDealCards(newCards.length);
            }

            const stageNames = {
                preflop: "翻牌前",
                flop: "翻牌",
                turn: "转牌",
                river: "河牌",
                showdown: "摊牌",
            };
            if (data.stage !== "preflop") {
                this._addLog(`进入 ${stageNames[data.stage]} 阶段`);
                this._showToast(stageNames[data.stage], "normal");
            }

            this._updatePot();
        }

        // ===== 轮到玩家 =====
        _onPlayerTurn(data) {
            // 高亮当前玩家
            $$(".player-card").forEach((c) => c.classList.remove("player-card--active"));
            const player = this.game.players[data.playerIndex];
            const seatEl = document.querySelector(`[data-player-id="${player.id}"]`);
            if (seatEl) {
                const card = seatEl.closest(".player-card") || seatEl;
                card.classList.add("player-card--active");

                // AI 思考动画
                if (!player.isHuman) {
                    const actionText = card.querySelector("[data-action-text]");
                    if (actionText) {
                        actionText.innerHTML =
                            '<span class="thinking-dot"></span><span class="thinking-dot"></span><span class="thinking-dot"></span>';
                    }
                }
            }

            // 启用/禁用操作面板
            this._updateActionPanel();
        }

        // ===== 玩家行动 =====
        _onPlayerAction(data) {
            const player = this.game.players[data.playerIndex];
            const seatEl = document.querySelector(`[data-player-id="${player.id}"]`);
            if (seatEl) {
                const card = seatEl.closest(".player-card") || seatEl;
                const actionText = card.querySelector("[data-action-text]");
                if (actionText) {
                    const actionLabels = {
                        fold: "弃牌",
                        check: "过牌",
                        call: "跟注",
                        bet: "下注",
                        raise: "加注",
                        allin: "全押!",
                    };
                    actionText.textContent = actionLabels[data.action] || data.action;
                    if (data.amount !== undefined && data.amount > 0 && data.action !== "fold" && data.action !== "check") {
                        actionText.textContent += ` ${data.amount}`;
                    }
                }
                // 弃牌时灰化
                if (data.action === "fold") {
                    card.classList.add("player-card--folded");
                }
                // 移除高亮
                card.classList.remove("player-card--active");
            }

            this._updateChipsDisplay();
            this._updateBetsDisplay();
            this._updatePot();
            this._updateActionPanel();

            // 音效
            switch (data.action) {
                case "fold": TP.Audio.playFold(); break;
                case "check": TP.Audio.playCheck(); break;
                case "call": TP.Audio.playBet(); break;
                case "bet":
                case "raise": TP.Audio.playRaise(); break;
                case "allin":
                    TP.Audio.playAllIn();
                    // All-in 切换到紧张 BGM
                    TP.Audio.playTensionBGM();
                    break;
            }

            // 角色语音（非人类玩家）
            if (!player.isHuman && player.character) {
                this._playCharacterVoice(player.character.playStyle, data.action);
            }

            // 日志
            const name = player.isHuman ? "你" : player.name;
            const actionLabels = {
                fold: "弃牌",
                check: "过牌",
                call: `跟注 ${data.amount || ""}`,
                bet: `下注 ${data.amount || ""}`,
                raise: `加注到 ${data.amount || ""}`,
                allin: `全押 ${data.amount || ""}`,
            };
            this._addLog(`${name} ${actionLabels[data.action]}`, !player.isHuman);

            // 摊牌前显示玩家底牌（AI 也要显示）
            if (this.game.stage === "showdown" && !player.isHuman) {
                this._renderHoleCards(player, false);
            }
        }

        // ===== 摊牌 =====
        _onShowdown(data) {
            // 显示所有未弃牌玩家的底牌
            for (const ev of data.evals) {
                const player = this.game.players.find((p) => p.id === ev.playerId);
                if (player && !player.folded) {
                    this._renderHoleCards(player, !player.isHuman ? false : true);
                }
            }

            // 高亮获胜者
            setTimeout(() => {
                for (const w of data.winners) {
                    const seatEl = document.querySelector(`[data-player-id="${w.playerId}"]`);
                    if (seatEl) {
                        const card = seatEl.closest(".player-card") || seatEl;
                        card.classList.add("player-card--winner");
                    }
                    const player = this.game.players.find((p) => p.id === w.playerId);
                    const name = player.isHuman ? "你" : player.name;
                    const amount = data.winnings.get(w.playerId);
                    const handName = w.hand ? w.hand.name : "对手全部弃牌";
                    this._showToast(`${name} 以${handName}赢得 ${amount}!`, "big");
                    this._addLog(`${name} 以${handName}赢得 ${amount}`, true);
                    // 获胜音效
                    if (player.isHuman) {
                        if (amount > this.game.potManager.totalPot() * 0.5) {
                            TP.Audio.playBigWin();
                        } else {
                            TP.Audio.playWin();
                        }
                    }
                    // 胜者语音
                    if (!player.isHuman && player.character) {
                        TP.Audio.playVoice(player.character.playStyle, "happy");
                    }
                }
            }, 600);
        }

        // ===== 角色语音 =====
        _playCharacterVoice(playStyle, action) {
            let emotion = "confident";
            switch (action) {
                case "fold": emotion = "worried"; break;
                case "raise":
                case "bet": emotion = playStyle === "aggressive" ? "angry" : "confident"; break;
                case "allin": emotion = "angry"; break;
                case "call":
                case "check": emotion = "thinking"; break;
            }
            TP.Audio.playVoice(playStyle, emotion);
        }

        // ===== 手牌结束 =====
        _onHandEnd(data) {
            this._updateChipsDisplay();
            this._updateRankings();
            this._updateActionPanel();
        }

        // ===== 玩家淘汰 =====
        _onPlayerEliminated(data) {
            const player = this.game.players.find((p) => p.id === data.playerId);
            const name = player.isHuman ? "你" : player.name;
            this._showToast(`${name} 被淘汰!`, "big");
            this._addLog(`${name} 被淘汰`, true);
            TP.Audio.playEliminated();
        }

        // ===== 时间更新 =====
        _onTick(data) {
            if (data.timeRemaining > 0) {
                const m = Math.floor(data.timeRemaining / 60);
                const s = Math.floor(data.timeRemaining % 60);
                const timerEl = $("#timerDisplay");
                timerEl.textContent = `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
                if (data.timeRemaining <= 60) {
                    timerEl.classList.add("hud__timer--warning");
                } else {
                    timerEl.classList.remove("hud__timer--warning");
                }
            } else if (this.game.timeLimit === 0) {
                $("#timerDisplay").textContent = "∞";
            }

            $("#blindInfo").textContent = `盲注 ${data.smallBlind}/${data.bigBlind}`;
        }

        // ===== 盲注升级 =====
        _onBlindsIncreased(data) {
            this._showToast(`盲注升级: ${data.smallBlind}/${data.bigBlind}`, "normal");
            this._addLog(`盲注升级至 ${data.smallBlind}/${data.bigBlind}`, true);
            TP.Audio.playBlindUp();
        }

        // ===== 锦标赛结束 =====
        _onTournamentEnd(data) {
            // 关闭每局结算面板（若仍开启）
            this._closeSettlement(false);
            this._showResult(data.rankings);
            TP.Audio.stopBGM();
            // 玩家是否是冠军
            const player = data.rankings.find(r => r.isHuman);
            if (player && player.rank === 1) {
                TP.Audio.playBigWin();
            } else {
                TP.Audio.playLose();
            }
        }

        _onRoundEnd(data) {
            // 清空本轮下注显示
            $$("[data-bet]").forEach((el) => (el.style.display = "none"));
        }

        // ===== 渲染底牌 =====
        _renderHoleCards(player, faceUp = true) {
            const seatEl = document.querySelector(`[data-player-id="${player.id}"]`);
            if (!seatEl) return;
            const holeEl = seatEl.parentElement.querySelector("[data-hole-cards]");
            if (!holeEl) return;
            holeEl.innerHTML = "";
            // 玩家自己的底牌用大尺寸，AI 用小尺寸
            const sizeClass = player.isHuman ? "card--player" : "card--small";

            for (const card of player.holeCards) {
                const el = this._createCardElement(card, !faceUp);
                el.classList.add(sizeClass, "card--deal");
                holeEl.appendChild(el);
            }
        }

        // ===== 创建卡牌元素 =====
        _createCardElement(card, isBack = false) {
            const el = document.createElement("div");
            el.className = "card";
            if (isBack) {
                el.classList.add("card--back");
                return el;
            }
            el.classList.add(card.isRed ? "card--red" : "card--black");
            el.innerHTML = `
                <div>
                    <div class="card__rank">${card.rankStr}</div>
                    <div class="card__suit">${card.suitStr}</div>
                </div>
                <div class="card__bottom">
                    <div class="card__rank">${card.rankStr}</div>
                    <div class="card__suit">${card.suitStr}</div>
                </div>
            `;
            return el;
        }

        // ===== 第一人称翻牌视角动画 =====
        _playPeekAnimation(holeCards) {
            if (!holeCards || holeCards.length < 2) return;
            const view = $("#peekView");
            if (!view) return;

            // 设置牌面内容
            for (let i = 0; i < 2 && i < holeCards.length; i++) {
                const card = holeCards[i];
                const cardEl = view.querySelector(`[data-peek-card="${i}"]`);
                if (!cardEl) continue;

                const front = cardEl.querySelector(".peek-card__face--front");
                if (!front) continue;

                // 设置颜色
                front.classList.remove("peek-card--red", "peek-card--black");
                front.classList.add(card.isRed ? "peek-card--red" : "peek-card--black");

                // 设置点数和花色
                const ranks = front.querySelectorAll(".peek-card__rank");
                const suits = front.querySelectorAll(".peek-card__suit");
                ranks.forEach(el => el.textContent = card.rankStr);
                suits.forEach(el => el.textContent = card.suitStr);

                // 中间大花色
                const center = front.querySelector(".peek-card__center");
                if (center) center.textContent = card.suitStr;
            }

            // 清除所有状态类（playing、active、fading）
            view.classList.remove("peek-view--active", "peek-view--playing", "peek-view--fading");

            // 强制对所有动画子元素重排，确保 CSS 动画完全重置
            const animatedSelectors = ".peek-view__cards, .peek-card--left, .peek-card--right, .peek-card__inner, .peek-finger, .peek-view__light-sweep";
            view.querySelectorAll(animatedSelectors).forEach(el => void el.offsetWidth);

            // 启动动画：先显示容器，再添加 playing 类触发动画
            view.classList.add("peek-view--active");
            view.setAttribute("aria-hidden", "false");
            // 双重 requestAnimationFrame 确保 DOM 已更新后再触发动画
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    view.classList.add("peek-view--playing");
                });
            });

            // 播放发牌/翻牌音效
            TP.Audio.playDealCards(2);

            // 2.5秒动画 + 0.9秒最长延迟 = 约3.4秒后开始淡出
            const animationDuration = 3400;
            setTimeout(() => {
                view.classList.add("peek-view--fading");
                // 淡出完成后清理
                setTimeout(() => {
                    view.classList.remove("peek-view--active", "peek-view--playing", "peek-view--fading");
                    view.setAttribute("aria-hidden", "true");
                }, 500);
            }, animationDuration);
        }

        // ===== 更新筹码显示 =====
        _updateChipsDisplay() {
            for (const p of this.game.players) {
                const seatEl = document.querySelector(`[data-player-id="${p.id}"]`);
                if (!seatEl) continue;
                const chipsEl = seatEl.querySelector("[data-chips]");
                if (chipsEl) chipsEl.textContent = this._formatChips(p.chips);
            }
        }

        // ===== 更新下注显示 =====
        _updateBetsDisplay() {
            for (const p of this.game.players) {
                const seatEl = document.querySelector(`[data-player-id="${p.id}"]`);
                if (!seatEl) continue;
                const betEl = seatEl.parentElement.querySelector("[data-bet]");
                if (!betEl) continue;
                const bet = this.game.potManager.getBet(p.id);
                if (bet > 0) {
                    betEl.textContent = `+${bet}`;
                    betEl.style.display = "block";
                } else {
                    betEl.style.display = "none";
                }
            }
        }

        // ===== 更新底池 =====
        _updatePot() {
            $("#potAmount").textContent = this._formatChips(this.game.potManager.totalPot());
        }

        // ===== 更新排名 =====
        _updateRankings() {
            const rankings = this.game.getRankings();
            const list = $("#rankingsList");
            list.innerHTML = "";
            rankings.forEach((p, i) => {
                const div = document.createElement("div");
                div.className = "rank-item";
                if (p.isHuman) div.classList.add("rank-item--player");
                if (p.eliminated) div.classList.add("rank-item--eliminated");
                const name = p.isHuman ? "你" : p.name;
                div.innerHTML = `
                    <span class="rank-item__pos">${i + 1}</span>
                    <span class="rank-item__name">${name}</span>
                    <span class="rank-item__chips">${this._formatChips(p.chips)}</span>
                `;
                list.appendChild(div);
            });
        }

        // ===== 更新手数 =====
        _updateHandInfo(handNumber) {
            $("#handInfo").textContent = `第 ${handNumber} 手`;
        }

        // ===== 更新操作面板 =====
        _updateActionPanel() {
            const panel = $("#actionPanel");
            const player = this.game.players[0];
            const isPlayerTurn =
                this.game.currentPlayerIndex === 0 &&
                !player.folded &&
                !player.allIn &&
                !player.eliminated &&
                !this.game.tournamentOver;

            if (!isPlayerTurn) {
                panel.classList.add("action__panel--disabled");
                return;
            }
            panel.classList.remove("action__panel--disabled");

            const toCall = this.game.potManager.toCall(player.id);
            const maxBet = this.game.potManager.maxBet();

            $("#yourBet").textContent = this.game.potManager.getBet(player.id);
            $("#toCall").textContent = toCall;
            $("#yourChips").textContent = this._formatChips(player.chips);

            // 按钮状态
            const foldBtn = panel.querySelector('[data-action="fold"]');
            const checkBtn = panel.querySelector('[data-action="check"]');
            const callBtn = panel.querySelector('[data-action="call"]');
            const raiseBtn = panel.querySelector('[data-action="raise"]');
            const allinBtn = panel.querySelector('[data-action="allin"]');
            const slider = $("#raiseSlider");
            const raiseValue = $("#raiseValue");

            checkBtn.disabled = toCall > 0;
            callBtn.disabled = toCall === 0;
            callBtn.textContent = toCall > 0 ? `跟注 ${toCall}` : "跟注";

            // 加注滑块范围
            const minRaise = Math.max(maxBet + this.game.minRaise, this.game.bigBlind * 2);
            const maxRaise = player.betThisRound + player.chips;
            if (maxRaise > minRaise) {
                slider.min = minRaise;
                slider.max = maxRaise;
                slider.value = minRaise;
                raiseValue.textContent = minRaise;
                raiseBtn.disabled = false;
            } else {
                slider.min = 0;
                slider.max = 0;
                slider.value = 0;
                raiseValue.textContent = "0";
                raiseBtn.disabled = true;
            }

            allinBtn.disabled = player.chips === 0;
        }

        // ===== Toast 提示 =====
        _showToast(message, type = "normal") {
            const toast = $("#toast");
            toast.textContent = message;
            toast.className = "toast toast--show";
            if (type === "big") toast.classList.add("toast--big");

            if (this.toastTimer) clearTimeout(this.toastTimer);
            this.toastTimer = setTimeout(() => {
                toast.classList.remove("toast--show");
            }, type === "big" ? 2500 : 1800);
        }

        // ===== 操作日志 =====
        _addLog(message, highlight = false) {
            this.actionLog.unshift({ message, highlight, time: Date.now() });
            if (this.actionLog.length > 20) this.actionLog.pop();

            const logEl = $("#actionLog");
            logEl.innerHTML = "";
            for (const item of this.actionLog.slice(0, 8)) {
                const div = document.createElement("div");
                div.className = "action-log__item";
                if (item.highlight) div.classList.add("action-log__item--highlight");
                div.textContent = item.message;
                logEl.appendChild(div);
            }
        }

        // ===== 结算界面 =====
        _showResult(rankings) {
            const scene = $("#resultScene");
            $$(".scene").forEach((s) => s.classList.remove("scene--active"));
            scene.classList.add("scene--active");

            const playerRank = rankings.findIndex((p) => p.isHuman) + 1;
            const title = playerRank === 1 ? "锦标赛冠军!" : `你的排名: 第 ${playerRank} 名`;
            $("#resultTitle").textContent = title;

            const listEl = $("#resultRankings");
            listEl.innerHTML = "";
            const medals = ["🥇", "🥈", "🥉"];
            rankings.forEach((p, i) => {
                const row = document.createElement("div");
                row.className = "result__rank-row";
                const pos = i < 3 ? medals[i] : `${i + 1}`;
                const name = p.isHuman ? "你" : p.name;
                row.innerHTML = `
                    <span class="result__rank-pos result__rank-pos--${i + 1}">${pos}</span>
                    <span class="result__rank-name">${name}</span>
                    <span class="result__rank-chips">${this._formatChips(p.chips)}</span>
                `;
                listEl.appendChild(row);
            });

            // 统计数据
            const player = rankings.find((p) => p.isHuman);
            const stats = player.stats;
            const totalHands = this.game.handNumber;
            const winRate = totalHands > 0 ? ((stats.handsWon / totalHands) * 100).toFixed(1) : "0";
            const vpipRate = totalHands > 0 ? ((stats.vpip / totalHands) * 100).toFixed(1) : "0";
            const bestHand = stats.bestHand ? stats.bestHand.name : "无";

            $("#resultStats").innerHTML = `
                <div>总手数: <strong>${totalHands}</strong> | 胜率: <strong>${winRate}%</strong> | 入池率: <strong>${vpipRate}%</strong></div>
                <div>最大单池: <strong>${this._formatChips(stats.biggestPot)}</strong> | 最佳牌型: <strong>${bestHand}</strong></div>
            `;
        }

        // ===== 格式化筹码 =====
        _formatChips(amount) {
            if (amount >= 1000000) return (amount / 1000000).toFixed(1) + "M";
            if (amount >= 1000) return (amount / 1000).toFixed(1) + "K";
            return amount.toString();
        }

        // ===== 结算面板 =====
        _onSettlement(data) {
            this._renderSettlement(data);
        }

        _renderSettlement(data) {
            const panel = $("#settlementPanel");
            const title = $("#settlementTitle");
            const communityEl = $("#settlementCommunity");
            const potsEl = $("#settlementPots");
            const handsEl = $("#settlementHands");
            const rankingsEl = $("#settlementRankings");
            const countdownEl = $("#settlementCountdown");

            // 标题
            const playerDelta = data.players.find(p => p.isHuman)?.delta || 0;
            if (playerDelta > 0) {
                title.textContent = `第 ${data.handNumber} 局 · 你赢了 +${this._formatChips(playerDelta)}`;
                title.style.color = "var(--success-gold)";
            } else if (playerDelta < 0) {
                title.textContent = `第 ${data.handNumber} 局 · 你输了 ${this._formatChips(playerDelta)}`;
                title.style.color = "var(--warn-red)";
            } else {
                title.textContent = `第 ${data.handNumber} 局 · 结算`;
                title.style.color = "var(--accent-orange)";
            }

            // 公共牌
            communityEl.innerHTML = "";
            for (const card of data.communityCards) {
                const el = this._createCardElement(card, false);
                communityEl.appendChild(el);
            }

            // 底池明细
            potsEl.innerHTML = "";
            const totalPot = data.potDetails.reduce((sum, p) => sum + p.amount, 0);
            for (const pot of data.potDetails) {
                const row = document.createElement("div");
                row.className = "settlement__pot-row";
                const winnerNames = pot.winners.length > 0
                    ? pot.winners.map(w => {
                        const p = data.players.find(pp => pp.id === w.playerId);
                        const name = p?.isHuman ? "你" : (p?.name || "?");
                        return `${name} (+${this._formatChips(w.amount)})`;
                    }).join("、")
                    : "—";
                row.innerHTML = `
                    <span class="settlement__pot-name">${pot.name}</span>
                    <span class="settlement__pot-amount">${this._formatChips(pot.amount)}</span>
                    <span class="settlement__pot-winners">${winnerNames}</span>
                `;
                potsEl.appendChild(row);
            }
            const totalRow = document.createElement("div");
            totalRow.className = "settlement__pot-row settlement__pot-row--total";
            totalRow.innerHTML = `
                <span class="settlement__pot-name">总底池</span>
                <span class="settlement__pot-amount">${this._formatChips(totalPot)}</span>
                <span class="settlement__pot-winners" style="color:var(--text-dim)">${data.potDetails.length} 个底池</span>
            `;
            potsEl.appendChild(totalRow);

            // 玩家手牌列表（按牌力从强到弱排序，未摊牌的弃牌玩家放最后）
            handsEl.innerHTML = "";
            const sorted = [...data.players].sort((a, b) => {
                // 获胜者优先
                if (a.isWinner && !b.isWinner) return -1;
                if (!a.isWinner && b.isWinner) return 1;
                // 有牌型的按牌力排
                if (a.handResult && b.handResult) return TP.compareHand(b.handResult, a.handResult);
                if (a.handResult && !b.handResult) return -1;
                if (!a.handResult && b.handResult) return 1;
                return 0;
            });

            sorted.forEach((p, idx) => {
                const row = document.createElement("div");
                let rowClass = "settlement__hand-row";
                if (p.isWinner) rowClass += " settlement__hand-row--winner";
                if (p.folded) rowClass += " settlement__hand-row--folded";
                if (p.isHuman) rowClass += " settlement__hand-row--player";
                row.className = rowClass;

                const pos = p.isWinner ? "🏆" : (idx + 1);
                const name = p.isHuman ? "你" : p.name;
                const handType = p.folded
                    ? "已弃牌"
                    : (p.handResult ? p.handResult.name : "—");

                // 筹码变化
                let deltaClass = "settlement__hand-delta--neutral";
                let deltaText = "0";
                if (p.delta > 0) {
                    deltaClass = "settlement__hand-delta--win";
                    deltaText = "+" + this._formatChips(p.delta);
                } else if (p.delta < 0) {
                    deltaClass = "settlement__hand-delta--loss";
                    deltaText = this._formatChips(p.delta);
                }

                // 手牌（弃牌玩家也显示，让玩家看到对手的牌）
                const cardsHtml = p.holeCards && p.holeCards.length > 0
                    ? p.holeCards.map(c => {
                        const el = this._createCardElement(c, false);
                        return el.outerHTML;
                    }).join("")
                    : '<span style="color:var(--text-mute);font-size:12px">—</span>';

                row.innerHTML = `
                    <div class="settlement__hand-pos">${pos}</div>
                    <div class="settlement__hand-info">
                        <div class="settlement__hand-name">${name}</div>
                        <div class="settlement__hand-type">${handType}</div>
                    </div>
                    <div class="settlement__hand-cards">${cardsHtml}</div>
                    <div class="settlement__hand-delta ${deltaClass}">${deltaText}</div>
                `;
                handsEl.appendChild(row);
            });

            // 筹码排行榜（按当前筹码降序）
            rankingsEl.innerHTML = "";
            const ranked = [...data.players].sort((a, b) => b.chipsAfter - a.chipsAfter);
            ranked.forEach((p, i) => {
                const row = document.createElement("div");
                row.className = "settlement__rank-row";
                const posClass = i < 3 ? `settlement__rank-pos--${i + 1}` : "";
                const nameClass = p.isHuman ? "settlement__rank-name--player" : "";
                const name = p.isHuman ? "你" : p.name;
                const medals = ["🥇", "🥈", "🥉"];
                const posDisplay = i < 3 ? medals[i] : (i + 1);
                row.innerHTML = `
                    <span class="settlement__rank-pos ${posClass}">${posDisplay}</span>
                    <span class="settlement__rank-name ${nameClass}">${name}</span>
                    <span class="settlement__rank-chips">${this._formatChips(p.chipsAfter)}</span>
                `;
                rankingsEl.appendChild(row);
            });

            // 显示面板
            panel.classList.add("overlay--show");

            // 启动倒计时
            this._startSettlementCountdown();
        }

        _startSettlementCountdown() {
            // 清除已有倒计时
            if (this._settlementTimer) {
                clearInterval(this._settlementTimer);
                this._settlementTimer = null;
            }
            const countdownEl = $("#settlementCountdown");
            const btn = document.querySelector('[data-action="next-hand"]');
            let remaining = 10;
            countdownEl.classList.remove("settlement__countdown--hidden");
            countdownEl.classList.remove("settlement__countdown--warning");
            btn.disabled = false;
            countdownEl.textContent = `${remaining} 秒后自动开始下一局`;

            this._settlementTimer = setInterval(() => {
                remaining--;
                if (remaining <= 3 && remaining > 0) {
                    countdownEl.classList.add("settlement__countdown--warning");
                }
                if (remaining > 0) {
                    countdownEl.textContent = `${remaining} 秒后自动开始下一局`;
                } else {
                    this._closeSettlement(true);
                }
            }, 1000);
        }

        _closeSettlement(autoStart = false) {
            const panel = $("#settlementPanel");
            panel.classList.remove("overlay--show");
            if (this._settlementTimer) {
                clearInterval(this._settlementTimer);
                this._settlementTimer = null;
            }
            if (autoStart && this.game && !this.game.tournamentOver) {
                this.game.nextHand();
            }
        }
    }

    TP.UI = UI;
})(window);
