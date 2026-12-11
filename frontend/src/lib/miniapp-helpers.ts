export interface MiniAppPromptOptions {
  gameTitle: string
  userIdea?: string
  pluginName?: string
  pluginDescription?: string
  minPlayers?: number | null
  maxPlayers?: number | null
  category?: string | null
  features?: string[]
}

export function buildMiniAppAiPrompt(options: MiniAppPromptOptions): string
export function buildMiniAppAiPrompt(
  gameTitle: string,
  userIdea?: string,
  features?: string[]
): string
/**
 * Builds a structured AI prompt aligned with the Deskoverz Mini App sandbox and SDK.
 */
export function buildMiniAppAiPrompt(
  gameTitleOrOptions: string | MiniAppPromptOptions,
  userIdea = '',
  features: string[] = []
): string {
  const opts: MiniAppPromptOptions =
    typeof gameTitleOrOptions === 'string'
      ? { gameTitle: gameTitleOrOptions, userIdea, features }
      : gameTitleOrOptions

  const title = opts.gameTitle.trim() || 'Zvolená desková hra'
  const pluginTitle = opts.pluginName?.trim() || `${title} – Herní plugin`
  const pluginDesc =
    opts.pluginDescription?.trim() || `Interaktivní herní plán a asistent pro hru ${title}`
  const playerRange =
    opts.minPlayers && opts.maxPlayers ? `${opts.minPlayers}–${opts.maxPlayers} hráčů` : null

  const contextLines = [
    `- Desková hra: "${title}"`,
    playerRange ? `- Počet hráčů: ${playerRange}` : null,
    opts.category ? `- Kategorie: ${opts.category}` : null,
    opts.pluginName?.trim() ? `- Požadovaný název pluginu: "${pluginTitle}"` : null,
    opts.pluginDescription?.trim() ? `- Stručný popis: ${pluginDesc}` : null,
  ]
    .filter(Boolean)
    .join('\n')

  const featuresBlock =
    opts.features && opts.features.length > 0
      ? `\nPožadované herní prvky:\n- ${opts.features.join('\n- ')}`
      : ''
  const customBlock = opts.userIdea?.trim()
    ? `\nSpecifické požadavky a herní logika od autora:\n${opts.userIdea.trim()}`
    : ''

  return `Jsi seniorní UI/UX designér a vývojář interaktivních webových herních pluginů pro českou deskoherní platformu Deskoverz.
Vytvoř kompletní, okamžitě spustitelný a vizuálně vyladěný herní plugin v češtině.

--- 1. CÍLOVÁ HRA A ZADÁNÍ ---
${contextLines}${featuresBlock}${customBlock}

--- 2. KONTEXT HERNÍHO STOLU DESKOVERZ (CO NEDUBLOVAT) ---
Plugin běží v levé hlavní scéně herního stolu jako jeho přirozená součást.
Samotná stránka Deskoverz již kolem pluginu zobrazuje:
- Horní lištu stolu s názvem hry, číslem kola ("Kolo X"), hráčem na tahu ("Na tahu X") a cílovým skóre ("Cíl X").
- Pravý postranní panel s videohovorem, kartou "Hráči a skóre" (seznam hráčů, body, ukazatel postupu, označení aktivního hráče) a chatem u stolu.

PROTO V PLUGINU:
- NEVYTVÁŘEJ duplicitní tabulku všech hráčů se skóre, vlastní chat ani seznam připojených účastníků.
- Věnuj 100 % plochy samotné interaktivní herní scéně (deska, kostky, karty, žetony, fáze tahu a ovládací prvky).

--- 3. VIZUÁLNÍ DESIGN, RESPONZIVITA A AUTO-VÝŠKA ---
1. Výstup musí být JEDEN samostatný HTML5 dokument (HTML + Tailwind CSS + čistý JavaScript bez externích buildů).
2. Hlavička <head> musí obsahovat metadata pro automatické načtení formulářem a Tailwind CSS:
   <meta charset="UTF-8">
   <meta name="viewport" content="width=device-width, initial-scale=1.0">
   <title>${pluginTitle}</title>
   <meta name="description" content="${pluginDesc}">
   <meta name="version" content="1.0.0">
   <meta name="game" content="${title}">
   <script src="https://cdn.tailwindcss.com"></script>
3. Pravidla rozložení (iframe se automaticky roztahuje podle výšky obsahu přes ResizeObserver):
   - <body class="bg-transparent text-slate-100 m-0 p-0 select-none font-sans antialiased">
   - Hlavní obal <div class="w-full space-y-4"> bez úzkých limitů typu max-w-md a bez vnějšího rámečku kolem celého body.
   - ZÁKAZ POUŽITÍ h-screen, min-h-screen nebo 100vh (rozbíjí automatický výpočet výšky iframe).
   - Designová paleta Deskoverz: hlavička fáze tahu v jantarové (text-amber-400) + kompaktní statistiky aktuálního tahu (bg-[#121723] border-slate-800), herní aréna (min-h-[340px] rounded-2xl border border-slate-800/80 bg-[#0a0e17] p-4 sm:p-6), spodní akční tlačítka (primární bg-amber-500 text-slate-950, potvrzovací v emerald).
   - Ovládání musí být pohodlné i na mobilu (dostatečně velké dotykové plochy, přehledná nápověda k aktuální akci).

--- 4. KOMPLETNÍ SPECIFIKACE SDK (window.Deskoverz) ---
Veškerá synchronizace se stolem probíhá přes objekt \`window.Deskoverz\`:
- Vlastnosti ke čtení:
  - \`state\`: sdílený stav hry (plain JSON objekt).
  - \`players\`: pole připojených hráčů \`[{ id, username, role }]\` (může dorazit až po události synchronizace).
  - \`currentUser\`: aktuální uživatel \`{ id, username, role }\` nebo \`null\`.
  - \`activePlayerId\`: ID hráče, který je právě na tahu podle serveru stolu.
  - \`isHost\`: boolean (zda je aktuální hráč hostitelem stolu).
  - \`isPaused\`: boolean (zda hostitel hru pozastavil).
  - \`readOnly\`: boolean (true pro diváky nebo u již ukončeného stolu — v tom případě nesmí jít nic měnit).
- Metody:
  - \`setState(novyStavNeboFunkce)\`: sloučí změny do sdíleného stavu a rozešle je ostatním hráčům (podporuje i updater funkci \`prev => ({ ... })\`).
  - \`nextTurn()\`: předá tah dalšímu hráči u stolu a automaticky posune počítadlo kol.
  - \`saveScore(score, isWinner)\`: zapíše finální nebo průběžné skóre aktuálního hráče pro tabulku výsledků.
  - \`onStateChange(cb)\`, \`onTurnChange(cb)\`, \`onPlayersChange(cb)\`: registrace posluchačů (každá vrací funkci pro odhlášení).
- Rezervované klíče pro automatickou integraci s horní lištou a bočním panelem:
  - Ukládej přes \`setState\`: \`{ round: cisloKola, targetScore: ciloveSkore, scores: { [playerId]: body }, ...vlastniStavHry }\`.
  - DŮLEŽITÉ: Při běžícím herním stole NIKDY nepřepisuj \`activePlayerId\` uvnitř \`setState\`, pokud používáš \`nextTurn()\`, aby nedošlo k rozsynchronizování tahu mezi hlavičkou stolu a pluginem!
- Limit velikosti stavu:
  - Celý serializovaný stav \`state\` musí zůstat pod 64 KB (větší objekty jsou z bezpečnostních důvodů zahozeny). Neukládej do stavu dlouhou historii tahů — maximálně posledních 10–15 záznamů a jen čistá JSON data.

--- 5. MULTIPLAYER LOGIKA, SKRYTÉ INFORMACE A REŽIM NÁHLEDU ---
1. Dynamické čtení hráčů: Nikdy si \`window.Deskoverz.players\` neukládej jednorázově při startu do statické konstanty. Použij pomocnou funkci \`getPlayers()\`:
   - Pokud \`window.Deskoverz?.players?.length > 0\`, pracuj se skutečnými hráči ze stolu a na změny reaguj v \`onStateChange\`, \`onTurnChange\` i \`onPlayersChange\`.
   - Pokud je \`players\` prázdné (samostatný náhled před schválením), vytvoř záložní 2 lokální hráče (hot-seat) a vlastní lokální přepínání tahu.
2. Kontrola tahu a oprávnění:
   - U živého stolu povol herní akce pouze tehdy, když \`!Deskoverz.readOnly && !Deskoverz.isPaused\` a zároveň je na tahu aktuální hráč (\`!Deskoverz.activePlayerId || !Deskoverz.currentUser || Deskoverz.activePlayerId === Deskoverz.currentUser.id\`).
   - Pokud hraje jiný hráč, akční tlačítka zablokuj a srozumitelně zobraz stav (např. "Na tahu je [jméno]...").
   - Při \`isPaused === true\` zobraz jasnou překryvnou informaci "Hra je pozastavena" a zablokuj tahové akce.
3. Skryté karty / tajné informace:
   - Pokud hra pracuje s kartami v ruce nebo tajnými žetony, ukládej je podle ID hráče (např. \`hands[playerId]\`) a v rozhraní zobrazuj lícem nahoru POUZE karty patřící \`currentUser.id\` (u ostatních ukaž jen počet karet / rub).
4. Inicializace hry:
   - Počáteční rozložení (balíček, startovní zdroje) generuj až tehdy, když sdílený \`state\` ještě neobsahuje klíč hry (ideálně pouze pokud je uživatel hostitel nebo v lokálním náhledu).

--- 6. BEZPEČNOSTNÍ SANDBOX A PRAVIDLA PRO SCHVÁLENÍ ---
Plugin běží v izolovaném sandboxu s \`connect-src 'none'\` a statickým bezpečnostním skenerem:
- STRICTNĚ ZAKÁZÁNO: Nikde v kódu (ani v komentářích nebo záložních větvích) nepoužívej \`fetch\`, \`XMLHttpRequest\`, \`WebSocket\`, \`localStorage\`, \`sessionStorage\`, \`document.cookie\`, \`window.open\`, \`top.location\` ani \`parent.location\`.
- Povolené zdroje: pouze Tailwind CSS CDN (případně Google Fonts / inline SVG) a zvuky generované přes vestavěné Web Audio API (\`AudioContext\` spouštěný po kliknutí uživatele).
- Kód musí být kompletní, bez \`TODO\` a bez zástupných komentářů.

Vypiš rovnou celý hotový HTML soubor od \`<!DOCTYPE html>\` po \`</html>\`:`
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

function extractMetaContent(html: string, metaName: string): string {
  const escaped = metaName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const nameFirst = new RegExp(
    `<meta[^>]+name=["']${escaped}["'][^>]+content=["']([^"']*)["']`,
    'i'
  ).exec(html)
  if (nameFirst) return nameFirst[1].trim()

  const contentFirst = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]+name=["']${escaped}["']`,
    'i'
  ).exec(html)
  return contentFirst ? contentFirst[1].trim() : ''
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

  if (/<(!DOCTYPE|html|head|body|div|script)/i.test(cleaned)) {
    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(cleaned)
    const name = titleMatch ? titleMatch[1].trim() : ''
    const description = extractMetaContent(cleaned, 'description')
    const version = extractMetaContent(cleaned, 'version') || '1.0.0'
    const gameTitle = extractMetaContent(cleaned, 'game')

    return {
      success: true,
      data: {
        name,
        description,
        version,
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

/**
 * Copies text to clipboard with a DOM fallback when the Clipboard API is unavailable.
 */
export async function copyTextToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    document.execCommand('copy')
    document.body.removeChild(textarea)
  }
}
