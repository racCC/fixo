import { User, IUser } from '../../models/User';

// --- Types ---

export interface DispatchInput {
  category: string;
  urgency: string;
  tenantId: string;
}

export interface DispatchOutput {
  assignedTo?: string;
  assignedName?: string;
  reason: string;
  status: 'assigned' | 'queued';
}

// --- Category-to-skill mapping ---

const CATEGORY_SKILL_MAP: Record<string, string[]> = {
  network: ['network', 'networking', 'wifi', 'vpn', 'firewall', 'dns'],
  hardware: ['hardware', 'printer', 'monitor', 'pc', 'laptop', 'bsod'],
  software: ['software', 'email', 'outlook', 'office', 'installation', 'apps'],
  account: ['account', 'active directory', 'password', 'access', 'identity'],
  other: [],
};

// --- Agent function ---

export async function runDispatchAgent(input: DispatchInput): Promise<DispatchOutput> {
  const relevantSkills = CATEGORY_SKILL_MAP[input.category] ?? [];

  // Step 1: Find active technicians in this tenant
  const technicians = await User.find({
    tenantId: input.tenantId,
    role: 'technician',
    isActive: true,
  })
    .sort({ currentLoad: 1 })
    .lean<IUser[]>();

  if (technicians.length === 0) {
    return {
      reason: 'No active technicians available in this tenant. Ticket queued for assignment.',
      status: 'queued',
    };
  }

  // Step 2: Try to find a tech with matching skills (sorted by lowest load)
  if (relevantSkills.length > 0) {
    const skilledTech = technicians.find((tech) =>
      tech.skills.some((skill) =>
        relevantSkills.some(
          (rs) => skill.toLowerCase().includes(rs) || rs.includes(skill.toLowerCase())
        )
      )
    );

    if (skilledTech) {
      await User.updateOne({ _id: skilledTech._id }, { $inc: { currentLoad: 1 } });
      return {
        assignedTo: String(skilledTech._id),
        assignedName: skilledTech.name,
        reason: `Assigned to ${skilledTech.name} — matched skills for "${input.category}" category (current load: ${skilledTech.currentLoad}).`,
        status: 'assigned',
      };
    }
  }

  // Step 3: Fallback to the least loaded technician regardless of skills
  const leastLoaded = technicians[0];
  await User.updateOne({ _id: leastLoaded._id }, { $inc: { currentLoad: 1 } });
  return {
    assignedTo: String(leastLoaded._id),
    assignedName: leastLoaded.name,
    reason: `No skill-matched technician found for "${input.category}". Assigned to ${leastLoaded.name} (least loaded, current load: ${leastLoaded.currentLoad}).`,
    status: 'assigned',
  };
}
