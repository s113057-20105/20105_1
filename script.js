const gameBoard = document.getElementById('game-board');
const player = document.getElementById('player');
const aiPlayer = document.getElementById('ai-player');
const scoreValue = document.getElementById('score-value');
const distanceValue = document.getElementById('distance-value');
const aiScoreValueStats = document.getElementById('ai-score-value-stats');
const aiLivesValue = document.getElementById('ai-lives-value');
const gameOverScreen = document.getElementById('game-over');
const finalScoreDisplay = document.getElementById('final-score');
const restartButton = document.getElementById('restart-button');
const aiFinalScoreDisplay = document.getElementById('ai-final-score');
const winnerMessage = document.getElementById('winner-message');
const coinSound = document.getElementById('coin-sound');

let audioCtx = null;
let accelerationOscillator = null;

const gameBoardWidth = 400;
const carWidth = 50;
const carHeight = 80;

const obstacleImages = ['bird.png', 'trex.png'];

const normalSpeed = 5;
const acceleratedSpeed = 10;

let score = 0;
let aiScore = 0;
let aiLives = 3;
let distance = 0;
let playerPosition = { left: 175 };
let aiPosition = { left: 50 };
let aiCrashed = false;
let obstacles = [];
let coins = [];
let gameInterval;
let gameSpeed = normalSpeed;

function movePlayer(dx) {
    let newLeft = playerPosition.left + dx;
    if (newLeft >= 0 && newLeft <= gameBoardWidth - carWidth) {
        playerPosition.left = newLeft;
        player.style.left = playerPosition.left + 'px';
    }
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
        movePlayer(-20);
    }
    if (e.key === 'ArrowRight') {
        movePlayer(20);
    }
    if (e.key === 'ArrowUp') {
        gameSpeed = acceleratedSpeed;
        if (!accelerationOscillator) {
            if (!audioCtx) {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
            accelerationOscillator = audioCtx.createOscillator();
            accelerationOscillator.type = 'sawtooth';
            accelerationOscillator.frequency.setValueAtTime(80, audioCtx.currentTime); // Low hum
            accelerationOscillator.connect(audioCtx.destination);
            accelerationOscillator.start();
        }
    }
});

document.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowUp') {
        gameSpeed = normalSpeed;
        if (accelerationOscillator) {
            accelerationOscillator.stop();
            accelerationOscillator = null;
        }
    }
});

function createObstacle() {
    const element = document.createElement('div');
    element.classList.add('obstacle');

    // Randomly select an obstacle image
    const randomImage = obstacleImages[Math.floor(Math.random() * obstacleImages.length)];
    element.style.backgroundImage = `url('${randomImage}')`;
    element.style.backgroundSize = 'contain';
    element.style.backgroundRepeat = 'no-repeat';
    element.style.backgroundPosition = 'center';

    const obstacleLeft = Math.floor(Math.random() * (gameBoardWidth - carWidth));
    element.style.left = obstacleLeft + 'px';
    element.style.top = '-80px';
    gameBoard.appendChild(element);
    obstacles.push({ element: element, scored: false });
}

function createCoin() {
    const element = document.createElement('div');
    element.classList.add('coin');
    const coinLeft = Math.floor(Math.random() * (gameBoardWidth - 30));
    element.style.left = coinLeft + 'px';
    element.style.top = '-30px';
    gameBoard.appendChild(element);
    coins.push({ element: element });
}

function isColliding(carRect, obstacleRect) {
    return !(
        carRect.top > obstacleRect.bottom ||
        carRect.bottom < obstacleRect.top ||
        carRect.left > obstacleRect.right ||
        carRect.right < obstacleRect.left
    );
}

function updateAI() {
    if (aiCrashed) return;
    const aiRect = aiPlayer.getBoundingClientRect();
    let closestObstacle = null;
    let minDistance = Infinity;

    obstacles.forEach(obs => {
        const obstacleRect = obs.element.getBoundingClientRect();
        if (obstacleRect.bottom > aiRect.top - 200 && obstacleRect.bottom < aiRect.bottom) {
            const distance = aiRect.top - obstacleRect.bottom;
            if (distance < minDistance) {
                minDistance = distance;
                closestObstacle = obs.element;
            }
        }
    });

    if (closestObstacle) {
        const obstacleRect = closestObstacle.getBoundingClientRect();
        if (Math.abs(obstacleRect.left - aiRect.left) < carWidth) {
            // AI has an 85% chance to dodge successfully
            if (Math.random() > 0.15) { 
                if (aiPosition.left + carWidth + 20 < gameBoardWidth) {
                    aiPosition.left += 5;
                } else {
                    aiPosition.left -= 5;
                }
            }
            // Otherwise, it "fails" and does nothing, likely causing a crash.
        }
    }

    if (aiPosition.left < 0) aiPosition.left = 0;
    if (aiPosition.left > gameBoardWidth - carWidth) aiPosition.left = gameBoardWidth - carWidth;
    aiPlayer.style.left = aiPosition.left + 'px';
}

function respawnAI() {
    aiCrashed = false;
    aiPosition = { left: 50 };
    aiVerticalPosition = 10;
    aiPlayer.style.left = aiPosition.left + 'px';
    aiPlayer.style.bottom = aiVerticalPosition + 'px';
    aiPlayer.style.backgroundColor = 'green';
    aiPlayer.style.display = 'block'; // Make AI reappear
}

function playStartSound() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    const oscillator = audioCtx.createOscillator();
    oscillator.type = 'triangle';
    oscillator.connect(audioCtx.destination);

    const now = audioCtx.currentTime;
    oscillator.frequency.setValueAtTime(261.63, now); // C4
    oscillator.frequency.linearRampToValueAtTime(329.63, now + 0.1); // E4
    oscillator.frequency.linearRampToValueAtTime(392.00, now + 0.2); // G4
    oscillator.frequency.linearRampToValueAtTime(523.25, now + 0.3); // C5

    oscillator.start(now);
    oscillator.stop(now + 0.4);
}

function playGameOverSound() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    const oscillator = audioCtx.createOscillator();
    oscillator.type = 'sawtooth';
    oscillator.connect(audioCtx.destination);

    const now = audioCtx.currentTime;
    oscillator.frequency.setValueAtTime(196.00, now); // G3
    oscillator.frequency.linearRampToValueAtTime(130.81, now + 0.5); // C3

    oscillator.start(now);
    oscillator.stop(now + 0.5);
}

function gameLoop() {
    distance += Math.round(gameSpeed / normalSpeed); // Adjust distance based on speed
    distanceValue.textContent = `${distance} 公尺`;

    updateAI();

    // AI Speed and Position Update
    if (Math.random() < 0.02) { // Roughly once per second
        aiSpeed = (normalSpeed - 3) + Math.random() * 5; // Speed between 2 and 7
    }
    const speedDifference = aiSpeed - gameSpeed;
    aiVerticalPosition += speedDifference * 1.0; // Adjust this multiplier for smoothness

    // Add constraints
    if (aiVerticalPosition < 10) aiVerticalPosition = 10;
    if (aiVerticalPosition > 200) aiVerticalPosition = 200;
    aiPlayer.style.bottom = aiVerticalPosition + 'px';


    obstacles.forEach((obs, index) => {
        let top = parseInt(obs.element.style.top);
        top += gameSpeed;
        obs.element.style.top = top + 'px';

        if (!obs.scored && top > 590) {
            score += 100;
            if (!aiCrashed) {
                aiScore += 100;
            }
            scoreValue.textContent = score;
            aiScoreValueStats.textContent = aiScore;
            obs.scored = true;
        }

        if (top > 600) {
            obs.element.remove();
            obstacles.splice(index, 1);
        }

        if (isColliding(player.getBoundingClientRect(), obs.element.getBoundingClientRect())) {
            endGame();
        }

        if (!aiCrashed && isColliding(aiPlayer.getBoundingClientRect(), obs.element.getBoundingClientRect())) {
            aiCrashed = true;
            aiPlayer.style.display = 'none'; // Make AI disappear
            aiLives--;
            aiLivesValue.textContent = aiLives;
            if (aiLives > 0) {
                setTimeout(respawnAI, 3000);
            }
        }
    });

    coins.forEach((coin, index) => {
        let top = parseInt(coin.element.style.top);
        top += gameSpeed;
        coin.element.style.top = top + 'px';

        if (isColliding(player.getBoundingClientRect(), coin.element.getBoundingClientRect())) {
            score += 50;
            scoreValue.textContent = score;
            coinSound.currentTime = 0;
            coinSound.play();
            coin.element.remove();
            coins.splice(index, 1);
        } else if (!aiCrashed && isColliding(aiPlayer.getBoundingClientRect(), coin.element.getBoundingClientRect())) {
            aiScore += 50;
            aiScoreValueStats.textContent = aiScore;
            coinSound.currentTime = 0;
            coinSound.play();
            coin.element.remove();
            coins.splice(index, 1);
        }
    });

    // Check for player collision with AI
    if (!aiCrashed && isColliding(player.getBoundingClientRect(), aiPlayer.getBoundingClientRect())) {
        endGame();
    }

    if (distance % 75 === 0) {
        createObstacle();
    }

    if (distance > 0 && distance % 150 === 0) {
        createCoin();
    }
}

function startGame() {
    score = 0;
    aiScore = 0;
    aiLives = 3;
    distance = 0;
    gameSpeed = normalSpeed;
    aiSpeed = normalSpeed;
    aiVerticalPosition = 10;
    scoreValue.textContent = score;
    aiScoreValueStats.textContent = aiScore;
    aiLivesValue.textContent = aiLives;
    distanceValue.textContent = `${distance} 公尺`;

    playerPosition = { left: 175 };
    respawnAI(); // Use respawn function to initialize AI

    player.style.left = playerPosition.left + 'px';
    gameOverScreen.classList.add('hidden');

    obstacles.forEach(obs => obs.element.remove());
    obstacles = [];

    coins.forEach(coin => coin.element.remove());
    coins = [];

    playStartSound();
    createObstacle();
    createCoin();
    gameInterval = setInterval(gameLoop, 20);
}

function endGame() {
    clearInterval(gameInterval);
    playGameOverSound();
    finalScoreDisplay.textContent = score;
    aiFinalScoreDisplay.textContent = aiScore;

    let winnerText = '';
    if (score > aiScore) {
        winnerText = '你贏了，好棒！';
    } else if (aiScore > score) {
        winnerText = 'AI 贏了！';
    } else {
        winnerText = '平手！';
    }
    winnerMessage.textContent = winnerText;

    gameOverScreen.classList.remove('hidden');
}

restartButton.addEventListener('click', startGame);

startGame();
