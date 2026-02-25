const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

// 静态文件服务
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// 游戏状态存储
let games = {};

// ============================================
// 游戏常量配置
// ============================================

const CONFIG = {
    TOTAL_LEVELS: 15,
    MAX_HEALTH: 100,
    MOVE_COST: 2,
    TIME_LIMIT: 50, // 每关回合限制
    MIN_MAP_SIZE: 5,
    MAX_MAP_SIZE: 10
};

// 敌人配置
const ENEMIES = {
    spider: { name: '蜘蛛', symbol: '🕷️', hp: 20, attack: 5, minLevel: 1, maxLevel: 5 },
    bat: { name: '蝙蝠', symbol: '🦇', hp: 15, attack: 8, minLevel: 1, maxLevel: 8 },
    skeleton: { name: '骷髅', symbol: '💀', hp: 30, attack: 10, minLevel: 3, maxLevel: 7 },
    wolf: { name: '狼', symbol: '🐺', hp: 25, attack: 12, minLevel: 4, maxLevel: 9 },
    golem: { name: '石魔', symbol: '🪨', hp: 50, attack: 8, minLevel: 5, maxLevel: 10 },
    ghost: { name: '幽灵', symbol: '👻', hp: 20, attack: 15, minLevel: 6, maxLevel: 12 },
    fire_elemental: { name: '火焰元素', symbol: '🔥', hp: 35, attack: 18, minLevel: 7, maxLevel: 15 },
    mech: { name: '机关人', symbol: '⚙️', hp: 45, attack: 20, minLevel: 9, maxLevel: 12 },
    mage: { name: '法师', symbol: '🧙', hp: 30, attack: 25, minLevel: 10, maxLevel: 15 },
    boss_guard: { name: '深渊守卫', symbol: '👹', hp: 150, attack: 30, minLevel: 14, maxLevel: 14, isBoss: true },
    dragon: { name: '巨龙', symbol: '🐲', hp: 250, attack: 40, minLevel: 15, maxLevel: 15, isBoss: true }
};

// 道具配置
const ITEMS = {
    health_potion: { name: '体力药水', symbol: '🧪', effect: 30, price: 20, type: 'consumable' },
    big_health_potion: { name: '生命药水', symbol: '🍷', effect: 50, price: 35, type: 'consumable' },
    attack_potion: { name: '攻击药水', symbol: '🗡️', effect: 5, price: 40, type: 'buff', duration: 3 },
    defense_potion: { name: '防御药水', symbol: '🛡️', effect: 5, price: 40, type: 'buff', duration: 3 },
    gold_key: { name: '铜钥匙', symbol: '🗝️', price: 30, type: 'key' },
    gold: { name: '金币', symbol: '💰', price: 0, type: 'treasure', minValue: 10, maxValue: 50 },
    diamond: { name: '钻石', symbol: '💎', price: 0, type: 'treasure', minValue: 50, maxValue: 200 }
};

// 陷阱配置
const TRAPS = {
    spike: { name: '尖刺', symbol: '⬇️', damage: 10, discoverable: true },
    fire: { name: '火焰', symbol: '🔥', damage: 15, discoverable: true, continuous: true },
    bomb: { name: '炸弹', symbol: '💣', damage: 25, discoverable: true, aoe: true }
};

// 关卡配置
const LEVEL_CONFIG = [
    { name: '入口大厅', mapSize: 5, difficulty: 1.0, enemyCount: 2 },
    { name: '潮湿洞穴', mapSize: 5, difficulty: 1.1, enemyCount: 2 },
    { name: '古代墓穴', mapSize: 6, difficulty: 1.2, enemyCount: 3 },
    { name: '蘑菇森林', mapSize: 6, difficulty: 1.3, enemyCount: 3 },
    { name: '岩石隧道', mapSize: 7, difficulty: 1.5, enemyCount: 3 },
    { name: '幽灵走廊', mapSize: 7, difficulty: 1.6, enemyCount: 4 },
    { name: '火焰熔岩', mapSize: 7, difficulty: 1.8, enemyCount: 4 },
    { name: '黑暗深渊', mapSize: 8, difficulty: 2.0, enemyCount: 4 },
    { name: '机械工坊', mapSize: 8, difficulty: 2.2, enemyCount: 5 },
    { name: '魔法塔楼', mapSize: 8, difficulty: 2.5, enemyCount: 5 },
    { name: '冰霜王座', mapSize: 9, difficulty: 2.8, enemyCount: 5 },
    { name: '荆棘花园', mapSize: 9, difficulty: 3.0, enemyCount: 6 },
    { name: '亡灵古堡', mapSize: 9, difficulty: 3.3, enemyCount: 6 },
    { name: '深渊入口', mapSize: 10, difficulty: 3.8, enemyCount: 6, hasBoss: true },
    { name: '深渊之心', mapSize: 10, difficulty: 4.5, enemyCount: 7, hasBoss: true }
];

// ============================================
// 游戏核心类
// ============================================

class Game {
    constructor(gameId) {
        this.id = gameId;
        this.player = {
            x: 0, y: 0,
            health: CONFIG.MAX_HEALTH,
            maxHealth: CONFIG.MAX_HEALTH,
            gold: 0,
            keys: { gold: 0, silver: 0, bronze: 1 },
            inventory: [],
            attack: 5,
            defense: 0,
            attackBuff: 0,
            defenseBuff: 0,
            buffDuration: 0
        };
        this.currentLevel = 1;
        this.turn = 1;
        this.maxTurns = CONFIG.TIME_LIMIT;
        this.map = [];
        this.enemies = [];
        this.items = [];
        this.traps = [];
        this.exit = { x: 0, y: 0 };
        this.history = [];
        this.score = 0;
        this.gameOver = false;
        this.win = false;
        this.aiThinking = '';
        
        this.generateLevel();
    }
    
    // 生成关卡地图
    generateLevel() {
        const levelConfig = LEVEL_CONFIG[this.currentLevel - 1];
        const size = levelConfig.mapSize;
        
        // 初始化空地图
        this.map = [];
        for (let y = 0; y < size; y++) {
            this.map[y] = [];
            for (let x = 0; x < size; x++) {
                this.map[y][x] = { type: 'empty', explored: false };
            }
        }
        
        // 放置玩家（入口）
        this.player.x = 0;
        this.player.y = 0;
        this.map[0][0].type = 'entry';
        this.map[0][0].explored = true;
        
        // 放置出口（对角位置）
        this.exit = { x: size - 1, y: size - 1 };
        this.map[size - 1][size - 1].type = 'exit';
        
        // 添加敌人
        this.enemies = [];
        const enemyCount = levelConfig.enemyCount;
        const availableEnemies = Object.entries(ENEMIES)
            .filter(([key, e]) => this.currentLevel >= e.minLevel && this.currentLevel <= e.maxLevel)
            .filter(([key, e]) => !e.isBoss || levelConfig.hasBoss);
        
        for (let i = 0; i < enemyCount; i++) {
            const [key, template] = availableEnemies[Math.floor(Math.random() * availableEnemies.length)];
            let placed = false;
            let attempts = 0;
            
            while (!placed && attempts < 50) {
                const ex = Math.floor(Math.random() * size);
                const ey = Math.floor(Math.random() * size);
                
                if (this.isValidPosition(ex, ey)) {
                    this.enemies.push({
                        id: `enemy_${i}`,
                        type: key,
                        ...template,
                        hp: template.hp,
                        maxHp: template.hp,
                        x: ex, y: ey
                    });
                    this.map[ey][ex].type = 'enemy';
                    this.map[ey][ex].enemyId = `enemy_${i}`;
                    placed = true;
                }
                attempts++;
            }
        }
        
        // 添加金币/钻石
        for (let i = 0; i < Math.floor(size * 1.5); i++) {
            const type = Math.random() > 0.8 ? 'diamond' : 'gold';
            const template = ITEMS[type];
            let placed = false;
            let attempts = 0;
            
            while (!placed && attempts < 50) {
                const ix = Math.floor(Math.random() * size);
                const iy = Math.floor(Math.random() * size);
                
                if (this.isValidPosition(ix, iy)) {
                    const value = type === 'diamond' 
                        ? Math.floor(Math.random() * (template.maxValue - template.minValue) + template.minValue)
                        : Math.floor(Math.random() * (template.maxValue - template.minValue) + template.minValue);
                    
                    this.items.push({
                        id: `item_${i}`,
                        type: type,
                        ...template,
                        value: value,
                        x: ix, y: iy
                    });
                    this.map[iy][ix].type = 'item';
                    this.map[iy][ix].itemId = `item_${i}`;
                    placed = true;
                }
                attempts++;
            }
        }
        
        // 添加药水
        for (let i = 0; i < 2; i++) {
            const type = Math.random() > 0.5 ? 'health_potion' : 'big_health_potion';
            const template = ITEMS[type];
            let placed = false;
            let attempts = 0;
            
            while (!placed && attempts < 50) {
                const ix = Math.floor(Math.random() * size);
                const iy = Math.floor(Math.random() * size);
                
                if (this.isValidPosition(ix, iy)) {
                    this.items.push({
                        id: `potion_${i}`,
                        type: type,
                        ...template,
                        x: ix, y: iy
                    });
                    this.map[iy][ix].type = 'item';
                    this.map[iy][ix].itemId = `potion_${i}`;
                    placed = true;
                }
                attempts++;
            }
        }
        
        // 添加钥匙
        if (this.currentLevel >= 3) {
            let placed = false;
            let attempts = 0;
            
            while (!placed && attempts < 50) {
                const kx = Math.floor(Math.random() * size);
                const ky = Math.floor(Math.random() * size);
                
                if (this.isValidPosition(kx, ky)) {
                    this.items.push({
                        id: 'key',
                        type: 'gold_key',
                        ...ITEMS.gold_key,
                        x: kx, y: ky
                    });
                    this.map[ky][kx].type = 'item';
                    this.map[ky][kx].itemId = 'key';
                    placed = true;
                }
                attempts++;
            }
        }
        
        // 添加陷阱
        const trapCount = Math.floor(this.currentLevel / 3) + 1;
        for (let i = 0; i < trapCount; i++) {
            const trapTypes = Object.keys(TRAPS);
            const trapType = trapTypes[Math.floor(Math.random() * trapTypes.length)];
            const template = TRAPS[trapType];
            let placed = false;
            let attempts = 0;
            
            while (!placed && attempts < 50) {
                const tx = Math.floor(Math.random() * size);
                const ty = Math.floor(Math.random() * size);
                
                if (this.isValidPosition(tx, ty)) {
                    this.traps.push({
                        id: `trap_${i}`,
                        type: trapType,
                        ...template,
                        x: tx, y: ty,
                        triggered: false
                    });
                    this.map[ty][tx].type = 'trap';
                    this.map[ty][tx].trapId = `trap_${i}`;
                    placed = true;
                }
                attempts++;
            }
        }
        
        this.addHistory(`进入第${this.currentLevel}关: ${levelConfig.name}`, 'system');
    }
    
    // 检查位置是否有效
    isValidPosition(x, y) {
        const size = this.map.length;
        if (x < 0 || x >= size || y < 0 || y >= size) return false;
        if (x === this.player.x && y === this.player.y) return false;
        if (x === this.exit.x && y === this.exit.y) return false;
        if (this.map[y][x].type === 'enemy') return false;
        if (this.map[y][x].type === 'item') return false;
        if (this.map[y][x].type === 'trap') return false;
        return true;
    }
    
    // 玩家移动
    move(dx, dy) {
        if (this.gameOver) return { success: false, message: '游戏已结束' };
        
        const newX = this.player.x + dx;
        const newY = this.player.y + dy;
        const size = this.map.length;
        
        // 检查边界
        if (newX < 0 || newX >= size || newY < 0 || newY >= size) {
            return { success: false, message: '无法超出地图边界' };
        }
        
        const targetCell = this.map[newY][newX];
        
        // 检查是否有敌人
        if (targetCell.type === 'enemy') {
            return this.attack(targetCell.enemyId);
        }
        
        // 检查是否有出口
        if (targetCell.type === 'exit') {
            return this.goToNextLevel();
        }
        
        // 移动
        this.player.x = newX;
        this.player.y = newY;
        this.player.health -= CONFIG.MOVE_COST;
        
        // 探索
        if (!targetCell.explored) {
            targetCell.explored = true;
            this.exploreAround(newX, newY);
        }
        
        // 检查陷阱
        if (targetCell.type === 'trap' && targetCell.trapId) {
            const trap = this.traps.find(t => t.id === targetCell.trapId);
            if (trap && !trap.triggered) {
                this.triggerTrap(trap);
            }
        }
        
        // 拾取物品
        if (targetCell.type === 'item' && targetCell.itemId) {
            this.pickupItem(targetCell.itemId);
        }
        
        const direction = ['上', '下', '左', '右'][((dy + 1) + (dx + 1) * 2) % 4] || '';
        this.addHistory(`移动${direction}到(${newX},${newY}) -${CONFIG.MOVE_COST}体力`, 'move');
        
        // 检查游戏结束
        if (this.player.health <= 0) {
            this.gameOver = true;
            this.win = false;
            this.addHistory('体力耗尽，游戏结束！', 'system');
        }
        
        this.turn++;
        
        return { success: true, message: `移动到(${newX},${newY})` };
    }
    
    // 攻击敌人
    attack(enemyId) {
        const enemy = this.enemies.find(e => e.id === enemyId);
        if (!enemy) return { success: false, message: '敌人不存在' };
        
        const damage = Math.max(1, this.player.attack + this.player.attackBuff - Math.floor(enemy.attack / 3));
        enemy.hp -= damage;
        
        const playerDamage = Math.max(1, enemy.attack - this.player.defense - this.player.defenseBuff);
        this.player.health -= playerDamage;
        
        this.addHistory(`攻击${enemy.name}，造成${damage}伤害，受到${playerDamage}伤害`, 'combat');
        
        // 检查敌人死亡
        if (enemy.hp <= 0) {
            const goldReward = Math.floor(Math.random() * 20) + 10;
            this.player.gold += goldReward;
            this.enemies = this.enemies.filter(e => e.id !== enemyId);
            this.map[enemy.y][enemy.x].type = 'empty';
            this.map[enemy.y][enemy.x].enemyId = undefined;
            
            this.score += 10 * Math.ceil(enemy.attack / 10);
            this.addHistory(`击败${enemy.name}，获得${goldReward}金币！`, 'combat');
        }
        
        // 敌人反击
        if (enemy.hp > 0) {
            // 简单AI：敌人不移动，只在玩家攻击时反击
        }
        
        // 检查游戏结束
        if (this.player.health <= 0) {
            this.gameOver = true;
            this.win = false;
            this.addHistory('战斗失败，游戏结束！', 'system');
        }
        
        this.turn++;
        
        return { success: true, message: `战斗: 造成${damage}伤害, 受到${playerDamage}伤害` };
    }
    
    // 拾取物品
    pickupItem(itemId) {
        const itemIndex = this.items.findIndex(i => i.id === itemId);
        if (itemIndex === -1) return;
        
        const item = this.items[itemIndex];
        
        if (item.type === 'gold' || item.type === 'diamond') {
            this.player.gold += item.value;
            this.score += item.type === 'diamond' ? item.value * 10 : item.value;
            this.addHistory(`拾取${item.name} x${item.value}`, 'item');
        } else if (item.type === 'gold_key') {
            this.player.keys.gold++;
            this.addHistory('拾取铜钥匙', 'item');
        } else if (item.type === 'health_potion' || item.type === 'big_health_potion') {
            if (this.player.inventory.length < 10) {
                this.player.inventory.push(item);
                this.addHistory(`获得${item.name}`, 'item');
            } else {
                this.player.gold += item.price;
                this.addHistory('背包已满，出售获得' + item.price + '金币', 'item');
            }
        } else {
            if (this.player.inventory.length < 10) {
                this.player.inventory.push(item);
                this.addHistory(`获得${item.name}`, 'item');
            }
        }
        
        this.map[item.y][item.x].type = 'empty';
        this.map[item.y][item.x].itemId = undefined;
        this.items.splice(itemIndex, 1);
    }
    
    // 使用背包物品
    useItem(itemId) {
        const itemIndex = this.player.inventory.findIndex(i => i.id === itemId);
        if (itemIndex === -1) return { success: false, message: '物品不存在' };
        
        const item = this.player.inventory[itemIndex];
        
        if (item.type === 'consumable') {
            const healAmount = Math.min(item.effect, this.player.maxHealth - this.player.health);
            this.player.health += healAmount;
            this.player.inventory.splice(itemIndex, 1);
            this.addHistory(`使用${item.name}，恢复${healAmount}体力`, 'item');
        } else if (item.type === 'buff') {
            if (item.type === 'attack_potion') {
                this.player.attackBuff = item.effect;
            } else if (item.type === 'defense_potion') {
                this.player.defenseBuff = item.effect;
            }
            this.player.buffDuration = item.duration;
            this.player.inventory.splice(itemIndex, 1);
            this.addHistory(`使用${item.name}，${item.duration}回合内${item.name.includes('攻击') ? '攻击' : '防御'}+${item.effect}`, 'item');
        }
        
        return { success: true, message: `使用${item.name}` };
    }
    
    // 触发陷阱
    triggerTrap(trap) {
        trap.triggered = true;
        
        if (trap.damage) {
            this.player.health -= trap.damage;
            this.addHistory(`触发${trap.name}陷阱！受到${trap.damage}伤害！`, 'trap');
        }
        
        if (this.player.health <= 0) {
            this.gameOver = true;
            this.win = false;
            this.addHistory('触发陷阱死亡，游戏结束！', 'system');
        }
    }
    
    // 探索周围区域
    exploreAround(x, y) {
        const size = this.map.length;
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const nx = x + dx;
                const ny = y + dy;
                if (nx >= 0 && nx < size && ny >= 0 && ny < size) {
                    this.map[ny][nx].explored = true;
                }
            }
        }
    }
    
    // 进入下一关
    goToNextLevel() {
        const levelBonus = this.currentLevel * 100;
        this.score += levelBonus;
        
        this.addHistory(`通过第${this.currentLevel}关！奖励${levelBonus}分！`, 'level');
        
        if (this.currentLevel >= CONFIG.TOTAL_LEVELS) {
            this.gameOver = true;
            this.win = true;
            this.score += 1000; // 通关奖励
            this.addHistory('🎉 通关！找到深渊之心！总分: ' + this.score, 'win');
            return { success: true, message: '通关！', gameOver: true, win: true };
        }
        
        this.currentLevel++;
        this.player.health = CONFIG.MAX_HEALTH; // 恢复体力
        this.player.attackBuff = 0;
        this.player.defenseBuff = 0;
        this.player.buffDuration = 0;
        
        this.generateLevel();
        
        return { success: true, message: `进入第${this.currentLevel}关`, levelUp: true };
    }
    
    // 添加历史记录
    addHistory(text, type = 'system') {
        this.history.push({
            turn: this.turn,
            text: text,
            type: type,
            timestamp: Date.now()
        });
        
        // 保持最近30条记录
        if (this.history.length > 30) {
            this.history = this.history.slice(-30);
        }
    }
    
    // 获取游戏状态
    getState() {
        const size = this.map.length;
        
        // 计算探索度
        let explored = 0;
        let total = size * size;
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                if (this.map[y][x].explored) explored++;
            }
        }
        const explorePercent = Math.floor((explored / total) * 100);
        
        return {
            id: this.id,
            player: { ...this.player, inventory: this.player.inventory.map(i => ({ ...i })) },
            currentLevel: this.currentLevel,
            totalLevels: CONFIG.TOTAL_LEVELS,
            turn: this.turn,
            maxTurns: this.maxTurns,
            health: this.player.health,
            maxHealth: CONFIG.MAX_HEALTH,
            gold: this.player.gold,
            keys: this.player.keys,
            map: this.map,
            enemies: this.enemies.map(e => ({ ...e })),
            items: this.items.map(i => ({ ...i })),
            exit: this.exit,
            history: this.history.slice(-10),
            score: this.score,
            gameOver: this.gameOver,
            win: this.win,
            aiThinking: this.aiThinking,
            explorePercent,
            levelName: LEVEL_CONFIG[this.currentLevel - 1].name,
            difficulty: LEVEL_CONFIG[this.currentLevel - 1].difficulty
        };
    }
    
    // AI决策（简单版本）
    makeAIDecision() {
        const state = this.getState();
        
        // 简单的AI逻辑
        let action = null;
        let thinking = '';
        
        const size = state.map.length;
        const player = state.player;
        
        // 1. 如果生命值低，尝试使用药水
        if (player.health < 30 && player.inventory.length > 0) {
            const potion = player.inventory.find(i => i.type === 'consumable');
            if (potion) {
                action = { type: 'useItem', itemId: potion.id };
                thinking = `体力${player.health}，较低。使用${potion.name}恢复体力。`;
                this.aiThinking = thinking;
                return this.useItem(potion.id);
            }
        }
        
        // 2. 寻找最近的金币/物品
        let nearestItem = null;
        let nearestDist = Infinity;
        
        for (const item of state.items) {
            const dist = Math.abs(item.x - player.x) + Math.abs(item.y - player.y);
            if (dist < nearestDist) {
                nearestDist = dist;
                nearestItem = item;
            }
        }
        
        // 3. 寻找最近的敌人（如果可战斗）
        let nearestEnemy = null;
        let enemyDist = Infinity;
        
        for (const enemy of state.enemies) {
            const dist = Math.abs(enemy.x - player.x) + Math.abs(enemy.y - player.y);
            if (dist < enemyDist && enemy.hp < player.health) {
                enemyDist = dist;
                nearestEnemy = enemy;
            }
        }
        
        // 决策：去最近的金币/物品，还是去找敌人
        if (nearestItem && (!nearestEnemy || nearestDist <= enemyDist)) {
            // 前往物品
            const dx = Math.sign(nearestItem.x - player.x);
            const dy = Math.sign(nearestItem.y - player.y);
            
            // 优先尝试朝目标方向移动
            if (dx !== 0 && this.isValidPosition(player.x + dx, player.y)) {
                action = { type: 'move', dx, dy: 0 };
                thinking = `发现${nearestItem.name}，前往拾取...`;
            } else if (dy !== 0 && this.isValidPosition(player.x, player.y + dy)) {
                action = { type: 'move', dx: 0, dy };
                thinking = `发现${nearestItem.name}，前往拾取...`;
            }
        } else if (nearestEnemy && enemyDist <= 2) {
            // 攻击敌人
            const dx = Math.sign(nearestEnemy.x - player.x);
            const dy = Math.sign(nearestEnemy.y - player.y);
            action = { type: 'move', dx, dy };
            thinking = `发现${nearestEnemy.name}，准备战斗！`;
        }
        
        // 4. 如果没有目标，前往出口
        if (!action) {
            const dx = Math.sign(state.exit.x - player.x);
            const dy = Math.sign(state.exit.y - player.y);
            
            if (dx !== 0 && this.isValidPosition(player.x + dx, player.y)) {
                action = { type: 'move', dx, dy: 0 };
                thinking = `前往第${state.currentLevel}关出口...`;
            } else if (dy !== 0 && this.isValidPosition(player.x, player.y + dy)) {
                action = { type: 'move', dx: 0, dy };
                thinking = `前往第${state.currentLevel}关出口...`;
            } else {
                // 随机移动
                const directions = [[0,1], [0,-1], [1,0], [-1,0]];
                for (const [adx, ady] of directions) {
                    if (this.isValidPosition(player.x + adx, player.y + ady)) {
                        action = { type: 'move', dx: adx, dy: ady };
                        thinking = '探索未知区域...';
                        break;
                    }
                }
            }
        }
        
        if (!action) {
            // 回合结束但无法移动
            this.turn++;
            thinking = '无法移动，等待...';
        }
        
        this.aiThinking = thinking;
        
        if (action && action.type === 'move') {
            return this.move(action.dx, action.dy);
        }
        
        return { success: false, message: '无法执行行动' };
    }
}

// ============================================
// API路由
// ============================================

// 创建新游戏
app.post('/api/game/start', (req, res) => {
    const gameId = 'game_' + Date.now();
    const game = new Game(gameId);
    games[gameId] = game;
    
    res.json({
        gameId: game.id,
        message: '游戏开始！目标：到达第15关',
        state: game.getState()
    });
});

// 获取游戏状态
app.get('/api/game/:gameId', (req, res) => {
    const game = games[req.params.gameId];
    
    if (!game) {
        return res.status(404).json({ error: '游戏不存在' });
    }
    
    res.json(game.getState());
});

// 提交行动
app.post('/api/game/:gameId/action', (req, res) => {
    const game = games[req.params.gameId];
    
    if (!game) {
        return res.status(404).json({ error: '游戏不存在' });
    }
    
    if (game.gameOver) {
        return res.json({ 
            success: false, 
            message: '游戏已结束',
            state: game.getState() 
        });
    }
    
    const { action, dx, dy } = req.body;
    let result;
    
    if (action === 'move') {
        result = game.move(dx, dy);
    } else if (action === 'useItem') {
        result = game.useItem(req.body.itemId);
    } else if (action === 'ai') {
        result = game.makeAIDecision();
    }
    
    // 广播游戏状态更新
    io.to(req.params.gameId).emit('game_update', game.getState());
    
    res.json({
        ...result,
        state: game.getState()
    });
});

// 获取历史记录
app.get('/api/game/:gameId/history', (req, res) => {
    const game = games[req.params.gameId];
    
    if (!game) {
        return res.status(404).json({ error: '游戏不存在' });
    }
    
    res.json({ history: game.history });
});

// 游戏列表（用于观战）
app.get('/api/games', (req, res) => {
    const gameList = Object.values(games)
        .filter(g => !g.gameOver)
        .map(g => ({
            id: g.id,
            level: g.currentLevel,
            turn: g.turn,
            score: g.score,
            playerHealth: g.player.health
        }));
    
    res.json(gameList);
});

// AI自动游戏
app.post('/api/game/:gameId/ai', (req, res) => {
    const game = games[req.params.gameId];
    
    if (!game) {
        return res.status(404).json({ error: '游戏不存在' });
    }
    
    if (game.gameOver) {
        return res.json({ 
            success: false, 
            message: game.win ? '通关胜利！' : '游戏结束',
            state: game.getState() 
        });
    }
    
    // 执行AI决策
    let steps = req.body.steps || 1;
    let lastResult;
    
    for (let i = 0; i < steps && !game.gameOver; i++) {
        lastResult = game.makeAIDecision();
    }
    
    io.to(req.params.gameId).emit('game_update', game.getState());
    
    res.json({
        ...lastResult,
        state: game.getState()
    });
});

// ============================================
// WebSocket处理
// ============================================

io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    
    socket.on('join_game', (gameId) => {
        socket.join(gameId);
        console.log(`Client ${socket.id} joined game ${gameId}`);
        
        if (games[gameId]) {
            socket.emit('game_state', games[gameId].getState());
        }
    });
    
    socket.on('spectate', () => {
        // 观战所有进行中的游戏
        const activeGames = Object.values(games).filter(g => !g.gameOver);
        socket.emit('game_list', activeGames.map(g => g.getState()));
    });
    
    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
    });
});

// ============================================
// 启动服务器
// ============================================

const PORT = process.env.PORT || 3000;

server.listen(PORT, '0.0.0.0', () => {
    console.log(`🎮 深渊探险服务器运行在端口 ${PORT}`);
    console.log(`🌐 访问 http://localhost:${PORT} 观战`);
    console.log(`📡 API文档:`);
    console.log(`   POST /api/game/start - 开始新游戏`);
    console.log(`   GET  /api/game/:id - 获取游戏状态`);
    console.log(`   POST /api/game/:id/action - 提交行动`);
    console.log(`   POST /api/game/:id/ai - AI自动行动`);
});