import { Router, Request, Response } from 'express';
import { Tenant } from '../models/Tenant';

const router = Router();

// GET /api/settings — Get tenant settings
router.get('/', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;

    const tenant = await Tenant.findById(tenantId).lean();

    if (!tenant) {
      res.status(404).json({ error: 'Tenant not found.' });
      return;
    }

    // Mask the OpenAI API key, showing only the last 4 characters
    const maskedSettings = {
      openaiApiKey: tenant.settings?.openaiApiKey
        ? '••••' + tenant.settings.openaiApiKey.slice(-4)
        : undefined,
    };

    res.json({
      name: tenant.name,
      settings: maskedSettings,
      apiKey: tenant.apiKey,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Settings] Error fetching settings:', message);
    res.status(500).json({ error: 'Failed to fetch settings.' });
  }
});

// PATCH /api/settings — Update tenant settings
router.patch('/', async (req: Request, res: Response) => {
  try {
    const tenantId = req.auth!.tenantId;
    const { name, settings } = req.body as {
      name?: string;
      settings?: { openaiApiKey?: string };
    };

    const update: Record<string, unknown> = {};

    if (name !== undefined) {
      if (!name.trim()) {
        res.status(400).json({ error: 'Name cannot be empty.' });
        return;
      }
      update.name = name.trim();
    }

    if (settings?.openaiApiKey !== undefined) {
      update['settings.openaiApiKey'] = settings.openaiApiKey;
    }

    if (Object.keys(update).length === 0) {
      res.status(400).json({ error: 'No valid fields to update.' });
      return;
    }

    const tenant = await Tenant.findByIdAndUpdate(
      tenantId,
      { $set: update },
      { new: true, runValidators: true }
    ).lean();

    if (!tenant) {
      res.status(404).json({ error: 'Tenant not found.' });
      return;
    }

    // Mask the OpenAI API key in the response, same as the GET handler
    const maskedSettings = {
      openaiApiKey: tenant.settings?.openaiApiKey
        ? '••••' + tenant.settings.openaiApiKey.slice(-4)
        : undefined,
    };

    res.json({
      name: tenant.name,
      settings: maskedSettings,
      apiKey: tenant.apiKey,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[Settings] Error updating settings:', message);
    res.status(500).json({ error: 'Failed to update settings.' });
  }
});

export default router;
