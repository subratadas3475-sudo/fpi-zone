import dotenv from 'dotenv';
import { connectToDatabase, disconnectFromDatabase } from '../config/db.js';
import { UserModel } from '../models/index.js';
import { hashPassword } from '../utils/auth.js';

dotenv.config();

async function seedAdmin() {
  const adminName = process.env.ADMIN_NAME?.trim();
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminName || !adminEmail || !adminPassword) {
    throw new Error(
      'Missing required environment variables: ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must be set in backend/.env.'
    );
  }

  if (adminPassword.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters long.');
  }

  await connectToDatabase();

  const existing = await UserModel.findByEmail(adminEmail, {
    includePassword: false,
  });

  if (existing) {
    console.log(
      `[Seed] Admin account already exists for "${adminEmail}" (role: ${existing.role}, status: ${existing.status}). Skipping creation.`
    );
    return;
  }

  const passwordHash = await hashPassword(adminPassword);
  const created = await UserModel.create({
    name: adminName,
    email: adminEmail,
    passwordHash,
    role: 'admin',
    status: 'active',
  });

  console.log(
    `[Seed] Initial admin account created successfully (id: ${created._id}, email: ${created.email}).`
  );
}

seedAdmin()
  .catch((error) => {
    console.error(`[Seed] Failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectFromDatabase();
  });
