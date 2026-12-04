process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  `postgresql://previo_app:${process.env.APP_DB_PASSWORD ?? 'previo_app'}@localhost:5434/previo_test`

import { eq, inArray } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { auditLog, companies, createDb, roles, users, withSystemTransaction, type Db } from '@schuco/db'

import { getDb } from '../src/lib/db'

const { issueInviteToken, issuePasswordResetToken } = vi.hoisted(() => ({
  issueInviteToken: vi.fn(async () => undefined),
  issuePasswordResetToken: vi.fn(async () => undefined),
}))
vi.mock('../src/services/auth-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/services/auth-service')>()),
  issueInviteToken,
  issuePasswordResetToken,
}))

import {
  AccessEmailNotAllowedError,
  AccessEmailSendError,
  RoleNotGrantableError,
  UserNotFoundError,
  sendAccessEmail,
  type InviteActor,
} from '../src/services/users-service'

/** "Resend invite" / "Reset password" on the users lists: which email goes to whom, and who may send it. */

let db: Db
let companyA: string
let companyB: string
let adminA: string
let activeA: string
let invitedA: string
let failedA: string
let pendingA: string
let inactiveA: string
let superAdminInA: string
let userB: string

const ctx = () => ({ effectiveCompanyId: companyA, isSuperAdmin: false })
const adminActor = (): InviteActor => ({ actorUserId: adminA, actorCompanyId: companyA, callerRoleIds: ['company-admin'] })
const statusOf = async (id: string) =>
  (await withSystemTransaction(db, (tx) => tx.select({ status: users.status }).from(users).where(eq(users.id, id))))[0]?.status

beforeAll(async () => {
  db = getDb()
  await withSystemTransaction(db, async (tx) => {
    await tx
      .insert(roles)
      .values([
        { id: 'super-admin', name: 'Super Admin', description: 'test role' },
        { id: 'company-admin', name: 'Company Admin', description: 'test role' },
        { id: 'user', name: 'User', description: 'test role' },
      ])
      .onConflictDoNothing({ target: roles.id })

    const [a] = await tx.insert(companies).values({ isSupplier: true, name: 'Access Mail Co A', vatNumber: 'ACCMAIL-A' }).returning({ id: companies.id })
    const [b] = await tx.insert(companies).values({ isSupplier: true, name: 'Access Mail Co B', vatNumber: 'ACCMAIL-B' }).returning({ id: companies.id })
    companyA = a.id
    companyB = b.id

    const insertUser = async (email: string, companyId: string, roleId: string, status: 'active' | 'invited' | 'invite_failed' | 'pending_approval' | 'inactive') => {
      const [row] = await tx.insert(users).values({ email, companyId, roleId, status }).returning({ id: users.id })
      return row.id
    }
    adminA = await insertUser('access-mail-admin@example.com', companyA, 'company-admin', 'active')
    activeA = await insertUser('access-mail-active@example.com', companyA, 'user', 'active')
    invitedA = await insertUser('access-mail-invited@example.com', companyA, 'user', 'invited')
    failedA = await insertUser('access-mail-failed@example.com', companyA, 'user', 'invite_failed')
    pendingA = await insertUser('access-mail-pending@example.com', companyA, 'user', 'pending_approval')
    inactiveA = await insertUser('access-mail-inactive@example.com', companyA, 'user', 'inactive')
    superAdminInA = await insertUser('access-mail-super@example.com', companyA, 'super-admin', 'active')
    userB = await insertUser('access-mail-b@example.com', companyB, 'user', 'active')
  })
})

beforeEach(() => {
  issueInviteToken.mockClear()
  issuePasswordResetToken.mockClear()
})

afterAll(async () => {
  // audit_log is append-only for previo_app — clean up as the owner, like the other service tests.
  const superuserUrl = process.env.TEST_DB_SUPERUSER_URL ?? 'postgresql://previo:previo@localhost:5434/previo'
  const superuserDb = createDb(superuserUrl.replace(/\/[^/]+$/, '/previo_test'))
  await superuserDb.delete(auditLog).where(inArray(auditLog.effectiveCompanyId, [companyA, companyB]))
  await withSystemTransaction(db, async (tx) => {
    await tx.delete(users).where(inArray(users.companyId, [companyA, companyB]))
    await tx.delete(companies).where(inArray(companies.id, [companyA, companyB]))
  })
})

describe('sendAccessEmail', () => {
  it('sends a password-reset email to an active user', async () => {
    await expect(sendAccessEmail(ctx(), adminActor(), activeA)).resolves.toBe('reset')
    expect(issuePasswordResetToken).toHaveBeenCalledWith(activeA, companyA, 'access-mail-active@example.com', expect.objectContaining({ actorUserId: adminA }))
    expect(issueInviteToken).not.toHaveBeenCalled()
  })

  it('sends the invite again to a user who has not set a password, and clears a failed invite', async () => {
    await expect(sendAccessEmail(ctx(), adminActor(), invitedA)).resolves.toBe('invite')
    expect(issueInviteToken).toHaveBeenCalledWith(invitedA, 'access-mail-invited@example.com', null)

    await expect(sendAccessEmail(ctx(), adminActor(), failedA)).resolves.toBe('invite')
    expect(await statusOf(failedA)).toBe('invited')
    expect(issuePasswordResetToken).not.toHaveBeenCalled()

    const entries = await withSystemTransaction(db, (tx) => tx.select().from(auditLog).where(eq(auditLog.resourceId, invitedA)))
    expect(entries.map((entry) => entry.action)).toContain('user.invite.resend')
  })

  it('marks the invite failed when the email cannot be sent', async () => {
    issueInviteToken.mockRejectedValueOnce(new Error('smtp down'))
    await expect(sendAccessEmail(ctx(), adminActor(), invitedA)).rejects.toThrow(AccessEmailSendError)
    expect(await statusOf(invitedA)).toBe('invite_failed')
    await expect(sendAccessEmail(ctx(), adminActor(), invitedA)).resolves.toBe('invite')
    expect(await statusOf(invitedA)).toBe('invited')
  })

  it('sends nothing to a user awaiting approval or deactivated', async () => {
    await expect(sendAccessEmail(ctx(), adminActor(), pendingA)).rejects.toThrow(AccessEmailNotAllowedError)
    await expect(sendAccessEmail(ctx(), adminActor(), inactiveA)).rejects.toThrow(AccessEmailNotAllowedError)
    expect(issueInviteToken).not.toHaveBeenCalled()
    expect(issuePasswordResetToken).not.toHaveBeenCalled()
  })

  it("can't reach a user of another company", async () => {
    await expect(sendAccessEmail(ctx(), adminActor(), userB)).rejects.toThrow(UserNotFoundError)
  })

  it('only lets a super-admin send it to a super-admin', async () => {
    await expect(sendAccessEmail(ctx(), adminActor(), superAdminInA)).rejects.toThrow(RoleNotGrantableError)
    await expect(sendAccessEmail(ctx(), { ...adminActor(), callerRoleIds: ['super-admin'] }, superAdminInA)).resolves.toBe('reset')
  })
})
