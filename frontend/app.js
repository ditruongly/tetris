'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next');
const nextCtx = nextCanvas.getContext('2d');

const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');

const COLS = 10;
const ROWS = 20;
const BLOCK = canvas.width / COLS;
const NEXT_BLOCK = nextCanvas.width / 4;

const COLORS = [
  null,
  '#6ee7f2',
  '#f97b7b',
  '#f5c765',
  '#9fd18b',
  '#8d8dff',
  '#f28fe3',
  '#f2a365'
];

const SHAPES = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ],
  J: [
    [2, 0, 0],
    [2, 2, 2],
    [0, 0, 0]
  ],
  L: [
    [0, 0, 3],
    [3, 3, 3],
    [0, 0, 0]
  ],
  O: [
    [4, 4],
    [4, 4]
  ],
  S: [
    [0, 5, 5],
    [5, 5, 0],
    [0, 0, 0]
  ],
  T: [
    [0, 6, 0],
    [6, 6, 6],
    [0, 0, 0]
  ],
  Z: [
    [7, 7, 0],
    [0, 7, 7],
    [0, 0, 0]
  ]
};

const arena = createMatrix(COLS, ROWS);

const player = {
  pos: { x: 0, y: 0 },
  matrix: null,
  next: null,
  score: 0,
  lines: 0,
  level: 1
};

let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;
let isPaused = false;
let isGameOver = false;

function createMatrix(width, height) {
  const matrix = [];
  while (height--) {
    matrix.push(new Array(width).fill(0));
  }
  return matrix;
}

function drawBlock(context, x, y, color, size) {
  context.fillStyle = color;
  context.fillRect(x * size, y * size, size, size);
  context.strokeStyle = 'rgba(0, 0, 0, 0.3)';
  context.strokeRect(x * size, y * size, size, size);
}

function drawMatrix(matrix, offset, context, size) {
  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== 0) {
        drawBlock(context, x + offset.x, y + offset.y, COLORS[value], size);
      }
    });
  });
}

function merge(arenaMatrix, playerData) {
  playerData.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== 0) {
        arenaMatrix[y + playerData.pos.y][x + playerData.pos.x] = value;
      }
    });
  });
}

function collide(arenaMatrix, playerData) {
  const { matrix, pos } = playerData;
  for (let y = 0; y < matrix.length; y++) {
    for (let x = 0; x < matrix[y].length; x++) {
      if (matrix[y][x] !== 0) {
        const arenaRow = arenaMatrix[y + pos.y];
        if (!arenaRow || arenaRow[x + pos.x] !== 0) {
          return true;
        }
      }
    }
  }
  return false;
}

function rotate(matrix, dir) {
  for (let y = 0; y < matrix.length; y++) {
    for (let x = 0; x < y; x++) {
      [matrix[x][y], matrix[y][x]] = [matrix[y][x], matrix[x][y]];
    }
  }
  if (dir > 0) {
    matrix.forEach(row => row.reverse());
  } else {
    matrix.reverse();
  }
}

function playerRotate(dir) {
  const originalX = player.pos.x;
  let offset = 1;
  rotate(player.matrix, dir);
  while (collide(arena, player)) {
    player.pos.x += offset;
    offset = -(offset + (offset > 0 ? 1 : -1));
    if (Math.abs(offset) > player.matrix[0].length) {
      rotate(player.matrix, -dir);
      player.pos.x = originalX;
      return;
    }
  }
}

function arenaSweep() {
  let rowCount = 0;
  for (let y = arena.length - 1; y >= 0; y--) {
    if (arena[y].every(value => value !== 0)) {
      arena.splice(y, 1);
      arena.unshift(new Array(COLS).fill(0));
      rowCount++;
      y++;
    }
  }

  if (rowCount > 0) {
    const lineScores = [0, 40, 100, 300, 1200];
    player.score += lineScores[rowCount] * player.level;
    player.lines += rowCount;
    player.level = Math.floor(player.lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (player.level - 1) * 100);
  }
}

function createPiece(type) {
  return SHAPES[type].map(row => row.slice());
}

function nextPiece() {
  const types = Object.keys(SHAPES);
  return createPiece(types[(Math.random() * types.length) | 0]);
}

function playerReset() {
  player.matrix = player.next || nextPiece();
  player.next = nextPiece();
  player.pos.y = 0;
  player.pos.x = ((COLS / 2) | 0) - ((player.matrix[0].length / 2) | 0);
  if (collide(arena, player)) {
    isGameOver = true;
    overlay.classList.remove('hidden');
  }
}

function hardDrop() {
  if (isPaused || isGameOver) {
    return;
  }
  let dropDistance = 0;
  while (!collide(arena, player)) {
    player.pos.y++;
    dropDistance++;
  }
  player.pos.y--;
  dropDistance--;
  player.score += Math.max(0, dropDistance);
  merge(arena, player);
  arenaSweep();
  playerReset();
  dropCounter = 0;
}

function playerDrop() {
  if (isPaused || isGameOver) {
    return;
  }
  player.pos.y++;
  if (collide(arena, player)) {
    player.pos.y--;
    merge(arena, player);
    arenaSweep();
    playerReset();
  }
  dropCounter = 0;
}

function update(time = 0) {
  const deltaTime = time - lastTime;
  lastTime = time;

  if (!isPaused && !isGameOver) {
    dropCounter += deltaTime;
    if (dropCounter > dropInterval) {
      playerDrop();
    }
  }

  draw();
  requestAnimationFrame(update);
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawMatrix(arena, { x: 0, y: 0 }, ctx, BLOCK);
  if (player.matrix) {
    drawMatrix(player.matrix, player.pos, ctx, BLOCK);
  }

  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  if (player.next) {
    drawMatrix(player.next, { x: 0.5, y: 0.5 }, nextCtx, NEXT_BLOCK);
  }

  scoreEl.textContent = player.score;
  linesEl.textContent = player.lines;
  levelEl.textContent = player.level;
}

function clearArena() {
  arena.forEach(row => row.fill(0));
}

function startGame() {
  clearArena();
  player.score = 0;
  player.lines = 0;
  player.level = 1;
  dropInterval = 1000;
  isGameOver = false;
  overlay.classList.add('hidden');
  player.next = nextPiece();
  playerReset();
}

function togglePause() {
  isPaused = !isPaused;
  pauseBtn.textContent = isPaused ? 'Resume' : 'Pause';
}

document.addEventListener('keydown', event => {
  if (event.key === 'p' || event.key === 'P') {
    togglePause();
    return;
  }

  if (isPaused || isGameOver) {
    return;
  }

  if (event.key === 'ArrowLeft') {
    player.pos.x--;
    if (collide(arena, player)) {
      player.pos.x++;
    }
  } else if (event.key === 'ArrowRight') {
    player.pos.x++;
    if (collide(arena, player)) {
      player.pos.x--;
    }
  } else if (event.key === 'ArrowDown') {
    playerDrop();
  } else if (event.key === 'ArrowUp' || event.key === 'x' || event.key === 'X') {
    playerRotate(1);
  } else if (event.key === 'z' || event.key === 'Z') {
    playerRotate(-1);
  } else if (event.key === ' ') {
    hardDrop();
  }
});

startBtn.addEventListener('click', () => {
  startGame();
});

pauseBtn.addEventListener('click', () => {
  togglePause();
});

const pad = document.querySelector('.pad');
if (pad) {
  pad.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target) {
      return;
    }
    const action = target.dataset.action;
    if (action === 'left') {
      player.pos.x--;
      if (collide(arena, player)) {
        player.pos.x++;
      }
    } else if (action === 'right') {
      player.pos.x++;
      if (collide(arena, player)) {
        player.pos.x--;
      }
    } else if (action === 'down') {
      playerDrop();
    } else if (action === 'rotate') {
      playerRotate(1);
    } else if (action === 'drop') {
      hardDrop();
    }
  });
}

startGame();
update();