export interface SecurityCheckItem {
  title: string
  status: 'PASS' | 'WARN' | 'INFO'
  description: string
}

export interface SecurityScanResult {
  isSafe: boolean
  rating: 'SECURE' | 'WARNING' | 'ALERT'
  externalScripts: string[]
  externalStyles: string[]
  detectedApis: string[]
  warnings: string[]
  checks: SecurityCheckItem[]
}

/**
 * Performs static security and permission analysis on a Mini App HTML source code.
 */
export function analyzeMiniAppSecurity(html: string): SecurityScanResult {
  const content = html || ''
  const warnings: string[] = []
  const externalScripts: string[] = []
  const externalStyles: string[] = []
  const detectedApis: string[] = []

  // 1. Extract external script tags
  const scriptSrcRegex = /<script[^>]+src=["']([^"']+)["'][^>]*>/gi
  let scriptMatch: RegExpExecArray | null
  while ((scriptMatch = scriptSrcRegex.exec(content)) !== null) {
    externalScripts.push(scriptMatch[1])
  }

  // 2. Extract external stylesheet links
  const linkHrefRegex = /<link[^>]+href=["']([^"']+)["'][^>]*>/gi
  let linkMatch: RegExpExecArray | null
  while ((linkMatch = linkHrefRegex.exec(content)) !== null) {
    if (/rel=["']stylesheet["']/i.test(linkMatch[0])) {
      externalStyles.push(linkMatch[1])
    }
  }

  // 3. Scan for Deskoverz SDK usage
  if (/Deskoverz\.setState/i.test(content)) detectedApis.push('Deskoverz.setState (Synchronizace stavu)')
  if (/Deskoverz\.nextTurn/i.test(content)) detectedApis.push('Deskoverz.nextTurn (Předání tahu)')
  if (/Deskoverz\.saveScore/i.test(content)) detectedApis.push('Deskoverz.saveScore (Zápis skóre)')
  if (/Deskoverz\.onStateChange/i.test(content)) detectedApis.push('Deskoverz.onStateChange (Poslech změn)')
  if (/Deskoverz\.players/i.test(content)) detectedApis.push('Deskoverz.players (Seznam hráčů)')

  // 4. Scan for network requests (mitigated by connect-src 'none')
  const hasFetch = /\bfetch\s*\(/i.test(content)
  const hasXhr = /XMLHttpRequest/i.test(content)
  const hasWs = /new\s+WebSocket/i.test(content)
  if (hasFetch || hasXhr || hasWs) {
    warnings.push(
      'Kód obsahuje pokus o síťové volání (fetch / XHR / WebSocket). Tyto požadavky jsou v sandboxu automaticky zablokovány zásadami CSP (connect-src none).'
    )
  }

  // 5. Scan for storage attempts (mitigated by null origin)
  const hasLocalStorage = /localStorage/i.test(content)
  const hasCookie = /document\.cookie/i.test(content)
  if (hasLocalStorage || hasCookie) {
    warnings.push(
      'Kód přistupuje k úložišti prohlížeče (localStorage / cookies). Vzhledem k izolovanému sandboxu bez allow-same-origin nemá přístup k datům platformy Deskoverz.'
    )
  }

  // 6. Navigation attempts
  const hasTopNav = /top\.location|parent\.location|window\.open/i.test(content)
  if (hasTopNav) {
    warnings.push('Kód obsahuje pokus o navigaci nadřazeného okna (top.location). V sandboxu je tato navigace zablokována.')
  }

  // Build security checks table
  const checks: SecurityCheckItem[] = [
    {
      title: 'Izolace sandboxu (Původ)',
      status: 'PASS',
      description:
        'Aktivní sandbox="allow-scripts allow-forms". Příznak allow-same-origin je striktně vypnut (nulový původ chrání tokeny i cookies).',
    },
    {
      title: 'Blokování odchozí sítě (CSP)',
      status: 'PASS',
      description:
        'Zásady Content Security Policy (connect-src none) spolehlivě blokují jakýkoliv odchozí datový přenos.',
    },
    {
      title: 'Ochrana před přesměrováním',
      status: 'PASS',
      description: 'Příznaky allow-top-navigation a allow-popups jsou vypnuty (iframe nemůže přesměrovat stránku).',
    },
    {
      title: 'Deskoverz SDK integrace',
      status: detectedApis.length > 0 ? 'PASS' : 'INFO',
      description:
        detectedApis.length > 0
          ? `Nalezeno ${detectedApis.length} volání SDK pro synchronizaci s herním stolem.`
          : 'Aplikace nevyužívá SDK (pouze lokální interakce).',
    },
  ]

  const rating: SecurityScanResult['rating'] = warnings.length > 0 ? 'WARNING' : 'SECURE'

  return {
    isSafe: true,
    rating,
    externalScripts,
    externalStyles,
    detectedApis,
    warnings,
    checks,
  }
}

export const REJECTION_PRESETS = [
  'Obsahuje chybu ve skriptu nebo logice fází hry.',
  'Rozvržení není přehledné nebo chybí vysvětlení pravidel.',
  'Komponenty neodpovídají pravidlům vybrané hry.',
  'Zjištěn nepovolený pokus o externí síťovou komunikaci.',
]

