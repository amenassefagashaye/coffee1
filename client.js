// WebSocket Manager
class WebSocketManager {
    constructor() {
        this.ws = null;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 2000;
        this.isAdmin = false;
        this.isConnected = false;
        
        // Check if admin mode
        const urlParams = new URLSearchParams(window.location.search);
        this.isAdminMode = urlParams.get('admin') === 'true';
    }
    
    connect() {
        try {
            // For Deno Deploy: Use the deployed URL
            // In production, replace with your Deno Deploy URL
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            const host = window.location.hostname;
            const port = window.location.port ? `:${window.location.port}` : '';
            const wsUrl = `${protocol}//${host}${port}/ws`;
            
            // Fallback for GitHub Pages - use relative path
            const finalUrl = window.location.hostname.includes('github.io') 
                ? 'wss://your-deno-deploy-url.deno.dev/ws' 
                : wsUrl;
            
            this.ws = new WebSocket(finalUrl);
            
            this.ws.onopen = () => {
                console.log('WebSocket connected');
                this.isConnected = true;
                this.reconnectAttempts = 0;
                
                // Show admin login if in admin mode
                if (this.isAdminMode) {
                    this.showAdminLogin();
                }
            };
            
            this.ws.onmessage = (event) => {
                this.handleMessage(event.data);
            };
            
            this.ws.onclose = () => {
                console.log('WebSocket disconnected');
                this.isConnected = false;
                this.handleDisconnect();
            };
            
            this.ws.onerror = (error) => {
                console.error('WebSocket error:', error);
                this.isConnected = false;
            };
        } catch (error) {
            console.error('Failed to connect:', error);
            this.handleDisconnect();
        }
    }
    
    send(data) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(data));
        } else {
            console.warn('WebSocket not connected');
        }
    }
    
    handleMessage(data) {
        try {
            const message = JSON.parse(data);
            
            switch (message.type) {
                case 'login_response':
                    this.handleLoginResponse(message);
                    break;
                case 'number_drawn':
                    this.handleNumberDrawn(message);
                    break;
                case 'game_reset':
                    this.handleGameReset();
                    break;
                case 'player_count':
                    this.updatePlayerCount(message.count);
                    break;
                case 'called_numbers':
                    this.updateCalledNumbers(message.numbers);
                    break;
                case 'admin_message':
                    this.showAdminNotification(message.message);
                    break;
                case 'error':
                    this.showError(message.message);
                    break;
            }
        } catch (error) {
            console.error('Error parsing message:', error);
        }
    }
    
    handleLoginResponse(message) {
        if (message.success) {
            this.isAdmin = true;
            document.getElementById('adminControls').style.display = 'block';
            document.getElementById('adminLoginModal').style.display = 'none';
            this.showNotification('አስተዳደር ሁነት ተገለጸ', false);
            
            // Request initial data
            this.send({ type: 'get_game_state' });
        } else {
            document.getElementById('adminLoginError').style.display = 'block';
        }
    }
    
    handleNumberDrawn(message) {
        // Update the circular call button
        document.getElementById('currentNumberDisplay').textContent = message.display;
        document.getElementById('circularCallBtn').classList.add('calling');
        
        // Play sound
        const audio = document.getElementById('callAudio');
        audio.currentTime = 0;
        audio.play().catch(() => {});
        
        // Add to called numbers bar
        this.addToCalledNumbersBar(message.display);
        
        // Mark on board if player has this number
        this.markNumberOnBoard(message.number, message.display);
        
        // Update admin display
        if (this.isAdmin) {
            document.getElementById('lastNumber').textContent = message.display;
            document.getElementById('calledCount').textContent = message.totalDrawn;
        }
    }
    
    handleGameReset() {
        // Reset the game board
        gameState.calledNumbers = [];
        gameState.markedNumbers.clear();
        gameState.calledNumbersDisplay = [];
        
        // Reset UI
        document.getElementById('currentNumberDisplay').textContent = '';
        document.getElementById('circularCallBtn').classList.remove('calling');
        document.getElementById('calledNumbersBar').innerHTML = 
            '<span style="color: #888; font-style: italic;" class="amharic-text">ቁጥሮች ይጠራሉ...</span>';
        
        // Clear board markings
        document.querySelectorAll('.board-cell.marked').forEach(cell => {
            cell.classList.remove('marked');
        });
        
        this.showNotification('ጨዋታው እንደገና ተጀምሯል', false);
    }
    
    handleDisconnect() {
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            setTimeout(() => {
                console.log(`Reconnecting... Attempt ${this.reconnectAttempts}`);
                this.connect();
            }, this.reconnectDelay * this.reconnectAttempts);
        }
    }
    
    showAdminLogin() {
        document.getElementById('adminLoginModal').style.display = 'flex';
    }
    
    addToCalledNumbersBar(number) {
        const bar = document.getElementById('calledNumbersBar');
        const span = document.createElement('span');
        span.className = 'called-number amharic-text';
        span.textContent = number;
        
        // Add at the beginning
        if (bar.firstChild) {
            bar.insertBefore(span, bar.firstChild);
        } else {
            bar.appendChild(span);
        }
        
        // Limit to 8 numbers
        const numbers = bar.querySelectorAll('.called-number');
        if (numbers.length > 8) {
            numbers[numbers.length - 1].remove();
        }
    }
    
    markNumberOnBoard(number, display) {
        const cells = document.querySelectorAll('.board-cell');
        cells.forEach(cell => {
            if (cell.dataset.number == number) {
                cell.classList.add('marked');
                gameState.markedNumbers.add(number);
            }
        });
    }
    
    updatePlayerCount(count) {
        document.getElementById('playerCount').textContent = count;
    }
    
    updateCalledNumbers(numbers) {
        if (this.isAdmin) {
            document.getElementById('calledCount').textContent = numbers.length;
        }
    }
    
    showAdminNotification(message) {
        this.showNotification(message, false);
    }
    
    showError(message) {
        console.error('Server error:', message);
        this.showNotification(`ስህተት: ${message}`, false);
    }
    
    showNotification(message, showContinue) {
        // Implementation from original code
        document.getElementById('notificationText').textContent = message;
        document.getElementById('continueBtn').style.display = showContinue ? 'flex' : 'none';
        document.getElementById('notification').style.display = 'block';
    }
}

// Game State - Optimized
const gameState = {
    gameType: null,
    payment: 0,
    paymentAmount: 25,
    stake: 25,
    totalWon: 0,
    boardId: 1,
    calledNumbers: [],
    markedNumbers: new Set(),
    gameActive: false,
    isCalling: false,
    callInterval: null,
    playerName: '',
    playerPhone: '',
    totalWithdrawn: 0,
    members: [],
    totalMembers: 90,
    calledNumbersDisplay: [],
    maxDisplayNumbers: 8,
    currentNumber: null,
    winningPatterns: {
        '75ball': ['row', 'column', 'diagonal', 'four-corners', 'full-house'],
        '90ball': ['one-line', 'two-lines', 'full-house'],
        '30ball': ['full-house'],
        '50ball': ['row', 'column', 'diagonal', 'four-corners', 'full-house'],
        'pattern': ['x-pattern', 'frame', 'postage-stamp', 'small-diamond'],
        'coverall': ['full-board']
    },
    winConditions: {
        'row': 'ረድፍ',
        'column': 'አምድ',
        'diagonal': 'ዲያግናል',
        'four-corners': 'አራት ማእዘኖች',
        'full-house': 'ሙሉ ቤት',
        'one-line': 'አንድ ረድፍ',
        'two-lines': 'ሁለት ረድፍ',
        'x-pattern': 'X ንድፍ',
        'frame': 'አውራ ቀለበት',
        'postage-stamp': 'ማህተም',
        'small-diamond': 'ዲያምንድ',
        'full-board': 'ሙሉ ቦርድ'
    }
};

// Board Types
const boardTypes = [
    { id: '75ball', name: '75-ቢንጎ', icon: '🎯', desc: '5×5 ከBINGO', range: 75, columns: 5 },
    { id: '90ball', name: '90-ቢንጎ', icon: '🇬🇧', desc: '9×3 ፈጣን', range: 90, columns: 9 },
    { id: '30ball', name: '30-ቢንጎ', icon: '⚡', desc: '3×3 ፍጥነት', range: 30, columns: 3 },
    { id: '50ball', name: '50-ቢንጎ', icon: '🎲', desc: '5×5 ከBINGO', range: 50, columns: 5 },
    { id: 'pattern', name: 'ንድፍ ቢንጎ', icon: '✨', desc: 'ተጠቀም ንድፍ', range: 75, columns: 5 },
    { id: 'coverall', name: 'ሙሉ ቤት', icon: '🏆', desc: 'ሁሉንም ምልክት ያድርጉ', range: 90, columns: 9 }
];

// WebSocket Manager instance
const wsManager = new WebSocketManager();

// Admin Functions
function adminLogin() {
    const password = document.getElementById('adminPassword').value;
    if (password === 'asse2123') {
        wsManager.send({
            type: 'admin_login',
            password: password
        });
    } else {
        document.getElementById('adminLoginError').style.display = 'block';
    }
}

function logoutAdmin() {
    wsManager.isAdmin = false;
    document.getElementById('adminControls').style.display = 'none';
    wsManager.send({ type: 'admin_logout' });
    window.location.href = window.location.pathname;
}

function drawNumber() {
    if (!wsManager.isAdmin) return;
    wsManager.send({ type: 'draw_number' });
}

function resetGame() {
    if (!wsManager.isAdmin) return;
    if (confirm('ጨዋታውን እንደገና መጀመር ይፈልጋሉ?')) {
        wsManager.send({ type: 'reset_game' });
    }
}

function broadcastMessage() {
    if (!wsManager.isAdmin) return;
    const message = prompt('ማስታወቂያ ያስገቡ:');
    if (message) {
        wsManager.send({
            type: 'broadcast_message',
            message: message
        });
    }
}

// Original game functions (from previous code)
function init() {
    setupBoardSelection();
    setupStakeOptions();
    setupBoardNumbers();
    generateMembers();
    updatePotentialWin();
    
    // Connect WebSocket
    wsManager.connect();
    
    document.getElementById('nextBtn').onclick = () => {
        if (gameState.gameType) showPage(2);
        else showNotification('እባክዎ የቦርድ ዓይነት ይምረጡ', false);
    };
    document.getElementById('confirmBtn').onclick = confirmRegistration;
    document.getElementById('circularCallBtn').onclick = toggleCalling;
    document.getElementById('playerStake').onchange = updatePotentialWin;
    document.getElementById('paymentAmount').onchange = processPayment;
    document.getElementById('announceBtn').onclick = announceWin;
}

// Calculate potential win
function calculatePotentialWin(stake) {
    const validMembers = 90;
    const potential = (0.8 * validMembers * stake * 0.97);
    return Math.floor(potential);
}

// Board generation and game logic functions (from original code)
// These remain largely the same but integrated with WebSocket

function toggleMark(cell, number) {
    if (!gameState.gameActive) return;
    
    if (cell.classList.contains('marked')) {
        cell.classList.remove('marked');
        gameState.markedNumbers.delete(number);
    } else {
        cell.classList.add('marked');
        gameState.markedNumbers.add(number);
    }
}

function announceWin() {
    if (!gameState.gameActive) return;
    
    const win = calculateWin();
    if (win) {
        const winAmount = calculatePotentialWin(gameState.stake);
        gameState.totalWon += winAmount;
        
        document.getElementById('winnerName').textContent = gameState.playerName;
        document.getElementById('winPattern').textContent = gameState.winConditions[win.pattern] || win.pattern;
        document.getElementById('displayWinAmount').textContent = `${winAmount.toLocaleString()} ብር`;
        document.getElementById('winnerNotification').style.display = 'block';
        
        const audio = document.getElementById('winAudio');
        audio.currentTime = 0;
        audio.play().catch(() => {});
        
        // Notify server about win
        wsManager.send({
            type: 'player_win',
            playerName: gameState.playerName,
            pattern: win.pattern,
            amount: winAmount
        });
    } else {
        showNotification('አሸናፊ ንድፍ አልተጠናቀቀም። እባክዎ ይቆጥሩ!', false);
    }
}

// Page navigation and UI functions (from original code)
function showPage(pageNum) {
    document.querySelectorAll('.page-container').forEach(page => {
        page.classList.remove('active');
    });
    document.getElementById(`page${pageNum}`).classList.add('active');
    
    if (pageNum === 3) {
        generateGameBoard();
        startNewGame();
    }
    if (pageNum === 4) {
        updateFinance();
    }
    if (pageNum === 5) {
        showHelpTab('general');
    }
}

// Initialize on load
window.addEventListener('DOMContentLoaded', init);

// Mobile compatibility
document.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) e.preventDefault();
}, { passive: false });

document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());

// Handle orientation change
window.addEventListener('orientationchange', () => {
    setTimeout(() => {
        window.scrollTo(0, 0);
        if (gameState.gameType) {
            generateGameBoard();
        }
    }, 100);
});

// Close modals when clicking outside
window.addEventListener('click', (e) => {
    const membersModal = document.getElementById('membersModal');
    const potentialWinModal = document.getElementById('potentialWinModal');
    const adminLoginModal = document.getElementById('adminLoginModal');
    
    if (e.target === membersModal) {
        membersModal.style.display = 'none';
    }
    if (e.target === potentialWinModal) {
        potentialWinModal.style.display = 'none';
    }
    if (e.target === adminLoginModal) {
        adminLoginModal.style.display = 'none';
    }
});

// Ensure boards fit on resize
let resizeTimer;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        if (gameState.gameType) {
            generateGameBoard();
        }
    }, 250);
});

// Note: All other game functions from the original code (generateGameBoard, 
// generateBingoBoard, checkPatterns, etc.) remain the same and should be included.
// They are omitted here for brevity but need to be copied from the original script.