/**
 * Helper: Generate structured AI Prompt for Mini Apps
 */
export function buildMiniAppAiPrompt(gameTitle: string, userIdea: string, features: string[] = []): string {
  const featuresText = features && features.length > 0 ? `\nPožadované prvky:\n- ${features.join('\n- ')}` : ''
  const customReq = userIdea.trim() ? `\nSpecifické požadavky a herní logika:\n${userIdea.trim()}` : ''

  return `Jsi seniorní UI/UX designér a vývojář interaktivních herních pluginů pro českou platformu deskových her Deskoverz.
Tvým úkolem je vytvořit kompletní, plně funkční a vizuálně prémiový herní plugin pro deskovou hru: "${gameTitle}".
${customReq}${featuresText}

--- 1. KONTEXT ROZLOŽENÍ STRÁNKY (CO UŽ ZOBRAZUJE PLATFORMA A CO NEDUBLOVAT) ---
Herní plugin se vykresluje v hlavní levé scéně herního stolu jako nativní součást stránky.
Samotná stránka Deskoverz již kolem pluginu zobrazuje:
- Horní lištu stolu s názvem hry, číslem kola ("Kolo X"), hráčem na tahu ("Na tahu X") a cílovým skóre ("Cíl X").
- Pravý postranní panel s videohovorem, kartou "Hráči a skóre" (kde je seznam všech hráčů, jejich body, ukazatel postupu a označení "NA TAHU") a chatem u stolu.

PROTO V PLUGINU PLATÍ:
- NEVYTVÁŘEJ duplicitní tabulku všech hráčů se skóre ani vlastní chat nebo seznam připojených hráčů!
- Zaměř 100 % prostoru pluginu na samotnou INTERAKTIVNÍ HERNÍ PLOCHU (kostky, karty, herní desku, žetony, odpočty a akční tlačítka aktuálního tahu).

--- 2. VIZUÁLNÍ DESIGN A STYLY (PŘESNÝ VZHLED DESKOVERZ) ---
1. VÝSTUP MUSÍ BÝT JEDEN SAMOSTATNÝ HTML SOUBOR (obsahující HTML, Tailwind CSS a čistý JavaScript).
2. V hlavičce <head> použij Tailwind CSS a metadata pro automatické vyplnění formuláře:
   <title>${gameTitle} – Herní plugin</title>
   <meta name="description" content="Interaktivní herní plán a asistent pro hru ${gameTitle}" />
   <meta name="game" content="${gameTitle}" />
   <script src="https://cdn.tailwindcss.com"></script>
3. Struktura rozložení pluginu (vzor nativní herní plochy):
   - Tělo stránky: <body class="bg-transparent text-slate-100 m-0 p-0 overflow-hidden select-none font-sans">
   - Hlavní obal: <div class="w-full space-y-4"> (nikdy nepoužívej úzký max-w-md/2xl ani vnější rámeček kolem celého body).
   - Horní stavová hlavička tahu: vlevo malý jantarový nadpis aktuální fáze (např. text-[11px] font-bold uppercase tracking-wider text-amber-400 "FÁZE 1") a pod ním hlavní instrukce (text-lg font-bold text-white, např. "Vyberte bodované kostky"). Vpravo 2–3 kompaktní pilulky se statistikou aktuálního tahu (rounded-xl border border-slate-800 bg-[#121723] px-3.5 py-2 text-center, popisek text-[10px] uppercase text-slate-400 a hodnota text-base font-extrabold text-emerald-400 / text-amber-400 / text-white).
   - Středová herní aréna: velká, vzdušná tmavá plocha (min-h-[340px] rounded-2xl border border-slate-800/80 bg-[#0a0e17] p-6 flex flex-col items-center justify-center relative) s jemným radiálním podsvícením uprostřed, kde jsou vykresleny velké interaktivní herní prvky (kostky, karty, pole, žetony) a dole nenápadná nápověda (text-xs text-slate-500).
   - Spodní akční lišta: mřížka 2 velkých tlačítek vedle sebe (grid grid-cols-1 sm:grid-cols-2 gap-3). Primární akce v jantarové (rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-3.5 px-6 text-sm transition) a sekundární/potvrzovací akce v tmavé zelené (rounded-xl border border-emerald-500/30 bg-emerald-950/40 hover:bg-emerald-900/50 text-emerald-300 font-bold py-3.5 px-6 text-sm transition).

--- 3. BEZPEČNOSTNÍ SANDBOX A POVOLENÉ TECHNOLOGIE ---
Plugin běží v izolovaném iframe s přísnou Content Security Policy (connect-src 'none'):
- NEPOUŽÍVEJ fetch(), XMLHttpRequest, WebSocket, localStorage ani sessionStorage (v sandboxu nejsou dostupné a vyhodí chybu).
- Zvukové efekty generuj čistě pomocí vestavěného Web Audio API (AudioContext + OscillatorNode), žádné externí MP3 soubory.
- Grafiku (kostky, karty, ikony) kresli pomocí čistého inline SVG nebo stylovaných HTML/Tailwind prvků.

--- 4. SYNCHRONIZACE S HERNÍM STOLEM A POSTRANNÍM PANELEM (SDK window.Deskoverz) ---
Pro komunikaci se stolem a automatickou aktualizaci horní lišty stolu ("Kolo", "Na tahu", "Cíl") i pravého panelu ("Hráči a skóre") používej objekt \`window.Deskoverz\`:
- \`window.Deskoverz.state\`: objekt se sdíleným stavem hry.
- \`window.Deskoverz.setState(novyStav)\`: uloží a reálně synchronizuje stav všem hráčům u stolu.
  DŮLEŽITÉ: Aby horní lišta stolu a pravý panel "Hráči a skóre" automaticky ukazovaly aktuální body a hráče na tahu, ukládej do stavu tyto klíče:
  \`window.Deskoverz.setState({ round: cisloKola, activePlayerId: idHraceNaTahu, targetScore: ciloveSkore, scores: { [playerId]: bodyHrace }, ...dalsiStavPluginu })\`
- \`window.Deskoverz.nextTurn()\`: předá tah dalšímu hráči u stolu.
- \`window.Deskoverz.saveScore(score, isWinner)\`: zapíše výsledek hry.
- \`window.Deskoverz.players\`: pole hráčů u stolu \`[{ id, username, role }]\`. Pokud je pole při testování nanečisto prázdné, vytvoř si záložní pole 2 lokálních hráčů, aby šel plugin plně otestovat i v náhledu!
- \`window.Deskoverz.currentUser\`: aktuálně přihlášený uživatel \`{ id, username, role }\`.
- \`window.Deskoverz.onStateChange(function(state) { ... })\`: callback volaný při každé změně stavu od spoluhráčů.

Vygeneruj nyní kompletní, okamžitě spustitelný a vizuálně vyladěný HTML kód:`
}

export interface ParsedAppResult {
  success: boolean
  error?: string
  data?: {
    name: string
    description: string
    version: string
    gameTitle?: string
    html: string
  }
}

/**
 * Parses and extracts metadata from raw HTML or markdown-wrapped HTML.
 */
export function parseMiniAppInput(rawInput: string): ParsedAppResult {
  let cleaned = rawInput.trim()

  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:html)?\s*/i, '').replace(/\s*```$/i, '').trim()
  }

  if (!cleaned) {
    return { success: false, error: 'Zadaný kód je prázdný.' }
  }

  // Parse HTML
  if (/<(!DOCTYPE|html|head|body|div|script)/i.test(cleaned)) {
    const titleMatch = /<title[^>]*>(.*?)<\/title>/i.exec(cleaned)
    const name = titleMatch ? titleMatch[1].trim() : ''

    const descMatch = /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i.exec(cleaned)
    const description = descMatch ? descMatch[1].trim() : ''

    const verMatch = /<meta[^>]+name=["']version["'][^>]+content=["']([^"']+)["']/i.exec(cleaned)
    const version = verMatch ? verMatch[1].trim() : '1.0.0'

    const gameMatch = /<meta[^>]+name=["']game["'][^>]+content=["']([^"']+)["']/i.exec(cleaned)
    const gameTitle = gameMatch ? gameMatch[1].trim() : ''

    return {
      success: true,
      data: {
        name: name || '',
        description: description || '',
        version: version || '1.0.0',
        gameTitle,
        html: cleaned,
      },
    }
  }

  return {
    success: false,
    error: 'Vložený obsah není platný HTML dokument. Ujistěte se, že kód obsahuje značky <!DOCTYPE html> nebo <html>.',
  }
}

