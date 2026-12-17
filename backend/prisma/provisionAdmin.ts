import dotenv from 'dotenv';
import { isDatabaseConfigured, isSupabaseConfigured } from '../src/config/env';
import { prisma } from '../src/config/prisma';
import { AppError } from '../src/middleware/errorHandler';
import { provisionInitialAdmin } from '../src/modules/admin/bootstrapAdmin';

dotenv.config();

interface CliOptions {
  email?: string;
  fullName?: string;
  phone?: string;
  city?: string;
  state?: string;
  help: boolean;
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = { help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--email' && argv[i + 1]) {
      options.email = argv[++i];
    } else if (arg === '--name' && argv[i + 1]) {
      options.fullName = argv[++i];
    } else if (arg === '--phone' && argv[i + 1]) {
      options.phone = argv[++i];
    } else if (arg === '--city' && argv[i + 1]) {
      options.city = argv[++i];
    } else if (arg === '--state' && argv[i + 1]) {
      options.state = argv[++i];
    }
  }
  return options;
}

function printUsage(): void {
  console.log(`
ECOVOLT One-Time Initial Administrator Provisioning

Usage:
  npm.cmd run provision:admin -- --email <CONFIRMED_ADMIN_EMAIL> --name "Platform Administrator"

Optional flags / env variables:
  --email   Confirmed Supabase Auth email (or set INITIAL_ADMIN_EMAIL)
  --name    Administrator display name (or set INITIAL_ADMIN_FULL_NAME)
  --phone   Contact phone number
  --city    City
  --state   State

Security Rules:
  1. Target account MUST already exist in Supabase Auth with a confirmed email.
  2. Refuses execution once an ADMIN already exists in PostgreSQL.
  3. Never bypasses email confirmation or stores passwords.
`);
}

async function main() {
  const cli = parseArgs(process.argv.slice(2));
  if (cli.help) {
    printUsage();
    return;
  }

  if (!isDatabaseConfigured() || !isSupabaseConfigured()) {
    console.error(
      'ERROR: Missing backend DATABASE_URL or Supabase credentials in backend/.env.',
    );
    process.exitCode = 1;
    return;
  }

  const email = cli.email ?? process.env.INITIAL_ADMIN_EMAIL;
  const fullName = cli.fullName ?? process.env.INITIAL_ADMIN_FULL_NAME ?? 'Platform Administrator';

  if (!email) {
    printUsage();
    console.error('ERROR: Provide --email <CONFIRMED_ADMIN_EMAIL> or INITIAL_ADMIN_EMAIL.');
    process.exitCode = 1;
    return;
  }

  const result = await provisionInitialAdmin({
    email,
    fullName,
    phone: cli.phone,
    city: cli.city,
    state: cli.state,
  });

  console.log(
    JSON.stringify({
      status: 'PROVISIONED_INITIAL_ADMIN',
      userId: result.user.id,
      email: result.user.email,
      role: result.user.role,
      isActive: result.user.isActive,
      fullName: result.user.profile.fullName,
    }),
  );
}

main()
  .catch((err) => {
    if (err instanceof AppError) {
      console.error(`PROVISION_FAILED [${err.code}]: ${err.message}`);
    } else {
      console.error('PROVISION_FAILED:', err instanceof Error ? err.message : String(err));
    }
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect().catch(() => {});
  });
