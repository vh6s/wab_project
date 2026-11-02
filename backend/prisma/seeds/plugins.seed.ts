import { prisma } from '../../src/db.js';

export const KCD_FARKLE_MINIAPP_HTML = `<!DOCTYPE html>
<html lang="cs">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-transparent text-slate-100 m-0 p-0 font-sans antialiased select-none overflow-hidden">
  <div class="w-full space-y-3">
    <!-- Top Phase Indicator & Stats Pills (Mockup Layout) -->
    <div class="flex flex-wrap items-center justify-between gap-3 px-1">
      <div>
        <div id="phaseIndicator" class="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">FÁZE 1</div>
        <div id="instructionText" class="text-sm font-bold text-white">Hodit kostkami</div>
      </div>

      <div class="flex items-center gap-2">
        <div class="rounded-xl border border-slate-800 bg-[#121723] px-3.5 py-1.5 text-center min-w-[76px]">
          <div class="text-[10px] font-bold uppercase text-slate-400">ZAJIŠTĚNO</div>
          <div id="bankedPoints" class="text-xs sm:text-sm font-mono font-black text-emerald-400">0 b</div>
        </div>
        <div class="rounded-xl border border-slate-800 bg-[#121723] px-3.5 py-1.5 text-center min-w-[76px]">
          <div class="text-[10px] font-bold uppercase text-slate-400">VYBRÁNO</div>
          <div id="selectedPoints" class="text-xs sm:text-sm font-mono font-black text-amber-400">0 b</div>
        </div>
        <div class="rounded-xl border border-slate-800 bg-[#121723] px-3.5 py-1.5 text-center min-w-[64px]">
          <div class="text-[10px] font-bold uppercase text-slate-400">V RUCE</div>
          <div id="diceInHand" class="text-xs sm:text-sm font-mono font-black text-white">6</div>
        </div>
      </div>
    </div>

    <!-- Center Arena: Pure Dice Board matching user mockup -->
    <div class="min-h-[340px] sm:min-h-[390px] rounded-2xl border border-slate-800/80 bg-[#0a0e17] p-6 sm:p-8 flex flex-col items-center justify-center relative shadow-inner">
      <div id="diceContainer" class="flex flex-wrap items-center justify-center gap-3 sm:gap-5 py-4 min-h-[90px]"></div>

      <p id="hintText" class="text-xs text-slate-500 mt-4 text-center">Kliknutím kostku odložíte stranou</p>

      <!-- Bust Alert Banner -->
      <div id="bustAlert" class="hidden absolute inset-x-6 top-1/2 -translate-y-1/2 rounded-2xl bg-rose-950/90 border border-rose-500/50 p-5 text-center space-y-3 shadow-2xl backdrop-blur-md max-w-md mx-auto z-20">
        <p class="text-base font-extrabold text-rose-300">💥 ZKÁZA! Žádná bodovaná kombinace</p>
        <p class="text-xs text-rose-200/90">Všechny body z tohoto tahu propadají a tah přechází na dalšího hráče.</p>
        <button id="bustNextBtn" class="bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs px-5 py-2 rounded-xl transition-all shadow-lg active:scale-95">
          Předat tah dalšímu hráči ➔
        </button>
      </div>
    </div>

    <!-- Action Buttons matching user mockup -->
    <div id="actionControls" class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
      <button id="rollBtn" class="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm py-3 px-6 shadow-md transition-all active:scale-95 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center gap-2">
        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5" fill="currentColor"/><circle cx="16" cy="16" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="16" cy="8" r="1.5" fill="currentColor"/><circle cx="8" cy="16" r="1.5" fill="currentColor"/></svg>
        <span>Hodit kostkami</span>
      </button>

      <button id="bankBtn" class="rounded-xl border border-slate-800 bg-[#121824] hover:bg-[#182234] text-slate-300 hover:text-white font-bold text-sm py-3 px-6 transition-all active:scale-95 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center gap-2">
        <span class="text-emerald-400 font-bold text-base">✓</span>
        <span>Zapsat body</span>
      </button>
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

      // 3x3 dot grid positions for authentic dice pips
      var DOT_PATTERNS = {
        1: [4],
        2: [0, 8],
        3: [0, 4, 8],
        4: [0, 2, 6, 8],
        5: [0, 2, 4, 6, 8],
        6: [0, 2, 3, 5, 6, 8]
      };

      var diceContainer = document.getElementById('diceContainer');
      var rollBtn = document.getElementById('rollBtn');
      var bankBtn = document.getElementById('bankBtn');
      var bustAlert = document.getElementById('bustAlert');
      var bustNextBtn = document.getElementById('bustNextBtn');
      var phaseIndicator = document.getElementById('phaseIndicator');
      var instructionText = document.getElementById('instructionText');
      var bankedPoints = document.getElementById('bankedPoints');
      var selectedPoints = document.getElementById('selectedPoints');
      var diceInHand = document.getElementById('diceInHand');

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
        selectedPoints.textContent = pts + ' b';
        bankBtn.disabled = (state.turnPoints + pts) === 0;
        return pts;
      }

      function renderDice() {
        diceContainer.innerHTML = '';
        state.dice.forEach(function(val, idx) {
          var isSelected = state.selected.indexOf(idx) !== -1;
          var isBanked = state.banked.indexOf(idx) !== -1;

          var die = document.createElement('div');
          die.className = 'w-14 h-14 sm:w-16 sm:h-16 rounded-2xl grid grid-cols-3 grid-rows-3 p-2.5 sm:p-3 cursor-pointer transition-all ' +
            (isBanked ? 'bg-[#151a24] opacity-30 border border-slate-800 cursor-not-allowed' :
             isSelected ? 'bg-amber-500/15 border-2 border-amber-400 ring-2 ring-amber-400/40 scale-105 shadow-lg shadow-amber-500/20' :
             'bg-[#171d2b] hover:border-slate-600 border border-slate-800 shadow-md hover:scale-105');

          for (var i = 0; i < 9; i++) {
            var dot = document.createElement('span');
            var hasDot = DOT_PATTERNS[val] && DOT_PATTERNS[val].indexOf(i) !== -1;
            dot.className = 'flex items-center justify-center ' + (hasDot ? (isSelected ? 'bg-amber-300' : 'bg-white') + ' w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full m-auto shadow-sm' : '');
            die.appendChild(dot);
          }

          if (!isBanked && state.isRolled) {
            die.onclick = function() { toggleSelect(idx); };
          }
          diceContainer.appendChild(die);
        });

        bankedPoints.textContent = state.turnPoints + ' b';
        diceInHand.textContent = Math.max(0, state.dice.length - state.banked.length - state.selected.length);
      }

      function toggleSelect(idx) {
        var pos = state.selected.indexOf(idx);
        if (pos === -1) state.selected.push(idx);
        else state.selected.splice(pos, 1);
        calculateSelected();
        renderDice();
        sync();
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

        phaseIndicator.textContent = 'FÁZE 2';
        instructionText.textContent = 'Vyberte bodované kostky';

        var possiblePoints = calculatePoints(newDice);
        if (possiblePoints === 0) {
          bustAlert.classList.remove('hidden');
          rollBtn.disabled = true;
          bankBtn.disabled = true;
          state.turnPoints = 0;
        } else {
          bustAlert.classList.add('hidden');
          rollBtn.disabled = false;
        }

        calculateSelected();
        renderDice();
        sync();
      }

      function bankAndEndTurn() {
        var selPts = calculateSelected();
        var total = state.turnPoints + selPts;
        if (total > 0 && window.Deskoverz) {
          var user = window.Deskoverz.currentUser;
          var curId = user ? user.id : 'player';
          var curScore = (state.scores[curId] || 0) + total;
          state.scores[curId] = curScore;

          window.Deskoverz.saveScore(curScore, curScore >= 4000);

          state.turnPoints = 0;
          state.selected = [];
          state.banked = [];
          state.isRolled = false;
          state.dice = [1, 2, 3, 4, 5, 6];

          phaseIndicator.textContent = 'FÁZE 1';
          instructionText.textContent = 'Hodit kostkami';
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
              selected: state.selected,
              turnPoints: state.turnPoints,
              scores: state.scores,
              isRolled: state.isRolled
            },
            scores: state.scores,
            targetScore: 4000
          });
        }
      }

      rollBtn.onclick = roll;
      bankBtn.onclick = bankAndEndTurn;
      bustNextBtn.onclick = function() {
        bustAlert.classList.add('hidden');
        state.turnPoints = 0;
        state.selected = [];
        state.banked = [];
        state.isRolled = false;
        state.dice = [1, 2, 3, 4, 5, 6];
        phaseIndicator.textContent = 'FÁZE 1';
        instructionText.textContent = 'Hodit kostkami';
        rollBtn.disabled = false;
        sync();
        if (window.Deskoverz) window.Deskoverz.nextTurn();
      };

      if (window.Deskoverz) {
        window.Deskoverz.onStateChange(function(remoteState) {
          if (remoteState) {
            var fState = remoteState.kcd_farkle || remoteState;
            if (fState.scores) state.scores = fState.scores;
            if (fState.dice && Array.isArray(fState.dice)) {
              var isMyTurn = !window.Deskoverz.activePlayerId || !window.Deskoverz.currentUser || window.Deskoverz.activePlayerId === window.Deskoverz.currentUser.id;
              if (!isMyTurn || !state.isRolled) {
                state.dice = fState.dice;
                state.banked = fState.banked || [];
                state.selected = fState.selected || [];
                state.turnPoints = Number(fState.turnPoints) || 0;
                state.isRolled = Boolean(fState.isRolled);
                if (state.isRolled) {
                  phaseIndicator.textContent = 'FÁZE 2';
                  instructionText.textContent = isMyTurn ? 'Vyberte bodované kostky' : 'Spoluhráč vybírá kostky';
                } else {
                  phaseIndicator.textContent = 'FÁZE 1';
                  instructionText.textContent = isMyTurn ? 'Hodit kostkami' : 'Čekání na hod spoluhráče';
                }
                calculateSelected();
                renderDice();
              }
            }
          }
        });
      }

      renderDice();
      calculateSelected();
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
<body class="bg-transparent text-slate-100 m-0 p-0 font-sans select-none overflow-hidden">
  <div class="w-full space-y-3">
    <!-- Top Phase & Suit Badge -->
    <div class="flex flex-wrap items-center justify-between gap-3 px-1">
      <div>
        <div class="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">PRAVIDLO SVRŠKA</div>
        <div class="text-sm font-bold text-white">Zvolte barvu po zahrání Svrška</div>
      </div>

      <div class="flex items-center gap-2">
        <span id="currentSuitBadge" class="text-xs font-bold px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30">
          ♥️ Červené (Srdce)
        </span>
      </div>
    </div>

    <!-- Center Arena: 4 Large Suit Cards -->
    <div class="rounded-2xl border border-slate-800/80 bg-[#0a0e17] p-5 sm:p-6 space-y-4 shadow-inner">
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button type="button" onclick="setSuit('hearts', '♥️ Červené (Srdce)', 'text-rose-400 border-rose-500/40 bg-rose-500/10')" class="suit-btn flex flex-col items-center justify-center p-4 rounded-xl border border-slate-800 hover:border-rose-500/50 bg-[#121723] hover:bg-rose-500/10 transition-all hover:scale-105 active:scale-95">
          <span class="text-3xl mb-1.5">♥️</span>
          <span class="text-xs font-bold text-rose-400">Červené</span>
        </button>

        <button type="button" onclick="setSuit('leaves', '🍃 Zelené (Listy)', 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10')" class="suit-btn flex flex-col items-center justify-center p-4 rounded-xl border border-slate-800 hover:border-emerald-500/50 bg-[#121723] hover:bg-emerald-500/10 transition-all hover:scale-105 active:scale-95">
          <span class="text-3xl mb-1.5">🍃</span>
          <span class="text-xs font-bold text-emerald-400">Zelené</span>
        </button>

        <button type="button" onclick="setSuit('bells', '🔔 Kule', 'text-amber-400 border-amber-500/40 bg-amber-500/10')" class="suit-btn flex flex-col items-center justify-center p-4 rounded-xl border border-slate-800 hover:border-amber-500/50 bg-[#121723] hover:bg-amber-500/10 transition-all hover:scale-105 active:scale-95">
          <span class="text-3xl mb-1.5">🔔</span>
          <span class="text-xs font-bold text-amber-400">Kule</span>
        </button>

        <button type="button" onclick="setSuit('acorns', '🌰 Žaludy', 'text-amber-600 border-amber-700/40 bg-amber-700/10')" class="suit-btn flex flex-col items-center justify-center p-4 rounded-xl border border-slate-800 hover:border-amber-700/50 bg-[#121723] hover:bg-amber-700/10 transition-all hover:scale-105 active:scale-95">
          <span class="text-3xl mb-1.5">🌰</span>
          <span class="text-xs font-bold text-amber-500">Žaludy</span>
        </button>
      </div>

      <!-- Penalty & Skip Row -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80">
        <div class="rounded-xl border border-slate-800 bg-[#121723] p-3 space-y-2">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-slate-300">🃏 Sedmy (Trestné karty)</span>
            <span id="penaltyCardsCount" class="font-mono font-black text-amber-400">0 karet</span>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" onclick="addPenalty(2)" class="flex-1 bg-slate-800 hover:bg-slate-700 text-xs font-semibold py-2 rounded-lg border border-slate-700 text-slate-200 transition-colors">
              +2 (1 Sedma)
            </button>
            <button type="button" onclick="addPenalty(4)" class="flex-1 bg-slate-800 hover:bg-slate-700 text-xs font-semibold py-2 rounded-lg border border-slate-700 text-slate-200 transition-colors">
              +4 (2 Sedmy)
            </button>
            <button type="button" onclick="clearPenalty()" class="bg-slate-800 hover:bg-slate-700 text-xs py-2 px-3 rounded-lg border border-slate-700 text-slate-400 transition-colors">
              Reset
            </button>
          </div>
        </div>

        <div class="rounded-xl border border-slate-800 bg-[#121723] p-3 space-y-2 flex flex-col justify-between">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-slate-300">🛑 Eso (Stojíš)</span>
            <span class="text-[11px] text-slate-500">Přeskočí tah</span>
          </div>
          <button type="button" onclick="triggerSkip()" class="w-full bg-slate-800 hover:bg-slate-700 text-xs font-semibold py-2 rounded-lg border border-slate-700 text-slate-200 transition-colors">
            Zahrát Eso (Přeskočit hráče)
          </button>
        </div>
      </div>
    </div>

    <!-- Bottom Action Button -->
    <div class="pt-1">
      <button type="button" id="nextTurnBtn" class="w-full rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-3 px-6 text-sm transition-all shadow-lg active:scale-95">
        Ukončit tah / Předat dalšímu ➔
      </button>
    </div>
  </div>

  <script>
    var currentPenalty = 0;

    function setSuit(suitKey, label, badgeClass) {
      var badge = document.getElementById('currentSuitBadge');
      badge.textContent = label;
      badge.className = 'text-xs font-bold px-3 py-1.5 rounded-xl border ' + badgeClass;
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
        if (st && st.prsi_suit_label) {
          document.getElementById('currentSuitBadge').textContent = st.prsi_suit_label;
        }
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
<body class="bg-transparent text-slate-100 m-0 p-0 font-sans select-none overflow-hidden">
  <div class="w-full space-y-3">
    <!-- Top Stage & Pills -->
    <div class="flex flex-wrap items-center justify-between gap-3 px-1">
      <div>
        <div class="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">FÁZE SÁZENÍ</div>
        <div id="stageDisplay" class="text-sm font-bold text-white">Pre-Flop</div>
      </div>

      <div class="flex items-center gap-2">
        <div class="rounded-xl border border-slate-800 bg-[#121723] px-3.5 py-1.5 text-center min-w-[80px]">
          <div class="text-[10px] font-bold uppercase text-slate-400">POT</div>
          <div id="potPill" class="text-xs sm:text-sm font-mono font-black text-amber-400">0 $</div>
        </div>
        <div class="rounded-xl border border-slate-800 bg-[#121723] px-3.5 py-1.5 text-center min-w-[80px]">
          <div class="text-[10px] font-bold uppercase text-slate-400">SÁZKA</div>
          <div id="betPill" class="text-xs sm:text-sm font-mono font-black text-emerald-400">20 $</div>
        </div>
      </div>
    </div>

    <!-- Center Arena: Pot & Bet Cards -->
    <div class="rounded-2xl border border-slate-800/80 bg-[#0a0e17] p-5 sm:p-6 space-y-4 shadow-inner">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-center">
        <div class="bg-[#121723] rounded-2xl border border-slate-800 p-4">
          <p class="text-[10px] uppercase font-bold text-slate-400">Společný bank (Pot)</p>
          <p id="potDisplay" class="text-3xl font-mono font-black text-amber-400 mt-1">0 $</p>
        </div>
        <div class="bg-[#121723] rounded-2xl border border-slate-800 p-4">
          <p class="text-[10px] uppercase font-bold text-slate-400">Aktuální sázka k dorovnání</p>
          <p id="currentBetDisplay" class="text-3xl font-mono font-black text-emerald-400 mt-1">20 $</p>
        </div>
      </div>

      <!-- Quick Pot Chips -->
      <div class="bg-[#121723] border border-slate-800 rounded-xl p-3 space-y-2">
        <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Přidat žetony do banku:</span>
        <div class="grid grid-cols-4 sm:grid-cols-6 gap-2">
          <button type="button" onclick="addPot(10)" class="bg-slate-800 hover:bg-slate-700 py-2 rounded-lg text-xs font-mono font-bold text-slate-200 transition-colors">+10 $</button>
          <button type="button" onclick="addPot(50)" class="bg-slate-800 hover:bg-slate-700 py-2 rounded-lg text-xs font-mono font-bold text-slate-200 transition-colors">+50 $</button>
          <button type="button" onclick="addPot(100)" class="bg-slate-800 hover:bg-slate-700 py-2 rounded-lg text-xs font-mono font-bold text-slate-200 transition-colors">+100 $</button>
          <button type="button" onclick="addPot(500)" class="bg-slate-800 hover:bg-slate-700 py-2 rounded-lg text-xs font-mono font-bold text-slate-200 transition-colors">+500 $</button>
          <button type="button" onclick="raiseBet(50)" class="bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 py-2 rounded-lg text-xs font-bold transition-colors">Zvýšit</button>
          <button type="button" onclick="resetPot()" class="bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 py-2 rounded-lg text-xs font-bold transition-colors">Vybrat</button>
        </div>
      </div>
    </div>

    <!-- Action Buttons -->
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
      <button type="button" onclick="callBet()" class="rounded-xl border border-emerald-500/30 bg-emerald-950/40 hover:bg-emerald-900/50 text-emerald-300 font-bold text-sm py-3 px-6 shadow-lg transition-all active:scale-95">
        ✓ Dorovnat sázku
      </button>

      <button type="button" id="nextStageBtn" class="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm py-3 px-6 shadow-lg transition-all active:scale-95">
        Další kolo sázek ➔
      </button>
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

    function raiseBet(val) {
      currentBet += val;
      pot += val;
      updateUI();
      sync();
    }

    function callBet() {
      pot += currentBet;
      updateUI();
      sync();
      if (window.Deskoverz) window.Deskoverz.nextTurn();
    }

    function resetPot() {
      pot = 0;
      updateUI();
      sync();
    }

    function updateUI() {
      document.getElementById('potDisplay').textContent = pot + ' $';
      document.getElementById('potPill').textContent = pot + ' $';
      document.getElementById('currentBetDisplay').textContent = currentBet + ' $';
      document.getElementById('betPill').textContent = currentBet + ' $';
      document.getElementById('stageDisplay').textContent = stages[stageIdx];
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

