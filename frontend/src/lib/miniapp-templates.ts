export interface MiniAppTemplate {
  id: string
  name: string
  gameTitle: string
  description: string
  version: string
  html: string
  defaultState: Record<string, unknown>
}

export const KCD_FARKLE_MINIAPP_HTML = `<!DOCTYPE html>
<html lang="cs">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-slate-100 p-4 font-sans antialiased select-none">
  <div class="max-w-2xl mx-auto space-y-4">
    <!-- Header with turn and round info -->
    <div class="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 text-xs">
      <div class="flex items-center gap-2">
        <span class="text-amber-400 font-bold text-sm">🎲 Kostky KCD Farkle</span>
        <span class="text-slate-500">•</span>
        <span id="activePlayerDisplay" class="text-white font-semibold">Na tahu: Hráč</span>
      </div>
      <div class="flex items-center gap-2">
        <span class="text-slate-400">Kolo:</span>
        <span id="roundNumber" class="text-amber-400 font-mono font-bold">1</span>
      </div>
    </div>

    <!-- Multi-Step Screens -->
    <div id="gameScreen" class="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
      <div class="flex items-center justify-between text-xs text-slate-400 pb-2 border-b border-slate-800">
        <span id="phaseIndicator" class="font-bold text-amber-400 uppercase tracking-wider">Fáze 1: Hod kostkami</span>
        <span id="diceSummary">V ruce: 6 kostek</span>
      </div>

      <!-- Turn points preview -->
      <div class="grid grid-cols-2 gap-3 text-center">
        <div class="bg-slate-950/80 rounded-xl p-2.5 border border-slate-800">
          <p class="text-[10px] uppercase font-bold text-slate-500">Zajištěno v tomto tahu</p>
          <p id="bankedPoints" class="text-xl font-mono font-black text-emerald-400">0 b</p>
        </div>
        <div class="bg-slate-950/80 rounded-xl p-2.5 border border-slate-800">
          <p class="text-[10px] uppercase font-bold text-slate-500">Vybráno k odložení</p>
          <p id="selectedPoints" class="text-xl font-mono font-black text-amber-400">0 b</p>
        </div>
      </div>

      <!-- Dice Board -->
      <div id="diceContainer" class="flex flex-wrap items-center justify-center gap-3 py-6 min-h-[110px]"></div>

      <!-- Bust Alert -->
      <div id="bustAlert" class="hidden rounded-xl bg-rose-500/15 border border-rose-500/30 p-3 text-center space-y-2">
        <p class="text-sm font-bold text-rose-300">💥 ZKÁZA! Žádná bodovaná kombinace</p>
        <p class="text-xs text-rose-200/80">Všechny body z tohoto tahu propadají a tah přechází na dalšího hráče.</p>
        <button id="bustNextBtn" class="bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs px-4 py-1.5 rounded-lg transition-colors">
          Předat tah dalšímu hráči ➔
        </button>
      </div>

      <!-- Action Buttons -->
      <div id="actionControls" class="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
        <button id="rollBtn" class="flex-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs py-2.5 px-4 rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-40">
          🎲 Hodit kostkami
        </button>

        <button id="bankBtn" class="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-40">
          ✓ Zapsat body a ukončit tah
        </button>
      </div>
    </div>

    <!-- Table Scoreboard -->
    <div class="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2">
      <div class="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800/60 pb-1.5">
        <span class="font-bold uppercase tracking-wider text-[10px]">Celkové skóre u stolu (Cíl: 4 000 b)</span>
        <span id="playerCount">0 hráčů</span>
      </div>
      <div id="scoreboardList" class="grid grid-cols-2 sm:grid-cols-3 gap-2"></div>
    </div>
  </div>

  <script>
    (function() {
      var state = {
        dice: [1, 2, 3, 4, 5, 6],
        selected: [],
        banked: [],
        turnPoints: 0,
        scores: {},
        isRolled: false
      };

      var DOTS = {
        1: [4],
        2: [0, 8],
        3: [0, 4, 8],
        4: [0, 2, 6, 8],
        5: [0, 2, 4, 6, 8],
        6: [0, 2, 3, 5, 6, 8]
      };

      function renderDice() {
        var container = document.getElementById('diceContainer');
        container.innerHTML = '';
        state.dice.forEach(function(val, idx) {
          var isSelected = state.selected.indexOf(idx) !== -1;
          var isBanked = state.banked.indexOf(idx) !== -1;

          var die = document.createElement('div');
          die.className = 'w-12 h-12 rounded-xl grid grid-cols-3 grid-rows-3 p-1.5 cursor-pointer transition-all ' +
            (isBanked ? 'bg-slate-800/40 opacity-30 border border-slate-700 cursor-not-allowed' :
             isSelected ? 'bg-amber-400 ring-2 ring-amber-300 scale-105 shadow-lg shadow-amber-500/20' :
             'bg-slate-100 hover:scale-105 border border-slate-300 shadow-md');

          for (var i = 0; i < 9; i++) {
            var dot = document.createElement('span');
            var hasDot = DOTS[val] && DOTS[val].indexOf(i) !== -1;
            dot.className = 'flex items-center justify-center ' + (hasDot ? (isSelected ? 'bg-slate-950' : 'bg-slate-900') + ' rounded-full m-0.5' : '');
            die.appendChild(dot);
          }

          if (!isBanked && state.isRolled) {
            die.onclick = function() { toggleSelect(idx); };
          }
          container.appendChild(die);
        });
      }

      function toggleSelect(idx) {
        var pos = state.selected.indexOf(idx);
        if (pos === -1) state.selected.push(idx);
        else state.selected.splice(pos, 1);
        calculateSelected();
        renderDice();
      }

      function calculatePoints(values) {
        var counts = {};
        values.forEach(function(v) { counts[v] = (counts[v] || 0) + 1; });
        var pts = 0;
        if (counts[1] < 3) pts += (counts[1] || 0) * 100;
        if (counts[5] < 3) pts += (counts[5] || 0) * 50;
        if (counts[1] >= 3) pts += 1000 * Math.pow(2, counts[1] - 3);
        for (var n = 2; n <= 6; n++) {
          if (counts[n] >= 3) pts += (n * 100) * Math.pow(2, counts[n] - 3);
        }
        if ([1,2,3,4,5,6].every(function(n) { return counts[n] === 1; })) pts = 1500;
        return pts;
      }

      function calculateSelected() {
        var selectedVals = state.selected.map(function(i) { return state.dice[i]; });
        var pts = calculatePoints(selectedVals);
        document.getElementById('selectedPoints').textContent = pts + ' b';
        document.getElementById('bankBtn').disabled = (state.turnPoints + pts) === 0;
        return pts;
      }

      function roll() {
        var unbankedCount = 6 - state.banked.length - state.selected.length;
        if (unbankedCount <= 0) {
          state.banked = [];
          state.selected = [];
          unbankedCount = 6;
        } else {
          state.turnPoints += calculateSelected();
          state.banked = state.banked.concat(state.selected);
          state.selected = [];
        }

        var newDice = [];
        for (var i = 0; i < unbankedCount; i++) {
          newDice.push(Math.floor(Math.random() * 6) + 1);
        }
        state.dice = newDice;
        state.banked = [];
        state.selected = [];
        state.isRolled = true;

        var possiblePoints = calculatePoints(newDice);
        if (possiblePoints === 0) {
          document.getElementById('bustAlert').classList.remove('hidden');
          document.getElementById('actionControls').classList.add('hidden');
          state.turnPoints = 0;
        } else {
          document.getElementById('bustAlert').classList.add('hidden');
          document.getElementById('actionControls').classList.remove('hidden');
        }

        document.getElementById('bankedPoints').textContent = state.turnPoints + ' b';
        calculateSelected();
        renderDice();
        sync();
      }

      function bankAndEndTurn() {
        var currentSelected = calculateSelected();
        var total = state.turnPoints + currentSelected;
        if (total > 0 && window.Deskoverz) {
          var user = window.Deskoverz.currentUser;
          if (user) {
            var curScore = state.scores[user.id] || 0;
            state.scores[user.id] = curScore + total;
            window.Deskoverz.saveScore(state.scores[user.id], state.scores[user.id] >= 4000);
          }
          state.turnPoints = 0;
          state.selected = [];
          state.banked = [];
          state.isRolled = false;
          state.dice = [1, 2, 3, 4, 5, 6];
          sync();
          window.Deskoverz.nextTurn();
        }
      }

      function sync() {
        if (window.Deskoverz) {
          window.Deskoverz.setState({
            kcd_farkle: {
              dice: state.dice,
              banked: state.banked,
              turnPoints: state.turnPoints,
              scores: state.scores
            }
          });
        }
      }

      function renderScoreboard() {
        var list = document.getElementById('scoreboardList');
        list.innerHTML = '';
        var players = (window.Deskoverz && window.Deskoverz.players) || [];
        document.getElementById('playerCount').textContent = players.length + ' hráčů';

        players.forEach(function(p) {
          var score = state.scores[p.id] || 0;
          var isTurn = window.Deskoverz && window.Deskoverz.activePlayerId === p.id;
          var item = document.createElement('div');
          item.className = 'rounded-lg p-2 border text-xs ' +
            (isTurn ? 'border-amber-400 bg-amber-500/10' : 'border-slate-800 bg-slate-950');
          item.innerHTML = '<div class="flex items-center justify-between"><span class="font-bold truncate text-white">' +
            (p.username || 'Hráč') + '</span>' + (isTurn ? '<span class="text-[9px] text-amber-400 font-bold uppercase">Na tahu</span>' : '') +
            '</div><p class="text-sm font-mono font-bold text-amber-400 mt-0.5">' + score + ' b</p>';
          list.appendChild(item);
        });
      }

      document.getElementById('rollBtn').onclick = roll;
      document.getElementById('bankBtn').onclick = bankAndEndTurn;
      document.getElementById('bustNextBtn').onclick = function() {
        document.getElementById('bustAlert').classList.add('hidden');
        document.getElementById('actionControls').classList.remove('hidden');
        if (window.Deskoverz) window.Deskoverz.nextTurn();
      };

      if (window.Deskoverz) {
        window.Deskoverz.onStateChange(function(remoteState) {
          if (remoteState && remoteState.kcd_farkle) {
            state.scores = remoteState.kcd_farkle.scores || {};
            renderScoreboard();
          }
        });
        window.Deskoverz.onTurnChange(function(activeId) {
          var players = window.Deskoverz.players || [];
          var active = players.find(function(p) { return p.id === activeId; });
          document.getElementById('activePlayerDisplay').textContent = 'Na tahu: ' + (active ? active.username : 'Hráč');
          renderScoreboard();
        });
      }

      renderDice();
      renderScoreboard();
    })();
  </script>
</body>
</html>`

export const PRSI_MINIAPP_HTML = `<!DOCTYPE html>
<html lang="cs">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-slate-100 p-4 font-sans select-none">
  <div class="max-w-xl mx-auto space-y-4">
    <div class="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5">
      <div class="flex items-center gap-2">
        <span class="text-emerald-400 font-bold text-sm">🃏 Prší Asistent</span>
        <span class="text-slate-500">•</span>
        <span id="turnDisplay" class="text-xs text-white font-semibold">Na tahu: Hráč</span>
      </div>
      <button id="nextTurnBtn" class="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-3 py-1.5 rounded-lg transition-all active:scale-95">
        Další tah ➔
      </button>
    </div>

    <div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-xs font-bold uppercase tracking-wider text-amber-400">Volba barvy (Svršek)</h3>
          <p class="text-[11px] text-slate-400">Klikněte na barvu, kterou zahraný Svršek nařídil stolu:</p>
        </div>
        <span id="currentSuitBadge" class="text-xs font-bold px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30">
          ♥️ Červené (Srdce)
        </span>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button onclick="setSuit('hearts', '♥️ Červené (Srdce)', 'text-rose-400 border-rose-500/40 bg-rose-500/10')" class="suit-btn flex flex-col items-center justify-center p-3 rounded-xl border border-slate-800 hover:border-rose-500/50 bg-slate-950 hover:bg-rose-500/10 transition-all">
          <span class="text-2xl mb-1">♥️</span>
          <span class="text-xs font-semibold text-rose-400">Červené</span>
        </button>

        <button onclick="setSuit('leaves', '🍃 Zelené (Listy)', 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10')" class="suit-btn flex flex-col items-center justify-center p-3 rounded-xl border border-slate-800 hover:border-emerald-500/50 bg-slate-950 hover:bg-emerald-500/10 transition-all">
          <span class="text-2xl mb-1">🍃</span>
          <span class="text-xs font-semibold text-emerald-400">Zelené</span>
        </button>

        <button onclick="setSuit('bells', '🔔 Kule', 'text-amber-400 border-amber-500/40 bg-amber-500/10')" class="suit-btn flex flex-col items-center justify-center p-3 rounded-xl border border-slate-800 hover:border-amber-500/50 bg-slate-950 hover:bg-amber-500/10 transition-all">
          <span class="text-2xl mb-1">🔔</span>
          <span class="text-xs font-semibold text-amber-400">Kule</span>
        </button>

        <button onclick="setSuit('acorns', '🌰 Žaludy', 'text-amber-600 border-amber-700/40 bg-amber-700/10')" class="suit-btn flex flex-col items-center justify-center p-3 rounded-xl border border-slate-800 hover:border-amber-700/50 bg-slate-950 hover:bg-amber-700/10 transition-all">
          <span class="text-2xl mb-1">🌰</span>
          <span class="text-xs font-semibold text-amber-500">Žaludy</span>
        </button>
      </div>
    </div>

    <div class="grid grid-cols-2 gap-3">
      <div class="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-slate-300">🃏 Sedmy (Trestné karty)</span>
          <span id="penaltyCardsCount" class="text-sm font-mono font-bold text-amber-400">0 karet</span>
        </div>
        <div class="flex items-center gap-1.5">
          <button onclick="addPenalty(2)" class="flex-1 bg-slate-800 hover:bg-slate-700 text-xs font-semibold py-1.5 rounded-lg border border-slate-700 text-slate-200">
            +2 (1 Sedma)
          </button>
          <button onclick="clearPenalty()" class="bg-slate-800 hover:bg-slate-700 text-xs py-1.5 px-2.5 rounded-lg border border-slate-700 text-slate-400">
            Reset
          </button>
        </div>
      </div>

      <div class="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-slate-300">🛑 Eso (Stojíš)</span>
          <span id="skipIndicator" class="text-xs text-slate-500">Neaktivní</span>
        </div>
        <button onclick="triggerSkip()" class="w-full bg-slate-800 hover:bg-slate-700 text-xs font-semibold py-1.5 rounded-lg border border-slate-700 text-slate-200">
          Zahrát Eso (Přeskočit)
        </button>
      </div>
    </div>
  </div>

  <script>
    var currentPenalty = 0;

    function setSuit(suitKey, label, badgeClass) {
      var badge = document.getElementById('currentSuitBadge');
      badge.textContent = label;
      badge.className = 'text-xs font-bold px-2.5 py-1 rounded-lg border ' + badgeClass;
      if (window.Deskoverz) {
        window.Deskoverz.setState({ prsi_suit: suitKey, prsi_suit_label: label });
      }
    }

    function addPenalty(count) {
      currentPenalty += count;
      document.getElementById('penaltyCardsCount').textContent = currentPenalty + ' karet';
      if (window.Deskoverz) {
        window.Deskoverz.setState({ prsi_penalty: currentPenalty });
      }
    }

    function clearPenalty() {
      currentPenalty = 0;
      document.getElementById('penaltyCardsCount').textContent = '0 karet';
      if (window.Deskoverz) {
        window.Deskoverz.setState({ prsi_penalty: 0 });
      }
    }

    function triggerSkip() {
      if (window.Deskoverz) {
        window.Deskoverz.nextTurn();
      }
    }

    document.getElementById('nextTurnBtn').onclick = function() {
      if (window.Deskoverz) window.Deskoverz.nextTurn();
    };

    if (window.Deskoverz) {
      window.Deskoverz.onStateChange(function(st) {
        if (st && st.prsi_penalty !== undefined) {
          currentPenalty = st.prsi_penalty;
          document.getElementById('penaltyCardsCount').textContent = currentPenalty + ' karet';
        }
      });
      window.Deskoverz.onTurnChange(function(turnId) {
        var players = window.Deskoverz.players || [];
        var active = players.find(function(p) { return p.id === turnId; });
        document.getElementById('turnDisplay').textContent = 'Na tahu: ' + (active ? active.username : 'Hráč');
      });
    }
  </script>
</body>
</html>`

export const POKER_MINIAPP_HTML = `<!DOCTYPE html>
<html lang="cs">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-slate-100 p-4 font-sans select-none">
  <div class="max-w-xl mx-auto space-y-4">
    <div class="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5">
      <div class="flex items-center gap-2">
        <span class="text-amber-400 font-bold text-sm">♠️ Poker Manažer</span>
        <span class="text-slate-500">•</span>
        <span id="stageDisplay" class="text-xs text-white font-semibold">Fáze: Pre-Flop</span>
      </div>
      <button id="nextStageBtn" class="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-3 py-1.5 rounded-lg transition-all active:scale-95">
        Další kolo sázek ➔
      </button>
    </div>

    <!-- Pot and Current Bet Display -->
    <div class="grid grid-cols-2 gap-3 text-center">
      <div class="bg-slate-900 rounded-2xl border border-slate-800 p-4">
        <p class="text-[10px] uppercase font-bold text-slate-500">Společný bank (Pot)</p>
        <p id="potDisplay" class="text-3xl font-mono font-black text-amber-400 mt-1">0 $</p>
      </div>
      <div class="bg-slate-900 rounded-2xl border border-slate-800 p-4">
        <p class="text-[10px] uppercase font-bold text-slate-500">Aktuální sázka k dorovnání</p>
        <p id="currentBetDisplay" class="text-3xl font-mono font-black text-emerald-400 mt-1">20 $</p>
      </div>
    </div>

    <!-- Quick Pot Controls -->
    <div class="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2">
      <span class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">Přidat do banku:</span>
      <div class="grid grid-cols-4 gap-2">
        <button onclick="addPot(10)" class="bg-slate-800 hover:bg-slate-700 py-2 rounded-lg text-xs font-mono font-bold text-slate-200">+10 $</button>
        <button onclick="addPot(50)" class="bg-slate-800 hover:bg-slate-700 py-2 rounded-lg text-xs font-mono font-bold text-slate-200">+50 $</button>
        <button onclick="addPot(100)" class="bg-slate-800 hover:bg-slate-700 py-2 rounded-lg text-xs font-mono font-bold text-slate-200">+100 $</button>
        <button onclick="resetPot()" class="bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 py-2 rounded-lg text-xs font-bold">Vybrat pot</button>
      </div>
    </div>
  </div>

  <script>
    var pot = 0;
    var currentBet = 20;
    var stages = ['Pre-Flop', 'Flop (3 karty)', 'Turn (4. karta)', 'River (5. karta)', 'Showdown'];
    var stageIdx = 0;

    function addPot(val) {
      pot += val;
      updateUI();
      sync();
    }

    function resetPot() {
      pot = 0;
      updateUI();
      sync();
    }

    function updateUI() {
      document.getElementById('potDisplay').textContent = pot + ' $';
      document.getElementById('currentBetDisplay').textContent = currentBet + ' $';
      document.getElementById('stageDisplay').textContent = 'Fáze: ' + stages[stageIdx];
    }

    function sync() {
      if (window.Deskoverz) {
        window.Deskoverz.setState({ poker: { pot: pot, currentBet: currentBet, stage: stages[stageIdx] } });
      }
    }

    document.getElementById('nextStageBtn').onclick = function() {
      stageIdx = (stageIdx + 1) % stages.length;
      updateUI();
      sync();
      if (window.Deskoverz) window.Deskoverz.nextTurn();
    };

    if (window.Deskoverz) {
      window.Deskoverz.onStateChange(function(st) {
        if (st && st.poker) {
          pot = st.poker.pot || 0;
          currentBet = st.poker.currentBet || 20;
          updateUI();
        }
      });
    }

    updateUI();
  </script>
</body>
</html>`

export const MINIAPP_TEMPLATES: MiniAppTemplate[] = [
  {
    id: 'kcd-farkle-miniapp',
    name: 'Kingdom Come Farkle Kostky (Herní plugin)',
    gameTitle: 'Kostky',
    description: 'Plnohodnotný herní asistent pro 6 kostek se třemi fázemi tahu, bodováním kombinací, rizikem zkázy a automatickým předáváním tahů.',
    version: '1.0.0',
    html: KCD_FARKLE_MINIAPP_HTML,
    defaultState: {
      kcd_farkle: {
        dice: [1, 2, 3, 4, 5, 6],
        banked: [],
        turnPoints: 0,
        scores: {},
      },
    },
  },
  {
    id: 'prsi-assistant-miniapp',
    name: 'Prší Asistent Svršků a Sedem (Herní plugin)',
    gameTitle: 'Prší',
    description: 'Interaktivní pomocník pro tradiční Prší: sledování volby barvy při zahrání Svrška, počítadlo trestných karet při Sedmách a přeskakování u Esa.',
    version: '1.0.0',
    html: PRSI_MINIAPP_HTML,
    defaultState: {
      prsi_suit: 'hearts',
      prsi_penalty: 0,
    },
  },
  {
    id: 'poker-manager-miniapp',
    name: 'Poker Sázkový Manažer (Herní plugin)',
    gameTitle: 'Poker',
    description: 'Digitální pokerový asistent pro Texas Hold\'em: sledování fází sázení (Pre-Flop až Showdown) a správa společného banku (potu).',
    version: '1.0.0',
    html: POKER_MINIAPP_HTML,
    defaultState: {
      poker: {
        pot: 0,
        currentBet: 20,
        stage: 'Pre-Flop',
      },
    },
  },
]
