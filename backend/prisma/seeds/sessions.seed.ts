import type {
  ExperienceLevel,
  Prisma,
  SessionLocationType,
  SessionStatus,
} from '@prisma/client';
import { prisma } from '../../src/db.js';
import { SHOWCASE_GROUP_NAMES } from './groups.seed.js';
import {
  buildZonedDate,
  ENRICHED_BGG,
  loadApprovedPluginsByGameId,
  loadShowcaseGameCatalog,
  loadShowcaseUserMap,
  requireShowcaseUser,
  resolveShowcaseGame,
  SHOWCASE_OWNER_EMAIL,
  type ShowcaseUser,
} from './seed-helpers.js';

export const SHOWCASE_SESSION_CODES = {
  HONZA_BRASS_OPEN: 'SES-PB001',
  HONZA_KOSTKY_LIVE: 'SES-PB002',
  BRNO_SETI_GROUP: 'SES-GP003',
} as const;

interface SeedParticipantSpec {
  email: string;
  score?: number;
  isWinner?: boolean;
}

interface SeedSessionSpec {
  inviteCode: string;
  title: string;
  description: string;
  gameQuery: { bggId?: number; title?: string };
  attachPlugin?: boolean;
  hostEmail: string;
  groupName?: string;
  isPublic: boolean;
  dayOffset: number;
  startHour: number;
  durationMinutes?: number;
  locationType: SessionLocationType;
  location: string;
  minPlayers: number;
  maxPlayers: number;
  status: SessionStatus;
  experienceLevel: ExperienceLevel;
  participants: readonly SeedParticipantSpec[];
  chatMessages?: ReadonlyArray<{ senderEmail: string; content: string }>;
}

const ACTIVE_SESSIONS: readonly SeedSessionSpec[] = [
  // --- A. General Public Tables (groupId: null, isPublic: true) ---
  {
    inviteCode: SHOWCASE_SESSION_CODES.HONZA_BRASS_OPEN,
    title: 'Čtvrteční Brass: Birmingham v Kostky & Káva',
    description:
      'Hledáme čtvrtého hráče ke stolu na poctivou ekonomickou partii Brass: Birmingham. Káva, kovové mince a dobrá nálada zajištěny.',
    gameQuery: { bggId: ENRICHED_BGG.BRASS_BIRMINGHAM },
    hostEmail: SHOWCASE_OWNER_EMAIL,
    isPublic: true,
    dayOffset: 2,
    startHour: 18,
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'OPEN',
    experienceLevel: 'EXPERIENCED',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL },
      { email: 'klara@deskohry.cz' },
      { email: 'petra.novakova@hraci.cz' },
    ],
    chatMessages: [
      { senderEmail: SHOWCASE_OWNER_EMAIL, content: 'Stůl 4 je rezervovaný od 18:00, hru už budu mít nachystanou.' },
      { senderEmail: 'petra.novakova@hraci.cz', content: 'Super, dorazím o deset minut dřív na cappuccino!' },
    ],
  },
  {
    inviteCode: SHOWCASE_SESSION_CODES.HONZA_KOSTKY_LIVE,
    title: 'Živý stůl: Kostky KCD (Farkle) s pluginem',
    description:
      'Rozehraný online kostkový stůl s interaktivním asistentem podle Kingdom Come: Deliverance. Přidejte se nebo sledujte průběžné tahy.',
    gameQuery: { title: 'Kostky' },
    attachPlugin: true,
    hostEmail: SHOWCASE_OWNER_EMAIL,
    isPublic: true,
    dayOffset: 0,
    startHour: 19,
    locationType: 'ONLINE',
    location: 'Online herna Deskoverz',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'IN_PROGRESS',
    experienceLevel: 'ALL',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL, score: 1450 },
      { email: 'klara@deskohry.cz', score: 1200 },
      { email: 'tomas.svoboda@hraci.cz', score: 950 },
    ],
    chatMessages: [
      { senderEmail: SHOWCASE_OWNER_EMAIL, content: 'Skvělý hod na úvod – postupka za 1500 bodů!' },
      { senderEmail: 'klara@deskohry.cz', content: 'Jen počkej, v dalším kole tě dotáhnu!' },
    ],
  },
  {
    inviteCode: 'SES-PB003',
    title: 'Sobotní Ark Nova – strategický večer',
    description:
      'Kompletně obsazený víkendový stůl na stavbu moderních zoologických zahrad v plném počtu 4 hráčů.',
    gameQuery: { bggId: ENRICHED_BGG.ARK_NOVA },
    hostEmail: SHOWCASE_OWNER_EMAIL,
    isPublic: true,
    dayOffset: 4,
    startHour: 15,
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'FULL',
    experienceLevel: 'EXPERIENCED',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL },
      { email: 'martin.cerny@hraci.cz' },
      { email: 'tomas.svoboda@hraci.cz' },
      { email: 'filip.marek@hraci.cz' },
    ],
  },
  {
    inviteCode: 'SES-PB004',
    title: 'Online Prší na pohodu s asistentem',
    description:
      'Rychlá večerní karetní klasika online s digitálním počítadlem a herním pluginem pro Prší.',
    gameQuery: { title: 'Prší' },
    attachPlugin: true,
    hostEmail: 'klara@deskohry.cz',
    isPublic: true,
    dayOffset: 1,
    startHour: 20,
    locationType: 'ONLINE',
    location: 'Online herna Deskoverz',
    minPlayers: 2,
    maxPlayers: 5,
    status: 'OPEN',
    experienceLevel: 'ALL',
    participants: [
      { email: 'klara@deskohry.cz' },
      { email: SHOWCASE_OWNER_EMAIL },
      { email: 'ondrej.horak@hraci.cz' },
    ],
    chatMessages: [
      { senderEmail: 'klara@deskohry.cz', content: 'Máme ještě dvě volná místa, klidně se připojte!' },
    ],
  },
  {
    inviteCode: 'SES-PB005',
    title: 'Páteční Duna: Impérium v Bohemia Boards',
    description:
      'Napínavý boj o Arrakis v příjemné herní kavárně ve Vršovicích. Zbývá jedno poslední volné místo.',
    gameQuery: { bggId: ENRICHED_BGG.DUNE_IMPERIUM },
    hostEmail: 'martin.cerny@hraci.cz',
    isPublic: true,
    dayOffset: 3,
    startHour: 18,
    locationType: 'OFFLINE',
    location: 'Bohemia Boards & Brews, Praha',
    minPlayers: 3,
    maxPlayers: 4,
    status: 'OPEN',
    experienceLevel: 'COMPETITIVE',
    participants: [
      { email: 'martin.cerny@hraci.cz' },
      { email: SHOWCASE_OWNER_EMAIL },
      { email: 'jakub.kucera@hraci.cz' },
    ],
  },
  {
    inviteCode: 'SES-PB006',
    title: 'Rodinné Na křídlech (Wingspan) pro nováčky',
    description:
      'Klidné odpolední hraní s vysvětlením pravidel od nuly. Vhodné pro nové hráče i fanoušky přírodních her.',
    gameQuery: { bggId: ENRICHED_BGG.WINGSPAN },
    hostEmail: 'eva.vesela@hraci.cz',
    isPublic: true,
    dayOffset: 5,
    startHour: 16,
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    minPlayers: 2,
    maxPlayers: 5,
    status: 'OPEN',
    experienceLevel: 'BEGINNER',
    participants: [
      { email: 'eva.vesela@hraci.cz' },
      { email: 'lucie.dvorakova@hraci.cz' },
    ],
  },
  {
    inviteCode: 'SES-PB007',
    title: "Večerní Texas Hold'em Poker s počítadlem",
    description:
      'Přátelský online pokerový stůl bez reálných peněz s integrovaným sázkovým manažerem a správou potu.',
    gameQuery: { title: 'Poker' },
    attachPlugin: true,
    hostEmail: 'ondrej.horak@hraci.cz',
    isPublic: true,
    dayOffset: 2,
    startHour: 21,
    locationType: 'ONLINE',
    location: 'Online herna Deskoverz',
    minPlayers: 2,
    maxPlayers: 6,
    status: 'OPEN',
    experienceLevel: 'ALL',
    participants: [
      { email: 'ondrej.horak@hraci.cz' },
      { email: 'tomas.svoboda@hraci.cz' },
      { email: 'david.pospisil@hraci.cz' },
    ],
  },
  {
    inviteCode: 'SES-PB008',
    title: 'Kaskádie & pohodové odpoledne v Brně',
    description:
      'Skládání biotopů a odpočinková strategie u dobré kávy v Meeple Baru na Veveří.',
    gameQuery: { bggId: ENRICHED_BGG.CASCADIA },
    hostEmail: 'petra.novakova@hraci.cz',
    isPublic: true,
    dayOffset: 6,
    startHour: 15,
    locationType: 'OFFLINE',
    location: 'Meeple Bar Brno',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'OPEN',
    experienceLevel: 'ALL',
    participants: [
      { email: 'petra.novakova@hraci.cz' },
      { email: 'marketa.nemcova@hraci.cz' },
    ],
  },

  // --- B. Public Group Tables — Open to Everyone (groupId: PUBLIC, isPublic: true) ---
  {
    inviteCode: 'SES-GP001',
    title: 'Klubový stůl: Terraforming Mars',
    description:
      'Otevřená partie skupiny Pražské deskovky a pivo – rádi mezi sebou přivítáme i nové tváře z komunity.',
    gameQuery: { bggId: ENRICHED_BGG.TERRAFORMING_MARS },
    hostEmail: SHOWCASE_OWNER_EMAIL,
    groupName: SHOWCASE_GROUP_NAMES.PRAHA_PUB,
    isPublic: true,
    dayOffset: 3,
    startHour: 17,
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    minPlayers: 2,
    maxPlayers: 5,
    status: 'OPEN',
    experienceLevel: 'ALL',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL },
      { email: 'tomas.svoboda@hraci.cz' },
      { email: 'filip.marek@hraci.cz' },
    ],
  },
  {
    inviteCode: 'SES-GP002',
    title: 'Tréninkový stůl před pohárem v Kostkách',
    description:
      'Otevřený online trénink Turnajového klubu Deskoverz s oficiálním pluginem pro Kostky.',
    gameQuery: { title: 'Kostky' },
    attachPlugin: true,
    hostEmail: SHOWCASE_OWNER_EMAIL,
    groupName: SHOWCASE_GROUP_NAMES.TURNAJOVY_KLUB,
    isPublic: true,
    dayOffset: 1,
    startHour: 19,
    locationType: 'ONLINE',
    location: 'Online herna Deskoverz',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'OPEN',
    experienceLevel: 'COMPETITIVE',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL },
      { email: 'ondrej.horak@hraci.cz' },
    ],
  },
  {
    inviteCode: SHOWCASE_SESSION_CODES.BRNO_SETI_GROUP,
    title: 'Brněnský čtvrtek: SETI – hledání mimozemského života',
    description:
      'Čtvrteční liga těžkých euroher u českého sci-fi hitu SETI. Otevřeno pro hosty i členy brněnské skupiny.',
    gameQuery: { bggId: ENRICHED_BGG.SETI },
    hostEmail: 'martin.cerny@hraci.cz',
    groupName: SHOWCASE_GROUP_NAMES.BRNO_EURO,
    isPublic: true,
    dayOffset: 4,
    startHour: 18,
    locationType: 'OFFLINE',
    location: 'Meeple Bar Brno',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'OPEN',
    experienceLevel: 'EXPERIENCED',
    participants: [
      { email: 'martin.cerny@hraci.cz' },
      { email: SHOWCASE_OWNER_EMAIL },
      { email: 'petra.novakova@hraci.cz' },
    ],
  },
  {
    inviteCode: 'SES-GP004',
    title: 'Seznamovací Krycí jména pro nové hráče',
    description:
      'Večer plný asociací a smíchu pořádaný skupinou Rodinné a párty hry pro začátečníky.',
    gameQuery: { bggId: ENRICHED_BGG.CODENAMES },
    hostEmail: 'lucie.dvorakova@hraci.cz',
    groupName: SHOWCASE_GROUP_NAMES.RODINNE_HRY,
    isPublic: true,
    dayOffset: 5,
    startHour: 18,
    locationType: 'OFFLINE',
    location: 'Geekárna Praha',
    minPlayers: 4,
    maxPlayers: 8,
    status: 'OPEN',
    experienceLevel: 'BEGINNER',
    participants: [
      { email: 'lucie.dvorakova@hraci.cz' },
      { email: 'eva.vesela@hraci.cz' },
      { email: 'tereza.prochazkova@hraci.cz' },
      { email: 'barbora.pokorna@hraci.cz' },
    ],
  },

  // --- C. Public Group Tables — Members-Only (groupId: PUBLIC, isPublic: false) ---
  {
    inviteCode: 'SES-GP005',
    title: 'Členský večer: Scythe s rozšířením',
    description:
      'Uzavřený stůl pouze pro členy skupiny Pražské deskovky a pivo – hrajeme Scythe s kompletními frakcemi.',
    gameQuery: { bggId: ENRICHED_BGG.SCYTHE },
    hostEmail: SHOWCASE_OWNER_EMAIL,
    groupName: SHOWCASE_GROUP_NAMES.PRAHA_PUB,
    isPublic: false,
    dayOffset: 6,
    startHour: 17,
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    minPlayers: 3,
    maxPlayers: 5,
    status: 'OPEN',
    experienceLevel: 'EXPERIENCED',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL },
      { email: 'klara@deskohry.cz' },
      { email: 'jakub.kucera@hraci.cz' },
    ],
  },
  {
    inviteCode: 'SES-GP006',
    title: 'Interní testování rodinných novinek: Dixit',
    description:
      'Členský stůl skupiny Rodinné a párty hry – pro přístup ke stolu se stačí přidat do naší veřejné skupiny.',
    gameQuery: { bggId: ENRICHED_BGG.DIXIT },
    hostEmail: 'lucie.dvorakova@hraci.cz',
    groupName: SHOWCASE_GROUP_NAMES.RODINNE_HRY,
    isPublic: false,
    dayOffset: 7,
    startHour: 17,
    locationType: 'OFFLINE',
    location: 'Bohemia Boards & Brews, Praha',
    minPlayers: 3,
    maxPlayers: 6,
    status: 'OPEN',
    experienceLevel: 'BEGINNER',
    participants: [
      { email: 'lucie.dvorakova@hraci.cz' },
      { email: 'eva.vesela@hraci.cz' },
      { email: 'simona.benesova@hraci.cz' },
    ],
  },

  // --- D. Private Group Tables (groupId: PRIVATE, isPublic: false) ---
  {
    inviteCode: 'SES-PR001',
    title: 'Kampaň Gloomhaven – Scénář #14 (Zamrzlá jeskyně)',
    description:
      'Pokračování naší dlouhodobé družinové kampaně. Rozehraná partie s uloženým postupem.',
    gameQuery: { bggId: ENRICHED_BGG.GLOOMHAVEN },
    hostEmail: SHOWCASE_OWNER_EMAIL,
    groupName: SHOWCASE_GROUP_NAMES.KAMPANOVA_DRUZINA,
    isPublic: false,
    dayOffset: 0,
    startHour: 15,
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Salonek, Praha',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'IN_PROGRESS',
    experienceLevel: 'EXPERIENCED',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL },
      { email: 'klara@deskohry.cz' },
      { email: 'martin.cerny@hraci.cz' },
      { email: 'tomas.svoboda@hraci.cz' },
    ],
    chatMessages: [
      { senderEmail: SHOWCASE_OWNER_EMAIL, content: 'Druhá místnost odemčena, nezapomeňte na léčení před finálním kolem!' },
    ],
  },
  {
    inviteCode: 'SES-PR002',
    title: 'Soukromá Duna: Impérium – Povstání (6 hráčů)',
    description:
      'Týmový režim Povstání výhradně pro členy naší soukromé kampaňové družiny.',
    gameQuery: { bggId: ENRICHED_BGG.DUNE_UPRISING },
    hostEmail: SHOWCASE_OWNER_EMAIL,
    groupName: SHOWCASE_GROUP_NAMES.KAMPANOVA_DRUZINA,
    isPublic: false,
    dayOffset: 8,
    startHour: 16,
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    minPlayers: 4,
    maxPlayers: 6,
    status: 'OPEN',
    experienceLevel: 'COMPETITIVE',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL },
      { email: 'martin.cerny@hraci.cz' },
      { email: 'filip.marek@hraci.cz' },
    ],
  },
  {
    inviteCode: 'SES-PR003',
    title: 'Půlnoční online Prší pro zvané',
    description:
      'Pozdní karetní stůl v soukromé skupině Noční karetní a kostkový stůl s aktivním pluginem.',
    gameQuery: { title: 'Prší' },
    attachPlugin: true,
    hostEmail: 'klara@deskohry.cz',
    groupName: SHOWCASE_GROUP_NAMES.NOCNI_STUL,
    isPublic: false,
    dayOffset: 2,
    startHour: 22,
    locationType: 'ONLINE',
    location: 'Online herna Deskoverz',
    minPlayers: 2,
    maxPlayers: 5,
    status: 'OPEN',
    experienceLevel: 'ALL',
    participants: [
      { email: 'klara@deskohry.cz' },
      { email: SHOWCASE_OWNER_EMAIL },
      { email: 'ondrej.horak@hraci.cz' },
    ],
  },
  {
    inviteCode: 'SES-PR004',
    title: 'Uzavřený ostravský maraton: Scythe',
    description:
      'Soukromá víkendová bitva pro členy Ostravské strategické pevnosti (skrytá před nečleny).',
    gameQuery: { bggId: ENRICHED_BGG.SCYTHE },
    hostEmail: 'jakub.kucera@hraci.cz',
    groupName: SHOWCASE_GROUP_NAMES.OSTRAVA_PEVNOST,
    isPublic: false,
    dayOffset: 5,
    startHour: 13,
    locationType: 'OFFLINE',
    location: 'Dračí Doupě Ostrava',
    minPlayers: 3,
    maxPlayers: 5,
    status: 'OPEN',
    experienceLevel: 'COMPETITIVE',
    participants: [
      { email: 'jakub.kucera@hraci.cz' },
      { email: 'vojta.kral@hraci.cz' },
      { email: 'radek.fiala@hraci.cz' },
    ],
  },
];

// --- E. Historical Completed Sessions for Player, Per-Game & Global Statistics ---
const COMPLETED_SESSIONS: readonly SeedSessionSpec[] = [
  {
    inviteCode: 'SES-HS001',
    title: 'Liga Euroher – Brass: Birmingham #1',
    description: 'Napínavá partie s těsným koncem v železniční éře.',
    gameQuery: { bggId: ENRICHED_BGG.BRASS_BIRMINGHAM },
    hostEmail: SHOWCASE_OWNER_EMAIL,
    groupName: SHOWCASE_GROUP_NAMES.PRAHA_PUB,
    isPublic: true,
    dayOffset: -3,
    startHour: 18,
    durationMinutes: 134,
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'EXPERIENCED',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL, score: 174, isWinner: true },
      { email: 'klara@deskohry.cz', score: 162, isWinner: false },
      { email: 'petra.novakova@hraci.cz', score: 151, isWinner: false },
      { email: 'tomas.svoboda@hraci.cz', score: 139, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS002',
    title: 'Čtvrteční Brass: Birmingham – odveta',
    description: 'Silný start s pivovary rozhodl v posledních dvou kolech.',
    gameQuery: { bggId: ENRICHED_BGG.BRASS_BIRMINGHAM },
    hostEmail: 'martin.cerny@hraci.cz',
    groupName: SHOWCASE_GROUP_NAMES.BRNO_EURO,
    isPublic: true,
    dayOffset: -11,
    startHour: 18,
    durationMinutes: 128,
    locationType: 'OFFLINE',
    location: 'Meeple Bar Brno',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'COMPETITIVE',
    participants: [
      { email: 'martin.cerny@hraci.cz', score: 181, isWinner: true },
      { email: SHOWCASE_OWNER_EMAIL, score: 168, isWinner: false },
      { email: 'petra.novakova@hraci.cz', score: 155, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS003',
    title: 'Víkendový Brass: Birmingham v plném počtu',
    description: 'Skvělá ekonomická bitva o birminghamské doly a bavlnu.',
    gameQuery: { bggId: ENRICHED_BGG.BRASS_BIRMINGHAM },
    hostEmail: SHOWCASE_OWNER_EMAIL,
    isPublic: true,
    dayOffset: -29,
    startHour: 15,
    durationMinutes: 142,
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'EXPERIENCED',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL, score: 189, isWinner: true },
      { email: 'jakub.kucera@hraci.cz', score: 171, isWinner: false },
      { email: 'klara@deskohry.cz', score: 164, isWinner: false },
      { email: 'ondrej.horak@hraci.cz', score: 148, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS004',
    title: 'Večerní Ark Nova – souboj zoologických zahrad',
    description: 'Rychlý závod o ochranářské projekty.',
    gameQuery: { bggId: ENRICHED_BGG.ARK_NOVA },
    hostEmail: SHOWCASE_OWNER_EMAIL,
    isPublic: true,
    dayOffset: -6,
    startHour: 17,
    durationMinutes: 165,
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'EXPERIENCED',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL, score: 34, isWinner: true },
      { email: 'petra.novakova@hraci.cz', score: 26, isWinner: false },
      { email: 'klara@deskohry.cz', score: 19, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS005',
    title: 'Nedělní Ark Nova v Bohemia Boards',
    description: 'Vyrovnaná partie rozhodnutá v posledním závěrečném skórování.',
    gameQuery: { bggId: ENRICHED_BGG.ARK_NOVA },
    hostEmail: 'petra.novakova@hraci.cz',
    isPublic: true,
    dayOffset: -24,
    startHour: 14,
    durationMinutes: 158,
    locationType: 'OFFLINE',
    location: 'Bohemia Boards & Brews, Praha',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'EXPERIENCED',
    participants: [
      { email: 'petra.novakova@hraci.cz', score: 29, isWinner: true },
      { email: SHOWCASE_OWNER_EMAIL, score: 24, isWinner: false },
      { email: 'tomas.svoboda@hraci.cz', score: 15, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS006',
    title: 'Duna: Impérium – bitva o Arrakis',
    description: 'Vítězství díky koření a závěrečné kartě intrik.',
    gameQuery: { bggId: ENRICHED_BGG.DUNE_IMPERIUM },
    hostEmail: SHOWCASE_OWNER_EMAIL,
    isPublic: true,
    dayOffset: -8,
    startHour: 18,
    durationMinutes: 118,
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    minPlayers: 3,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'COMPETITIVE',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL, score: 11, isWinner: true },
      { email: 'martin.cerny@hraci.cz', score: 10, isWinner: false },
      { email: 'klara@deskohry.cz', score: 9, isWinner: false },
      { email: 'tomas.svoboda@hraci.cz', score: 8, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS007',
    title: 'Duna: Impérium – Povstání (družinový stůl)',
    description: 'Obří píseční červi otočili poslední kolo na hlavu.',
    gameQuery: { bggId: ENRICHED_BGG.DUNE_UPRISING },
    hostEmail: SHOWCASE_OWNER_EMAIL,
    groupName: SHOWCASE_GROUP_NAMES.KAMPANOVA_DRUZINA,
    isPublic: false,
    dayOffset: -15,
    startHour: 16,
    durationMinutes: 132,
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    minPlayers: 3,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'COMPETITIVE',
    participants: [
      { email: 'klara@deskohry.cz', score: 12, isWinner: true },
      { email: SHOWCASE_OWNER_EMAIL, score: 11, isWinner: false },
      { email: 'martin.cerny@hraci.cz', score: 10, isWinner: false },
      { email: 'filip.marek@hraci.cz', score: 8, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS008',
    title: 'Terraforming Mars – korporace v akci',
    description: 'Klasická hra bez draftu s bohatým oceánským skóre.',
    gameQuery: { bggId: ENRICHED_BGG.TERRAFORMING_MARS },
    hostEmail: SHOWCASE_OWNER_EMAIL,
    isPublic: true,
    dayOffset: -18,
    startHour: 18,
    durationMinutes: 136,
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    minPlayers: 2,
    maxPlayers: 5,
    status: 'COMPLETED',
    experienceLevel: 'ALL',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL, score: 104, isWinner: true },
      { email: 'tomas.svoboda@hraci.cz', score: 96, isWinner: false },
      { email: 'jakub.kucera@hraci.cz', score: 91, isWinner: false },
      { email: 'eva.vesela@hraci.cz', score: 85, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS009',
    title: 'SETI: Pátrání po signálech z vesmíru',
    description: 'První společná partie českého hitu SETI v pražské herně.',
    gameQuery: { bggId: ENRICHED_BGG.SETI },
    hostEmail: 'martin.cerny@hraci.cz',
    isPublic: true,
    dayOffset: -21,
    startHour: 17,
    durationMinutes: 145,
    locationType: 'OFFLINE',
    location: 'Geekárna Praha',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'EXPERIENCED',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL, score: 196, isWinner: true },
      { email: 'martin.cerny@hraci.cz', score: 188, isWinner: false },
      { email: 'petra.novakova@hraci.cz', score: 172, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS010',
    title: 'Ztracený ostrov Arnak – expedice do džungle',
    description: 'Těsná remíza na prvním místě po úplné shodě bodů!',
    gameQuery: { bggId: ENRICHED_BGG.ARNAK },
    hostEmail: 'eva.vesela@hraci.cz',
    isPublic: true,
    dayOffset: -26,
    startHour: 18,
    durationMinutes: 98,
    locationType: 'OFFLINE',
    location: 'Bohemia Boards & Brews, Praha',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'ALL',
    participants: [
      // Draw: no participant marked isWinner -> feeds Honza's draw stat
      { email: SHOWCASE_OWNER_EMAIL, score: 78, isWinner: false },
      { email: 'eva.vesela@hraci.cz', score: 78, isWinner: false },
      { email: 'lucie.dvorakova@hraci.cz', score: 71, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS011',
    title: 'Online Kostky (Farkle) – páteční rozstřel',
    description: 'Rychlá online partie v Kostkách do 4 000 bodů s herním pluginem.',
    gameQuery: { title: 'Kostky' },
    attachPlugin: true,
    hostEmail: SHOWCASE_OWNER_EMAIL,
    isPublic: true,
    dayOffset: -4,
    startHour: 21,
    durationMinutes: 28,
    locationType: 'ONLINE',
    location: 'Online herna Deskoverz',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'ALL',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL, score: 4250, isWinner: true },
      { email: 'ondrej.horak@hraci.cz', score: 3800, isWinner: false },
      { email: 'klara@deskohry.cz', score: 3450, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS012',
    title: 'Večerní Kostky s přáteli',
    description: 'Další skvělý online stůl v Kostkách.',
    gameQuery: { title: 'Kostky' },
    attachPlugin: true,
    hostEmail: 'ondrej.horak@hraci.cz',
    isPublic: true,
    dayOffset: -33,
    startHour: 20,
    durationMinutes: 34,
    locationType: 'ONLINE',
    location: 'Online herna Deskoverz',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'ALL',
    participants: [
      { email: 'ondrej.horak@hraci.cz', score: 4100, isWinner: true },
      { email: SHOWCASE_OWNER_EMAIL, score: 3900, isWinner: false },
      { email: 'tomas.svoboda@hraci.cz', score: 3150, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS013',
    title: 'Online Prší – klubový večer',
    description: 'Klasické Prší s digitálním počítadlem.',
    gameQuery: { title: 'Prší' },
    attachPlugin: true,
    hostEmail: SHOWCASE_OWNER_EMAIL,
    groupName: SHOWCASE_GROUP_NAMES.NOCNI_STUL,
    isPublic: false,
    dayOffset: -12,
    startHour: 21,
    durationMinutes: 22,
    locationType: 'ONLINE',
    location: 'Online herna Deskoverz',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'ALL',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL, score: 15, isWinner: true },
      { email: 'klara@deskohry.cz', score: 11, isWinner: false },
      { email: 'ondrej.horak@hraci.cz', score: 9, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS014',
    title: 'Na křídlech – nedělní káva a ptáci',
    description: 'Pohodové odpolední hraní u výběrové kávy.',
    gameQuery: { bggId: ENRICHED_BGG.WINGSPAN },
    hostEmail: 'lucie.dvorakova@hraci.cz',
    isPublic: true,
    dayOffset: -41,
    startHour: 15,
    durationMinutes: 76,
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    minPlayers: 2,
    maxPlayers: 5,
    status: 'COMPLETED',
    experienceLevel: 'ALL',
    participants: [
      { email: 'eva.vesela@hraci.cz', score: 94, isWinner: true },
      { email: SHOWCASE_OWNER_EMAIL, score: 88, isWinner: false },
      { email: 'lucie.dvorakova@hraci.cz', score: 82, isWinner: false },
      { email: 'petra.novakova@hraci.cz', score: 77, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS015',
    title: 'Scythe – východoevropské tažení',
    description: 'Pět frakcí na mapě a napínavý boj o Továrnu.',
    gameQuery: { bggId: ENRICHED_BGG.SCYTHE },
    hostEmail: SHOWCASE_OWNER_EMAIL,
    isPublic: true,
    dayOffset: -52,
    startHour: 17,
    durationMinutes: 124,
    locationType: 'OFFLINE',
    location: 'Kostky & Káva — Herna U Honzy, Praha',
    minPlayers: 3,
    maxPlayers: 5,
    status: 'COMPLETED',
    experienceLevel: 'EXPERIENCED',
    participants: [
      { email: SHOWCASE_OWNER_EMAIL, score: 86, isWinner: true },
      { email: 'jakub.kucera@hraci.cz', score: 79, isWinner: false },
      { email: 'filip.marek@hraci.cz', score: 74, isWinner: false },
      { email: 'tomas.svoboda@hraci.cz', score: 66, isWinner: false },
    ],
  },

  // --- Community completed matches across additional games for Hall of Fame & Global Analytics ---
  {
    inviteCode: 'SES-HS016',
    title: 'Rodinný večer u Osadníků z Katanu',
    description: 'Klasické obchodování s ovcemi a cihlami.',
    gameQuery: { bggId: ENRICHED_BGG.CATAN },
    hostEmail: 'lucie.dvorakova@hraci.cz',
    isPublic: true,
    dayOffset: -9,
    startHour: 18,
    durationMinutes: 82,
    locationType: 'OFFLINE',
    location: 'Bohemia Boards & Brews, Praha',
    minPlayers: 3,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'BEGINNER',
    participants: [
      { email: 'lucie.dvorakova@hraci.cz', score: 10, isWinner: true },
      { email: 'tereza.prochazkova@hraci.cz', score: 9, isWinner: false },
      { email: 'barbora.pokorna@hraci.cz', score: 8, isWinner: false },
      { email: 'david.pospisil@hraci.cz', score: 7, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS017',
    title: 'Carcassonne – kláštery a louky',
    description: 'Rychlá odpolední partie v olomouckém klubu.',
    gameQuery: { bggId: ENRICHED_BGG.CARCASSONNE },
    hostEmail: 'eva.vesela@hraci.cz',
    isPublic: true,
    dayOffset: -19,
    startHour: 16,
    durationMinutes: 48,
    locationType: 'OFFLINE',
    location: 'Klub Deskohraní Olomouc',
    minPlayers: 2,
    maxPlayers: 5,
    status: 'COMPLETED',
    experienceLevel: 'ALL',
    participants: [
      { email: 'eva.vesela@hraci.cz', score: 112, isWinner: true },
      { email: 'simona.benesova@hraci.cz', score: 98, isWinner: false },
      { email: 'kristyna.hajkova@hraci.cz', score: 91, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS018',
    title: 'Kaskádie – nedělní výzva',
    description: 'Divočina severozápadu a rekordní skóre lososů.',
    gameQuery: { bggId: ENRICHED_BGG.CASCADIA },
    hostEmail: 'petra.novakova@hraci.cz',
    isPublic: true,
    dayOffset: -31,
    startHour: 15,
    durationMinutes: 49,
    locationType: 'OFFLINE',
    location: 'Meeple Bar Brno',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'ALL',
    participants: [
      { email: 'petra.novakova@hraci.cz', score: 108, isWinner: true },
      { email: 'marketa.nemcova@hraci.cz', score: 99, isWinner: false },
      { email: 'anna.jelinkova@hraci.cz', score: 94, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS019',
    title: 'Azul – portugalské mozaiky',
    description: 'Taktické rozebírání kachliček bez ztráty bodů na podlaze.',
    gameQuery: { bggId: ENRICHED_BGG.AZUL },
    hostEmail: 'klara@deskohry.cz',
    isPublic: true,
    dayOffset: -45,
    startHour: 19,
    durationMinutes: 42,
    locationType: 'OFFLINE',
    location: 'Geekárna Praha',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'ALL',
    participants: [
      { email: 'klara@deskohry.cz', score: 87, isWinner: true },
      { email: 'ondrej.horak@hraci.cz', score: 79, isWinner: false },
      { email: 'filip.marek@hraci.cz', score: 73, isWinner: false },
    ],
  },
  {
    inviteCode: 'SES-HS020',
    title: 'Through the Ages – sobotní civilizační epopej',
    description: 'Celodenní civilizační strategie od starověku po kosmický věk.',
    gameQuery: { bggId: ENRICHED_BGG.THROUGH_THE_AGES },
    hostEmail: 'jakub.kucera@hraci.cz',
    isPublic: true,
    dayOffset: -64,
    startHour: 13,
    durationMinutes: 195,
    locationType: 'OFFLINE',
    location: 'Dračí Doupě Ostrava',
    minPlayers: 2,
    maxPlayers: 4,
    status: 'COMPLETED',
    experienceLevel: 'COMPETITIVE',
    participants: [
      { email: 'jakub.kucera@hraci.cz', score: 241, isWinner: true },
      { email: 'michal.ruzicka@hraci.cz', score: 229, isWinner: false },
      { email: 'vojta.kral@hraci.cz', score: 204, isWinner: false },
    ],
  },
];

function buildInitialTurnState(host: ShowcaseUser, players: ShowcaseUser[]) {
  const turnOrder = players.map((p) => ({
    userId: p.id,
    username: p.username,
    avatarUrl: p.avatarUrl,
  }));
  return {
    currentUserId: host.id,
    currentUsername: host.username,
    roundNumber: 2,
    turnIndex: 0,
    turnOrder,
    turnStartedAt: new Date().toISOString(),
  };
}

export async function seedSessions(): Promise<void> {
  console.log('🎲 Seeding game tables (general public, group public/private & completed history)...');

  const userMap = await loadShowcaseUserMap();
  const gameCatalog = await loadShowcaseGameCatalog();
  const pluginByGameId = await loadApprovedPluginsByGameId();

  const allGroups = await prisma.gameGroup.findMany({
    select: { id: true, name: true, visibility: true },
  });
  const groupByName = new Map(allGroups.map((g) => [g.name, g]));

  const allSpecs = [...ACTIVE_SESSIONS, ...COMPLETED_SESSIONS];
  let createdCount = 0;

  for (let i = 0; i < allSpecs.length; i++) {
    const spec = allSpecs[i]!;
    const existing = await prisma.gameSession.findUnique({
      where: { inviteCode: spec.inviteCode },
      select: { id: true },
    });
    if (existing) {
      continue;
    }

    const host = requireShowcaseUser(userMap, spec.hostEmail);
    const game = resolveShowcaseGame(gameCatalog, spec.gameQuery, i);
    const group = spec.groupName ? groupByName.get(spec.groupName) ?? null : null;
    const effectiveIsPublic = group?.visibility === 'PRIVATE' ? false : spec.isPublic;
    const plugin = spec.attachPlugin ? pluginByGameId.get(game.id) ?? null : null;

    const startTime = buildZonedDate(spec.dayOffset, spec.startHour);
    const endTime =
      spec.status === 'COMPLETED'
        ? new Date(startTime.getTime() + (spec.durationMinutes ?? game.playTimeMinutes ?? 90) * 60_000)
        : null;

    const resolvedParticipants = spec.participants
      .map((p) => {
        const user = userMap.get(p.email);
        if (!user) return null;
        return { user, spec: p };
      })
      .filter((entry): entry is { user: ShowcaseUser; spec: SeedParticipantSpec } => entry !== null);

    let initialGameState: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput | undefined;
    if (plugin?.defaultState && typeof plugin.defaultState === 'object' && !Array.isArray(plugin.defaultState)) {
      const stateObj: Record<string, unknown> = {
        ...(plugin.defaultState as Record<string, unknown>),
      };
      if (spec.status === 'IN_PROGRESS') {
        stateObj._turnState = buildInitialTurnState(
          host,
          resolvedParticipants.map((p) => p.user)
        );
      }
      initialGameState = stateObj as Prisma.InputJsonValue;
    }

    const session = await prisma.gameSession.create({
      data: {
        title: spec.title,
        description: spec.description,
        gameId: game.id,
        pluginId: plugin?.id ?? null,
        hostId: host.id,
        groupId: group?.id ?? null,
        isPublic: effectiveIsPublic,
        inviteCode: spec.inviteCode,
        startTime,
        endTime,
        locationType: spec.locationType,
        location: spec.location,
        minPlayers: spec.minPlayers,
        maxPlayers: spec.maxPlayers,
        status: spec.status,
        experienceLevel: spec.experienceLevel,
        ...(initialGameState !== undefined ? { gameState: initialGameState } : {}),
        participants: {
          create: resolvedParticipants.map(({ user, spec: pSpec }) => ({
            userId: user.id,
            role: user.id === host.id ? 'HOST' : 'PLAYER',
            status: 'JOINED',
            score: pSpec.score ?? null,
            isWinner: pSpec.isWinner ?? false,
          })),
        },
      },
      select: { id: true, title: true },
    });

    if (spec.chatMessages && spec.chatMessages.length > 0) {
      const baseTime = Date.now() - 2 * 3_600_000;
      await prisma.sessionMessage.createMany({
        data: spec.chatMessages.map((msg, idx) => {
          const sender = userMap.get(msg.senderEmail) ?? host;
          return {
            sessionId: session.id,
            senderId: sender.id,
            content: msg.content,
            createdAt: new Date(baseTime + idx * 600_000),
          };
        }),
      });
    }

    // Announce upcoming/active group-linked tables in group chat
    if (group && spec.status !== 'COMPLETED') {
      const existingAnnouncement = await prisma.groupMessage.findFirst({
        where: { groupId: group.id, sessionId: session.id, type: 'SESSION_CREATED' },
        select: { id: true },
      });
      if (!existingAnnouncement) {
        await prisma.groupMessage.create({
          data: {
            groupId: group.id,
            senderId: host.id,
            type: 'SESSION_CREATED',
            content: `${host.username} založil/a nový herní stůl „${session.title}“ (${game.title}).`,
            sessionId: session.id,
          },
        });
      }
    }

    createdCount += 1;
  }

  console.log(
    `✅ Game sessions ready (${createdCount} newly created, ${allSpecs.length} total specs: ${ACTIVE_SESSIONS.length} active/upcoming + ${COMPLETED_SESSIONS.length} completed).\n`
  );
}

if (process.argv[1]?.endsWith('sessions.seed.ts')) {
  seedSessions()
    .catch((err) => {
      console.error('❌ Error seeding sessions:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
