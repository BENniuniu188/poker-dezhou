/**
 * AI 决策引擎与角色配置
 * 命名空间：TP.AI
 */
(function (global) {
    "use strict";

    const TP = global.TP || (global.TP = {});

    // ===== 角色配置 =====
    const CHARACTERS = [
        {
            id: "mike",
            name: "老烟枪·麦克",
            type: "保守型",
            avatar: "🤠",
            color: "#8a7a68",
            playStyle: "conservative",
            quote: "小子，牌桌不是赌场。",
            desc: "退役老牌手，只玩强牌，从不轻易入池。",
            portrait: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Photorealistic%20cinematic%20portrait%20of%20a%2058%20year%20old%20weathered%20Western%20cowboy%20poker%20player%2C%20gray%20white%20stubble%20beard%2C%20worn%20brown%20Stetson%20hat%2C%20unlit%20cigar%20in%20mouth%2C%20smoky%20atmosphere%2C%20smoke%20swirling%20around%2C%20deep%20wrinkled%20face%20with%20poker%20face%2C%20dark%20brown%20leather%20jacket%2C%20dramatic%20side%20lighting%2C%20smoky%20gray%20and%20dark%20gold%20color%20palette%2C%20ultra%20detailed%20skin%20texture%2C%20pitch%20black%20background%2C%20professional%20photography%2C%208K%2C%20hyperrealistic&image_size=portrait_4_3",
            strategy: { vpip: 0.18, pfr: 0.08, af: 1.2, bluff: 0.05, adapt: 0.3, aggression: 0.3 },
        },
        {
            id: "rosa",
            name: "烈焰·罗莎",
            type: "激进型",
            avatar: "🔥",
            color: "#c73e3a",
            playStyle: "aggressive",
            quote: "牌力？我让它有它就有。",
            desc: "地下牌局传说，频繁加注，敢用空气牌诈唬。",
            portrait: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Photorealistic%20cinematic%20portrait%20of%20a%20fierce%2029%20year%20old%20woman%20poker%20player%2C%20short%20vibrant%20red%20hair%2C%20black%20leather%20jacket%2C%20confident%20smirk%20at%20corner%20of%20mouth%2C%20fiery%20intense%20eyes%2C%20aggressive%20posture%2C%20wearing%20silver%20rings%2C%20dramatic%20red%20rim%20lighting%20on%20black%20background%2C%20flame%20red%20and%20black%20color%20palette%2C%20ultra%20detailed%20skin%20texture%2C%20professional%20photography%2C%208K%2C%20hyperrealistic&image_size=portrait_4_3",
            strategy: { vpip: 0.45, pfr: 0.35, af: 3.8, bluff: 0.35, adapt: 0.5, aggression: 0.7 },
        },
        {
            id: "albert",
            name: "算盘·阿尔伯特",
            type: "数学型",
            avatar: "🧮",
            color: "#4a6fa5",
            playStyle: "mathematical",
            quote: "概率不会说谎。",
            desc: "前精算师，一切决策基于概率，难被读取。",
            portrait: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Photorealistic%20cinematic%20portrait%20of%20a%2042%20year%20old%20intellectual%20poker%20player%2C%20round%20wire%20rim%20glasses%2C%20crisp%20vest%20and%20bow%20tie%2C%20calculating%20intelligent%20gaze%2C%20neatly%20combed%20brown%20hair%2C%20academy%20blue%20and%20cream%20white%20color%20palette%2C%20holding%20a%20small%20calculator%20and%20notebook%2C%20studious%20expression%2C%20soft%20studio%20lighting%2C%20pitch%20black%20background%2C%20ultra%20detailed%20skin%20texture%2C%20professional%20photography%2C%208K%2C%20hyperrealistic&image_size=portrait_4_3",
            strategy: { vpip: 0.22, pfr: 0.18, af: 2.5, bluff: 0.18, adapt: 0.7, aggression: 0.5 },
        },
        {
            id: "victor",
            name: "幽灵·维克托",
            type: "诈唬型",
            avatar: "👤",
            color: "#6b5b95",
            playStyle: "bluffer",
            quote: "你猜这是真牌还是假牌？",
            desc: "来历不明的魔术师，极高诈唬频率，做大诈唬。",
            portrait: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Photorealistic%20cinematic%20portrait%20of%20a%20mysterious%2035%20year%20old%20poker%20player%2C%20hooded%20figure%20with%20hood%20covering%20most%20of%20face%2C%20pale%20ghostly%20pale%20skin%2C%20dark%20circles%20under%20eyes%2C%20almost%20no%20facial%20expression%2C%20cold%20penetrating%20gaze%2C%20ghost%20cyan%20and%20dark%20purple%20color%20palette%2C%20mysterious%20fog%20around%2C%20dramatic%20low%20key%20lighting%2C%20pitch%20black%20background%2C%20ultra%20detailed%20skin%20texture%2C%20professional%20photography%2C%208K%2C%20hyperrealistic&image_size=portrait_4_3",
            strategy: { vpip: 0.35, pfr: 0.30, af: 5.0, bluff: 0.45, adapt: 0.4, aggression: 0.8 },
        },
        {
            id: "bob",
            name: "憨熊·鲍勃",
            type: "跟注站",
            avatar: "🐻",
            color: "#b8862e",
            playStyle: "loose",
            quote: "再来一张，就一张！",
            desc: "街角酒吧常客，几乎不弃牌，期待奇迹牌。",
            portrait: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Photorealistic%20cinematic%20portrait%20of%20a%20jovial%2050%20year%20old%20chubby%20poker%20player%2C%20round%20friendly%20face%2C%20warm%20smile%2C%20plaid%20flannel%20shirt%2C%20holding%20a%20glass%20of%20beer%2C%20warm%20brown%20and%20beer%20gold%20color%20palette%2C%20ruddy%20cheeks%2C%20messy%20light%20brown%20hair%2C%20cozy%20warm%20lighting%2C%20cheerful%20expression%2C%20pitch%20black%20background%2C%20ultra%20detailed%20skin%20texture%2C%20professional%20photography%2C%208K%2C%20hyperrealistic&image_size=portrait_4_3",
            strategy: { vpip: 0.50, pfr: 0.10, af: 0.8, bluff: 0.08, adapt: 0.1, aggression: 0.2 },
        },
        {
            id: "lily",
            name: "魅影·莉莉",
            type: "适应型",
            avatar: "🎭",
            color: "#9b59b6",
            playStyle: "tricky",
            quote: "你以为你读懂我了？",
            desc: "国际牌桌神秘客，根据对手动态切换策略。",
            portrait: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Photorealistic%20cinematic%20portrait%20of%20an%20elegant%20mysterious%2027%20year%20old%20woman%20poker%20player%2C%20long%20flowing%20purple%20hair%2C%20half%20face%20mask%20covering%20eyes%2C%20dark%20purple%20and%20silver%20white%20color%20palette%2C%20graceful%20hand%20gesture%20touching%20mask%20edge%2C%20enigmatic%20expression%2C%20sophisticated%20evening%20gown%2C%20dramatic%20moody%20lighting%2C%20ethereal%20misty%20atmosphere%2C%20pitch%20black%20background%2C%20ultra%20detailed%20skin%20texture%2C%20professional%20photography%2C%208K%2C%20hyperrealistic&image_size=portrait_4_3",
            strategy: { vpip: 0.28, pfr: 0.22, af: 2.5, bluff: 0.25, adapt: 0.95, aggression: 0.55 },
        },
        {
            id: "hans",
            name: "铁面·汉斯",
            type: "紧凶型",
            avatar: "💂",
            color: "#5a6c7d",
            playStyle: "tight",
            quote: "纪律决定胜负。",
            desc: "前军人转战牌桌，价值下注精准，纪律严明。",
            portrait: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Photorealistic%20cinematic%20portrait%20of%20a%20stoic%2047%20year%20old%20ex-military%20poker%20player%2C%20military%20buzz%20cut%2C%20black%20turtleneck%20sweater%2C%20stone%20faced%20expressionless%20poker%20face%2C%20sharp%20jawline%2C%20steel%20gray%20and%20deep%20red%20accent%20color%20palette%2C%20hands%20folded%20in%20front%2C%20disciplined%20posture%2C%20hard%20dramatic%20lighting%2C%20stone%20cold%20gaze%2C%20pitch%20black%20background%2C%20ultra%20detailed%20skin%20texture%2C%20professional%20photography%2C%208K%2C%20hyperrealistic&image_size=portrait_4_3",
            strategy: { vpip: 0.20, pfr: 0.17, af: 2.8, bluff: 0.15, adapt: 0.6, aggression: 0.6 },
        },
    ];

    // ===== 牌面纹理分析 =====
    function analyzeBoardTexture(communityCards) {
        const result = {
            count: 0,
            flushDraw: false,
            flushPossible: false,
            straightDraw: false,
            straightPossible: false,
            paired: false,
            twoPair: false,
            threeKind: false,
            wetness: 0,
            highCards: 0,
            suitedCount: 0,
            hasAce: false,
        };

        if (!communityCards || communityCards.length === 0) return result;

        const valid = communityCards.filter(c => c && c.rank);
        if (valid.length === 0) return result;

        result.count = valid.length;

        const suitCounts = [0, 0, 0, 0];
        for (const c of valid) suitCounts[c.suit]++;
        result.suitedCount = Math.max(...suitCounts);
        result.flushPossible = result.suitedCount >= 4;
        result.flushDraw = result.suitedCount >= 3 && result.count < 5;

        const rankCounts = {};
        for (const c of valid) {
            rankCounts[c.rank] = (rankCounts[c.rank] || 0) + 1;
            if (c.rank >= 11) result.highCards++;
            if (c.rank === 14) result.hasAce = true;
        }
        const pairs = Object.values(rankCounts).filter(n => n >= 2).length;
        result.paired = pairs >= 1;
        result.twoPair = pairs >= 2;
        result.threeKind = Object.values(rankCounts).some(n => n >= 3);

        const ranks = [...new Set(valid.map(c => c.rank))].sort((a, b) => a - b);
        if (ranks.includes(14)) ranks.unshift(1);
        let maxConsecutive = 0;
        let currentConsecutive = 1;
        for (let i = 1; i < ranks.length; i++) {
            if (ranks[i] - ranks[i - 1] === 1) {
                currentConsecutive++;
                maxConsecutive = Math.max(maxConsecutive, currentConsecutive);
            } else if (ranks[i] - ranks[i - 1] === 0) {
                continue;
            } else {
                currentConsecutive = 1;
            }
        }
        result.straightDraw = maxConsecutive >= 4 && result.count < 5;
        result.straightPossible = maxConsecutive >= 3;

        let wetness = 0;
        if (result.flushDraw) wetness += 0.3;
        if (result.flushPossible) wetness += 0.15;
        if (result.straightDraw) wetness += 0.25;
        if (result.straightPossible) wetness += 0.1;
        if (result.paired) wetness += 0.15;
        if (result.twoPair) wetness += 0.1;
        if (result.threeKind) wetness += 0.1;
        result.wetness = Math.min(1, wetness);

        return result;
    }

    // ===== 评估翻后牌力等级 =====
    function evaluatePostflopHand(holeCards, communityCards) {
        const allCards = [...holeCards, ...communityCards];
        const hand = TP.HandEvaluator.evaluate(allCards);
        if (!hand) return { category: "air", strength: 0.1, handRank: 0 };

        const texture = analyzeBoardTexture(communityCards);
        let category = "weak";
        let strength = hand.rank / 10;

        if (hand.rank >= 9) { category = "nuts"; strength = 0.98; }
        else if (hand.rank >= 7) { category = "strong"; strength = 0.88; }
        else if (hand.rank >= 6) { category = "strong"; strength = 0.78; }
        else if (hand.rank >= 5) { category = "strong"; strength = 0.7; }
        else if (hand.rank >= 4) { category = "medium"; strength = 0.55; }
        else if (hand.rank >= 3) { category = "medium"; strength = 0.48; }
        else if (hand.rank >= 2) {
            const pairRank = hand.details ? hand.details.pairRank : 0;
            if (pairRank >= 12) { category = "medium"; strength = 0.42; }
            else if (pairRank >= 10) { category = "medium"; strength = 0.35; }
            else { category = "weak"; strength = 0.28; }
        } else {
            const hasFlushDraw = texture.flushDraw;
            const hasStraightDraw = texture.straightDraw;
            if (hasFlushDraw && hasStraightDraw) {
                category = "draw"; strength = 0.35;
            } else if (hasFlushDraw) {
                category = "draw"; strength = 0.28;
            } else if (hasStraightDraw) {
                category = "draw"; strength = 0.25;
            } else {
                category = "air"; strength = 0.1;
            }
            const holeHigh = Math.max(holeCards[0].rank, holeCards[1].rank);
            if (holeHigh >= 14) strength += 0.08;
            else if (holeHigh >= 13) strength += 0.05;
        }

        return { category, strength: Math.min(1, Math.max(0, strength)), handRank: hand.rank };
    }

    // ===== 蒙特卡洛胜率估算 =====
    function estimateWinRate(holeCards, communityCards, numOpponents, simulations = 200) {
        if (!holeCards || holeCards.length < 2 || !holeCards[0] || !holeCards[1]) return 0.3;
        const validCommunity = (communityCards || []).filter(c => c && c.rank);
        const knownCards = [...holeCards, ...validCommunity];
        let wins = 0;
        let ties = 0;

        for (let sim = 0; sim < simulations; sim++) {
            const remaining = [];
            for (let s = 0; s < 4; s++) {
                for (let r = 2; r <= 14; r++) {
                    if (!knownCards.some((c) => c && c.rank === r && c.suit === s)) {
                        remaining.push(new TP.Card(r, s));
                    }
                }
            }
            for (let i = remaining.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
            }

            const oppHands = [];
            for (let i = 0; i < numOpponents && remaining.length >= 2; i++) {
                oppHands.push([remaining.pop(), remaining.pop()]);
            }
            const fullCommunity = [...validCommunity];
            while (fullCommunity.length < 5 && remaining.length > 0) {
                fullCommunity.push(remaining.pop());
            }
            if (fullCommunity.length < 5 || oppHands.length === 0) continue;

            const myHand = TP.HandEvaluator.evaluate([...holeCards, ...fullCommunity]);
            let bestOpp = null;
            for (const oh of oppHands) {
                if (!oh[0] || !oh[1]) continue;
                const h = TP.HandEvaluator.evaluate([...oh, ...fullCommunity]);
                if (h && (!bestOpp || TP.compareHand(h, bestOpp) > 0)) bestOpp = h;
            }
            if (!myHand || !bestOpp) continue;

            const cmp = TP.compareHand(myHand, bestOpp);
            if (cmp > 0) wins++;
            else if (cmp === 0) ties++;
        }
        return (wins + ties * 0.5) / simulations;
    }

    // ===== 起手牌强度 (Pre-flop) =====
    function preflopStrength(cards) {
        if (!cards || cards.length < 2 || !cards[0] || !cards[1]) return 0.3;
        const [a, b] = [...cards].sort((x, y) => y.rank - x.rank);
        const high = a.rank;
        const low = b.rank;
        const suited = a.suit === b.suit;
        const pair = high === low;

        if (pair) {
            if (high >= 13) return 0.95;
            if (high >= 11) return 0.85;
            if (high >= 9) return 0.72;
            if (high >= 7) return 0.6;
            return 0.5;
        }
        if (high === 14) {
            if (low >= 12) return suited ? 0.85 : 0.78;
            if (low >= 10) return suited ? 0.72 : 0.6;
            if (low >= 7 && suited) return 0.55;
            return 0.45;
        }
        if (high >= 12) {
            if (low >= 10) return suited ? 0.7 : 0.58;
            if (suited) return 0.5;
            return 0.4;
        }
        if (high >= 10) {
            if (suited && low >= 8) return 0.5;
            if (suited) return 0.4;
            return 0.3;
        }
        if (suited && high - low === 1 && high >= 7) return 0.4;
        if (suited) return 0.3;
        return 0.2;
    }

    // ===== AI 决策引擎 =====
    class DecisionEngine {
        constructor(character, difficulty = "normal") {
            this.character = character;
            this.strategy = character.strategy;
            this.difficulty = difficulty;
            this.opponentStats = new Map();
        }

        recordOpponent(playerId, action) {
            if (!this.opponentStats.has(playerId)) {
                this.opponentStats.set(playerId, { actions: 0, raises: 0, calls: 0, folds: 0 });
            }
            const s = this.opponentStats.get(playerId);
            s.actions++;
            if (action === "raise" || action === "bet") s.raises++;
            else if (action === "call") s.calls++;
            else if (action === "fold") s.folds++;
        }

        decide(context) {
            const { holeCards, communityCards, potManager, stage, activeOpponents, bigBlind, myChips, position, wasRaiser, playerId } = context;
            const toCall = potManager.toCall(playerId);
            const pot = potManager.totalPot();
            const texture = analyzeBoardTexture(communityCards);

            let handEval;
            if (stage === "preflop") {
                const s = preflopStrength(holeCards);
                handEval = { category: s > 0.6 ? "strong" : s > 0.4 ? "medium" : "weak", strength: s, handRank: 0 };
            } else {
                handEval = evaluatePostflopHand(holeCards, communityCards);
                if (this.difficulty === "hard") {
                    const sims = 300;
                    const winRate = estimateWinRate(holeCards, communityCards, activeOpponents, sims);
                    handEval.strength = (handEval.strength + winRate) / 2;
                }
            }

            const adjusted = this._adjustStrength(handEval, stage, texture, position, wasRaiser, activeOpponents, context, potManager);

            const decision = this._chooseAction(adjusted, handEval, toCall, pot, myChips, bigBlind, stage, texture, position, potManager);

            return decision;
        }

        _adjustStrength(handEval, stage, texture, position, wasRaiser, activeOpponents, context, potManager) {
            const s = this.strategy;
            let adj = handEval.strength;

            // 翻前入池倾向
            if (stage === "preflop") {
                adj = adj * (0.6 + s.vpip * 0.8);
                if (position === "BTN" || position === "CO") {
                    adj *= (1 + s.aggression * 0.15);
                } else if (position === "SB" || position === "BB") {
                    adj *= 0.95;
                }
            }

            // 诈唬加成
            const bluffMul = stage === "river" ? 1.4 : stage === "turn" ? 1.2 : 1;
            if (handEval.category === "air" || handEval.category === "weak") {
                if (Math.random() < s.bluff * bluffMul * 0.7) {
                    adj = 0.55 + Math.random() * 0.2;
                }
            }

            // 听牌半诈唬
            if (handEval.category === "draw") {
                const drawAggression = 0.5 + s.aggression * 0.5;
                adj *= (1 + drawAggression * 0.3);
            }

            // 牌面纹理影响
            if (stage !== "preflop") {
                if (texture.wetness < 0.3) {
                    if (handEval.category === "air" && Math.random() < s.bluff * 0.5) {
                        adj *= 1.5;
                    }
                }
                if (texture.wetness > 0.6) {
                    if (handEval.category === "weak") {
                        adj *= 0.85;
                    }
                }
            }

            // 持续下注（c-bet）
            if (wasRaiser && stage === "flop" && potManager.maxBet() === 0) {
                const cbetFreq = 0.4 + s.aggression * 0.4 + s.bluff * 0.2;
                if (texture.wetness < 0.3) {
                    if (Math.random() < cbetFreq * 1.3) {
                        adj = Math.max(adj, 0.55);
                    }
                } else if (texture.wetness < 0.5) {
                    if (Math.random() < cbetFreq) {
                        adj = Math.max(adj, 0.5);
                    }
                } else {
                    if (handEval.category === "strong" || handEval.category === "nuts") {
                        adj = Math.max(adj, 0.6);
                    }
                }
            }

            // 转牌/河牌延迟c-bet
            if (wasRaiser && (stage === "turn" || stage === "river") && potManager.maxBet() === 0) {
                if (handEval.category === "air" && Math.random() < s.bluff * 0.3) {
                    adj = 0.5;
                }
            }

            // 位置影响
            if ((position === "BTN" || position === "CO") && stage !== "preflop") {
                if (handEval.category === "air" && Math.random() < s.bluff * 0.3) {
                    adj *= 1.3;
                }
            }

            // 适应型
            if (s.adapt > 0.5 && context.opponentAggression > 0.5) {
                adj = adj * (1 - s.adapt * 0.15);
            }

            return Math.min(1, Math.max(0, adj));
        }

        _chooseAction(strength, handEval, toCall, pot, myChips, bigBlind, stage, texture, position, potManager) {
            const s = this.strategy;
            const potOdds = toCall > 0 ? toCall / (pot + toCall) : 0;

            const foldThreshold = 0.15 + (1 - s.vpip) * 0.15;
            const callThreshold = 0.3 + (1 - s.vpip) * 0.2;
            const raiseThreshold = 0.6 + (1 - s.pfr) * 0.15;
            const allinThreshold = 0.88;

            // 筹码不足
            if (myChips <= toCall) {
                if (strength > 0.5 || (handEval.category === "draw" && Math.random() < 0.5)) {
                    return { action: "allin", amount: myChips };
                }
                if (s.af < 1 && Math.random() < 0.6) {
                    return { action: "allin", amount: myChips };
                }
                return { action: "fold" };
            }

            // 无人下注（check/bet）
            if (toCall === 0) {
                const shouldBet = strength > raiseThreshold ||
                    (handEval.category === "draw" && Math.random() < s.bluff * 0.5) ||
                    (handEval.category === "air" && Math.random() < s.bluff * 0.3);

                if (shouldBet && myChips > bigBlind * 2) {
                    const betSize = this._calcBetSize(strength, handEval, pot, bigBlind, stage, texture, position);
                    const amount = Math.min(betSize, myChips);
                    return { action: "bet", amount };
                }

                return { action: "check" };
            }

            // 弃牌判断
            if (strength < foldThreshold) {
                if (s.af < 1 && Math.random() < 0.7 && toCall < pot * 0.5) {
                    return { action: "call", amount: Math.min(toCall, myChips) };
                }
                if (handEval.category === "draw" && potOdds < 0.3) {
                    return { action: "call", amount: Math.min(toCall, myChips) };
                }
                return { action: "fold" };
            }

            // 超强牌全押
            if (strength > allinThreshold && myChips > toCall * 3 && stage !== "preflop") {
                return { action: "allin", amount: myChips };
            }

            // 跟注 vs 加注
            const shouldRaise = strength > raiseThreshold ||
                (handEval.category === "strong" && Math.random() < 0.7) ||
                (handEval.category === "draw" && Math.random() < s.bluff * 0.4);

            if (shouldRaise && myChips > toCall * 2) {
                const raiseSize = this._calcRaiseSize(strength, handEval, pot, toCall, bigBlind, stage, texture, position);
                const totalAmount = Math.min(toCall + raiseSize, myChips);
                if (totalAmount > toCall) {
                    return { action: "raise", amount: totalAmount };
                }
            }

            // 听牌跟注判断
            if (handEval.category === "draw") {
                const equity = strength;
                if (equity > potOdds) {
                    return { action: "call", amount: Math.min(toCall, myChips) };
                }
                if (s.aggression > 0.6 && potOdds < 0.4) {
                    return { action: "call", amount: Math.min(toCall, myChips) };
                }
                return { action: "fold" };
            }

            return { action: "call", amount: Math.min(toCall, myChips) };
        }

        _calcBetSize(strength, handEval, pot, bigBlind, stage, texture, position) {
            const s = this.strategy;
            let base = pot * (0.35 + s.aggression * 0.4);

            if (handEval.category === "nuts") base = pot * (0.7 + s.aggression * 0.3);
            else if (handEval.category === "strong") base = pot * (0.5 + s.aggression * 0.3);
            else if (handEval.category === "medium") base = pot * (0.4 + s.aggression * 0.25);
            else if (handEval.category === "draw") base = pot * (0.4 + s.aggression * 0.2);
            else if (handEval.category === "air") base = pot * (0.25 + s.aggression * 0.2);
            else if (handEval.category === "weak") base = pot * (0.3 + s.aggression * 0.15);

            if (stage === "river" && (handEval.category === "strong" || handEval.category === "nuts")) {
                base *= 1.2;
            }

            if (texture.wetness < 0.3 && handEval.category === "air") {
                base *= 0.8;
            }

            const variance = base * (0.85 + Math.random() * 0.3);

            return Math.max(bigBlind, Math.floor(variance));
        }

        _calcRaiseSize(strength, handEval, pot, toCall, bigBlind, stage, texture, position) {
            const s = this.strategy;

            if (handEval.category === "nuts") {
                return Math.max(toCall * 2.5, pot * 0.75);
            }
            if (handEval.category === "strong") {
                return Math.max(toCall * 2, pot * (0.5 + s.aggression * 0.3));
            }
            if (handEval.category === "medium") {
                return Math.max(toCall * 1.5, pot * 0.4);
            }
            if (handEval.category === "draw") {
                return Math.max(toCall * 1.5, pot * 0.4);
            }
            return Math.max(toCall * 1.5, pot * 0.35);
        }
    }

    // ===== 导出 =====
    TP.AI = {
        CHARACTERS,
        DecisionEngine,
        estimateWinRate,
        preflopStrength,
        analyzeBoardTexture,
        evaluatePostflopHand,
    };
})(window);
