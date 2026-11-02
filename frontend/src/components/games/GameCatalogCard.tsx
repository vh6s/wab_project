import { Link } from '@tanstack/react-router'
import { SwordsIcon } from '../icons'
import type { Game } from '../../types/api'

interface GameCatalogCardProps {
  game: Game
  isOwned: boolean
  isFavorite: boolean
  inWishlist: boolean
}

function getSubdomainBadges(game: Game): Array<{ label: string; rank: number }> {
  const badges: Array<{ label: string; rank: number }> = []
  if (game.strategyGamesRank) badges.push({ label: 'Strategie', rank: game.strategyGamesRank })
  if (game.familyGamesRank) badges.push({ label: 'Rodinné', rank: game.familyGamesRank })
  if (game.partyGamesRank) badges.push({ label: 'Párty', rank: game.partyGamesRank })
  if (game.thematicRank) badges.push({ label: 'Tematické', rank: game.thematicRank })
  if (game.wargamesRank) badges.push({ label: 'Válečné', rank: game.wargamesRank })
  if (game.abstractsRank) badges.push({ label: 'Abstraktní', rank: game.abstractsRank })
  if (game.cgsRank) badges.push({ label: 'Sběratelské', rank: game.cgsRank })
  if (game.childrensGamesRank) badges.push({ label: 'Dětské', rank: game.childrensGamesRank })
  return badges.sort((a, b) => a.rank - b.rank).slice(0, 2)
}

export function GameCatalogCard({ game, isOwned, isFavorite, inWishlist }: GameCatalogCardProps) {
  const subdomainBadges = getSubdomainBadges(game)
  const rating = game.averageRating ? game.averageRating.toFixed(2) : null
  const usersRated = game.usersRated ?? 0

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-800/90 bg-[#0d111a] overflow-hidden hover:border-amber-500/60 transition-all shadow-sm">
      <div>
        {/* Top Visual Header / Cover */}
        <Link
          to="/games/$gameId"
          params={{ gameId: game.id }}
          className="relative block h-36 w-full overflow-hidden bg-gradient-to-br from-slate-900 via-[#131b2e] to-slate-950 border-b border-slate-800/80"
        >
          {game.imageUrl ? (
            <img
              src={game.imageUrl}
              alt={game.title}
              loading="lazy"
              className="h-full w-full object-cover opacity-85 group-hover:scale-105 group-hover:opacity-100 transition-all duration-300"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center px-6 text-center">
              <span className="text-3xl font-black tracking-tight text-slate-700/60 select-none line-clamp-1">
                {game.title}
              </span>
            </div>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-[#0d111a] via-[#0d111a]/30 to-transparent" />

          {/* Top Left: Rank Badge */}
          <div className="absolute left-3 top-3 flex items-center gap-1.5">
            {game.bggRank && game.bggRank > 0 ? (
              <span className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-black text-slate-950 shadow">
                #{game.bggRank.toLocaleString('cs-CZ')}
              </span>
            ) : null}
            {game.isExpansion && (
              <span className="rounded-lg bg-purple-500/20 border border-purple-500/40 backdrop-blur-sm px-2 py-0.5 text-[11px] font-bold text-purple-200">
                Rozšíření
              </span>
            )}
          </div>

          {/* Top Right: Rating Badge */}
          {rating && (
            <div className="absolute right-3 top-3 flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-950/85 backdrop-blur-sm px-2.5 py-1 text-xs font-bold text-white shadow">
              <span className="text-amber-400">★</span>
              <span>{rating}</span>
            </div>
          )}

          {/* Bottom Left inside cover: Category + Year */}
          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-xs">
            <span className="rounded-md bg-slate-900/90 border border-slate-800 px-2 py-0.5 font-semibold text-slate-300 truncate">
              {game.category || 'Desková hra'}
            </span>
            {game.yearPublished && game.yearPublished > 0 ? (
              <span className="font-mono text-[11px] font-semibold text-slate-400">
                {game.yearPublished}
              </span>
            ) : null}
          </div>
        </Link>

        {/* Body */}
        <div className="p-5 space-y-3">
          <div className="space-y-1">
            <Link to="/games/$gameId" params={{ gameId: game.id }}>
              <h2 className="text-lg font-bold text-white group-hover:text-amber-400 transition-colors line-clamp-1">
                {game.title}
              </h2>
            </Link>

            {game.description ? (
              <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">{game.description}</p>
            ) : (
              <p className="text-xs text-slate-400">
                {usersRated > 0
                  ? `Hodnoceno ${usersRated.toLocaleString('cs-CZ')} hráči v mezinárodním žebříčku.`
                  : 'Desková hra v katalogu Deskoverz.'}
              </p>
            )}
          </div>

          {/* Subdomain Ranks & Collection Badges */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {subdomainBadges.map((b) => (
              <span
                key={b.label}
                className="rounded-md border border-slate-800 bg-[#121723] px-2 py-0.5 text-[11px] font-semibold text-slate-300"
              >
                {b.label} <strong className="text-amber-400">#{b.rank}</strong>
              </span>
            ))}

            {isOwned && (
              <span className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                Vlastním
              </span>
            )}
            {isFavorite && (
              <span className="rounded-md bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
                Oblíbená
              </span>
            )}
            {inWishlist && (
              <span className="rounded-md bg-sky-500/15 border border-sky-500/30 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
                Chci hrát
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Footer Info & Actions */}
      <div className="px-5 pb-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3 text-slate-400">
          <span>
            {game.minPlayers === game.maxPlayers
              ? `${game.minPlayers} hr.`
              : `${game.minPlayers}–${game.maxPlayers} hr.`}
          </span>
          {game.playTimeMinutes ? <span>~{game.playTimeMinutes} min</span> : null}
          {usersRated > 0 ? (
            <span title="Počet hodnocení">{usersRated.toLocaleString('cs-CZ')}× ★</span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/sessions/new"
            search={{ gameId: game.id }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#121723] px-2.5 py-1.5 font-semibold text-slate-300 hover:border-amber-500/40 hover:text-amber-400 transition-colors"
            title="Založit herní stůl"
          >
            <SwordsIcon className="h-3.5 w-3.5 text-amber-400" />
            <span>Hrát</span>
          </Link>
          <Link
            to="/games/$gameId"
            params={{ gameId: game.id }}
            className="rounded-lg bg-slate-800/90 px-2.5 py-1.5 font-semibold text-white hover:bg-amber-500 hover:text-slate-950 transition-colors"
          >
            Detail →
          </Link>
        </div>
      </div>
    </article>
  )
}

