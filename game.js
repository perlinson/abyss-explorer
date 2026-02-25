// 深渊探险 - 前端游戏逻辑
let socket = null;
let currentGameId = null;
let gameState = null;

// DOM元素
const startBtn = document.getElementById('start-btn');
const aiBtn = document.getElementById('ai-btn');
const ai10Btn = document.getElementById('ai-10-btn');
const restartBtn = document.getElementById('restart-btn');
const gameBoard = document.getElementById('game-board');
const gameOverModal = document.getElementById('game-over-modal');

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    connectToServer();
    setupEventListeners();
});

// 连接服务器
function connectToServer() {
    const serverUrl = window.location.hostname === 'localhost' 
        ? 'http://localhost:3000' 
        : window.location.origin;
    
    socket = io(serverUrl);
    
    socket.on('connect', () => {
        console.log('Connected to server');
    });
    
    socket.on('game_state', (state) => {
        updateGameDisplay(state);
    });
    
    socket.on('game_update', (state) => {
        updateGameDisplay(state);
    });
}

// 设置事件监听器
function setupEventListeners() {
    startBtn.addEventListener('click', startNewGame);
    aiBtn.addEventListener('click', () => makeAIMove(1));
    ai10Btn.addEventListener('click', () => makeAIMove(10));
    restartBtn.addEventListener('click', () => {
        gameOverModal.classList.remove('active');
        startNewGame();
    });
}

// 开始新游戏
function startNewGame() {
    const serverUrl = window.location.hostname === 'localhost' 
        ? 'http://localhost:3000' 
        : window.location.origin;
    
    fetch(`${serverUrl}/api/game/start`, {
        method: 'POST'
    })
    .then(response => response.json())
    .then(data => {
        currentGameId = data.gameId;
        gameState = data.state;
        
        // 加入WebSocket房间
        if (socket) {
            socket.emit('join_game', currentGameId);
        }
        
        updateGameDisplay(data.state);
        console.log('Game started:', data.message);
    })
    .catch(error => {
        console.error('Failed to start game:', error);
    });
}

// AI移动
function makeAIMove(steps) {
    if (!currentGameId) {
        alert('请先开始游戏');
        return;
    }
    
    const serverUrl = window.location.hostname === 'localhost' 
        ? 'http://localhost:3000' 
        : window.location.origin;
    
    fetch(`${serverUrl}/api/game/${currentGameId}/ai`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ steps: steps })
    })
    .then(response => response.json())
    .then(data => {
        if (data.state) {
            updateGameDisplay(data.state);
            
            if (data.state.gameOver) {
                showGameOver(data.state);
            }
        }
    })
    .catch(error => {
        console.error('AI move failed:', error);
    });
}

// 更新游戏显示
function updateGameDisplay(state) {
    gameState = state;
    
    // 更新基本信息
    document.getElementById('level-display').textContent = `${state.currentLevel}/${state.totalLevels}`;
    document.getElementById('turn-display').textContent = `${state.turn}/${state.maxTurns}`;
    document.getElementById('score-display').textContent = state.score;
    
    // 更新关卡信息
    document.getElementById('level-name').textContent = `第${state.currentLevel}关: ${state.levelName}`;
    document.getElementById('difficulty-badge').textContent = `难度: ${state.difficulty}x`;
    
    // 更新生命值
    const healthPercent = (state.health / state.maxHealth) * 100;
    document.getElementById('health-bar').style.width = `${healthPercent}%`;
    document.getElementById('health-text').textContent = `${state.health}/${state.maxHealth}`;
    
    // 更新金币和钥匙
    document.getElementById('gold-text').textContent = state.gold;
    document.getElementById('keys-text').textContent = `${state.keys.gold}金/${state.keys.silver}银/${state.keys.bronze}铜`;
    
    // 更新攻击防御
    const attack = state.player.attack + state.player.attackBuff;
    const defense = state.player.defense + state.player.defenseBuff;
    document.getElementById('attack-text').textContent = attack + (state.player.attackBuff > 0 ? `(+${state.player.attackBuff})` : '');
    document.getElementById('defense-text').textContent = defense + (state.player.defenseBuff > 0 ? `(+${state.player.defenseBuff})` : '');
    
    // 更新探索进度
    document.getElementById('explore-bar').style.width = `${state.explorePercent}%`;
    document.getElementById('explore-text').textContent = `${state.explorePercent}%`;
    
    // 更新背包
    updateInventory(state.player.inventory);
    
    // 更新AI思考
    document.getElementById('ai-thinking').textContent = state.aiThinking || '等待AI决策...';
    
    // 更新历史记录
    updateHistory(state.history);
    
    // 更新棋盘
    updateBoard(state);
    
    // 检查游戏结束
    if (state.gameOver) {
        showGameOver(state);
    }
}

// 更新背包
function updateInventory(inventory) {
    const inventoryEl = document.getElementById('inventory');
    inventoryEl.innerHTML = '';
    
    if (!inventory || inventory.length === 0) {
        inventoryEl.innerHTML = '<span style="color:#666;font-size:0.8rem;">空</span>';
        return;
    }
    
    inventory.forEach(item => {
        const itemEl = document.createElement('div');
        itemEl.className = 'inventory-item';
        itemEl.textContent = item.symbol;
        itemEl.title = item.name;
        inventoryEl.appendChild(itemEl);
    });
}

// 更新历史记录
function updateHistory(history) {
    const logContent = document.getElementById('log-content');
    logContent.innerHTML = '';
    
    if (!history || history.length === 0) {
        logContent.innerHTML = '<div class="log-entry system">等待游戏开始...</div>';
        return;
    }
    
    history.forEach(entry => {
        const entryEl = document.createElement('div');
        entryEl.className = `log-entry ${entry.type}`;
        entryEl.innerHTML = `<span class="log-turn">[${entry.turn}]</span> ${entry.text}`;
        logContent.appendChild(entryEl);
    });
    
    // 滚动到底部
    logContent.scrollTop = logContent.scrollHeight;
}

// 更新棋盘
function updateBoard(state) {
    const size = state.map.length;
    
    // 设置棋盘大小
    gameBoard.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    gameBoard.innerHTML = '';
    
    // 创建棋盘单元格
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const cell = document.createElement('div');
            cell.className = 'board-cell';
            
            const cellData = state.map[y][x];
            
            // 显示已探索的区域
            if (cellData.explored) {
                cell.classList.add('explored');
                
                // 检查是否有玩家
                if (x === state.player.x && y === state.player.y) {
                    cell.classList.add('player');
                    cell.textContent = '👤';
                }
                // 检查是否有出口
                else if (cellData.type === 'exit') {
                    cell.classList.add('exit');
                    cell.textContent = '🚪';
                }
                // 检查是否有敌人
                else if (cellData.type === 'enemy' && cellData.enemyId) {
                    const enemy = state.enemies.find(e => e.id === cellData.enemyId);
                    if (enemy) {
                        cell.classList.add('enemy');
                        cell.textContent = enemy.symbol;
                        cell.title = `${enemy.name} HP:${enemy.hp}`;
                    }
                }
                // 检查是否有物品
                else if (cellData.type === 'item' && cellData.itemId) {
                    const item = state.items.find(i => i.id === cellData.itemId);
                    if (item) {
                        cell.classList.add('item');
                        cell.textContent = item.symbol;
                        cell.title = item.name;
                    }
                }
                // 检查是否有陷阱
                else if (cellData.type === 'trap' && cellData.trapId) {
                    const trap = state.traps.find(t => t.id === cellData.trapId);
                    if (trap) {
                        cell.classList.add('trap');
                        cell.textContent = trap.symbol;
                        cell.title = trap.name;
                    }
                }
                // 空白格子
                else {
                    cell.textContent = '';
                }
            } else {
                // 未探索区域显示问号
                cell.textContent = '?';
                cell.style.color = '#444';
            }
            
            gameBoard.appendChild(cell);
        }
    }
}

// 显示游戏结束
function showGameOver(state) {
    const modal = document.getElementById('game-over-modal');
    const title = document.getElementById('game-over-title');
    const message = document.getElementById('game-over-message');
    const finalLevel = document.getElementById('final-level');
    const finalScore = document.getElementById('final-score');
    
    if (state.win) {
        title.textContent = '🎉 通关成功！';
        title.style.background = 'linear-gradient(90deg, #00b894, #55efc4)';
        title.style.webkitBackgroundClip = 'text';
        message.textContent = '恭喜你找到了深渊之心！';
    } else {
        title.textContent = '💀 游戏结束';
        title.style.background = 'linear-gradient(90deg, #ff6b6b, #ee5a5a)';
        title.style.webkitBackgroundClip = 'text';
        message.textContent = `在第${state.currentLevel}关失败`;
    }
    
    finalLevel.textContent = `第${state.currentLevel}关`;
    finalScore.textContent = state.score;
    
    modal.classList.add('active');
}

// 导出函数供HTML调用
window.startNewGame = startNewGame;
window.makeAIMove = makeAIMove;