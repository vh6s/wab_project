import { prisma } from '../../src/db.js';

export async function seedPlugins() {
  console.log('  -> Seeding community UI plugins for Prší, Poker and Kostky...');

  // Find author user
  const author =
    (await prisma.user.findFirst({ where: { username: 'honza_deskovkar' } })) ||
    (await prisma.user.findFirst());

  if (!author) {
    console.log('     ⚠️ No author user found, skipping plugin seed.');
    return;
  }

  // 1. Prší Game & Plugin
  const prsiGame = await prisma.game.findFirst({
    where: { title: 'Prší' },
  });

  if (prsiGame) {
    const existingPrsi = await prisma.plugin.findFirst({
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
        layout: 'grid' as const,
        columns: 1 as const,
        widgets: [
          {
            id: 'active_suit',
            type: 'track' as const,
            label: 'Barva zvolená Svrškem',
            description: 'Kliknutím zvolte, na jakou barvu Svršek mění hru',
            min: 1,
            max: 4,
            defaultValue: 1,
            scope: 'shared' as const,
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

    if (existingPrsi) {
      await prisma.plugin.update({
        where: { id: existingPrsi.id },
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

  // 2. Poker Game & Plugin
  const pokerGame = await prisma.game.findFirst({
    where: { title: 'Poker' },
  });

  if (pokerGame) {
    const existingPoker = await prisma.plugin.findFirst({
      where: { name: 'Pokerový stůl a sázkový manažer' },
    });

    const pokerPluginData = {
      name: 'Pokerový stůl a sázkový manažer',
      description:
        'Digitální pokerový asistent pro Texas Hold\'em: sledování fází sázení (Pre-Flop až Showdown), správa společného banku (potu), sázek a žetonů hráčů u stolu.',
      version: '1.0.0',
      gameId: pokerGame.id,
      authorId: author.id,
      status: 'APPROVED' as const,
      uiSchema: {
        title: 'Pokerový stůl & Sázky',
        description: 'Správa sázkových kol, potu a žetonů hráčů',
        layout: 'grid' as const,
        columns: 2 as const,
        widgets: [
          {
            id: 'betting_stage',
            type: 'track' as const,
            label: 'Fáze sázení',
            description: 'Aktuální sázkové kolo',
            min: 1,
            max: 5,
            defaultValue: 1,
            scope: 'shared' as const,
            milestones: [
              { value: 1, label: 'Pre-Flop' },
              { value: 2, label: 'Flop' },
              { value: 3, label: 'Turn' },
              { value: 4, label: 'River' },
              { value: 5, label: 'Showdown' },
            ],
          },
          {
            id: 'pot',
            type: 'counter' as const,
            label: 'Společný bank (Pot)',
            description: 'Celkový součet sázek na stole',
            min: 0,
            defaultValue: 0,
            step: 50,
            unit: 'žetonů',
            color: 'emerald' as const,
            icon: '🪙',
            scope: 'shared' as const,
          },
          {
            id: 'current_bet',
            type: 'counter' as const,
            label: 'Aktuální sázka k dorovnání',
            description: 'Výše sázky pro dorovnání (Call) nebo minimální navýšení',
            min: 0,
            defaultValue: 20,
            step: 10,
            unit: 'žetonů',
            color: 'blue' as const,
            icon: '🎯',
            scope: 'shared' as const,
          },
          {
            id: 'player_stack',
            type: 'counter' as const,
            label: 'Žetony hráče (Stack)',
            description: 'Dostupné žetony vybraného hráče u stolu',
            min: 0,
            defaultValue: 1000,
            step: 50,
            unit: 'žetonů',
            color: 'indigo' as const,
            icon: '💼',
            scope: 'per_player' as const,
          },
        ],
      },
      defaultState: {
        betting_stage: 1,
        pot: 0,
        current_bet: 20,
        players: {},
        wins: {},
      },
    };

    if (existingPoker) {
      await prisma.plugin.update({
        where: { id: existingPoker.id },
        data: pokerPluginData,
      });
      console.log('     ✓ Updated Poker plugin');
    } else {
      await prisma.plugin.create({
        data: pokerPluginData,
      });
      console.log('     ✓ Seeded Poker plugin');
    }
  }

  // 3. Kostky Game & Plugin
  const kostkyGame = await prisma.game.findFirst({
    where: { title: 'Kostky' },
  });

  if (kostkyGame) {
    const existingKostky = await prisma.plugin.findFirst({
      where: { name: 'Asistent pro hru v kostky' },
    });

    const kostkyPluginData = {
      name: 'Asistent pro hru v kostky',
      description:
        'Digitální hra v kostky podle Kingdom Come: Deliverance (Farkle): hod 6 kostkami naráz, postupné odkládání bodovaných kombinací a možnost riskovat další hody.',
      version: '1.2.0',
      gameId: kostkyGame.id,
      authorId: author.id,
      status: 'APPROVED' as const,
      uiSchema: {
        title: 'Hra v kostky (Kingdom Come)',
        description: 'Hod 6 kostkami, odkládání bodovaných kostek a zápis bodů',
        layout: 'grid' as const,
        columns: 2 as const,
        widgets: [
          {
            id: 'kcd_dice',
            type: 'dice_roller' as const,
            diceType: '6d6' as const,
            gameMode: 'kcd_farkle' as const,
            label: 'Kostky u stolu',
            description: 'Klikněte na kostky pro odložení do bodované zásoby',
            scope: 'shared' as const,
          },
          {
            id: 'game_round',
            type: 'track' as const,
            label: 'Kolo hry',
            description: 'Aktuální herní kolo',
            min: 1,
            max: 10,
            step: 1,
            defaultValue: 1,
            unit: '. kolo',
            scope: 'shared' as const,
          },
          {
            id: 'total_score',
            type: 'counter' as const,
            label: 'Celkové skóre hráče',
            description: 'Celkový součet bodů za všechna odehraná kola',
            min: 0,
            defaultValue: 0,
            step: 50,
            unit: 'bodů',
            color: 'indigo' as const,
            icon: '🏆',
            scope: 'per_player' as const,
          },
        ],
      },
      defaultState: {
        kcd_dice: {
          dice: [
            { id: 1, value: 1, status: 'in_hand' },
            { id: 2, value: 2, status: 'in_hand' },
            { id: 3, value: 3, status: 'in_hand' },
            { id: 4, value: 4, status: 'in_hand' },
            { id: 5, value: 5, status: 'in_hand' },
            { id: 6, value: 6, status: 'in_hand' },
          ],
          turnPoints: 0,
          hasRolled: false,
          isBust: false,
          history: [],
        },
        game_round: 1,
        players: {},
        wins: {},
      },
    };

    if (existingKostky) {
      await prisma.plugin.update({
        where: { id: existingKostky.id },
        data: kostkyPluginData,
      });
      console.log('     ✓ Updated Kostky plugin');
    } else {
      await prisma.plugin.create({
        data: kostkyPluginData,
      });
      console.log('     ✓ Seeded Kostky plugin');
    }
  }

  // Clean up any other plugins not matching these 3
  const allowedPluginNames = [
    'Asistent pro karetní hru Prší',
    'Pokerový stůl a sázkový manažer',
    'Asistent pro hru v kostky',
  ];
  await prisma.plugin.deleteMany({
    where: { name: { notIn: allowedPluginNames } },
  });

  console.log('  ✅ Plugins seeded successfully.\n');
}
