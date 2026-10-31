import { prisma } from '../src/db.js';

async function main() {
  const adminRole = await prisma.role.findFirst({
    where: { name: 'ADMIN' },
  });

  if (!adminRole) {
    console.error('Role ADMIN not found in database.');
    process.exit(1);
  }

  // Find all users or specifically vojtechbrenedk173@gmail.com / endurovojta173d
  const targetEmail = 'vojtechbrenedk173@gmail.com';
  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: targetEmail },
        { username: 'endurovojta173d' },
      ],
    },
  });

  if (!user) {
    console.log(`User ${targetEmail} not found, listing existing users:`);
    const all = await prisma.user.findMany({ select: { id: true, email: true, username: true, roleId: true } });
    console.log(all);
    return;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { roleId: adminRole.id },
  });

  console.log(`Successfully promoted ${user.username} (${user.email}) to role ADMIN.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

