import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { Role, User } from '../models/index.js';
import { ensureSeeded } from '../seeders/seed.js';

async function run() {
  const email = process.argv[2] || env.adminSetupEmail;
  const password = process.argv[3] || env.adminSetupPassword;
  const name = process.argv[4] || env.adminSetupName;

  if (!email || !password || password.length < 8) {
    console.error('Usage: npm run create-admin -- <email> <password(min 8 chars)> [name]');
    process.exit(1);
  }

  await connectDatabase();
  await ensureSeeded(false);

  const superAdminRole = await Role.findOne({ slug: 'super_admin' });
  if (!superAdminRole) {
    throw new Error('Super Admin role missing after seed');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.findOneAndUpdate(
    { email: email.toLowerCase() },
    {
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: superAdminRole._id,
      isActive: true,
    },
    { upsert: true, new: true },
  );

  console.log(`Super Admin ready: ${user.email} (${user.name})`);
  await disconnectDatabase();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
