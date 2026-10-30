import { prisma } from '../../src/db.js';

export async function seedPlugins() {
  console.log('  -> Seeding community UI plugins...');

  // Find games
  const marsGame = await prisma.game.findFirst({
    where: { title: { contains: 'Terraforming Mars' } },
  });

  const catanGame = await prisma.game.findFirst({
    where: { title: { contains: 'Catan' } },
  });

  const gloomGame = await prisma.game.findFirst({
    where: { title: { contains: 'Gloomhaven' } },
  });

  // Find a test author user (e.g. dev-host or any user)
  const author = await prisma.user.findFirst({
    where: { username: 'honza_deskovkar' },
  });

  if (!author) {
    console.log('     ⚠️ No author user found, skipping plugin seed.');
    return;
  }

  // 1. Terraforming Mars Plugin
  if (marsGame) {
    const existing = await prisma.plugin.findFirst({
      where: { name: 'Asistent terraformace a zdrojů' },
    });

    if (!existing) {
      await prisma.plugin.create({
        data: {
          name: 'Asistent terraformace a zdrojů',
          description:
            'Kompletní digitální hráčská deska a ukazatel globálních parametrů Marsu (kyslík a teplota) pro hráče u stolu.',
          version: '1.2.0',
          gameId: marsGame.id,
          authorId: author.id,
          status: 'APPROVED',
          uiSchema: {
            title: 'Terraforming Mars - Řídicí panel',
            description: 'Globální parametry planety a osobní produkční deska hráče',
            layout: 'grid',
            columns: 2,
            widgets: [
              {
                id: 'oxygen',
                type: 'track',
                label: 'Kyslík v atmosféře',
                description: 'Globální parametr terraformace',
                min: 0,
                max: 14,
                step: 1,
                unit: '%',
                defaultValue: 0,
                scope: 'shared',
                milestones: [
                  { value: 0, label: 'Start' },
                  { value: 8, label: 'Teplota +1' },
                  { value: 14, label: 'Cíl 14%' },
                ],
              },
              {
                id: 'temperature',
                type: 'track',
                label: 'Globální teplota',
                description: 'Zahřívání planety',
                min: -30,
                max: 8,
                step: 2,
                unit: '°C',
                defaultValue: -30,
                scope: 'shared',
                milestones: [
                  { value: -30, label: '-30°' },
                  { value: 0, label: 'Voda' },
                  { value: 8, label: '+8°' },
                ],
              },
              {
                id: 'megacredits',
                type: 'counter',
                label: 'MegaCredity (M€)',
                description: 'Dostupné finance hráče',
                min: 0,
                defaultValue: 20,
                step: 5,
                unit: 'M€',
                color: 'amber',
                icon: '🪙',
                scope: 'per_player',
              },
              {
                id: 'steel',
                type: 'counter',
                label: 'Ocel (Zásoba)',
                description: '1 ocel = 2 M€ pro stavební projekty',
                min: 0,
                defaultValue: 0,
                step: 1,
                unit: 'ks',
                color: 'slate',
                icon: '🔩',
                scope: 'per_player',
              },
              {
                id: 'plants',
                type: 'counter',
                label: 'Rostliny',
                description: '8 rostlin = 1 dílek zeleně',
                min: 0,
                defaultValue: 0,
                step: 1,
                unit: 'ks',
                color: 'emerald',
                icon: '🌱',
                scope: 'per_player',
              },
              {
                id: 'heat',
                type: 'counter',
                label: 'Teplo',
                description: '8 tepla = zvýšení teploty o 2°C',
                min: 0,
                defaultValue: 0,
                step: 1,
                unit: 'ks',
                color: 'rose',
                icon: '🔥',
                scope: 'per_player',
              },
            ],
          },
          defaultState: {
            oxygen: 0,
            temperature: -30,
            players: {},
          },
        },
      });
      console.log('     ✓ Seeded Terraforming Mars plugin');
    }
  }

  // 2. Catan Plugin
  if (catanGame) {
    const existing = await prisma.plugin.findFirst({
      where: { name: 'Catan: Kostky & Suroviny' },
    });

    if (!existing) {
      await prisma.plugin.create({
        data: {
          name: 'Catan: Kostky & Suroviny',
          description:
            'Generátor společného hodu 2k6 s historií, tahový časovač a osobní inventář 5 základních surovin.',
          version: '1.0.1',
          gameId: catanGame.id,
          authorId: author.id,
          status: 'APPROVED',
          uiSchema: {
            title: 'Catan: Asistent osadníků',
            description: 'Generátor hodu kostkami a evidence surovin hráčů',
            layout: 'grid',
            columns: 2,
            widgets: [
              {
                id: 'catan_dice',
                type: 'dice_roller',
                label: 'Hod dvěma kostkami (2k6)',
                diceType: '2d6',
                scope: 'shared',
              },
              {
                id: 'turn_timer',
                type: 'timer',
                label: 'Časový limit na tah',
                durationSeconds: 90,
                scope: 'shared',
              },
              {
                id: 'wood',
                type: 'counter',
                label: 'Dřevo',
                min: 0,
                defaultValue: 0,
                step: 1,
                color: 'emerald',
                icon: '🪵',
                scope: 'per_player',
              },
              {
                id: 'brick',
                type: 'counter',
                label: 'Cihla',
                min: 0,
                defaultValue: 0,
                step: 1,
                color: 'rose',
                icon: '🧱',
                scope: 'per_player',
              },
              {
                id: 'wheat',
                type: 'counter',
                label: 'Obilí',
                min: 0,
                defaultValue: 0,
                step: 1,
                color: 'amber',
                icon: '🌾',
                scope: 'per_player',
              },
              {
                id: 'ore',
                type: 'counter',
                label: 'Ruda',
                min: 0,
                defaultValue: 0,
                step: 1,
                color: 'slate',
                icon: '🪨',
                scope: 'per_player',
              },
            ],
          },
          defaultState: {
            catan_dice: { lastRoll: null, history: [] },
            turn_timer: { remainingSeconds: 90, isRunning: false },
            players: {},
          },
        },
      });
      console.log('     ✓ Seeded Catan plugin');
    }
  }

  // 3. Gloomhaven Tactical Assistant
  if (gloomGame) {
    const existing = await prisma.plugin.findFirst({
      where: { name: 'Taktický bojový asistent' },
    });

    if (!existing) {
      await prisma.plugin.create({
        data: {
          name: 'Taktický bojový asistent',
          description:
            'Sledovač životů postav (HP), manové zásoby, počítadlo bojových kol a d20 kostka pro ověřovací testy.',
          version: '1.0.0',
          gameId: gloomGame.id,
          authorId: author.id,
          status: 'APPROVED',
          uiSchema: {
            title: 'Bojový asistent pro dobrodruhy',
            description: 'Sledování životů, many a hody kostkou',
            layout: 'grid',
            columns: 2,
            widgets: [
              {
                id: 'd20_roll',
                type: 'dice_roller',
                label: 'Hod d20 kostkou',
                diceType: 'd20',
                scope: 'shared',
              },
              {
                id: 'combat_round',
                type: 'track',
                label: 'Bojové kolo',
                min: 1,
                max: 12,
                step: 1,
                defaultValue: 1,
                scope: 'shared',
              },
              {
                id: 'hp',
                type: 'counter',
                label: 'Životy (HP)',
                description: 'Zdraví postavy',
                min: 0,
                max: 40,
                defaultValue: 16,
                step: 1,
                color: 'rose',
                icon: '❤️',
                scope: 'per_player',
              },
              {
                id: 'mana',
                type: 'counter',
                label: 'Mana / Energie',
                description: 'Zdroje pro dovednosti',
                min: 0,
                max: 20,
                defaultValue: 8,
                step: 1,
                color: 'blue',
                icon: '✨',
                scope: 'per_player',
              },
            ],
          },
          defaultState: {
            d20_roll: { lastRoll: null, history: [] },
            combat_round: 1,
            players: {},
          },
        },
      });
      console.log('     ✓ Seeded Gloomhaven plugin');
    }
  }

  // 4. Prší Plugin
  const prsiGame = await prisma.game.findFirst({
    where: { title: { contains: 'Prší' } },
  });

  if (prsiGame) {
    const existing = await prisma.plugin.findFirst({
      where: { name: 'Asistent pro karetní hru Prší' },
    });

    const prsiPluginData = {
      name: 'Asistent pro karetní hru Prší',
      description:
        'Jednoduchý pomocník pro tradiční české Prší: sledování tahů hráčů u stolu a volba barvy po zahrání Svrška.',
      version: '1.2.0',
      gameId: prsiGame.id,
      authorId: author.id,
      status: 'APPROVED' as const,
      uiSchema: {
        title: 'Prší - Volba barvy (Svršek)',
        description: 'Barva vyhlášená při zahrání svrška',
        layout: 'grid',
        columns: 1,
        widgets: [
          {
            id: 'active_suit',
            type: 'track',
            label: 'Barva zvolená Svrškem',
            description: 'Kliknutím zvolte, na jakou barvu Svršek mění hru',
            min: 1,
            max: 4,
            defaultValue: 1,
            scope: 'shared',
            milestones: [
              { value: 1, label: '♥️ Srdce' },
              { value: 2, label: '🍃 Listy' },
              { value: 3, label: '🔔 Kule' },
              { value: 4, label: '🌰 Žaludy' },
            ],
          },
        ],
      },
      defaultState: {
        active_suit: 1,
        wins: {},
      },
    };

    if (existing) {
      await prisma.plugin.update({
        where: { id: existing.id },
        data: prsiPluginData,
      });
      console.log('     ✓ Updated Prší plugin');
    } else {
      await prisma.plugin.create({
        data: prsiPluginData,
      });
      console.log('     ✓ Seeded Prší plugin');
    }
  }
}
