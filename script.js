const SCORE_KEY = 'neeti-viral-love-league-v1';
const players = ['Neeti', 'Viral'];
let scores = { Neeti: 0, Viral: 0 };
let currentPlayer = 'Neeti';

try {
  const saved = JSON.parse(localStorage.getItem(SCORE_KEY) || 'null');
  if (saved && typeof saved === 'object') {
    scores.Neeti = Number.isFinite(saved.Neeti) ? Math.max(0, saved.Neeti) : 0;
    scores.Viral = Number.isFinite(saved.Viral) ? Math.max(0, saved.Viral) : 0;
    currentPlayer = saved.currentPlayer === 'Viral' ? 'Viral' : 'Neeti';
  }
} catch { /* The games still work when browser storage is unavailable. */ }

function saveScore() {
  try { localStorage.setItem(SCORE_KEY, JSON.stringify({ scores, currentPlayer })); } catch { /* Storage is optional. */ }
}

function renderScoreboard() {
  document.getElementById('neetiScore').textContent = scores.Neeti;
  document.getElementById('viralScore').textContent = scores.Viral;
  document.getElementById('currentTurn').textContent = currentPlayer;
  document.getElementById('neetiScoreCard').classList.toggle('active', currentPlayer === 'Neeti');
  document.getElementById('viralScoreCard').classList.toggle('active', currentPlayer === 'Viral');
}

function switchTurn() {
  currentPlayer = currentPlayer === 'Neeti' ? 'Viral' : 'Neeti';
  saveScore();
  renderScoreboard();
}

function awardPoints(points, reason) {
  const winner = currentPlayer;
  scores[winner] += points;
  currentPlayer = winner === 'Neeti' ? 'Viral' : 'Neeti';
  saveScore();
  renderScoreboard();
  return winner + ' earns ' + points + (points === 1 ? ' point' : ' points') + ' for ' + reason + '! ' + currentPlayer + ', your turn ♡';
}

document.getElementById('switchTurn').addEventListener('click', switchTurn);
document.getElementById('resetScores').addEventListener('click', () => {
  if (!window.confirm('Reset both Love League scores to zero?')) return;
  scores = { Neeti: 0, Viral: 0 };
  currentPlayer = 'Neeti';
  saveScore();
  renderScoreboard();
});
renderScoreboard();

// Wordle: six tries, duplicate-letter aware clues, and both physical/on-screen keyboards.
const wordBank = [
  { word: 'SMILE', hint: 'An expression caught in many favourite photos.' },
  { word: 'HEART', hint: 'The shape that shows up all over this page.' },
  { word: 'DANCE', hint: 'A favourite move for a celebration floor.' },
  { word: 'TRIPS', hint: 'The best kind of adventures to take together.' },
  { word: 'SWEET', hint: 'A word for a kind of love (and dessert).' },
  { word: 'HONEY', hint: 'A classic little term of endearment.' }
];
const wordleBoard = document.getElementById('wordleBoard');
const wordleKeyboard = document.getElementById('wordleKeyboard');
const wordleStatus = document.getElementById('wordleStatus');
const wordHint = document.getElementById('wordHint');
const nextWordButton = document.getElementById('nextWord');
let wordIndex = 0;
let targetWord = wordBank[wordIndex].word;
let currentGuess = '';
let wordGuesses = [];
let wordStatuses = [];
let wordGameOver = false;
let keyStates = {};

function buildWordleBoard() {
  wordleBoard.replaceChildren();
  for (let r = 0; r < 6; r += 1) {
    const row = document.createElement('div');
    row.className = 'word-row';
    row.setAttribute('role', 'row');
    for (let c = 0; c < 5; c += 1) {
      const tile = document.createElement('span');
      tile.className = 'word-tile';
      tile.setAttribute('role', 'gridcell');
      tile.setAttribute('aria-label', 'empty');
      row.appendChild(tile);
    }
    wordleBoard.appendChild(row);
  }
}

function buildWordleKeyboard() {
  wordleKeyboard.replaceChildren();
  const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ENTERZXCVBNMBACK'];
  rows.forEach((letters) => {
    const row = document.createElement('div');
    row.className = 'key-row';
    const keys = letters === 'ENTERZXCVBNMBACK'
      ? ['ENTER', ...'ZXCVBNM'.split(''), 'BACK']
      : letters.split('');
    keys.forEach((key) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'key';
      button.dataset.key = key;
      button.textContent = key === 'BACK' ? '⌫' : key;
      button.setAttribute('aria-label', key === 'BACK' ? 'Backspace' : key === 'ENTER' ? 'Enter guess' : key);
      button.addEventListener('click', () => handleWordKey(key));
      row.appendChild(button);
    });
    wordleKeyboard.appendChild(row);
  });
}

function paintWordle() {
  const rows = wordleBoard.querySelectorAll('.word-row');
  rows.forEach((row, rowIndex) => {
    const tiles = row.querySelectorAll('.word-tile');
    const guess = wordGuesses[rowIndex] || (rowIndex === wordGuesses.length ? currentGuess : '');
    tiles.forEach((tile, colIndex) => {
      const letter = guess[colIndex] || '';
      tile.textContent = letter;
      tile.className = 'word-tile' + (letter ? ' filled' : '');
      tile.setAttribute('aria-label', letter || 'empty');
      if (wordStatuses[rowIndex]) {
        tile.classList.add(wordStatuses[rowIndex][colIndex]);
        tile.setAttribute('aria-label', letter + ', ' + wordStatuses[rowIndex][colIndex]);
      }
    });
  });
  wordleKeyboard.querySelectorAll('.key').forEach((button) => {
    button.classList.remove('correct', 'present', 'absent');
    const state = keyStates[button.dataset.key];
    if (state) button.classList.add(state);
  });
}

function scoreWordGuess(guess) {
  const result = Array(5).fill('absent');
  const remaining = {};
  for (const letter of targetWord) remaining[letter] = (remaining[letter] || 0) + 1;
  for (let i = 0; i < 5; i += 1) {
    if (guess[i] === targetWord[i]) {
      result[i] = 'correct';
      remaining[guess[i]] -= 1;
    }
  }
  for (let i = 0; i < 5; i += 1) {
    if (result[i] === 'correct') continue;
    if (remaining[guess[i]] > 0) {
      result[i] = 'present';
      remaining[guess[i]] -= 1;
    }
  }
  return result;
}

function handleWordKey(key) {
  if (wordGameOver) return;
  if (key === 'ENTER') {
    submitWordGuess();
  } else if (key === 'BACK') {
    currentGuess = currentGuess.slice(0, -1);
    paintWordle();
  } else if (/^[A-Z]$/.test(key) && currentGuess.length < 5) {
    currentGuess += key;
    paintWordle();
  }
}

function submitWordGuess() {
  if (wordGameOver) return;
  if (currentGuess.length !== 5) {
    wordleStatus.textContent = 'Add five letters before you guess ♡';
    return;
  }
  const guess = currentGuess;
  const result = scoreWordGuess(guess);
  wordGuesses.push(guess);
  wordStatuses.push(result);
  result.forEach((state, index) => {
    const letter = guess[index];
    const oldState = keyStates[letter];
    const rank = { absent: 1, present: 2, correct: 3 };
    if (!oldState || rank[state] > rank[oldState]) keyStates[letter] = state;
  });
  currentGuess = '';
  paintWordle();
  const solved = guess === targetWord;
  if (solved) {
    wordGameOver = true;
    const points = 7 - wordGuesses.length;
    wordleStatus.textContent = awardPoints(points, 'solving Wordle in ' + wordGuesses.length + (wordGuesses.length === 1 ? ' guess' : ' guesses'));
    nextWordButton.hidden = false;
  } else if (wordGuesses.length === 6) {
    wordGameOver = true;
    wordleStatus.textContent = 'The word was ' + targetWord + '. A fresh word is waiting whenever you are ♡';
    nextWordButton.hidden = false;
  } else {
    wordleStatus.textContent = wordGuesses.length === 1 ? 'Not quite — keep going ♡' : 'Nice try. Give it another guess ♡';
  }
}

function startNextWord() {
  wordIndex = (wordIndex + 1) % wordBank.length;
  targetWord = wordBank[wordIndex].word;
  currentGuess = '';
  wordGuesses = [];
  wordStatuses = [];
  keyStates = {};
  wordGameOver = false;
  wordHint.textContent = 'Hint: ' + wordBank[wordIndex].hint;
  wordleStatus.textContent = 'Your next guess is ready ♡';
  nextWordButton.hidden = true;
  paintWordle();
}

nextWordButton.addEventListener('click', startNextWord);
window.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'Enter') {
    handleWordKey('ENTER');
  } else if (event.key === 'Backspace') {
    handleWordKey('BACK');
  } else if (/^[a-z]$/i.test(event.key)) {
    handleWordKey(event.key.toUpperCase());
  }
});
buildWordleBoard();
buildWordleKeyboard();
paintWordle();

// Trivia quiz: the three answers reflect the facts supplied for this celebration.
const questions = [
  { question: 'Where did Neeti and Viral meet?', answers: ['ISB', 'At an airport', 'In a bookshop'], correct: 0, note: 'ISB is a pretty lovely place to begin a story ♡' },
  { question: 'Who initiated the first date?', answers: ['Viral', 'Neeti', 'Their mutual calendar'], correct: 1, note: 'Neeti made the first-date plan. Main-character energy! ✨' },
  { question: 'Who liked Neeti first?', answers: ['Neeti', 'Viral', 'The entire campus'], correct: 1, note: 'Viral liked Neeti first. Smooth, Viral. Very smooth. 😌' }
];
let questionIndex = 0;
let quizAnswered = false;
const questionEl = document.getElementById('question');
const answersEl = document.getElementById('answers');
const feedbackEl = document.getElementById('feedback');
const quizProgress = document.getElementById('quizProgress');
const nextQuestionButton = document.getElementById('nextQuestion');

function renderQuestion() {
  const item = questions[questionIndex];
  quizAnswered = false;
  questionEl.textContent = item.question;
  quizProgress.textContent = 'Question ' + (questionIndex + 1) + ' of ' + questions.length;
  feedbackEl.textContent = '';
  nextQuestionButton.hidden = true;
  nextQuestionButton.textContent = questionIndex === questions.length - 1 ? 'Play the quiz again ↻' : 'Next question →';
  answersEl.replaceChildren();
  item.answers.forEach((answer, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'answer';
    button.textContent = answer;
    button.addEventListener('click', () => chooseAnswer(index, button));
    answersEl.appendChild(button);
  });
}

function chooseAnswer(index, chosenButton) {
  if (quizAnswered) return;
  quizAnswered = true;
  const item = questions[questionIndex];
  const allButtons = answersEl.querySelectorAll('button');
  allButtons.forEach((button) => { button.disabled = true; });
  allButtons[item.correct].classList.add('correct');
  if (index === item.correct) {
    feedbackEl.textContent = awardPoints(2, 'the right answer');
  } else {
    chosenButton.classList.add('wrong');
    feedbackEl.textContent = 'Almost! ' + item.note;
  }
  nextQuestionButton.hidden = false;
}

nextQuestionButton.addEventListener('click', () => {
  if (questionIndex === questions.length - 1) {
    questionIndex = 0;
    renderQuestion();
    quizProgress.textContent = 'Fresh round · Question 1 of ' + questions.length;
    return;
  }
  questionIndex += 1;
  renderQuestion();
});
renderQuestion();

// Memory match: a matched pair earns a point and hands the turn to the other player.
const symbols = ['♡', '✿', '✈️', '💍', '☕', '✨'];
const memoryBoard = document.getElementById('memoryBoard');
const memoryStatus = document.getElementById('memoryStatus');
const restartMemoryButton = document.getElementById('restartMemory');
let memoryDeck = [];
let firstCard = null;
let secondCard = null;
let memoryLocked = false;
let matchedPairs = 0;
let memoryMoves = 0;

function shuffledCards() {
  const cards = symbols.concat(symbols).map((symbol, index) => ({ id: index, symbol }));
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function renderMemoryBoard() {
  memoryBoard.replaceChildren();
  memoryDeck.forEach((card, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'memory-tile';
    button.textContent = '♡';
    button.dataset.index = index;
    button.setAttribute('aria-label', 'Face-down memory card');
    button.addEventListener('click', () => flipMemoryCard(index, button));
    memoryBoard.appendChild(button);
  });
}

function flipMemoryCard(index, button) {
  if (memoryLocked || button.classList.contains('matched') || button.classList.contains('revealed')) return;
  button.classList.add('revealed');
  button.textContent = memoryDeck[index].symbol;
  button.setAttribute('aria-label', 'Revealed ' + memoryDeck[index].symbol);
  if (firstCard === null) {
    firstCard = { index, button };
    return;
  }
  secondCard = { index, button };
  memoryMoves += 1;
  if (memoryDeck[firstCard.index].symbol === memoryDeck[secondCard.index].symbol) {
    firstCard.button.classList.add('matched');
    secondCard.button.classList.add('matched');
    firstCard.button.disabled = true;
    secondCard.button.disabled = true;
    matchedPairs += 1;
    memoryStatus.textContent = awardPoints(1, 'a matching pair');
    firstCard = null;
    secondCard = null;
    if (matchedPairs === symbols.length) {
      memoryStatus.textContent += ' All six pairs found in ' + memoryMoves + ' moves!';
      confetti(45);
    }
    return;
  }
  memoryLocked = true;
  memoryStatus.textContent = 'Not a match yet — try another pair ♡';
  window.setTimeout(() => {
    firstCard.button.classList.remove('revealed');
    secondCard.button.classList.remove('revealed');
    firstCard.button.textContent = '♡';
    secondCard.button.textContent = '♡';
    firstCard.button.setAttribute('aria-label', 'Face-down memory card');
    secondCard.button.setAttribute('aria-label', 'Face-down memory card');
    firstCard = null;
    secondCard = null;
    memoryLocked = false;
  }, 750);
}

function startMemoryGame() {
  memoryDeck = shuffledCards();
  firstCard = null;
  secondCard = null;
  memoryLocked = false;
  matchedPairs = 0;
  memoryMoves = 0;
  memoryStatus.textContent = 'Find the first pair ♡';
  renderMemoryBoard();
}

restartMemoryButton.addEventListener('click', startMemoryGame);
startMemoryGame();

// Scratch-card surprise from the supplied site, with a light touch-friendly canvas.
const canvas = document.getElementById('scratchCanvas');
const ctx = canvas.getContext('2d');
const scratchWrap = document.getElementById('scratchWrap');
let scratching = false;
let scratchCleared = false;

function setupScratch() {
  if (!canvas.isConnected || scratchCleared) return;
  const rect = scratchWrap.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * scale);
  canvas.height = Math.round(rect.height * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#d98a91';
  ctx.fillRect(0, 0, rect.width, rect.height);
  ctx.fillStyle = '#fff1e9';
  ctx.font = '600 17px DM Sans, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SCRATCH HERE ♡', rect.width / 2, rect.height / 2 + 6);
  ctx.globalCompositeOperation = 'destination-out';
}

function scratchAt(event) {
  if (!scratching || scratchCleared) return;
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  ctx.beginPath();
  ctx.arc(x, y, 23, 0, Math.PI * 2);
  ctx.fill();
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let transparent = 0;
  let samples = 0;
  for (let i = 3; i < pixels.length; i += 160) {
    samples += 1;
    if (pixels[i] === 0) transparent += 1;
  }
  if (samples > 0 && transparent / samples > .44) {
    scratchCleared = true;
    canvas.style.transition = 'opacity .5s';
    canvas.style.opacity = '0';
    window.setTimeout(() => canvas.remove(), 550);
  }
}

canvas.addEventListener('pointerdown', (event) => {
  scratching = true;
  canvas.setPointerCapture(event.pointerId);
  scratchAt(event);
});
canvas.addEventListener('pointermove', scratchAt);
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((eventName) => {
  canvas.addEventListener(eventName, () => { scratching = false; });
});
setupScratch();
window.addEventListener('resize', setupScratch);

function confetti(count = 95) {
  const colors = ['#e88e9a', '#f2c8a7', '#fff0df', '#bd5968', '#d8a96d'];
  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement('i');
    piece.className = 'confetti';
    piece.style.left = Math.random() * 100 + 'vw';
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = Math.random() * .9 + 's';
    piece.style.transform = 'rotate(' + Math.random() * 180 + 'deg)';
    document.body.appendChild(piece);
    window.setTimeout(() => piece.remove(), 5000);
  }
}

function hearts() {
  for (let i = 0; i < 18; i += 1) {
    const heart = document.createElement('span');
    heart.className = 'heart';
    heart.textContent = ['♡', '♥', '✧'][i % 3];
    heart.style.left = Math.random() * 100 + 'vw';
    heart.style.fontSize = (14 + Math.random() * 22) + 'px';
    heart.style.color = ['#d77d89', '#f1b6ad', '#fff0df'][i % 3];
    heart.style.animationDelay = Math.random() * .8 + 's';
    document.body.appendChild(heart);
    window.setTimeout(() => heart.remove(), 5000);
  }
}

document.getElementById('cheers').addEventListener('click', () => {
  confetti();
  hearts();
  document.getElementById('cheersText').textContent = 'CHEERS, YOU LOVEBIRDS! 🥂';
});
document.getElementById('celebrate').addEventListener('click', (event) => {
  confetti();
  hearts();
  event.currentTarget.textContent = 'LOVE YOU BOTH! ♥';
});
