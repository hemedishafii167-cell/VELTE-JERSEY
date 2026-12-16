import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq, sql } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { profiles } from '../db/schema.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  profile?: {
    id: string;
    uid: string;
    email: string;
    fullName: string;
    role: string;
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing bearer token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty bearer token' });
    return;
  }

  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
};

export async function syncUserProfile(uid: string, email: string, fullName: string) {
  try {
    const existing = await db
      .select()
      .from(profiles)
      .where(eq(profiles.uid, uid))
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(profiles)
        .set({
          email,
          fullName: fullName || existing[0].fullName,
          updatedAt: new Date(),
        })
        .where(eq(profiles.uid, uid))
        .returning();
      return updated;
    }

    // Check if there are any existing admins. Only the first user (or configured INITIAL_ADMIN_EMAIL)
    // can automatically become admin if no admin exists yet.
    const adminCountRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(profiles)
      .where(eq(profiles.role, 'admin'));
    const adminCount = adminCountRows[0]?.count ?? 0;

    const initialAdminEmail = process.env['INITIAL_ADMIN_EMAIL']?.trim().toLowerCase();
    const isInitialAdmin =
      adminCount === 0 &&
      (!initialAdminEmail || email.trim().toLowerCase() === initialAdminEmail);

    const [created] = await db
      .insert(profiles)
      .values({
        uid,
        email,
        fullName: fullName || email.split('@')[0] || 'VELTE User',
        role: isInitialAdmin ? 'admin' : 'customer',
      })
      .onConflictDoUpdate({
        target: profiles.uid,
        set: { email, updatedAt: new Date() },
      })
      .returning();

    return created;
  } catch (error) {
    console.error('Failed to sync profile:', error);
    throw new Error('Failed to verify account profile.', { cause: error });
  }
}

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  try {
    const email = req.user.email ?? '';
    const fullName = typeof req.user.name === 'string' ? req.user.name : '';
    const profile = await syncUserProfile(req.user.uid, email, fullName);
    req.profile = profile;

    if (profile.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden: Administrator role required' });
      return;
    }

    next();
  } catch (error) {
    console.error('Admin verification error:', error);
    res.status(500).json({ error: 'Failed to verify administrator permissions' });
  }
};
