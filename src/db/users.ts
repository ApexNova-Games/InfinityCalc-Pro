import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { calculations, users, workspaceExports } from './schema.ts';

export async function getOrCreateUser(uid: string, email: string, displayName = '') {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email, displayName })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, displayName, updatedAt: new Date() },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function listCalculationsForUid(uid: string) {
  try {
    return await db
      .select({
        id: calculations.id,
        clientId: calculations.clientId,
        expression: calculations.expression,
        previewDigits: calculations.previewDigits,
        totalDigits: calculations.totalDigits,
        elapsedMs: calculations.elapsedMs,
        method: calculations.method,
        pinned: calculations.pinned,
        createdAt: calculations.createdAt,
      })
      .from(calculations)
      .innerJoin(users, eq(calculations.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(calculations.pinned), desc(calculations.createdAt))
      .limit(50);
  } catch (error) {
    console.error('Database list calculations failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function saveCalculationForUid(
  uid: string,
  email: string,
  displayName: string,
  payload: {
    clientId: string;
    expression: string;
    previewDigits: string;
    totalDigits: number;
    elapsedMs: number;
    method: string;
    pinned: boolean;
  },
) {
  try {
    const user = await getOrCreateUser(uid, email, displayName);
    const existing = await db
      .select({ id: calculations.id })
      .from(calculations)
      .where(and(eq(calculations.userId, user.id), eq(calculations.clientId, payload.clientId)))
      .limit(1);

    if (existing.length > 0) {
      const updated = await db
        .update(calculations)
        .set({ pinned: payload.pinned })
        .where(eq(calculations.id, existing[0].id))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(calculations)
      .values({
        userId: user.id,
        clientId: payload.clientId,
        expression: payload.expression,
        previewDigits: payload.previewDigits,
        totalDigits: payload.totalDigits,
        elapsedMs: payload.elapsedMs,
        method: payload.method,
        pinned: payload.pinned,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database save calculation failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function listWorkspaceExportsForUid(uid: string) {
  try {
    return await db
      .select({
        id: workspaceExports.id,
        service: workspaceExports.service,
        actionType: workspaceExports.actionType,
        title: workspaceExports.title,
        externalUrl: workspaceExports.externalUrl,
        createdAt: workspaceExports.createdAt,
      })
      .from(workspaceExports)
      .innerJoin(users, eq(workspaceExports.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(workspaceExports.createdAt))
      .limit(30);
  } catch (error) {
    console.error('Database list workspace exports failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function recordWorkspaceExportForUid(
  uid: string,
  email: string,
  displayName: string,
  payload: {
    service: string;
    actionType: string;
    title: string;
    externalUrl?: string;
  },
) {
  try {
    const user = await getOrCreateUser(uid, email, displayName);
    const inserted = await db
      .insert(workspaceExports)
      .values({
        userId: user.id,
        service: payload.service,
        actionType: payload.actionType,
        title: payload.title,
        externalUrl: payload.externalUrl || '',
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database record workspace export failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
