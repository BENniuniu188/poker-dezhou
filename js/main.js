/**
 * 主入口
 * 绑定 UI 事件，启动游戏循环
 */
(function () {
    "use strict";

    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    // ===== 全局状态 =====
    const state = {
        config: {
            playerCount: 6,
            timeLimit: 1800,
            difficulty: "normal",
            startingChips: 10000,
            selectedAIs: [],
        },
        game: null,
        ui: null,
        timerInterval: null,
        lastTickTime: 0,
    };

    // ===== 场景切换 =====
    function showScene(id) {
        $$(".scene").forEach((s) => s.classList.remove("scene--active"));
        $(id).classList.add("scene--active");
    }

    // ===== 主菜单事件 =====
    function initMainMenu() {
        // 配置选项
        $$(".config__options").forEach((group) => {
            const configKey = group.dataset.config;
            group.querySelectorAll(".config__opt").forEach((opt) => {
                opt.addEventListener("click", () => {
                    group.querySelectorAll(".config__opt").forEach((o) => o.classList.remove("config__opt--active"));
                    opt.classList.add("config__opt--active");
                    const value = opt.dataset.value;
                    if (configKey === "playerCount") state.config.playerCount = parseInt(value);
                    else if (configKey === "timeLimit") state.config.timeLimit = parseInt(value);
                    else if (configKey === "difficulty") state.config.difficulty = value;
                });
            });
        });

        // 按钮事件
        $$("[data-action]").forEach((btn) => {
            btn.addEventListener("click", () => {
                handleAction(btn.dataset.action);
                // 点击音效（排除游戏内操作按钮，这些在对应处单独播放）
                const noClickActions = ["fold", "check", "call", "raise", "allin"];
                if (!noClickActions.includes(btn.dataset.action)) {
                    TP.Audio.playClick();
                }
            });
            // 悬停音效
            btn.addEventListener("mouseenter", () => {
                if (!btn.disabled) TP.Audio.playHover();
            });
        });
    }

    // ===== 全局动作处理 =====
    function handleAction(action) {
        switch (action) {
            case "continue-game":
                continueGame();
                break;
            case "start-tournament":
            case "start-quick":
                showCharacterSelect();
                break;
            case "show-tutorial":
                showHelp();
                break;
            case "show-audio":
            case "toggle-audio":
                toggleAudioPanel();
                break;
            case "close-audio":
                $("#audioPanel").classList.remove("overlay--show");
                break;
            case "show-help":
                showHelp();
                break;
            case "back-to-menu":
                backToMenu();
                break;
            case "random-ais":
                randomSelectAIs();
                break;
            case "begin-game":
                startGame();
                break;
            case "toggle-help":
                showHelp();
                break;
            case "toggle-menu":
                togglePause();
                break;
            case "resume-game":
                closePause();
                break;
            case "restart-game":
                closePause();
                startGame();
                break;
            case "quit-to-menu":
                closePause();
                backToMenu();
                break;
            case "close-help":
                $("#helpPanel").classList.remove("overlay--show");
                break;
            case "next-hand":
                // 玩家手动点击"开始下一局"按钮
                if (state.ui && state.ui._settlementTimer) {
                    state.ui._closeSettlement(true);
                }
                break;
            case "play-again":
                startGame();
                break;
            case "fold":
                playerAction("fold");
                break;
            case "check":
                playerAction("check");
                break;
            case "call":
                playerAction("call");
                break;
            case "raise":
                raiseFromSlider();
                break;
            case "allin":
                playerAction("allin");
                break;
        }
    }

    // ===== 角色选择 =====
    function showCharacterSelect() {
        const needed = state.config.playerCount - 1;
        state.config.selectedAIs = [];

        const grid = $("#characterGrid");
        grid.innerHTML = "";

        // 更新提示文字
        const hint = document.querySelector(".charselect__hint");
        if (hint) {
            hint.innerHTML = `请选择 <strong style="color:var(--accent-orange)">${needed}</strong> 个对手 <span class="charselect__count">已选 0 / ${needed}</span>`;
        }

        for (const char of TP.AI.CHARACTERS) {
            const card = document.createElement("div");
            card.className = "char-card";
            card.dataset.charId = char.id;
            card.innerHTML = `
                <div class="char-card__portrait" style="border-color:${char.color}">
                    <img src="${char.portrait}" alt="${char.name}" class="char-card__portrait-img" loading="lazy">
                    <div class="char-card__portrait-overlay"></div>
                </div>
                <div class="char-card__name">${char.name}</div>
                <div class="char-card__type">${char.type}</div>
                <div class="char-card__quote">"${char.quote}"</div>
                <div class="char-card__check">✓ 已选择</div>
            `;
            card.addEventListener("click", () => toggleCharacter(char.id, card));
            grid.appendChild(card);
        }

        updateCharSelectUI();
        showScene("#characterSelect");
    }

    function toggleCharacter(charId, cardEl) {
        const needed = state.config.playerCount - 1;
        const idx = state.config.selectedAIs.indexOf(charId);
        if (idx >= 0) {
            state.config.selectedAIs.splice(idx, 1);
            cardEl.classList.remove("char-card--selected");
        } else {
            if (state.config.selectedAIs.length >= needed) {
                // 已达上限，提示
                showToast(`最多选择 ${needed} 个对手`);
                return;
            }
            state.config.selectedAIs.push(charId);
            cardEl.classList.add("char-card--selected");
        }
        updateCharSelectUI();
    }

    function updateCharSelectUI() {
        const needed = state.config.playerCount - 1;
        const selected = state.config.selectedAIs.length;

        const countEl = document.querySelector(".charselect__count");
        if (countEl) countEl.textContent = `已选 ${selected} / ${needed}`;

        const beginBtn = document.querySelector('[data-action="begin-game"]');
        if (beginBtn) {
            beginBtn.disabled = selected !== needed;
        }
    }

    function randomSelectAIs() {
        const needed = state.config.playerCount - 1;
        state.config.selectedAIs = [];
        const pool = [...TP.AI.CHARACTERS];
        for (let i = 0; i < needed; i++) {
            const idx = Math.floor(Math.random() * pool.length);
            state.config.selectedAIs.push(pool.splice(idx, 1)[0].id);
        }
        // 更新 UI
        const cards = document.querySelectorAll(".char-card");
        cards.forEach(card => {
            const id = card.dataset.charId;
            if (state.config.selectedAIs.includes(id)) {
                card.classList.add("char-card--selected");
            } else {
                card.classList.remove("char-card--selected");
            }
        });
        updateCharSelectUI();
        showToast(`已随机选择 ${needed} 个对手`);
    }

    function showToast(msg) {
        const t = document.createElement("div");
        t.className = "toast toast--show";
        t.textContent = msg;
        document.body.appendChild(t);
        setTimeout(() => { t.remove(); }, 1500);
    }

    // ===== 帮助面板 =====
    function showHelp() {
        $("#helpPanel").classList.add("overlay--show");
    }

    // ===== 暂停面板 =====
    function togglePause() {
        const panel = $("#pausePanel");
        if (panel.classList.contains("overlay--show")) {
            closePause();
        } else {
            panel.classList.add("overlay--show");
            // 暂停 AI 思考（通过停止计时器间接实现）
            if (state.timerInterval) {
                clearInterval(state.timerInterval);
                state.timerInterval = null;
            }
        }
    }

    function closePause() {
        $("#pausePanel").classList.remove("overlay--show");
        // 恢复计时器
        if (state.game && !state.game.tournamentOver && !state.timerInterval) {
            state.lastTickTime = Date.now();
            state.timerInterval = setInterval(tick, 250);
        }
    }

    // ===== 音量设置面板 =====
    function toggleAudioPanel() {
        const panel = $("#audioPanel");
        if (panel.classList.contains("overlay--show")) {
            panel.classList.remove("overlay--show");
        } else {
            // 第一次打开时初始化音频
            TP.Audio.init();
            // 同步滑块值
            updateAudioSliders();
            panel.classList.add("overlay--show");
        }
    }

    function updateAudioSliders() {
        const types = ["master", "bgm", "sfx", "voice"];
        const ids = { master: "volMaster", bgm: "volBGM", sfx: "volSFX", voice: "volVoice" };
        types.forEach(t => {
            const slider = document.getElementById(ids[t]);
            const valEl = document.getElementById(ids[t] + "Val");
            if (slider && valEl) {
                const val = Math.round(TP.Audio.getVolume(t) * 100);
                slider.value = val;
                valEl.textContent = val;
            }
        });
    }

    function bindAudioSliders() {
        const types = [
            { id: "volMaster", type: "master" },
            { id: "volBGM", type: "bgm" },
            { id: "volSFX", type: "sfx" },
            { id: "volVoice", type: "voice" },
        ];
        // 加载保存的音量设置
        const savedSettings = TP.Save && TP.Save.loadSettings ? TP.Save.loadSettings() : null;
        if (savedSettings && savedSettings.volume) {
            types.forEach(({ id, type }) => {
                const slider = document.getElementById(id);
                const valEl = document.getElementById(id + "Val");
                if (slider && valEl && savedSettings.volume[type] !== undefined) {
                    const val = Math.round(savedSettings.volume[type] * 100);
                    slider.value = val;
                    valEl.textContent = val;
                }
            });
        }
        types.forEach(({ id, type }) => {
            const slider = document.getElementById(id);
            const valEl = document.getElementById(id + "Val");
            if (slider && valEl) {
                slider.addEventListener("input", () => {
                    const val = parseInt(slider.value);
                    valEl.textContent = val;
                    TP.Audio.setVolume(type, val / 100);
                    // 保存设置
                    if (TP.Save && TP.Save.saveSettings) {
                        const current = TP.Save.loadSettings() || {};
                        if (!current.volume) current.volume = {};
                        current.volume[type] = val / 100;
                        TP.Save.saveSettings(current);
                    }
                });
            }
        });
    }

    // ===== 返回主菜单 =====
    function backToMenu() {
        if (state.timerInterval) {
            clearInterval(state.timerInterval);
            state.timerInterval = null;
        }
        state.game = null;
        state.ui = null;
        showScene("#mainMenu");
        TP.Audio.playMenuBGM();
    }

    // ===== 开始游戏 =====
    function startGame() {
        // 先创建 game 和 ui，再 init（确保 UI 能接收 init 事件）
        state.game = new TP.Game(state.config);
        state.ui = new TP.UI(state.game);
        state.game.init();
        // 调试用：暴露到全局
        window.__game = state.game;
        window.__ui = state.ui;

        showScene("#gameScene");
        TP.Audio.playTableBGM();

        // 立即更新一次 UI
        state.ui._updateRankings();
        state.ui._onTick({
            timeRemaining: state.config.timeLimit,
            timeToNextBlind: 300,
            smallBlind: 25,
            bigBlind: 50,
        });

        // 开始第一手
        setTimeout(() => {
            state.game.startNewHand();
        }, 800);

        // 启动计时器
        state.lastTickTime = Date.now();
        state.timerInterval = setInterval(tick, 250);
    }

    // ===== 继续游戏 =====
    function continueGame() {
        const saveData = TP.Save.loadGame();
        if (saveData) {
            // 还原配置
            state.config = { ...state.config, ...saveData.config };
            // 同步AI选择
            const needed = state.config.playerCount - 1;
            state.config.selectedAIs = saveData.players
                .filter(p => !p.isHuman && p.characterId)
                .slice(0, needed)
                .map(p => p.characterId);

            // 创建游戏并从存档恢复
            state.game = new TP.Game(state.config);
            state.ui = new TP.UI(state.game);
            state.game.init();
            state.game.loadFromSave(saveData);

            // 调试用
            window.__game = state.game;
            window.__ui = state.ui;

            showScene("#gameScene");
            TP.Audio.playTableBGM();

            // 更新UI
            state.ui._updateRankings();
            state.ui._onTick({
                timeRemaining: state.game.timeRemaining,
                timeToNextBlind: state.game.timeToNextBlind,
                smallBlind: state.game.smallBlind,
                bigBlind: state.game.bigBlind,
            });

            // 开始一手新的牌（存档时两手之间恢复）
            setTimeout(() => {
                state.game.startNewHand();
            }, 800);

            // 启动计时器
            state.lastTickTime = Date.now();
            state.timerInterval = setInterval(tick, 250);
        }
    }

    // ===== 更新继续按钮显示状态 =====
    function updateResumeButton() {
        const btn = document.getElementById("resumeBtn");
        if (!btn) return;
        const hasSave = TP.Save && TP.Save.hasSave();
        btn.style.display = hasSave ? "block" : "none";
    }

    // ===== 计时器循环 =====
    function tick() {
        if (!state.game || state.game.tournamentOver) {
            if (state.timerInterval) {
                clearInterval(state.timerInterval);
                state.timerInterval = null;
            }
            return;
        }
        const now = Date.now();
        const delta = (now - state.lastTickTime) / 1000;
        state.lastTickTime = now;
        state.game.tick(delta);
    }

    // ===== 玩家操作 =====
    function playerAction(action) {
        if (!state.game) return;
        state.game.playerAction(0, action);
    }

    // ===== 从滑块加注 =====
    function raiseFromSlider() {
        if (!state.game) return;
        const slider = $("#raiseSlider");
        const amount = parseInt(slider.value);
        if (amount <= 0) return;
        const action = state.game.potManager.maxBet() === 0 ? "bet" : "raise";
        state.game.playerAction(0, action, amount);
    }

    // ===== 加注滑块与预设 =====
    function initRaiseControls() {
        const slider = $("#raiseSlider");
        const valueEl = $("#raiseValue");

        slider.addEventListener("input", () => {
            valueEl.textContent = slider.value;
        });

        // 预设按钮
        $$("[data-raise]").forEach((btn) => {
            btn.addEventListener("click", () => {
                if (!state.game) return;
                const player = state.game.players[0];
                const pot = state.game.potManager.totalPot();
                const toCall = state.game.potManager.toCall(player.id);
                const preset = btn.dataset.raise;
                let amount = 0;

                if (preset === "1/3") {
                    amount = Math.floor(pot * (1 / 3)) + toCall;
                } else if (preset === "2/3") {
                    amount = Math.floor(pot * (2 / 3)) + toCall;
                } else if (preset === "pot") {
                    amount = pot + toCall;
                } else if (preset === "allin") {
                    amount = player.betThisRound + player.chips;
                }

                amount = Math.max(amount, parseInt(slider.min));
                amount = Math.min(amount, parseInt(slider.max));
                slider.value = amount;
                valueEl.textContent = amount;
            });
        });
    }

    // ===== 初始化 =====
    function init() {
        initMainMenu();
        initRaiseControls();
        bindAudioSliders();
        // 检查存档，更新继续按钮显示
        updateResumeButton();
        // 播放主菜单 BGM（第一次用户交互后才会激活音频）
        const firstInteraction = () => {
            TP.Audio.init();
            TP.Audio.playMenuBGM();
            // 应用保存的音量设置
            const saved = TP.Save && TP.Save.loadSettings ? TP.Save.loadSettings() : null;
            if (saved && saved.volume) {
                for (const [type, val] of Object.entries(saved.volume)) {
                    TP.Audio.setVolume(type, val);
                }
            }
            document.removeEventListener("click", firstInteraction);
            document.removeEventListener("keydown", firstInteraction);
        };
        document.addEventListener("click", firstInteraction);
        document.addEventListener("keydown", firstInteraction);
    }
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
