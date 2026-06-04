// --- Firebase Integration ---
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, query, orderBy, limit, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCQu3bWWBVk90ZuqdaqOap5YXbwz2pMf1U",
  authDomain: "pascalrescue-e5aca.firebaseapp.com",
  projectId: "pascalrescue-e5aca",
  storageBucket: "pascalrescue-e5aca.firebasestorage.app",
  messagingSenderId: "5292211601",
  appId: "1:5292211601:web:a8e466b5f3e7b7944cee30",
  measurementId: "G-ENKHCW4E9N"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// --- Sound Effects Manager ---
const Sound = {
    ctx: null,
    init() { if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); },
    play(type) {
        this.init();
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        const now = this.ctx.currentTime;
        if (type === 'correct') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(523.25, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
            osc.start(now); osc.stop(now + 0.3);
        } else if (type === 'wrong') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.linearRampToValueAtTime(50, now + 0.2);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.2);
            osc.start(now); osc.stop(now + 0.2);
        } else if (type === 'victory') {
            [523.25, 659.25, 783.99, 1046.50].forEach((f, i) => {
                const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
                o.connect(g); g.connect(this.ctx.destination);
                o.frequency.setValueAtTime(f, now + i * 0.1);
                g.gain.setValueAtTime(0.05, now + i * 0.1);
                g.gain.exponentialRampToValueAtTime(0.01, now + i * 0.1 + 0.5);
                o.start(now + i * 0.1); o.stop(now + i * 0.1 + 0.5);
            });
        }
    }
};

// --- Question Data ---
const roomData = {
    101: { name: "101: Multiples", minions: [{q:"5x5?",a:25},{q:"12x2?",a:24},{q:"10x10?",a:100}], teacherRescue: {q:"LCM of 4,6?",a:12} },
    102: { name: "102: Negatives", minions: [{q:"-5+3?",a:-2},{q:"10-15?",a:-5}], teacherRescue: {q:"-3x-4?",a:12} },
    103: { name: "103: Fractions", minions: [{q:"1/2 of 20?",a:10},{q:"25% of 100?",a:25}], teacherRescue: {q:"3/4 of 40?",a:30} },
    100: { name: "1F BOSS", type: 'boss', badge: "DIGNITY", questions: [{q:"HCF 12,18?",a:6},{q:"LCM 3,5?",a:15},{q:"2^4?",a:16}] },
    201: { name: "201: Algebra", minions: [{q:"3a+2a?",a:"5a"},{q:"10x-x?",a:"9x"}], teacherRescue: {q:"3(x+2)?",a:"3x+6"} },
    202: { name: "202: Equations", minions: [{q:"x+5=10?",a:5},{q:"2x=20?",a:10}], teacherRescue: {q:"2x-2=8?",a:5} },
    200: { name: "2F BOSS", type: 'boss', badge: "KINDNESS", questions: [{q:"x/2=10?",a:20},{q:"3x+1=10?",a:3},{q:"Expand 5(x-1)?",a:"5x-5"}] },
    301: { name: "301: Ratio", minions: [{q:"Simplify 5:10 to 1:x. What is x?",a:2,hint:"Divide both sides by 5!"},{q:"Share 30 in the ratio 1:2. What is the smaller part?",a:10,hint:"Total parts = 1+2=3. Divide 30 by 3!"}], teacherRescue: {q:"Share 50 in the ratio 2:3. Largest part?",a:30,hint:"Total parts = 5. One part = 10."} },
    302: { name: "302: Angles", minions: [{q:"Angle on a straight line?",a:180,hint:"Half a circle!"},{q:"Angles in a triangle sum?",a:180,hint:"It's the same as a straight line!"}], teacherRescue: {q:"Angle in a square?",a:90,hint:"A right angle!"} },
    303: { name: "303: Perimeter", minions: [{q:"Square perimeter (side 4)?",a:16,hint:"Side x 4"},{q:"Rectangle perimeter (2x3)?",a:10,hint:"(2+3) x 2"}], teacherRescue: {q:"Triangle Area (Base 10, Height 5)?",a:25,hint:"(Base x Height) / 2"} },
    300: { name: "3F BOSS", type: 'boss', badge: "COMPASSION", questions: [{q:"Octagon sides?",a:8,hint:"Think octopus!"},{q:"Hexagon sides?",a:6,hint:"Hex has an 'x', like 'six'!"},{q:"Pentagon sides?",a:5,hint:"Think Pentagon building!"}] },
    401: { name: "401: Chance", minions: [{q:"Probability of Heads?",a:0.5,hint:"1 out of 2 options"},{q:"Probability of a Certain event?",a:1,hint:"1 means 100%"}], teacherRescue: {q:"Probability of rolling a 6 (fraction)?",a:"1/6",hint:"1 side out of 6 total"} },
    402: { name: "402: Data", minions: [{q:"Mean 2,4,6?",a:4},{q:"Mode 1,2,2?",a:2}], teacherRescue: {q:"Range 10,50?",a:40} },
    400: { name: "4F BOSS", type: 'boss', badge: "COURAGE", questions: [{q:"Median 1,5,9?",a:5},{q:"Impossible?",a:0},{q:"Mean 10,20?",a:15}] },
    0: { name: "ROOFTOP", type: 'boss', badge: "ENDEAVOUR", questions: [{q:"(10+5)x2?",a:30},{q:"3x+1=10?",a:3},{q:"-5--10?",a:5}] }
};

// Game State Management
let gameState = {
    rescuedTeachers: 0,
    score: Number(localStorage.getItem('msaQuestScore')) || 0,
    lives: 3,
    currentRoom: null,
    phase: 'minion',
    enemyHP: 100,
    progress: JSON.parse(localStorage.getItem('msaQuestProgress')) || {}
};

// Ensure all rooms are in progress object
Object.keys(roomData).forEach(id => {
    if (gameState.progress[id] === undefined) gameState.progress[id] = false;
});

function saveGameState() {
    localStorage.setItem('msaQuestProgress', JSON.stringify(gameState.progress));
    localStorage.setItem('msaQuestScore', gameState.score.toString());
}

// --- Leaderboard Logic ---
async function saveScore(playerName) {
    if (!playerName) return;
    const badgeNames = { 100: 'DIGNITY', 200: 'KINDNESS', 300: 'COMPASSION', 400: 'COURAGE', 0: 'ENDEAVOUR' };
    const earnedBadges = Object.keys(badgeNames).filter(id => gameState.progress[id]).map(id => badgeNames[id]);

    try {
        await addDoc(collection(db, "leaderboard"), {
            name: playerName,
            score: Number(gameState.score),
            teachers: gameState.rescuedTeachers,
            badges: earnedBadges,
            timestamp: serverTimestamp()
        });
        console.log("Saved!");
        toggleLeaderboard(true);
    } catch (e) {
        console.error(e);
        alert("Failed to save.");
    }
}

async function fetchLeaderboard() {
    const list = document.getElementById('leaderboard-list');
    if (!list) return;
    list.innerHTML = "Loading...";
    try {
        const q = query(collection(db, "leaderboard"), orderBy("score", "desc"), limit(10));
        const snap = await getDocs(q);
        list.innerHTML = "";
        let rank = 1;
        snap.forEach((doc) => {
            const d = doc.data();
            const date = d.timestamp ? new Date(d.timestamp.seconds * 1000).toLocaleDateString() : 'N/A';
            const badgesText = d.badges && d.badges.length > 0 ? `🎖️ ${d.badges.join(', ')}` : '';

            const entry = document.createElement('div');
            entry.className = 'leader-entry';
            entry.innerHTML = `
                <div class="leader-main">
                    <span>#${rank} ${d.name}</span>
                    <span>${d.score} pts</span>
                </div>
                <div class="leader-meta">
                    <span>👨‍🏫 ${d.teachers || 0} Teachers</span>
                    <span>📅 ${date}</span>
                </div>
                <div class="leader-badges">${badgesText}</div>
            `;
            list.appendChild(entry);
            rank++;
        });
        if (snap.empty) list.innerHTML = "Be the first hero!";
    } catch (e) { list.innerHTML = "Error loading."; }
}

function toggleLeaderboard(forceShow = null) {
    const overlay = document.getElementById('leaderboard-overlay');
    if (!overlay) return;
    const isHidden = overlay.classList.contains('hidden');
    if (forceShow === true || (forceShow === null && isHidden)) {
        overlay.classList.remove('hidden'); fetchLeaderboard();
    } else { overlay.classList.add('hidden'); }
}

// --- Game Logic ---
let currentQuestionSet = [];
let questionIndex = 0;
let bossTimer = null;

function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function getRandomQuestions(pool, count) {
    return shuffleArray([...pool]).slice(0, Math.min(count, pool.length));
}

function initiateBattle(roomId) {
    gameState.currentRoom = roomId;
    const data = roomData[roomId];
    if (!data) return;

    gameState.lives = 3;
    document.getElementById('map-screen').classList.add('hidden');
    document.getElementById('victory-screen').classList.add('hidden');
    document.getElementById('battle-screen').classList.remove('hidden');
    document.getElementById('room-name').innerText = data.name;

    if (bossTimer) clearInterval(bossTimer);
    document.getElementById('answer-input').focus();

    if (roomId === 0) {
        gameState.phase = 'boss';
        currentQuestionSet = getRandomQuestions(data.questions, 5);
    } else if (data.type === 'boss') {
        gameState.phase = 'boss';
        currentQuestionSet = getRandomQuestions(data.questions, 3);
    } else {
        gameState.phase = 'minion';
        currentQuestionSet = getRandomQuestions(data.minions, 3);
    }

    questionIndex = 0;
    gameState.enemyHP = 100;
    updateBattleUI();
    loadQuestion();
}

function loadQuestion() {
    const data = roomData[gameState.currentRoom];
    let qData = (gameState.phase === 'teacher_rescue') ? data.teacherRescue : currentQuestionSet[questionIndex];

    if (!qData) { showMap(); return; }

    document.getElementById('question-text').innerText = qData.q;
    const input = document.getElementById('answer-input');
    input.value = '';
    input.focus();
    document.getElementById('math-hint').classList.add('hidden');
    document.getElementById('enemy-name').innerText = qData.enemy || "Math Minion";
    document.getElementById('enemy-sprite').innerText = (qData.enemy || "👾").split(' ').pop();
}

function processAnswer() {
    const input = document.getElementById('answer-input').value.trim().toLowerCase();
    const data = roomData[gameState.currentRoom];
    const qData = (gameState.phase === 'teacher_rescue') ? data.teacherRescue : currentQuestionSet[questionIndex];

    if (!qData) return;
    const expected = String(qData.a).toLowerCase().trim();
    const isCorrect = (!isNaN(input) && !isNaN(expected) && input !== "") ?
        parseFloat(input) === parseFloat(expected) :
        input.replace(/\s+/g, '') === expected.replace(/\s+/g, '');

    if (isCorrect) {
        if (gameState.phase === 'minion') gameState.score += 10;
        else if (gameState.phase === 'teacher_rescue') gameState.score += 50;
        else if (gameState.phase === 'boss') gameState.score += 100;
        updateStats();
        handleCorrect();
    } else {
        handleWrong(qData.hint || "Wrong answer!");
    }
}

function handleCorrect() {
    Sound.play('correct');
    createEffect("💥 HIT!", "player-attack");

    if (gameState.phase === 'minion' || gameState.phase === 'boss') {
        questionIndex++;
        if (questionIndex >= currentQuestionSet.length) {
            if (gameState.phase === 'minion') {
                gameState.phase = 'teacher_rescue';
                gameState.enemyHP = 100;
                createEffect("RESCUE!", "warning");
                setTimeout(loadQuestion, 800);
            } else {
                gameState.progress[gameState.currentRoom] = true;
                updateStats();
                setTimeout(() => showVictory(gameState.currentRoom), 500);
            }
        } else {
            gameState.enemyHP = Math.max(0, 100 - (questionIndex * (100 / currentQuestionSet.length)));
            setTimeout(loadQuestion, 500);
        }
    } else {
        gameState.progress[gameState.currentRoom] = true;
        updateStats();
        setTimeout(() => showVictory(gameState.currentRoom), 500);
    }
    updateBattleUI();
}

function handleWrong(hint) {
    Sound.play('wrong');
    gameState.lives--;
    updateBattleUI();
    document.getElementById('game-container').classList.add('shake');
    setTimeout(() => document.getElementById('game-container').classList.remove('shake'), 200);

    if (gameState.lives <= 0) {
        setTimeout(() => handleGameOver("OUT OF LIVES!"), 500);
    } else {
        const hintBox = document.getElementById('math-hint');
        hintBox.innerText = hint;
        hintBox.classList.remove('hidden');
    }
}

function handleGameOver(reason) {
    if (bossTimer) clearInterval(bossTimer);
    document.getElementById('battle-screen').classList.add('hidden');
    document.getElementById('victory-screen').classList.remove('hidden');

    document.getElementById('victory-title').innerText = "MISSION FAILED! ❌";
    document.getElementById('victory-text').innerText = `${reason} The teacher remains trapped. But your heroic score is recorded.`;
    document.getElementById('victory-badge').innerText = "💀";
    document.getElementById('name-input-section').classList.remove('hidden');
}

function showVictory(roomId) {
    Sound.play('victory');
    if (bossTimer) clearInterval(bossTimer);

    // 如果是最終 Boss (Rooftop) 或者是 Boss 關卡，我們才停留在勝利畫面
    // 普通房間直接回地圖
    const isFinalBoss = (roomId === 0);

    if (isFinalBoss) {
        document.getElementById('battle-screen').classList.add('hidden');
        document.getElementById('victory-screen').classList.remove('hidden');
        document.getElementById('victory-title').innerText = "MISSION COMPLETE! 🎓";
        document.getElementById('victory-text').innerText = "Great work! You have rescued the Head of Math and saved the school!";
        document.getElementById('victory-badge').innerText = "✨";
        document.getElementById('name-input-section').classList.remove('hidden');
    } else {
        // 普通房間過關：顯示 HIT 特效後，自動回地圖
        createEffect("ROOM CLEAR!", "victory-text");
        setTimeout(showMap, 1200);
    }
}

function showMap() {
    document.getElementById('victory-screen').classList.add('hidden');
    document.getElementById('battle-screen').classList.add('hidden');
    document.getElementById('map-screen').classList.remove('hidden');
    updateStats(); updateMapUI(); updateBadges();
}

function updateStats() {
    const bossIds = [100, 200, 300, 400, 0];
    gameState.rescuedTeachers = bossIds.filter(id => gameState.progress[id]).length;

    const teacherEl = document.getElementById('teacher-count');
    if (teacherEl) teacherEl.innerText = gameState.rescuedTeachers;

    const scoreEl = document.getElementById('current-score');
    if (scoreEl) scoreEl.innerText = gameState.score;

    // Calculate overall progress
    const totalRooms = Object.keys(roomData).length;
    const completedRooms = Object.keys(gameState.progress).filter(id => gameState.progress[id]).length;
    const progressPercent = Math.round((completedRooms / totalRooms) * 100);
    const progressEl = document.getElementById('overall-progress');
    if (progressEl) progressEl.innerText = `${progressPercent}%`;

    saveGameState();
}

function updateBadges() {
    const badges = { 100: 'dignity', 200: 'kindness', 300: 'compassion', 400: 'courage', 0: 'endeavour' };
    for (let id in badges) {
        const el = document.getElementById(`badge-${badges[id]}`);
        if (gameState.progress[id] && el) el.classList.add('earned');
    }
}

function updateMapUI() {
    Object.keys(roomData).forEach(idStr => {
        const id = parseInt(idStr);
        const btn = document.querySelector(`[data-room-id="${id}"]`);
        if (!btn) return;
        const floorRow = btn.closest('.floor-row');
        if (isRoomDone(id)) {
            btn.classList.add('completed'); btn.classList.remove('locked');
            if (floorRow) { floorRow.classList.remove('locked'); floorRow.classList.add('active'); }
        } else {
            let lock = false;
            if (id == 102 && !isRoomDone(101)) lock = true;
            if (id == 103 && !isRoomDone(102)) lock = true;
            if (id == 100 && !isRoomDone(103)) lock = true;
            if (id == 201 && !isRoomDone(100)) lock = true;
            if (id == 202 && !isRoomDone(201)) lock = true;
            if (id == 200 && !isRoomDone(202)) lock = true;
            if (id == 301 && !isRoomDone(200)) lock = true;
            if (id == 302 && !isRoomDone(301)) lock = true;
            if (id == 303 && !isRoomDone(302)) lock = true;
            if (id == 300 && !isRoomDone(303)) lock = true;
            if (id == 401 && !isRoomDone(300)) lock = true;
            if (id == 402 && !isRoomDone(401)) lock = true;
            if (id == 400 && !isRoomDone(402)) lock = true;
            if (id == 0 && !isRoomDone(400)) lock = true;

            if (lock) { btn.classList.add('locked'); btn.disabled = true; }
            else {
                btn.classList.remove('locked'); btn.disabled = false;
                if (floorRow) { floorRow.classList.remove('locked'); floorRow.classList.add('active'); }
            }
        }
    });
}

function isRoomDone(id) { return gameState.progress[id] === true || gameState.progress[String(id)] === true; }

function updateBattleUI() {
    const hp = document.getElementById('enemy-hp');
    if (hp) hp.style.width = gameState.enemyHP + "%";

    const livesEl = document.getElementById('lives-display');
    if (livesEl) {
        livesEl.innerHTML = "";
        const heartCount = Math.max(0, gameState.lives);
        for (let i = 0; i < heartCount; i++) {
            const span = document.createElement('span');
            span.innerText = "❤️";
            livesEl.appendChild(span);
        }
        if (heartCount === 0) livesEl.innerText = "NO LIVES";
    }

    const phaseEl = document.getElementById('battle-phase');
    if (phaseEl) phaseEl.innerText = gameState.phase.toUpperCase();
}

function createEffect(text, type) {
    const layer = document.getElementById('effect-layer');
    if (!layer) return;
    const div = document.createElement('div');
    div.className = `hit-effect ${type}`;
    div.innerText = text;
    div.style.left = (Math.random() * 60 + 20) + "%";
    div.style.top = (Math.random() * 60 + 20) + "%";
    layer.appendChild(div);
    setTimeout(() => div.remove(), 1200);
}

// --- Init ---
document.addEventListener('DOMContentLoaded', () => {
    updateStats(); updateMapUI(); updateBadges();
    document.querySelectorAll('.room-btn, .boss-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (!btn.classList.contains('locked')) initiateBattle(parseInt(btn.dataset.roomId));
        });
    });
    document.getElementById('attack-btn').addEventListener('click', processAnswer);
    document.getElementById('answer-input').addEventListener('keypress', (e) => { if (e.key === 'Enter') processAnswer(); });
    document.getElementById('view-leaderboard').addEventListener('click', () => toggleLeaderboard());
    document.getElementById('close-leaderboard').addEventListener('click', () => toggleLeaderboard(false));
    document.getElementById('return-map-btn').addEventListener('click', showMap);
    document.getElementById('submit-score-btn').addEventListener('click', () => {
        const name = document.getElementById('player-name-input').value.trim();
        if (name) { saveScore(name); document.getElementById('name-input-section').classList.add('hidden'); }
        else { alert("Please enter your name!"); }
    });
});
