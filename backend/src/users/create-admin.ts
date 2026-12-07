
import 'reflect-metadata';
import 'dotenv/config';

import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';

import {
  User,
  UserRole,
  ProviderApplicationStatus,
} from './entities/user.entity';

async function createAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const fullName = process.env.ADMIN_FULL_NAME?.trim();
  const phone = process.env.ADMIN_PHONE?.trim();

  if (!email || !password || !fullName || !phone) {
    throw new Error(
      'ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_FULL_NAME and ADMIN_PHONE must be configured.',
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

    const existingAdmin = await users.findOne({
      where: { role: UserRole.ADMIN },
    });

    if (existingAdmin) {
      throw new Error(
        'An admin account already exists. Bootstrap cancelled.',
      );
    }

    const existingEmail = await users.findOne({
      where: { email },
    });

    if (existingEmail) {
      throw new Error(
        'This email already belongs to an account. Choose another admin email.',
      );
    }

    const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS) || 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    const admin = users.create({
      email,
      password: hashedPassword,
      fullName,
      phone,
      role: UserRole.ADMIN,
      providerApplicationStatus: ProviderApplicationStatus.NOT_APPLIED,
      isActive: true,
    });

    await users.save(admin);

    console.log(`Admin account created successfully: ${email}`);
  } finally {
    await dataSource.destroy();
  }
}

createAdmin().catch((error) => {
  console.error('Admin bootstrap failed:', error.message);
  process.exitCode = 1;
});
