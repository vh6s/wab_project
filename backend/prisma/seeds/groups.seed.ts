import bcrypt from 'bcryptjs';
import { prisma } from '../../src/db.js';

const GROUP_OWNER_EMAIL = 'vojtechbrenek173@gmail.com';
const FALLBACK_OWNER_USERNAME = 'vojtechbrenek173';

interface SeedGroupSpec {
  name: string;
  description: string;
  visibility: 'PUBLIC' | 'PRIVATE';
  passcode?: string;
  messages: Array<{ fromOwner?: boolean; content: string }>;
}

const COMMUNITY_GROUPS: SeedGroupSpec[] = [
  {
    name: 'Brněnská liga těžkých Euroher',
    description:
      'Pravidelné večery u strategických a ekonomických her typu Brass: Birmingham, Ark Nova, Terraforming Mars nebo Duna: Impérium. Hrajeme každý čtvrtek od 18:00.',
    visibility: 'PUBLIC',
    messages: [
      { fromOwner: true, content: 'Vítejte v brněnské lize! Tento čtvrtek otevíráme stůl na Brass: Birmingham od 18:00.' },
      { content: 'Super, hlásím se! Mám vzít i rozšíření nebo kovové žetony?' },
      { fromOwner: true, content: 'Kovové žetony se určitě hodí, vezmi je prosím s sebou.' },
    ],
  },
  {
    name: 'Pražské deskovky a pivo',
    description:
      'Otevřená pražská komunita pro všechny fanoušky moderních deskovek – domlouváme stoly v hernách na Vinohradech, Smíchově i v Karlíně.',
    visibility: 'PUBLIC',
    messages: [
      { fromOwner: true, content: 'Ahoj všichni! Kdo má chuť zajít v pátek večer do herny na jednu partii Scythe a pár rychlovek?' },
      { content: 'Já se určitě přidám kolem sedmé, klidně vezmu i Kaskádii na rozehrání.' },
    ],
  },
  {
    name: 'Rodinné a párty hry pro začátečníky',
    description:
      'Přátelská skupina pro nové hráče i občasné deskovkáře. Pravidla vždy vysvětlíme na začátku – hrajeme Carcassonne, Osadníky z Katanu, Krycí jména nebo Azul.',
    visibility: 'PUBLIC',
    messages: [
      { fromOwner: true, content: 'Nebojte se přijít i bez znalosti pravidel – vždy na začátku vše v klidu ukážeme na stole.' },
      { content: 'Díky moc za včerejší hru Krycích jmen, příště přivedu ještě dva kamarády!' },
    ],
  },
  {
    name: 'Turnajový klub Deskoverz',
    description:
      'Organizace ligových kol, příprava na online i offline turnaje a sdílení statistik z odehraných partií v 7 Wonders Duel, Prší a dalších hrách.',
    visibility: 'PUBLIC',
    messages: [
      { fromOwner: true, content: 'Příští týden spouštíme nový víkendový pavouk v 7 Wonders Duel – sledujte záložku Turnaje!' },
      { content: 'Už trénuju, minule mi finále uteklo o dva body.' },
    ],
  },
  {
    name: 'Kampaňová družina: Gloomhaven & Nemesis',
    description:
      'Uzavřená skupina pro naši stálou kampaňovou partu. Domlouváme termíny dalších scénářů, správu postav a tajné cíle.',
    visibility: 'PRIVATE',
    passcode: 'kampan2026',
    messages: [
      { fromOwner: true, content: 'Další scénář Gloomhavenu pojedeme v neděli od 15:00 – nezapomeňte si připravit nové karty schopností.' },
      { content: 'Zapsáno v kalendáři, na neděli mám volno až do večera.' },
    ],
  },
  {
    name: 'Noční karetní a kostkový stůl',
    description:
      'Pozdní online i živé partie karetních klasik a kostkových her (Prší, Farkle, Poker). Soukromý stůl pro zvané hráče.',
    visibility: 'PRIVATE',
    passcode: 'kostky2026',
    messages: [
      { fromOwner: true, content: 'Dnes po 21:00 otevíráme stůl na kostky a Prší s pluginem – kód ke vstupu zůstává stejný.' },
    ],
  },
];

async function resolveGroupOwner() {
  const existing = await prisma.user.findUnique({
    where: { email: GROUP_OWNER_EMAIL },
    select: { id: true, email: true, username: true },
  });
  if (existing) {
    return existing;
  }

  const userRole = await prisma.role.upsert({
    where: { name: 'USER' },
    update: {},
    create: { name: 'USER' },
  });

  const usernameConflict = await prisma.user.findUnique({
    where: { username: FALLBACK_OWNER_USERNAME },
    select: { id: true },
  });
  const username = usernameConflict
    ? `${FALLBACK_OWNER_USERNAME}_${Date.now().toString(36).slice(-4)}`
    : FALLBACK_OWNER_USERNAME;

  return prisma.user.create({
    data: {
      email: GROUP_OWNER_EMAIL,
      username,
      passwordHash: null,
      roleId: userRole.id,
      bio: 'Správce komunitních deskoherních skupin na platformě Deskoverz.',
    },
    select: { id: true, email: true, username: true },
  });
}

export async function seedGroups(): Promise<void> {
  console.log('👥 Seeding community game groups...');

  const owner = await resolveGroupOwner();
  const otherUsers = await prisma.user.findMany({
    where: { id: { not: owner.id }, isBanned: false },
    select: { id: true, username: true },
    orderBy: { createdAt: 'asc' },
    take: 8,
  });

  for (let index = 0; index < COMMUNITY_GROUPS.length; index++) {
    const spec = COMMUNITY_GROUPS[index]!;
    const passcodeHash =
      spec.visibility === 'PRIVATE' && spec.passcode
        ? await bcrypt.hash(spec.passcode, 12)
        : null;

    const existing = await prisma.gameGroup.findFirst({
      where: { name: spec.name },
      select: { id: true },
    });

    const group = existing
      ? await prisma.gameGroup.update({
          where: { id: existing.id },
          data: {
            description: spec.description,
            visibility: spec.visibility,
            passcodeHash,
            ownerId: owner.id,
          },
          select: { id: true, name: true, visibility: true },
        })
      : await prisma.gameGroup.create({
          data: {
            name: spec.name,
            description: spec.description,
            visibility: spec.visibility,
            passcodeHash,
            ownerId: owner.id,
          },
          select: { id: true, name: true, visibility: true },
        });

    await prisma.groupMember.updateMany({
      where: { groupId: group.id, userId: { not: owner.id }, role: 'OWNER' },
      data: { role: 'MEMBER' },
    });

    await prisma.groupMember.upsert({
      where: { groupId_userId: { groupId: group.id, userId: owner.id } },
      update: { role: 'OWNER', status: 'JOINED' },
      create: { groupId: group.id, userId: owner.id, role: 'OWNER', status: 'JOINED' },
    });

    const groupPeers =
      otherUsers.length > 0
        ? [
            otherUsers[index % otherUsers.length]!,
            ...(otherUsers.length > 1 ? [otherUsers[(index + 1) % otherUsers.length]!] : []),
            ...(otherUsers.length > 2 && spec.visibility === 'PUBLIC'
              ? [otherUsers[(index + 2) % otherUsers.length]!]
              : []),
          ]
        : [];

    for (const peer of groupPeers) {
      await prisma.groupMember.upsert({
        where: { groupId_userId: { groupId: group.id, userId: peer.id } },
        update: { role: 'MEMBER', status: 'JOINED' },
        create: { groupId: group.id, userId: peer.id, role: 'MEMBER', status: 'JOINED' },
      });
    }

    const existingMessageCount = await prisma.groupMessage.count({
      where: { groupId: group.id },
    });

    if (existingMessageCount === 0) {
      const peerSenderId = groupPeers[0]?.id ?? owner.id;
      const baseTime = Date.now() - (COMMUNITY_GROUPS.length - index) * 3_600_000;
      await prisma.groupMessage.createMany({
        data: spec.messages.map((msg, msgIndex) => ({
          groupId: group.id,
          senderId: msg.fromOwner ? owner.id : peerSenderId,
          content: msg.content,
          createdAt: new Date(baseTime + msgIndex * 300_000),
        })),
      });
    }

    console.log(`  ✓ Group ready: ${group.name} (${group.visibility}) — owner: ${owner.email}`);
  }

  console.log(`✅ ${COMMUNITY_GROUPS.length} community groups seeded (owner: ${owner.username} <${owner.email}>).\n`);
}

if (process.argv[1]?.endsWith('groups.seed.ts')) {
  seedGroups()
    .catch((err) => {
      console.error('❌ Error seeding community groups:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
