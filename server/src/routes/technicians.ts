import { Router, Request, Response } from 'express';
import { User } from '../models/User';
import { Types } from 'mongoose';

const router = Router();

// GET /api/technicians — List technicians for tenant
router.get('/', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;

    const technicians = await User.find({
      tenantId,
      role: 'technician',
      isActive: true,
    })
      .select('name email skills currentLoad isActive createdAt')
      .sort({ name: 1 })
      .lean();

    res.json({ technicians });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Technicians] Error listing technicians:', message);
    res.status(500).json({ error: 'Failed to fetch technicians.' });
  }
});

// POST /api/technicians — Add a new technician
router.post('/', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;
    const { name, email, skills } = req.body as {
      name?: string;
      email?: string;
      skills?: string[];
    };

    if (!name?.trim() || !email?.trim()) {
      res.status(400).json({ error: 'Name and email are required.' });
      return;
    }

    const technician = await User.create({
      clerkUserId: 'manual-' + new Types.ObjectId().toString(),
      tenantId,
      name: name.trim(),
      email: email.trim(),
      role: 'technician',
      skills: skills ?? [],
    });

    res.status(201).json({ technician });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Technicians] Error creating technician:', message);
    res.status(500).json({ error: 'Failed to create technician.' });
  }
});

// PATCH /api/technicians/:id — Update technician
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;
    const { name, email, skills, isActive } = req.body as {
      name?: string;
      email?: string;
      skills?: string[];
      isActive?: boolean;
    };

    const update: Record<string, unknown> = {};
    if (name !== undefined) update.name = name.trim();
    if (email !== undefined) update.email = email.trim();
    if (skills !== undefined) update.skills = skills;
    if (isActive !== undefined) update.isActive = isActive;

    if (Object.keys(update).length === 0) {
      res.status(400).json({ error: 'No valid fields to update.' });
      return;
    }

    const technician = await User.findOneAndUpdate(
      { _id: req.params.id, tenantId, role: 'technician' },
      { $set: update },
      { new: true, runValidators: true }
    ).lean();

    if (!technician) {
      res.status(404).json({ error: 'Technician not found.' });
      return;
    }

    res.json({ technician });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Technicians] Error updating technician:', message);
    res.status(500).json({ error: 'Failed to update technician.' });
  }
});

// DELETE /api/technicians/:id — Soft delete (set isActive: false)
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;

    const technician = await User.findOneAndUpdate(
      { _id: req.params.id, tenantId, role: 'technician' },
      { $set: { isActive: false } },
      { new: true }
    ).lean();

    if (!technician) {
      res.status(404).json({ error: 'Technician not found.' });
      return;
    }

    res.json({ message: 'Technician deactivated.', technician });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Technicians] Error deleting technician:', message);
    res.status(500).json({ error: 'Failed to delete technician.' });
  }
});

export default router;
