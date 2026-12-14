import bcrypt from 'bcryptjs';
import { prisma } from '../../src/db.js';
import {
  loadShowcaseUserMap,
  requireShowcaseUser,
  SHOWCASE_OWNER_EMAIL,
} from './seed-helpers.js';

export const SHOWCASE_GROUP_NAMES = {
  PRAHA_PUB: 'Pražské deskovky a pivo',
  TURNAJOVY_KLUB: 'Turnajový klub Deskoverz',
  KAMPANOVA_DRUZINA: 'Kampaňová družina: Gloomhaven & Duna',
  BRNO_EURO: 'Brněnská liga těžkých Euroher',
  NOCNI_STUL: 'Noční karetní a kostkový stůl',
  RODINNE_HRY: 'Rodinné a párty hry pro začátečníky',
  OSTRAVA_PEVNOST: 'Ostravská strategická pevnost',
} as const;

interface SeedGroupSpec {
  name: string;
  description: string;
  visibility: 'PUBLIC' | 'PRIVATE';
  passcode?: string;
  ownerEmail: string;
  memberEmails: readonly string[];
  messages: ReadonlyArray<{ senderEmail: string; content: string }>;
}

const COMMUNITY_GROUPS: readonly SeedGroupSpec[] = [
  {
    name: SHOWCASE_GROUP_NAMES.PRAHA_PUB,
    description:
      'Otevřená pražská komunita pro všechny fanoušky moderních deskovek – domlouváme pravidelné stoly v herně Kostky & Káva na Vinohradech i ve Vršovicích.',
    visibility: 'PUBLIC',
    ownerEmail: SHOWCASE_OWNER_EMAIL,
    memberEmails: [
      'klara@deskohry.cz',
      'petra.novakova@hraci.cz',
      'tomas.svoboda@hraci.cz',
      'martin.cerny@hraci.cz',
      'lucie.dvorakova@hraci.cz',
      'jakub.kucera@hraci.cz',
      'eva.vesela@hraci.cz',
      'ondrej.horak@hraci.cz',
      'filip.marek@hraci.cz',
    ],
    messages: [
      {
        senderEmail: SHOWCASE_OWNER_EMAIL,
        content:
          'Ahoj všichni! Tento týden rozjíždíme čtvrteční i páteční stoly v Kostky & Káva – mrkněte na záložku Herní stoly.',
      },
      {
        senderEmail: 'klara@deskohry.cz',
        content: 'Super, beru s sebou kovové žetony a klidně vysvětlím pravidla na Scythe novým členům.',
      },
      {
        senderEmail: 'tomas.svoboda@hraci.cz',
        content: 'Hlasím se na pátek, kolem 18:00 budu na místě!',
      },
    ],
  },
  {
    name: SHOWCASE_GROUP_NAMES.TURNAJOVY_KLUB,
    description:
      'Soutěžní a ligový klub pro organizaci vyřazovacích pavouků, dlouhodobých sezón a tréninkových partií v eurohrách i online kartách a kostkách.',
    visibility: 'PUBLIC',
    ownerEmail: SHOWCASE_OWNER_EMAIL,
    memberEmails: [
      'klara@deskohry.cz',
      'petra.novakova@hraci.cz',
      'tomas.svoboda@hraci.cz',
      'martin.cerny@hraci.cz',
      'jakub.kucera@hraci.cz',
      'ondrej.horak@hraci.cz',
      'filip.marek@hraci.cz',
      'david.pospisil@hraci.cz',
    ],
    messages: [
      {
        senderEmail: SHOWCASE_OWNER_EMAIL,
        content:
          'Zimní klubová liga v Prší i interní liga v Ark Nově jsou v plném proudu – výsledky zapisujte hned po dohrání.',
      },
      {
        senderEmail: 'ondrej.horak@hraci.cz',
        content: 'Díky za perfektní rozlosování skupin, zítra odpoledne odehrajeme zbývající zápasy ve skupině A.',
      },
    ],
  },
  {
    name: SHOWCASE_GROUP_NAMES.KAMPANOVA_DRUZINA,
    description:
      'Uzavřená skupina pro naši stálou kampaňovou partu. Domlouváme termíny scénářů Gloomhavenu, správu postav a uzavřené duely v Duně.',
    visibility: 'PRIVATE',
    passcode: 'kampan2026',
    ownerEmail: SHOWCASE_OWNER_EMAIL,
    memberEmails: [
      'klara@deskohry.cz',
      'martin.cerny@hraci.cz',
      'tomas.svoboda@hraci.cz',
      'filip.marek@hraci.cz',
    ],
    messages: [
      {
        senderEmail: SHOWCASE_OWNER_EMAIL,
        content:
          'V neděli pokračujeme scénářem #14 v Gloomhavenu – nezapomeňte si připravit vylepšené balíčky karet.',
      },
      {
        senderEmail: 'martin.cerny@hraci.cz',
        content: 'Zapsáno, přinesu i poznámky z minulého scénáře a náhradní obaly.',
      },
    ],
  },
  {
    name: SHOWCASE_GROUP_NAMES.BRNO_EURO,
    description:
      'Pravidelné večery u strategických a ekonomických her typu Brass: Birmingham, Ark Nova, Terraforming Mars nebo SETI. Hrajeme každý čtvrtek v Meeple Baru.',
    visibility: 'PUBLIC',
    ownerEmail: 'martin.cerny@hraci.cz',
    memberEmails: [
      SHOWCASE_OWNER_EMAIL,
      'petra.novakova@hraci.cz',
      'klara@deskohry.cz',
      'filip.marek@hraci.cz',
      'michal.ruzicka@hraci.cz',
      'marketa.nemcova@hraci.cz',
    ],
    messages: [
      {
        senderEmail: 'martin.cerny@hraci.cz',
        content:
          'Vítejte v brněnské lize! Tento čtvrtek stavíme na stůl SETI a navazujeme na výsledky posledního poháru.',
      },
      {
        senderEmail: SHOWCASE_OWNER_EMAIL,
        content: 'Tento čtvrtek jedu pracovně do Brna, tak se k vám moc rád přidám ke stolu!',
      },
    ],
  },
  {
    name: SHOWCASE_GROUP_NAMES.NOCNI_STUL,
    description:
      'Pozdní online i živé partie karetních klasik a kostkových her (Prší, Kostky, Poker) s interaktivními herními pluginy. Soukromý stůl pro zvané hráče.',
    visibility: 'PRIVATE',
    passcode: 'kostky2026',
    ownerEmail: 'klara@deskohry.cz',
    memberEmails: [
      SHOWCASE_OWNER_EMAIL,
      'ondrej.horak@hraci.cz',
      'tomas.svoboda@hraci.cz',
      'anna.jelinkova@hraci.cz',
    ],
    messages: [
      {
        senderEmail: 'klara@deskohry.cz',
        content: 'Dnes po 21:00 otevíráme soukromý online stůl na Prší s naším asistentem – heslo skupiny zůstává stejné.',
      },
      {
        senderEmail: SHOWCASE_OWNER_EMAIL,
        content: 'Dorazím hned po zavíračce v herně, počítejte se mnou!',
      },
    ],
  },
  {
    name: SHOWCASE_GROUP_NAMES.RODINNE_HRY,
    description:
      'Přátelská skupina pro nové hráče i občasné deskovkáře. Pravidla vždy vysvětlíme na začátku – hrajeme Carcassonne, Katan, Krycí jména, Dixit nebo Azul.',
    visibility: 'PUBLIC',
    ownerEmail: 'lucie.dvorakova@hraci.cz',
    memberEmails: [
      'eva.vesela@hraci.cz',
      'tereza.prochazkova@hraci.cz',
      'barbora.pokorna@hraci.cz',
      'kristyna.hajkova@hraci.cz',
      'simona.benesova@hraci.cz',
    ],
    messages: [
      {
        senderEmail: 'lucie.dvorakova@hraci.cz',
        content: 'Nebojte se přijít i bez znalosti pravidel – vše v klidu vysvětlíme přímo u stolu.',
      },
      {
        senderEmail: 'eva.vesela@hraci.cz',
        content: 'Díky moc za včerejší Krycí jména, příště vezmu i Na křídlech!',
      },
    ],
  },
  {
    name: SHOWCASE_GROUP_NAMES.OSTRAVA_PEVNOST,
    description:
      'Uzavřená ostravská družina pro víkendové maratony těžkých strategií a válečných her v herně Dračí Doupě.',
    visibility: 'PRIVATE',
    passcode: 'ostrava2026',
    ownerEmail: 'jakub.kucera@hraci.cz',
    memberEmails: [
      'vojta.kral@hraci.cz',
      'radek.fiala@hraci.cz',
      'michal.ruzicka@hraci.cz',
      'david.pospisil@hraci.cz',
    ],
    messages: [
      {
        senderEmail: 'jakub.kucera@hraci.cz',
        content: 'Sobotní maraton Scythe začíná v 13:00 v Dračím Doupěti, vstup do skupiny je na heslo.',
      },
    ],
  },
];

export async function seedGroups(): Promise<void> {
  console.log('👥 Seeding community game groups (public & private around honza@kostky.cz)...');

  const userMap = await loadShowcaseUserMap();

  for (let index = 0; index < COMMUNITY_GROUPS.length; index++) {
    const spec = COMMUNITY_GROUPS[index]!;
    const owner = requireShowcaseUser(userMap, spec.ownerEmail);
    const passcodeHash =
      spec.visibility === 'PRIVATE' && spec.passcode
        ? await bcrypt.hash(spec.passcode, 10)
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

    const desiredMemberIds = new Set<string>([owner.id]);
    for (const memberEmail of spec.memberEmails) {
      const member = userMap.get(memberEmail);
      if (!member || member.id === owner.id) continue;
      desiredMemberIds.add(member.id);
      await prisma.groupMember.upsert({
        where: { groupId_userId: { groupId: group.id, userId: member.id } },
        update: { role: 'MEMBER', status: 'JOINED' },
        create: { groupId: group.id, userId: member.id, role: 'MEMBER', status: 'JOINED' },
      });
    }

    // Ensure showcase non-member groups stay unjoined for Honza even if re-seeded over older data
    const honza = userMap.get(SHOWCASE_OWNER_EMAIL);
    if (honza && !desiredMemberIds.has(honza.id)) {
      await prisma.groupMember.deleteMany({
        where: { groupId: group.id, userId: honza.id },
      });
    }

    const existingTextMessageCount = await prisma.groupMessage.count({
      where: { groupId: group.id, type: 'TEXT' },
    });

    if (existingTextMessageCount === 0) {
      const baseTime = Date.now() - (COMMUNITY_GROUPS.length - index + 2) * 3_600_000;
      await prisma.groupMessage.createMany({
        data: spec.messages.map((msg, msgIndex) => {
          const sender = userMap.get(msg.senderEmail) ?? owner;
          return {
            groupId: group.id,
            senderId: sender.id,
            type: 'TEXT' as const,
            content: msg.content,
            createdAt: new Date(baseTime + msgIndex * 420_000),
          };
        }),
      });
    }

    console.log(
      `  ✓ Group ready: ${group.name} (${group.visibility}) — owner: ${owner.username}, members: ${desiredMemberIds.size}`
    );
  }

  console.log(`✅ ${COMMUNITY_GROUPS.length} community groups seeded successfully.\n`);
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
