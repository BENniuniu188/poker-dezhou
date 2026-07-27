/**
 * 德州扑克：牌桌江湖 - 音频系统
 * 使用 Web Audio API 程序化生成所有音效 / BGM / 语音
 * 无需外部音频文件
 */
(function (window) {
    "use strict";

    const AudioManager = {
        ctx: null,
        masterGain: null,
        bgmGain: null,
        sfxGain: null,
        voiceGain: null,
        initialized: false,
        currentBGM: null,
        bgmNodes: [],
        bgmTimer: null,
        volume: { master: 0.7, bgm: 0.4, sfx: 0.8, voice: 0.6 },

        // 初始化音频上下文（需在用户交互后调用）
        init() {
            if (this.initialized) return;
            try {
                const Ctx = window.AudioContext || window.webkitAudioContext;
                this.ctx = new Ctx();
                this.masterGain = this.ctx.createGain();
                this.masterGain.gain.value = this.volume.master;
                this.masterGain.connect(this.ctx.destination);

                this.bgmGain = this.ctx.createGain();
                this.bgmGain.gain.value = this.volume.bgm;
                this.bgmGain.connect(this.masterGain);

                this.sfxGain = this.ctx.createGain();
                this.sfxGain.gain.value = this.volume.sfx;
                this.sfxGain.connect(this.masterGain);

                this.voiceGain = this.ctx.createGain();
                this.voiceGain.gain.value = this.volume.voice;
                this.voiceGain.connect(this.masterGain);

                this.initialized = true;
                console.log("[音频] 系统初始化完成");
            } catch (e) {
                console.warn("[音频] 初始化失败:", e);
            }
        },

        // 设置音量 (0-1)
        setVolume(type, value) {
            this.volume[type] = Math.max(0, Math.min(1, value));
            if (!this.initialized) return;
            const gainMap = {
                master: this.masterGain,
                bgm: this.bgmGain,
                sfx: this.sfxGain,
                voice: this.voiceGain,
            };
            if (gainMap[type]) {
                gainMap[type].gain.setTargetAtTime(this.volume[type], this.ctx.currentTime, 0.1);
            }
        },

        getVolume(type) {
            return this.volume[type];
        },

        // ===== 工具函数：创建带包络的振荡器 =====
        _tone(freq, duration, type = "sine", gainVal = 0.3, attack = 0.01, release = 0.1, dest = null) {
            if (!this.initialized) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);

            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(gainVal, now + attack);
            gain.gain.linearRampToValueAtTime(gainVal, now + attack + duration);
            gain.gain.linearRampToValueAtTime(0, now + attack + duration + release);

            osc.connect(gain);
            gain.connect(dest || this.sfxGain);
            osc.start(now);
            osc.stop(now + attack + duration + release + 0.05);

            return { osc, gain };
        },

        // ===== 噪音生成器（用于发牌/筹码/环境音）=====
        _noise(duration, filterFreq = 1000, gainVal = 0.2, type = "lowpass", dest = null) {
            if (!this.initialized) return;
            const now = this.ctx.currentTime;
            const bufferSize = this.ctx.sampleRate * duration;
            const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            const source = this.ctx.createBufferSource();
            source.buffer = buffer;

            const filter = this.ctx.createBiquadFilter();
            filter.type = type;
            filter.frequency.value = filterFreq;

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(gainVal, now + 0.01);
            gain.gain.linearRampToValueAtTime(gainVal, now + duration - 0.05);
            gain.gain.linearRampToValueAtTime(0, now + duration);

            source.connect(filter);
            filter.connect(gain);
            gain.connect(dest || this.sfxGain);
            source.start(now);
            source.stop(now + duration + 0.05);

            return { source, filter, gain };
        },

        // ============================================================
        // ===== 音效 (SFX) =====
        // ============================================================

        // 按钮点击
        playClick() {
            this._tone(800, 0.03, "square", 0.15, 0.005, 0.02);
        },

        // 按钮悬停
        playHover() {
            this._tone(1200, 0.02, "sine", 0.08, 0.005, 0.02);
        },

        // 发牌声（一张牌）
        playDealCard() {
            this._noise(0.08, 3000, 0.25, "highpass");
            this._tone(180, 0.05, "sine", 0.1, 0.005, 0.03);
        },

        // 发多张牌（连续）
        playDealCards(count = 2) {
            for (let i = 0; i < count; i++) {
                setTimeout(() => this.playDealCard(), i * 120);
            }
        },

        // 筹码声（少量）
        playChip() {
            this._tone(2000, 0.02, "square", 0.1, 0.002, 0.02);
            this._tone(1500, 0.03, "sine", 0.08, 0.003, 0.02);
        },

        // 筹码堆叠声（下注/跟注）
        playBet() {
            const count = 3 + Math.floor(Math.random() * 3);
            for (let i = 0; i < count; i++) {
                setTimeout(() => {
                    this._tone(1800 + Math.random() * 400, 0.02, "square", 0.08 + Math.random() * 0.05, 0.002, 0.02);
                }, i * 50);
            }
        },

        // All-in 重响
        playAllIn() {
            this._tone(100, 0.3, "sawtooth", 0.25, 0.02, 0.2);
            this._tone(80, 0.4, "sine", 0.2, 0.02, 0.3);
            setTimeout(() => this._noise(0.15, 800, 0.15, "lowpass"), 50);
        },

        // 弃牌
        playFold() {
            this._tone(300, 0.08, "sawtooth", 0.12, 0.01, 0.05);
            this._tone(200, 0.1, "sine", 0.08, 0.01, 0.06);
        },

        // 过牌
        playCheck() {
            this._tone(600, 0.04, "sine", 0.12, 0.005, 0.03);
        },

        // 加注提示
        playRaise() {
            this._tone(600, 0.04, "sine", 0.12, 0.005, 0.02);
            setTimeout(() => this._tone(900, 0.05, "sine", 0.12, 0.005, 0.03), 50);
        },

        // 获胜（小胜）
        playWin() {
            const notes = [523, 659, 784, 1047];
            notes.forEach((f, i) => {
                setTimeout(() => this._tone(f, 0.15, "triangle", 0.15, 0.01, 0.1), i * 80);
            });
        },

        // 大获全胜（大奖）
        playBigWin() {
            const notes = [523, 659, 784, 1047, 1319];
            notes.forEach((f, i) => {
                setTimeout(() => this._tone(f, 0.2, "triangle", 0.2, 0.02, 0.15), i * 100);
            });
            setTimeout(() => {
                this._noise(0.3, 2000, 0.1, "bandpass");
            }, 200);
        },

        // 失败/损失
        playLose() {
            this._tone(400, 0.15, "sawtooth", 0.12, 0.01, 0.1);
            setTimeout(() => this._tone(300, 0.2, "sawtooth", 0.1, 0.01, 0.12), 100);
        },

        // 玩家淘汰
        playEliminated() {
            const notes = [400, 350, 300, 250];
            notes.forEach((f, i) => {
                setTimeout(() => this._tone(f, 0.2, "sine", 0.15, 0.02, 0.1), i * 150);
            });
        },

        // 盲注升级
        playBlindUp() {
            this._tone(440, 0.1, "square", 0.1, 0.01, 0.05);
            setTimeout(() => this._tone(550, 0.1, "square", 0.12, 0.01, 0.05), 100);
            setTimeout(() => this._tone(660, 0.15, "square", 0.14, 0.01, 0.08), 200);
        },

        // 倒计时滴答
        playTick() {
            this._tone(1000, 0.02, "square", 0.1, 0.002, 0.01);
        },

        // 翻牌/转牌/河牌发牌
        playCommunityCard() {
            this._noise(0.1, 4000, 0.2, "highpass");
            this._tone(250, 0.08, "sine", 0.12, 0.005, 0.04);
        },

        // 面板弹出
        playPanelIn() {
            this._tone(600, 0.03, "sine", 0.1, 0.005, 0.02);
            setTimeout(() => this._tone(800, 0.04, "sine", 0.1, 0.005, 0.03), 30);
        },

        // ============================================================
        // ===== 背景音乐 (BGM) =====
        // ============================================================

        // 停止当前 BGM
        stopBGM() {
            if (this._bgmInterval) {
                clearInterval(this._bgmInterval);
                this._bgmInterval = null;
            }
            if (this._bgmTimeout) {
                clearTimeout(this._bgmTimeout);
                this._bgmTimeout = null;
            }
            if (this.bgmNodes.length > 0) {
                const now = this.ctx ? this.ctx.currentTime : 0;
                this.bgmNodes.forEach(node => {
                    try {
                        if (node.gain) node.gain.gain.setTargetAtTime(0, now, 0.5);
                        if (node.osc) setTimeout(() => { try { node.osc.stop(); } catch(e){} }, 800);
                        if (node.source) setTimeout(() => { try { node.source.stop(); } catch(e){} }, 800);
                    } catch (e) {}
                });
                this.bgmNodes = [];
            }
            this.currentBGM = null;
            this._bgmStep = 0;
        },

        // 主菜单 BGM：轻松爵士风
        playMenuBGM() {
            if (this.currentBGM === "menu") return;
            this.stopBGM();
            this.currentBGM = "menu";
            this._startBGM("menu");
        },

        // 牌桌 BGM：悬疑赌场风
        playTableBGM() {
            if (this.currentBGM === "table") return;
            this.stopBGM();
            this.currentBGM = "table";
            this._startBGM("table");
        },

        // 紧张时刻 BGM：紧迫压迫感
        playTensionBGM() {
            if (this.currentBGM === "tension") return;
            this.stopBGM();
            this.currentBGM = "tension";
            this._startBGM("tension");
        },

        // ===== 核心 BGM 引擎 =====
        // 使用 4/4 拍，每小节 8 步（八分音符）
        // 配置：根音 + 和弦进行 + BPM + 各声部音量
        _startBGM(mode) {
            if (!this.initialized) return;

            const presets = {
                menu: {
                    bpm: 92,
                    root: 65.41, // C2
                    // 和弦进行：I - vi - IV - V (C - Am - F - G) 经典流行爵士
                    chords: [
                        [0, 4, 7],    // C 大三
                        [9, 12, 16],  // Am（转位）
                        [5, 9, 12],   // F（转位）
                        [7, 11, 14],  // G（转位）
                    ],
                    bassPattern: [0, 7, 12, 7, 9, 4, 7, 2],
                    // 旋律乐句（2 小节 = 16 步，半音偏移量，null=休止）
                    melodyPhrases: [
                        // 乐句 1：明亮上行
                        [28, null, 31, null, 28, 26, 24, null, 23, null, 26, null, 28, 31, 33, null],
                        // 乐句 2：回旋下行
                        [33, 31, 28, null, 31, 28, 26, null, 24, 26, 28, 26, 24, 23, 24, null],
                    ],
                    drumPattern: [1, 0, 0, 1, 1, 0, 0, 1],
                    kickPattern: [1, 0, 0, 0, 1, 0, 0, 0],
                    snarePattern: [0, 0, 1, 0, 0, 0, 1, 0],
                    levels: { pad: 0.08, bass: 0.06, melody: 0.05, drum: 0.03 },
                    wave: "triangle",
                },
                table: {
                    bpm: 78,
                    root: 58.27, // A#1/Bb1
                    // 和弦进行：i - VI - III - VII (Am - F - C - G)  小调悬疑
                    chords: [
                        [0, 3, 7],    // Am
                        [8, 12, 15],  // F（转位）
                        [3, 7, 10],   // C（转位）
                        [10, 14, 17], // G（转位）
                    ],
                    bassPattern: [0, 12, 7, 0, 5, 12, 7, 5],
                    // 旋律乐句（悬疑风，长音为主）
                    melodyPhrases: [
                        [19, null, null, 22, null, null, 24, null, 22, null, null, 19, null, null, 17, null],
                        [24, null, 22, null, 19, null, 17, null, 19, null, 22, null, 24, null, null, null],
                    ],
                    drumPattern: [1, 0, 1, 0, 1, 0, 1, 0],
                    kickPattern: [1, 0, 0, 0, 0, 0, 1, 0],
                    snarePattern: [0, 0, 0, 0, 1, 0, 0, 0],
                    levels: { pad: 0.06, bass: 0.05, melody: 0.04, drum: 0.025 },
                    wave: "sine",
                },
                tension: {
                    bpm: 120,
                    root: 65.41, // C2
                    // 和弦进行：i - VI - iv - V (Cm - Ab - Fm - G) 紧迫小调
                    chords: [
                        [0, 3, 7],    // Cm
                        [8, 12, 15],  // Ab（转位）
                        [5, 8, 12],   // Fm（转位）
                        [7, 11, 14],  // G（转位）
                    ],
                    bassPattern: [0, 0, 7, 7, 8, 8, 11, 11],
                    // 旋律乐句（紧迫快速）
                    melodyPhrases: [
                        [27, 28, 27, null, 24, null, 27, 28, 31, null, 28, 27, 24, null, null, null],
                        [31, null, 28, null, 27, null, 24, 27, 28, 27, 24, null, 23, 24, null, null],
                    ],
                    drumPattern: [1, 1, 1, 1, 1, 1, 1, 1],
                    kickPattern: [1, 0, 1, 0, 1, 0, 1, 1],
                    snarePattern: [0, 0, 1, 0, 0, 0, 1, 1],
                    levels: { pad: 0.1, bass: 0.08, melody: 0.06, drum: 0.04 },
                    wave: "sawtooth",
                },
            };

            const cfg = presets[mode] || presets.table;
            const stepDur = 60 / cfg.bpm / 2; // 八分音符时长（秒）
            const stepsPerBar = 8;
            const barsPerLoop = 4;
            let currentStep = 0;
            let currentBar = 0;

            this._bgmStep = 0;

            const playStep = () => {
                if (this.currentBGM !== mode) return;
                const now = this.ctx.currentTime;
                const stepInBar = currentStep % stepsPerBar;
                const chordIdx = currentBar % cfg.chords.length;
                const chord = cfg.chords[chordIdx];
                const bassSemi = cfg.bassPattern[stepInBar];
                const bassFreq = cfg.root * Math.pow(2, bassSemi / 12);

                // ===== 和弦垫（每拍换和弦，第 1 步触发，有持续音）=====
                if (stepInBar === 0) {
                    chord.forEach((semi, i) => {
                        const freq = cfg.root * Math.pow(2, (semi + 12) / 12); // 升一个八度
                        const osc = this.ctx.createOscillator();
                        const gain = this.ctx.createGain();
                        osc.type = cfg.wave;
                        osc.frequency.value = freq;
                        // ADSR
                        gain.gain.setValueAtTime(0, now);
                        gain.gain.linearRampToValueAtTime(cfg.levels.pad / 3, now + stepDur * 0.1);
                        gain.gain.linearRampToValueAtTime(cfg.levels.pad / 4, now + stepDur * 3.5);
                        gain.gain.linearRampToValueAtTime(0, now + stepDur * 4);
                        // 轻微颤音
                        const lfo = this.ctx.createOscillator();
                        const lfoGain = this.ctx.createGain();
                        lfo.frequency.value = 4 + i * 0.5;
                        lfoGain.gain.value = 1.5;
                        lfo.connect(lfoGain);
                        lfoGain.connect(osc.frequency);
                        osc.connect(gain);
                        gain.connect(this.bgmGain);
                        osc.start(now);
                        lfo.start(now);
                        osc.stop(now + stepDur * 4.2);
                        lfo.stop(now + stepDur * 4.2);
                        this.bgmNodes.push({ osc, gain, lfo });
                    });
                }

                // ===== 低音线 =====
                if (cfg.bassPattern[stepInBar] !== undefined) {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = "triangle";
                    osc.frequency.value = bassFreq;
                    gain.gain.setValueAtTime(0, now);
                    gain.gain.linearRampToValueAtTime(cfg.levels.bass, now + 0.01);
                    gain.gain.exponentialRampToValueAtTime(cfg.levels.bass * 0.3, now + stepDur * 0.7);
                    gain.gain.linearRampToValueAtTime(0, now + stepDur * 0.9);
                    osc.connect(gain);
                    gain.connect(this.bgmGain);
                    osc.start(now);
                    osc.stop(now + stepDur + 0.05);
                    this.bgmNodes.push({ osc, gain });
                }

                // ===== 旋律（固定乐句循环）=====
                const phraseLen = cfg.melodyPhrases[0].length;
                const phraseIdx = Math.floor(currentStep / phraseLen) % cfg.melodyPhrases.length;
                const noteIdx = currentStep % phraseLen;
                const noteSemi = cfg.melodyPhrases[phraseIdx][noteIdx];
                if (noteSemi !== null && noteSemi !== undefined) {
                    const freq = cfg.root * Math.pow(2, noteSemi / 12);
                    // 持续到下一个非空音符或 1 步
                    let durSteps = 1;
                    for (let i = noteIdx + 1; i < phraseLen; i++) {
                        if (cfg.melodyPhrases[phraseIdx][i] !== null && cfg.melodyPhrases[phraseIdx][i] !== undefined) break;
                        durSteps++;
                    }
                    const dur = stepDur * durSteps * 0.9;

                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    const filter = this.ctx.createBiquadFilter();
                    filter.type = "lowpass";
                    filter.frequency.value = 2000;
                    osc.type = cfg.wave === "sawtooth" ? "triangle" : cfg.wave;
                    osc.frequency.value = freq;
                    osc.frequency.setValueAtTime(freq * 0.98, now);
                    osc.frequency.linearRampToValueAtTime(freq, now + 0.02);
                    gain.gain.setValueAtTime(0, now);
                    gain.gain.linearRampToValueAtTime(cfg.levels.melody, now + 0.03);
                    gain.gain.linearRampToValueAtTime(cfg.levels.melody * 0.8, now + dur * 0.5);
                    gain.gain.linearRampToValueAtTime(0, now + dur);
                    osc.connect(filter);
                    filter.connect(gain);
                    gain.connect(this.bgmGain);
                    osc.start(now);
                    osc.stop(now + dur + 0.05);
                    this.bgmNodes.push({ osc, gain, filter });
                }

                // ===== 打击乐 =====
                // 底鼓
                if (cfg.kickPattern[stepInBar]) {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = "sine";
                    osc.frequency.setValueAtTime(120, now);
                    osc.frequency.exponentialRampToValueAtTime(40, now + 0.12);
                    gain.gain.setValueAtTime(0, now);
                    gain.gain.linearRampToValueAtTime(cfg.levels.drum * 2, now + 0.005);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
                    osc.connect(gain);
                    gain.connect(this.bgmGain);
                    osc.start(now);
                    osc.stop(now + 0.2);
                    this.bgmNodes.push({ osc, gain });
                }

                // 军鼓
                if (cfg.snarePattern[stepInBar]) {
                    const bufferSize = this.ctx.sampleRate * 0.15;
                    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
                    const data = buffer.getChannelData(0);
                    for (let i = 0; i < bufferSize; i++) {
                        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2);
                    }
                    const src = this.ctx.createBufferSource();
                    src.buffer = buffer;
                    const filter = this.ctx.createBiquadFilter();
                    filter.type = "highpass";
                    filter.frequency.value = 800;
                    const gain = this.ctx.createGain();
                    gain.gain.value = cfg.levels.drum * 1.2;
                    src.connect(filter);
                    filter.connect(gain);
                    gain.connect(this.bgmGain);
                    src.start(now);
                    src.stop(now + 0.15);
                    this.bgmNodes.push({ source: src, gain, filter });
                }

                // 踩镲
                if (cfg.drumPattern[stepInBar]) {
                    const bufferSize = this.ctx.sampleRate * 0.05;
                    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
                    const data = buffer.getChannelData(0);
                    for (let i = 0; i < bufferSize; i++) {
                        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 3);
                    }
                    const src = this.ctx.createBufferSource();
                    src.buffer = buffer;
                    const filter = this.ctx.createBiquadFilter();
                    filter.type = "highpass";
                    filter.frequency.value = 5000;
                    const gain = this.ctx.createGain();
                    gain.gain.value = cfg.levels.drum * 0.4;
                    src.connect(filter);
                    filter.connect(gain);
                    gain.connect(this.bgmGain);
                    src.start(now);
                    src.stop(now + 0.05);
                    this.bgmNodes.push({ source: src, gain, filter });
                }

                // 清理已结束的节点（每 8 步清理一次）
                if (currentStep % 16 === 0) {
                    this._cleanupBGMWnodes();
                }

                currentStep++;
                if (stepInBar === stepsPerBar - 1) {
                    currentBar++;
                }
            };

            // 立即播放第一步
            playStep();
            this._bgmInterval = setInterval(playStep, stepDur * 1000);
        },

        _cleanupBGMWnodes() {
            // 简单控制数组大小，避免无限增长
            if (this.bgmNodes.length > 60) {
                this.bgmNodes = this.bgmNodes.slice(-40);
            }
        },

        // ============================================================
        // ===== 角色语音（Voice）=====
        // 使用合成音模拟角色说话的语气与节奏 =====
        // ============================================================

        // 播放角色语音（根据角色性格调整音调）
        // characterType: conservative | aggressive | mathematical | bluffer | loose | tricky | tight
        // emotion: happy | sad | angry | surprised | thinking | confident | worried
        playVoice(characterType, emotion) {
            if (!this.initialized) return;

            const charVoices = {
                conservative: { baseFreq: 130, speed: 1.0, type: "triangle" },
                aggressive: { baseFreq: 160, speed: 1.3, type: "sawtooth" },
                mathematical: { baseFreq: 200, speed: 0.9, type: "sine" },
                bluffer: { baseFreq: 180, speed: 1.1, type: "triangle" },
                loose: { baseFreq: 140, speed: 1.4, type: "sawtooth" },
                tricky: { baseFreq: 220, speed: 1.2, type: "sine" },
                tight: { baseFreq: 110, speed: 0.8, type: "sine" },
            };

            const emotions = {
                happy: { pitchShift: 1.15, speedMul: 1.1, pattern: [1, 1.2, 1.4] },
                sad: { pitchShift: 0.85, speedMul: 0.8, pattern: [1, 0.9, 0.8] },
                angry: { pitchShift: 1.3, speedMul: 1.3, pattern: [1.2, 1.3, 1.1, 1.4] },
                surprised: { pitchShift: 1.4, speedMul: 1.5, pattern: [0.8, 1.5] },
                thinking: { pitchShift: 0.95, speedMul: 0.7, pattern: [1, 0.95, 1.05] },
                confident: { pitchShift: 1.1, speedMul: 1.0, pattern: [1, 1.1, 1.2, 1.15] },
                worried: { pitchShift: 0.9, speedMul: 0.85, pattern: [1, 0.9, 0.85, 0.9] },
            };

            const char = charVoices[characterType] || charVoices.conservative;
            const emo = emotions[emotion] || emotions.thinking;

            const pattern = emo.pattern;
            const syllableDur = 0.1 / char.speed / emo.speedMul;
            const gap = 0.05 / char.speed / emo.speedMul;

            const now = this.ctx.currentTime;
            pattern.forEach((mul, i) => {
                const t = now + i * (syllableDur + gap);
                const f = char.baseFreq * emo.pitchShift * mul;

                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const filter = this.ctx.createBiquadFilter();

                filter.type = "bandpass";
                filter.frequency.value = f * 2;
                filter.Q.value = 2;

                osc.type = char.type;
                osc.frequency.setValueAtTime(f, t);
                osc.frequency.linearRampToValueAtTime(f * 0.95, t + syllableDur);

                gain.gain.setValueAtTime(0, t);
                gain.gain.linearRampToValueAtTime(0.08, t + 0.01);
                gain.gain.linearRampToValueAtTime(0.06, t + syllableDur * 0.5);
                gain.gain.linearRampToValueAtTime(0, t + syllableDur);

                osc.connect(filter);
                filter.connect(gain);
                gain.connect(this.voiceGain);
                osc.start(t);
                osc.stop(t + syllableDur + 0.05);
            });
        },
    };

    window.TP = window.TP || {};
    window.TP.Audio = AudioManager;
})(window);
