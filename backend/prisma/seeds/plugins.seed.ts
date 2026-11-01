import { prisma } from '../../src/db.js';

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

    <!-- Players Scoreboard -->
    <div class="bg-slate-900/60 border border-slate-800 rounded-xl p-3 text-xs">
      <div class="flex items-center justify-between text-slate-400 font-bold uppercase tracking-wider text-[10px] mb-2">
        <span>Celkové skóre u stolu (Cíl: 4 000 b)</span>
        <span id="playerCount">2 hráči</span>
      </div>
      <div id="scoreboardList" class="grid grid-cols-2 sm:grid-cols-4 gap-2"></div>
    </div>
  </div>

  <script>
    (function() {
      var DICE_SYMBOLS = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
      var state = {
        dice: [1, 2, 3, 4, 5, 6],
        selected: [],
        banked: [],
        turnPoints: 0,
        isRolled: false,
        scores: {}
      };

      var diceContainer = document.getElementById('diceContainer');
      var rollBtn = document.getElementById('rollBtn');
      var bankBtn = document.getElementById('bankBtn');
      var bustAlert = document.getElementById('bustAlert');
      var bustNextBtn = document.getElementById('bustNextBtn');
      var phaseIndicator = document.getElementById('phaseIndicator');

      function calculatePoints(diceValues) {
        var counts = {};
        for (var i = 1; i <= 6; i++) counts[i] = 0;
        diceValues.forEach(function(v) { counts[v] = (counts[v] || 0) + 1; });

        var pts = 0;
        // 1-6 straight
        if ([1,2,3,4,5,6].every(function(n) { return counts[n] === 1; })) {
          return 1500;
        }

        // Trios & multiples
        for (var val = 1; val <= 6; val++) {
          var c = counts[val];
          if (c >= 3) {
            var base = (val === 1) ? 1000 : val * 100;
            if (c === 3) pts += base;
            else if (c === 4) pts += base * 2;
            else if (c === 5) pts += base * 4;
            else if (c === 6) pts += base * 8;
            counts[val] = 0;
          }
        }

        // Single 1s and 5s
        pts += counts[1] * 100;
        pts += counts[5] * 50;

        return pts;
      }

      function renderDice() {
        diceContainer.innerHTML = '';
        state.dice.forEach(function(val, idx) {
          var isSelected = state.selected.indexOf(idx) !== -1;
          var btn = document.createElement('button');
          btn.className = 'w-14 h-14 rounded-2xl flex items-center justify-center text-4xl shadow-lg transition-all ' +
            (isSelected
              ? 'bg-amber-500 text-slate-950 scale-105 ring-4 ring-amber-400/30'
              : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700');
          btn.textContent = DICE_SYMBOLS[val] || val;
          btn.disabled = !state.isRolled;
          btn.onclick = function() { toggleSelect(idx); };
          diceContainer.appendChild(btn);
        });

        document.getElementById('bankedPoints').textContent = state.turnPoints + ' b';
        document.getElementById('selectedPoints').textContent = calculateSelected() + ' b';
        document.getElementById('diceSummary').textContent = 'V ruce: ' + state.dice.length + ' kostek';
        rollBtn.disabled = state.isRolled && state.selected.length === 0;
        bankBtn.disabled = (state.turnPoints + calculateSelected()) === 0;
      }

      function calculateSelected() {
        var selectedVals = state.selected.map(function(idx) { return state.dice[idx]; });
        return calculatePoints(selectedVals);
      }

      function toggleSelect(idx) {
        var pos = state.selected.indexOf(idx);
        if (pos === -1) {
          state.selected.push(idx);
        } else {
          state.selected.splice(pos, 1);
        }
        renderDice();
      }

      rollBtn.onclick = function() {
        if (state.selected.length > 0) {
          state.turnPoints += calculateSelected();
          var remaining = [];
          for (var i = 0; i < state.dice.length; i++) {
            if (state.selected.indexOf(i) === -1) {
              remaining.push(state.dice[i]);
            }
          }
          state.dice = remaining.length === 0 ? [1,2,3,4,5,6] : remaining;
          state.selected = [];
        }

        // Roll
        state.isRolled = true;
        phaseIndicator.textContent = 'Fáze 2: Výběr bodovaných kostek';
        bustAlert.classList.add('hidden');

        for (var d = 0; d < state.dice.length; d++) {
          state.dice[d] = Math.floor(Math.random() * 6) + 1;
        }

        // Check Farkle / Bust
        var possiblePoints = calculatePoints(state.dice);
        if (possiblePoints === 0) {
          bustAlert.classList.remove('hidden');
          rollBtn.disabled = true;
          bankBtn.disabled = true;
          phaseIndicator.textContent = 'ZKÁZA! Tah ztracen';
        }

        renderDice();
        sync();
      };

      bankBtn.onclick = function() {
        bankAndEndTurn();
      };

      bustNextBtn.onclick = function() {
        state.turnPoints = 0;
        state.selected = [];
        state.isRolled = false;
        state.dice = [1, 2, 3, 4, 5, 6];
        bustAlert.classList.add('hidden');
        sync();
        if (window.Deskoverz) {
          window.Deskoverz.nextTurn();
        }
      };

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
          var isCurrent = window.Deskoverz && window.Deskoverz.activePlayerId === p.id;
          var card = document.createElement('div');
          card.className = 'p-2 rounded-lg border ' + (isCurrent ? 'bg-amber-500/10 border-amber-500/40' : 'bg-slate-950 border-slate-800');
          card.innerHTML = '<div class="flex items-center justify-between"><span class="font-semibold text-slate-200 truncate">' + p.username + '</span>' +
            (isCurrent ? '<span class="text-[9px] bg-amber-400 text-slate-950 px-1 rounded font-bold">NA TAHU</span>' : '') +
            '</div><div class="text-sm font-mono font-bold text-amber-400 mt-1">' + score + ' b</div>';
          list.appendChild(card);
        });
      }

      // SDK listeners
      if (window.Deskoverz) {
        window.Deskoverz.onStateChange(function(remoteState) {
          if (remoteState && remoteState.kcd_farkle) {
            var kcd = remoteState.kcd_farkle;
            if (kcd.scores) state.scores = kcd.scores;
            renderScoreboard();
          }
        });

        window.Deskoverz.onTurnChange(function(turnId) {
          var players = window.Deskoverz.players || [];
          var active = players.find(function(p) { return p.id === turnId; });
          document.getElementById('activePlayerDisplay').textContent = 'Na tahu: ' + (active ? active.username : 'Hráč');
          renderScoreboard();
        });
      }

      renderDice();
      renderScoreboard();
    })();
  </script>
</body>
</html>`;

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
          <span class="text-xs font-semibold text-amber-600">Žaludy</span>
        </button>
      </div>
    </div>

    <!-- Special Action Cards tracker -->
    <div class="grid grid-cols-2 gap-3">
      <div class="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-slate-200">Sedma (+2 karty)</span>
          <span id="penaltyCardsCount" class="text-xs font-mono font-bold text-rose-400">0 karet</span>
        </div>
        <div class="flex items-center gap-2">
          <button onclick="addPenalty(2)" class="flex-1 bg-slate-800 hover:bg-slate-700 text-xs py-1.5 rounded-lg border border-slate-700">
            +2 karty
          </button>
          <button onclick="clearPenalty()" class="bg-slate-800 hover:bg-slate-700 text-xs px-2.5 py-1.5 rounded-lg border border-slate-700 text-slate-400">
            Vzato
          </button>
        </div>
      </div>

      <div class="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold text-slate-200">Eso (Stojíš)</span>
          <span class="text-xs text-amber-400">Předat tah</span>
        </div>
        <button onclick="triggerSkip()" class="w-full bg-slate-800 hover:bg-slate-700 text-xs py-1.5 rounded-lg border border-slate-700 text-amber-300">
          Hráč stojí (Přeskočit)
        </button>
      </div>
    </div>
  </div>

  <script>
    var currentPenalty = 0;

    function setSuit(suitKey, label, classes) {
      var badge = document.getElementById('currentSuitBadge');
      badge.textContent = label;
      badge.className = 'text-xs font-bold px-2.5 py-1 rounded-lg border ' + classes;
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
</html>`;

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

    <!-- Betting Controls -->
    <div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
      <span class="text-xs font-bold uppercase tracking-wider text-slate-400 block">Sázkové akce hráče</span>
      <div class="grid grid-cols-3 gap-2">
        <button onclick="bet(50)" class="bg-slate-800 hover:bg-slate-700 border border-slate-700 p-2.5 rounded-xl font-bold text-xs text-white">
          + 50 $
        </button>
        <button onclick="bet(100)" class="bg-slate-800 hover:bg-slate-700 border border-slate-700 p-2.5 rounded-xl font-bold text-xs text-white">
          + 100 $
        </button>
        <button onclick="bet(250)" class="bg-slate-800 hover:bg-slate-700 border border-slate-700 p-2.5 rounded-xl font-bold text-xs text-white">
          + 250 $
        </button>
      </div>
      <button onclick="resetPot()" class="w-full bg-slate-950 hover:bg-rose-950/40 border border-slate-800 hover:border-rose-500/30 text-rose-300 text-xs py-2 rounded-xl transition-colors">
        Vybrat pot & Začít nové kolo
      </button>
    </div>
  </div>

  <script>
    var STAGES = ['Pre-Flop', 'Flop', 'Turn', 'River', 'Showdown'];
    var currentStageIdx = 0;
    var pot = 0;
    var currentBet = 20;

    function render() {
      document.getElementById('stageDisplay').textContent = 'Fáze: ' + STAGES[currentStageIdx];
      document.getElementById('potDisplay').textContent = pot + ' $';
      document.getElementById('currentBetDisplay').textContent = currentBet + ' $';
    }

    function bet(amount) {
      pot += amount;
      currentBet = amount;
      render();
      if (window.Deskoverz) {
        window.Deskoverz.setState({ poker: { pot: pot, currentBet: currentBet, stage: STAGES[currentStageIdx] } });
      }
    }

    function resetPot() {
      pot = 0;
      currentBet = 20;
      currentStageIdx = 0;
      render();
      if (window.Deskoverz) {
        window.Deskoverz.setState({ poker: { pot: 0, currentBet: 20, stage: 'Pre-Flop' } });
      }
    }

    document.getElementById('nextStageBtn').onclick = function() {
      currentStageIdx = (currentStageIdx + 1) % STAGES.length;
      render();
      if (window.Deskoverz) {
        window.Deskoverz.setState({ poker: { pot: pot, currentBet: currentBet, stage: STAGES[currentStageIdx] } });
        window.Deskoverz.nextTurn();
      }
    };

    if (window.Deskoverz) {
      window.Deskoverz.onStateChange(function(st) {
        if (st && st.poker) {
          pot = st.poker.pot || 0;
          currentBet = st.poker.currentBet || 20;
          render();
        }
      });
    }

    render();
  </script>
</body>
</html>`;

export async function seedPlugins() {
  console.log('  -> Seeding community UI plugins for Prší, Poker and Kostky...');

  // Find author user
  const author =
    (await prisma.user.findFirst({ where: { username: 'honza_deskovkar' } })) ||
    (await prisma.user.findFirst());

  if (!author) {
    console.log('     ⚠️ No author user found, skipping plugin seed.');
    return;
  }

  // 1. Prší Game & Plugin
  const prsiGame = await prisma.game.findFirst({
    where: { title: 'Prší' },
  });

  if (prsiGame) {
    const existingPrsi = await prisma.plugin.findFirst({
      where: { name: 'Asistent pro karetní hru Prší' },
    });

    const prsiPluginData = {
      name: 'Asistent pro karetní hru Prší',
      description:
        'Interaktivní herní plugin pro tradiční české Prší: sledování tahů hráčů u stolu, volba barvy po zahrání Svrška a evidence trestných karet (Sedma, Eso).',
      version: '1.2.0',
      gameId: prsiGame.id,
      authorId: author.id,
      status: 'APPROVED' as const,
      uiSchema: {
        html: PRSI_MINIAPP_HTML,
      },
      defaultState: {
        prsi_suit: 'hearts',
        prsi_penalty: 0,
      },
    };

    if (existingPrsi) {
      await prisma.plugin.update({
        where: { id: existingPrsi.id },
        data: prsiPluginData,
      });
      console.log('     ✓ Updated Prší plugin');
    } else {
      await prisma.plugin.create({
        data: prsiPluginData,
      });
      console.log('     ✓ Seeded Prší plugin');
    }
  }

  // 2. Poker Game & Plugin
  const pokerGame = await prisma.game.findFirst({
    where: { title: 'Poker' },
  });

  if (pokerGame) {
    const existingPoker = await prisma.plugin.findFirst({
      where: { name: 'Pokerový stůl a sázkový manažer' },
    });

    const pokerPluginData = {
      name: 'Pokerový stůl a sázkový manažer',
      description:
        'Digitální pokerový asistent pro Texas Hold\'em: sledování fází sázení (Pre-Flop až Showdown), správa společného banku (potu) a sázek u stolu.',
      version: '1.0.0',
      gameId: pokerGame.id,
      authorId: author.id,
      status: 'APPROVED' as const,
      uiSchema: {
        html: POKER_MINIAPP_HTML,
      },
      defaultState: {
        poker: {
          pot: 0,
          currentBet: 20,
          stage: 'Pre-Flop',
        },
      },
    };

    if (existingPoker) {
      await prisma.plugin.update({
        where: { id: existingPoker.id },
        data: pokerPluginData,
      });
      console.log('     ✓ Updated Poker plugin');
    } else {
      await prisma.plugin.create({
        data: pokerPluginData,
      });
      console.log('     ✓ Seeded Poker plugin');
    }
  }

  // 3. Kostky Game & Plugin
  const kostkyGame = await prisma.game.findFirst({
    where: { title: 'Kostky' },
  });

  if (kostkyGame) {
    const existingKostky = await prisma.plugin.findFirst({
      where: { name: 'Asistent pro hru v kostky' },
    });

    const kostkyPluginData = {
      name: 'Asistent pro hru v kostky',
      description:
        'Digitální hra v kostky podle Kingdom Come: Deliverance (Farkle): hod 6 kostkami naráz, postupné odkládání bodovaných kombinací, animace a zápis bodů.',
      version: '1.2.0',
      gameId: kostkyGame.id,
      authorId: author.id,
      status: 'APPROVED' as const,
      uiSchema: {
        html: KCD_FARKLE_MINIAPP_HTML,
      },
      defaultState: {
        kcd_farkle: {
          dice: [1, 2, 3, 4, 5, 6],
          banked: [],
          turnPoints: 0,
          scores: {},
        },
      },
    };

    if (existingKostky) {
      await prisma.plugin.update({
        where: { id: existingKostky.id },
        data: kostkyPluginData,
      });
      console.log('     ✓ Updated Kostky plugin');
    } else {
      await prisma.plugin.create({
        data: kostkyPluginData,
      });
      console.log('     ✓ Seeded Kostky plugin');
    }
  }

  // Clean up any other plugins not matching these 3
  const allowedPluginNames = [
    'Asistent pro karetní hru Prší',
    'Pokerový stůl a sázkový manažer',
    'Asistent pro hru v kostky',
  ];
  await prisma.plugin.deleteMany({
    where: { name: { notIn: allowedPluginNames } },
  });

  console.log('  ✅ Plugins seeded successfully with pure HTML gaming plugins.\n');
}

if (process.argv[1]?.includes('plugins.seed')) {
  seedPlugins()
    .then(() => prisma.$disconnect())
    .catch((err) => {
      console.error(err);
      prisma.$disconnect();
      process.exit(1);
    });
}

