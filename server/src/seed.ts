import 'dotenv/config';
import mongoose, { Types } from 'mongoose';
import { User } from './models/User';
import { Tenant } from './models/Tenant';

const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/fixo';

interface MockTechnician {
  name: string;
  email: string;
  skills: string[];
  currentLoad: number;
}

const MOCK_TECHNICIANS: MockTechnician[] = [
  { name: 'Alex Chen', email: 'alex.chen@fixo.dev', skills: ['network', 'hardware'], currentLoad: 2 },
  { name: 'Sarah Kim', email: 'sarah.kim@fixo.dev', skills: ['software', 'account'], currentLoad: 1 },
  { name: 'Mike Johnson', email: 'mike.johnson@fixo.dev', skills: ['network', 'software'], currentLoad: 3 },
  { name: 'Emily Davis', email: 'emily.davis@fixo.dev', skills: ['hardware', 'other'], currentLoad: 0 },
  { name: 'James Wilson', email: 'james.wilson@fixo.dev', skills: ['account', 'network'], currentLoad: 2 },
];

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('[Seed] Connected to MongoDB');

    const arg = process.argv[2];
    let objectTenantId: Types.ObjectId;

    if (!arg) {
      console.log('[Seed] No tenantId provided. Creating a default tenant...');
      const tenant = await Tenant.findOneAndUpdate(
        { clerkUserId: 'seed-default' },
        { $setOnInsert: { clerkUserId: 'seed-default', name: 'Default Seed Tenant' } },
        { upsert: true, new: true }
      );
      objectTenantId = tenant._id as Types.ObjectId;
      console.log(`[Seed] Using tenant: ${objectTenantId}`);
    } else if (Types.ObjectId.isValid(arg) && arg.length === 24) {
      objectTenantId = new Types.ObjectId(arg);
      console.log(`[Seed] Using tenant by _id: ${objectTenantId}`);
    } else {
      // Treat as a Clerk user ID
      const tenant = await Tenant.findOne({ clerkUserId: arg });
      if (!tenant) {
        console.error(`[Seed] No tenant found for clerkUserId: ${arg}`);
        process.exit(1);
      }
      objectTenantId = tenant._id as Types.ObjectId;
      console.log(`[Seed] Found tenant for Clerk user ${arg}: ${objectTenantId}`);
    }

    let created = 0;
    let skipped = 0;

    for (const tech of MOCK_TECHNICIANS) {
      const existing = await User.findOne({ email: tech.email, tenantId: objectTenantId });
      if (existing) {
        console.log(`[Seed] Skipping ${tech.name} (already exists)`);
        skipped++;
        continue;
      }

      await User.create({
        clerkUserId: 'manual-' + new Types.ObjectId().toString(),
        tenantId: objectTenantId,
        name: tech.name,
        email: tech.email,
        role: 'technician',
        skills: tech.skills,
        currentLoad: tech.currentLoad,
        isActive: true,
      });

      console.log(`[Seed] Created technician: ${tech.name}`);
      created++;
    }

    console.log(`[Seed] Done. Created: ${created}, Skipped: ${skipped}`);
  } catch (err) {
    console.error('[Seed] Error:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('[Seed] Disconnected from MongoDB');
  }
}

seed();
