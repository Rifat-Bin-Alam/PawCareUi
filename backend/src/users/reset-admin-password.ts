
import 'reflect-metadata';
import 'dotenv/config';

import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';

import { User, UserRole } from './entities/user.entity';

async function resetAdminPassword() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error(
      'ADMIN_EMAIL and ADMIN_PASSWORD must be configured in .env.',
    );
  }

  if (password.length < 12) {
    throw new Error('Admin password must contain at least 12 characters.');
  }

  const dataSource = new DataSource({
    type: 'better-sqlite3',
    database: process.env.DATABASE_PATH || 'pawcarehub.sqlite',
    entities: [User],
    synchronize: false,
  });

  await dataSource.initialize();

  try {
    const users = dataSource.getRepository(User);

    const admin = await users.findOne({
      where: {
        email,
        role: UserRole.ADMIN,
      },
    });

    if (!admin) {
      throw new Error('Admin account not found. No changes made.');
    }

    const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS) || 12;
    admin.password = await bcrypt.hash(password, saltRounds);

    await users.save(admin);

    console.log(`Admin password updated successfully for: ${email}`);
  } finally {
    await dataSource.destroy();
  }
}

resetAdminPassword().catch((error) => {
  console.error('Admin password reset failed:', error.message);
  process.exitCode = 1;
});
