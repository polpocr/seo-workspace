import '../src/load-root-env';
import * as bcrypt from 'bcryptjs';
import { PrismaClient } from '../src/generated/prisma/client';
import { mysqlAdapter } from '../src/mysql-adapter';

const prisma = new PrismaClient({ adapter: mysqlAdapter() });

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('ADMIN_EMAIL y ADMIN_PASSWORD son obligatorios para el seed');
  }
  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD debe tener al menos 8 caracteres');
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Seed: ${email} ya existe`);
    return;
  }

  const name = process.env.ADMIN_NAME?.trim() || 'Admin';
  const orgName = process.env.ORG_NAME?.trim() || 'SEO Workspace';
  const org = await prisma.organization.findFirst();

  await prisma.user.create({
    data: {
      email,
      name,
      passwordHash: await bcrypt.hash(password, 10),
      memberships: {
        create: org
          ? { role: 'admin', siteIds: [], organizationId: org.id }
          : { role: 'admin', siteIds: [], organization: { create: { name: orgName } } },
      },
    },
  });
  console.log(`Seed: admin ${email}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
