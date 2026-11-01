/**
 * Helper: Generate structured AI Prompt for Mini Apps
 */
export function buildMiniAppAiPrompt(gameTitle: string, userIdea: string, features: string[]): string {
  const featuresText = features.length > 0 ? `\nPožadované funkce:\n- ${features.join('\n- ')}` : ''
  const customReq = userIdea.trim() ? `\nPožadavky a herní logika:\n${userIdea.trim()}` : ''

  return `Jsi specializovaný vývojář interaktivních herních pluginů pro českou platformu deskových her Deskoverz.
Tvým úkolem je vytvořit kompletní, plně funkční a graficky působivý herní plugin pro deskovou hru: "${gameTitle}".
${customReq}${featuresText}

--- TECHNICKÁ SPECIFIKACE HERNÍHO PLUGINU PRO DESKOVERZ ---
1. VÝSTUP MUSÍ BÝT POUZE ČISTÝ HTML SOUBOR (obsahující HTML, Tailwind CSS a JavaScript).
2. Pro styly použij Tailwind CSS:
   <script src="https://cdn.tailwindcss.com"></script>
3. Barevné schéma: tmavé téma (bg-slate-950, text-slate-100, akcenty amber-400 / emerald-400).
4. Rozhraní může obsahovat libovolné vícekrokové fáze (např. Fáze 1: Hod kostkami / lízání, Fáze 2: Výběr karet / akcí, Fáze 3: Vyhodnocení a skóre).

--- KOMUNIKACE S HERNÍM STOLEM (SDK window.Deskoverz) ---
Herní plugin běží u herního stolu a komunikuje s ostatními hráči přes objekt "window.Deskoverz":
- window.Deskoverz.state: aktuální sdílený stav hry (synchronizovaný mezi všemi hráči).
- window.Deskoverz.setState(novyStav): synchronizuje změnu stavu se všemi hráči u stolu v reálném čase.
- window.Deskoverz.nextTurn(): posune tah na dalšího hráče u stolu.
- window.Deskoverz.saveScore(score, isWinner): uloží konečné skóre nebo označí vítěze.
- window.Deskoverz.players: pole hráčů u stolu [{ id, username, role }].
- window.Deskoverz.activePlayerId: ID hráče, který je právě na tahu.
- window.Deskoverz.onStateChange(function(state) { ... }): poslech na změnu stavu od jiného hráče.
- window.Deskoverz.onTurnChange(function(activePlayerId) { ... }): poslech na změnu tahu.

Vygeneruj nyní kompletní validní HTML kód:`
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

