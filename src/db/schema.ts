import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const calculations = pgTable('calculations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  clientId: text('client_id').notNull(),
  expression: text('expression').notNull(),
  previewDigits: text('preview_digits').notNull(),
  totalDigits: integer('total_digits').notNull().default(0),
  elapsedMs: integer('elapsed_ms').notNull().default(0),
  method: text('method').notNull().default('BigInt'),
  pinned: boolean('pinned').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const workspaceExports = pgTable('workspace_exports', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  service: text('service').notNull(),
  actionType: text('action_type').notNull(),
  title: text('title').notNull(),
  externalUrl: text('external_url').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  calculations: many(calculations),
  workspaceExports: many(workspaceExports),
}));

export const calculationsRelations = relations(calculations, ({ one }) => ({
  author: one(users, {
    fields: [calculations.userId],
    references: [users.id],
  }),
}));

export const workspaceExportsRelations = relations(workspaceExports, ({ one }) => ({
  author: one(users, {
    fields: [workspaceExports.userId],
    references: [users.id],
  }),
}));
