import type {
  TournamentFormat,
  TournamentLocationType,
  TournamentMatchStage,
  TournamentMatchStatus,
  TournamentStatus,
} from '../types/tournament'

export const TOURNAMENT_FORMAT_META: Record<
  TournamentFormat,
  { label: string; shortLabel: string; description: string; badgeClass: string }
> = {
  SINGLE_ELIMINATION: {
    label: 'Vyřazovací pavouk',
    shortLabel: 'Pavouk',
    description: 'Klasický vyřazovací turnaj. Poražený končí, vítěz postupuje do dalšího kola.',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  ROUND_ROBIN: {
    label: 'Liga (každý s každým)',
    shortLabel: 'Liga',
    description: 'Všichni účastníci se utkají navzájem. Pořadí určují body (3 / 1 / 0) a skóre.',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  GROUPS_AND_PLAYOFF: {
    label: 'Skupiny + Play-off',
    shortLabel: 'Skupiny + Play-off',
    description: 'Nejprve základní skupiny každý s každým, poté vyřazovací finálová fáze.',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
}

export const TOURNAMENT_STATUS_META: Record<
  TournamentStatus,
  { label: string; badgeClass: string }
> = {
  REGISTRATION: {
    label: 'Otevřená registrace',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  GROUP_STAGE: {
    label: 'Skupinová fáze',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  },
  PLAYOFF: {
    label: 'Play-off',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  IN_PROGRESS: {
    label: 'Probíhá',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  COMPLETED: {
    label: 'Ukončený',
    badgeClass: 'bg-slate-700/60 text-slate-300 border-slate-600/60',
  },
  CANCELLED: {
    label: 'Zrušený',
    badgeClass: 'bg-red-500/15 text-red-300 border-red-500/30',
  },
}

export const MATCH_STATUS_META: Record<
  TournamentMatchStatus,
  { label: string; badgeClass: string }
> = {
  PENDING: {
    label: 'Čeká na soupeře',
    badgeClass: 'bg-slate-800 text-slate-400 border-slate-700',
  },
  READY: {
    label: 'Připraven ke hře',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  IN_PROGRESS: {
    label: 'Probíhá u stolu',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  COMPLETED: {
    label: 'Odehráno',
    badgeClass: 'bg-slate-700/70 text-slate-200 border-slate-600',
  },
  BYE: {
    label: 'Volný postup',
    badgeClass: 'bg-slate-800/80 text-slate-400 border-slate-700',
  },
}

export const LOCATION_TYPE_LABELS: Record<TournamentLocationType, string> = {
  OFFLINE: 'Naživo',
  ONLINE: 'Online',
}

export function formatTournamentDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return iso
  }
  return new Intl.DateTimeFormat('cs-CZ', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function getPlayoffRoundLabel(
  roundNumber: number,
  maxRound: number,
  stage: TournamentMatchStage
): string {
  if (stage !== 'PLAYOFF') {
    return `${roundNumber}. kolo`
  }
  const roundsFromFinal = maxRound - roundNumber
  if (roundsFromFinal === 0) return 'Finále'
  if (roundsFromFinal === 1) return 'Semifinále'
  if (roundsFromFinal === 2) return 'Čtvrtfinále'
  if (roundsFromFinal === 3) return 'Osmifinále'
  return `${roundNumber}. kolo`
}
