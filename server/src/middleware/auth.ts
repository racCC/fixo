import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '@clerk/backend';
import { Tenant } from '../models/Tenant';
import { Types } from 'mongoose';

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId?: string;
        tenantId: Types.ObjectId;
      };
    }
  }
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing or malformed Authorization header' });
      return;
    }

    const token = authHeader.slice(7);

    const verifiedToken = await verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY! });
    const userId = verifiedToken.sub;

    if (!userId) {
      res.status(401).json({ error: 'Invalid token: no user ID' });
      return;
    }

    let tenant = await Tenant.findOne({ clerkUserId: userId });
    if (!tenant) {
      tenant = await Tenant.create({
        clerkUserId: userId,
        name: `Tenant-${userId.slice(0, 8)}`,
      });
    }

    req.auth = {
      userId,
      tenantId: tenant._id as Types.ObjectId,
    };

    next();
  } catch (err) {
    console.error('[Auth] Token verification failed:', err);
    res.status(401).json({ error: 'Unauthorized' });
  }
}

export async function requireApiKey(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const apiKey = req.headers['x-api-key'] as string | undefined;
    if (!apiKey) {
      res.status(401).json({ error: 'Missing x-api-key header' });
      return;
    }

    const tenant = await Tenant.findOne({ apiKey });
    if (!tenant) {
      res.status(401).json({ error: 'Invalid API key' });
      return;
    }

    req.auth = {
      tenantId: tenant._id as Types.ObjectId,
    };

    next();
  } catch (err) {
    console.error('[Auth] API key verification failed:', err);
    res.status(401).json({ error: 'Unauthorized' });
  }
}
