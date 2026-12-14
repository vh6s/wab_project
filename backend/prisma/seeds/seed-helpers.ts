import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../src/db.js';

export const SHOWCASE_OWNER_EMAIL = 'honza@kostky.cz';
export const DEFAULT_TIME_ZONE = 'Europe/Prague';
export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

export const ENRICHED_BGG = {
  BRASS_BIRMINGHAM: 224517,
  ARK_NOVA: 342942,
  PANDEMIC_LEGACY: 161936,
  GLOOMHAVEN: 174430,
  DUNE_UPRISING: 397598,
  DUNE_IMPERIUM: 316554,
  TERRAFORMING_MARS: 167791,
  SETI: 418059,
  THROUGH_THE_AGES: 182028,
  SCYTHE: 169786,
  ARNAK: 312484,
  WINGSPAN: 266192,
  CASCADIA: 295947,
  AZUL: 230802,
  CODENAMES: 178900,
  TICKET_TO_RIDE_EUROPE: 14996,
  CARCASSONNE: 822,
  DIXIT: 39856,
  CATAN: 13,
} as const;

/** Games placed on honza@kostky.cz's wishlist and matched by active bazaar listings from other sellers. */
export const HONZA_WISHLIST_BGG_IDS = [
  ENRICHED_BGG.SETI,
  ENRICHED_BGG.GLOOMHAVEN,
  ENRICHED_BGG.PANDEMIC_LEGACY,
  ENRICHED_BGG.ARNAK,
] as const;

export const DEMO_GUEST_USERS = [
  { email: 'petra.novakova@hraci.cz', username: 'petra_novakova', bio: 'Milovnice euroher a kooperativních deskovek.' },
  { email: 'tomas.svoboda@hraci.cz', username: 'tomas_svoboda', bio: 'Pravidelný návštěvník čtvrtečních herních večerů.' },
  { email: 'lucie.dvorakova@hraci.cz', username: 'lucie_dvorakova', bio: 'Sběratelka rodinných a párty her.' },
  { email: 'martin.cerny@hraci.cz', username: 'martin_cerny', bio: 'Fanoušek Duny, Marsu a dlouhých strategií.' },
  { email: 'tereza.prochazkova@hraci.cz', username: 'tereza_prochazkova', bio: 'Ráda zkouší novinky z půjčovny.' },
  { email: 'jakub.kucera@hraci.cz', username: 'jakub_kucera', bio: 'Organizuje víkendové herní party s přáteli.' },
  { email: 'eva.vesela@hraci.cz', username: 'eva_vesela', bio: 'Hraje nejraději Na křídlech, Kaskádii a Azul.' },
  { email: 'ondrej.horak@hraci.cz', username: 'ondrej_horak', bio: 'Soutěživý hráč karetních a deck-building her.' },
  { email: 'marketa.nemcova@hraci.cz', username: 'marketa_nemcova', bio: 'Páteční deskovky a výběrová káva.' },
  { email: 'filip.marek@hraci.cz', username: 'filip_marek', bio: 'Taktické a tematické hry pro 4–6 hráčů.' },
  { email: 'barbora.pokorna@hraci.cz', username: 'barbora_pokorna', bio: 'Často si půjčuje hry na víkend domů.' },
  { email: 'david.pospisil@hraci.cz', username: 'david_pospisil', bio: 'Herní nadšenec z Vinohrad.' },
  { email: 'kristyna.hajkova@hraci.cz', username: 'kristyna_hajkova', bio: 'Občasná návštěvnice víkendových večerů.' },
  { email: 'vojta.kral@hraci.cz', username: 'vojta_kral', bio: 'Přichází s partou na větší stoly.' },
  { email: 'anna.jelinkova@hraci.cz', username: 'anna_jelinkova', bio: 'Ráda objevuje nové karetní hry.' },
  { email: 'michal.ruzicka@hraci.cz', username: 'michal_ruzicka', bio: 'Hráč ekonomických a civilizačních her.' },
  { email: 'simona.benesova@hraci.cz', username: 'simona_benesova', bio: 'Hledá tipy na lehčí strategie pro dva.' },
  { email: 'radek.fiala@hraci.cz', username: 'radek_fiala', bio: 'Občasný výpůjčkář párty her na chatu.' },
] as const;

export interface ShowcaseUser {
  id: string;
  email: string;
  username: string;
  avatarUrl: string | null;
}

export interface ShowcaseGame {
  id: string;
  bggId: number | null;
  title: string;
  imageUrl: string | null;
  playTimeMinutes: number | null;
  minPlayers: number;
  maxPlayers: number;
}

export interface ApprovedPluginInfo {
  id: string;
  name: string;
  gameId: string;
  defaultState: Prisma.JsonValue | null;
}

export interface ShowcaseGameCatalog {
  byBggId: Map<number, ShowcaseGame>;
  byTitle: Map<string, ShowcaseGame>;
  withImages: ShowcaseGame[];
}

export async function ensureDemoGuestUsers(): Promise<ShowcaseUser[]> {
  const userRole = await prisma.role.upsert({
    where: { name: 'USER' },
    update: {},
    create: { name: 'USER' },
  });

  const guests: ShowcaseUser[] = [];
  for (const guest of DEMO_GUEST_USERS) {
    const user = await prisma.user.upsert({
      where: { email: guest.email },
      update: { bio: guest.bio },
      create: {
        email: guest.email,
        username: guest.username,
        passwordHash: null,
        roleId: userRole.id,
        bio: guest.bio,
      },
      select: { id: true, email: true, username: true, avatarUrl: true },
    });
    guests.push(user);
  }
  return guests;
}

export async function loadShowcaseUserMap(): Promise<Map<string, ShowcaseUser>> {
  await ensureDemoGuestUsers();
  const users = await prisma.user.findMany({
    where: { isBanned: false },
    select: { id: true, email: true, username: true, avatarUrl: true },
    orderBy: { createdAt: 'asc' },
  });
  return new Map(users.map((u) => [u.email, u]));
}

export function requireShowcaseUser(
  userMap: Map<string, ShowcaseUser>,
  email: string
): ShowcaseUser {
  const user = userMap.get(email);
  if (!user) {
    throw new Error(`Required seed user "${email}" was not found. Run dev-users seed first!`);
  }
  return user;
}

export async function loadShowcaseGameCatalog(): Promise<ShowcaseGameCatalog> {
  const games = await prisma.game.findMany({
    where: { imageUrl: { not: null } },
    select: {
      id: true,
      bggId: true,
      title: true,
      imageUrl: true,
      playTimeMinutes: true,
      minPlayers: true,
      maxPlayers: true,
    },
    orderBy: [
      { bggRank: { sort: 'asc', nulls: 'last' } },
      { usersRated: 'desc' },
      { title: 'asc' },
    ],
  });

  const byBggId = new Map<number, ShowcaseGame>();
  const byTitle = new Map<string, ShowcaseGame>();
  for (const game of games) {
    if (game.bggId !== null) {
      byBggId.set(game.bggId, game);
    }
    byTitle.set(game.title.toLowerCase(), game);
  }

  return { byBggId, byTitle, withImages: games };
}

export function resolveShowcaseGame(
  catalog: ShowcaseGameCatalog,
  query: { bggId?: number; title?: string },
  fallbackIndex = 0
): ShowcaseGame {
  if (query.bggId !== undefined) {
    const found = catalog.byBggId.get(query.bggId);
    if (found) return found;
  }
  if (query.title !== undefined) {
    const found = catalog.byTitle.get(query.title.toLowerCase());
    if (found) return found;
  }
  const fallback = catalog.withImages[fallbackIndex % catalog.withImages.length];
  if (!fallback) {
    throw new Error('No board games with images found in catalog. Run games seed first!');
  }
  return fallback;
}

export async function loadApprovedPluginsByGameId(): Promise<Map<string, ApprovedPluginInfo>> {
  const plugins = await prisma.plugin.findMany({
    where: { status: 'APPROVED' },
    select: { id: true, name: true, gameId: true, defaultState: true },
  });
  return new Map(plugins.map((p) => [p.gameId, p]));
}

/** Builds a UTC Date corresponding to `dayOffset` days from now at `localHour:localMinute` in Prague. */
export function buildZonedDate(
  dayOffset: number,
  localHour: number,
  localMinute = 0,
  timeZone = DEFAULT_TIME_ZONE
): Date {
  const reference = new Date(Date.now() + dayOffset * DAY_MS);
  const localDate = formatInTimeZone(reference, timeZone, 'yyyy-MM-dd');
  const hh = String(localHour).padStart(2, '0');
  const mm = String(localMinute).padStart(2, '0');
  return fromZonedTime(`${localDate}T${hh}:${mm}:00`, timeZone);
}
