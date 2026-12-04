import { adminUsersListResponseSchema, inviteUserResponseSchema, updateUserRequestSchema } from '@schuco/contracts'
import { getUserProfileById } from '@schuco/db'
import type { Context } from 'hono'
import { Hono } from 'hono'

import { profileToUserDto, toAdminUserDto } from '../../lib/user-dto'
import {
  AccessEmailNotAllowedError,
  AccessEmailSendError,
  NotPendingApprovalError,
  RoleNotGrantableError,
  UnknownRoleError,
  UserNotFoundError,
  UserUpdateRejectedError,
  approveInvite,
  exportAllUsers,
  listAllUsers,
  listPendingApprovalUsers,
  rejectInvite,
  sendAccessEmail,
  updateCompanyUser,
  type ApprovalActor,
} from '../../services/users-service'
import { download } from '../../lib/exports/download'
import { withTenantDb } from '../../lib/tenant-db'
import { rejectNonUuidParams } from '../../lib/uuid'
import type { AuthVariables } from '../../middleware/auth'
import { requireAuth, requireRoles } from '../../middleware/auth'

/** Cross-tenant platform user management for super-admins. */
export const adminUsers = new Hono<{ Variables: AuthVariables }>()

const ctxFrom = (c: Context<{ Variables: AuthVariables }>) => ({
  effectiveCompanyId: c.get('effectiveCompanyId'),
  isSuperAdmin: c.get('isSuperAdmin'),
})

const actorFrom = (c: Context<{ Variables: AuthVariables }>): ApprovalActor => ({
  actorUserId: c.get('actorUserId'),
  actorCompanyId: c.get('user').company.id,
  requestId: c.get('requestId'),
})

/**
 * List all platform users across companies. Deliberately unscoped by
 * X-Tenant-Id/effectiveCompanyId — this route is the platform-wide view,
 * not a per-tenant one, so acting-as-tenant has no effect here.
 */
adminUsers.get('/', requireAuth, requireRoles(['super-admin']), async (c) => {
  const rows = await listAllUsers(ctxFrom(c))
  const payload = { users: rows.map(toAdminUserDto) }
  const parsed = adminUsersListResponseSchema.safeParse(payload)

  if (!parsed.success) {
    return c.json({ error: 'Internal response validation failed' }, 500)
  }

  return c.json(parsed.data)
})

/** Every user on the platform as an Excel file. */
adminUsers.get('/export', requireAuth, requireRoles(['super-admin']), async (c) => download(await exportAllUsers(ctxFrom(c)), 'all-users', 'xlsx'))

/** Users awaiting approval (Stage 3) — company-admin-requested invites, across every company. */
adminUsers.get('/pending', requireAuth, requireRoles(['super-admin']), async (c) => {
  const rows = await listPendingApprovalUsers(ctxFrom(c))
  const payload = { users: rows.map(toAdminUserDto) }
  const parsed = adminUsersListResponseSchema.safeParse(payload)

  if (!parsed.success) {
    return c.json({ error: 'Internal response validation failed' }, 500)
  }

  return c.json(parsed.data)
})

/** Approves a pending invite request — sends the actual invite email. */
adminUsers.post('/:id/approve', rejectNonUuidParams, requireAuth, requireRoles(['super-admin']), async (c) => {
  const id = c.req.param('id')
  if (!id) {
    return c.json({ error: 'Missing id' }, 400)
  }

  try {
    const profile = await approveInvite(ctxFrom(c), actorFrom(c), id)
    const parsed = inviteUserResponseSchema.safeParse({ user: profileToUserDto(profile) })
    if (!parsed.success) {
      return c.json({ error: 'Internal response validation failed' }, 500)
    }
    return c.json(parsed.data)
  } catch (error) {
    if (error instanceof NotPendingApprovalError) {
      return c.json({ error: error.message }, 404)
    }
    throw error
  }
})

/** Rejects a pending invite request — deletes it outright (nothing was ever activated). */
adminUsers.post('/:id/reject', rejectNonUuidParams, requireAuth, requireRoles(['super-admin']), async (c) => {
  const id = c.req.param('id')
  if (!id) {
    return c.json({ error: 'Missing id' }, 400)
  }

  try {
    await rejectInvite(ctxFrom(c), actorFrom(c), id)
    return c.json({ ok: true })
  } catch (error) {
    if (error instanceof NotPendingApprovalError) {
      return c.json({ error: error.message }, 404)
    }
    throw error
  }
})

/** Edits any user on the platform (name, roles, active/inactive) with the same rules as a company admin's edit of their own users. */
adminUsers.patch('/:id', rejectNonUuidParams, requireAuth, requireRoles(['super-admin']), async (c) => {
  const parsedBody = updateUserRequestSchema.safeParse(await c.req.json().catch(() => null))
  if (!parsedBody.success) {
    return c.json({ error: parsedBody.error.issues[0]?.message ?? 'Invalid request body', details: parsedBody.error.issues }, 400)
  }
  try {
    const target = await withTenantDb(ctxFrom(c), (tx) => getUserProfileById(tx, c.req.param('id') ?? ''))
    if (!target) return c.json({ error: 'User not found' }, 404)
    const profile = await updateCompanyUser(
      { effectiveCompanyId: target.company.id, isSuperAdmin: true },
      { ...actorFrom(c), callerRoleIds: c.get('user').roles.map((role) => role.id) },
      target.id,
      parsedBody.data,
    )
    return c.json({ user: profileToUserDto(profile) })
  } catch (error) {
    if (error instanceof UserNotFoundError) return c.json({ error: error.message }, 404)
    if (error instanceof UnknownRoleError || error instanceof UserUpdateRejectedError) return c.json({ error: error.message }, 400)
    if (error instanceof RoleNotGrantableError) return c.json({ error: error.message }, 403)
    throw error
  }
})

/**
 * Sends any user on the platform the invite email again (account not set up yet) or a
 * password-reset email (active account); they choose their own password from the link.
 */
adminUsers.post('/:id/access-email', rejectNonUuidParams, requireAuth, requireRoles(['super-admin']), async (c) => {
  const id = c.req.param('id') ?? ''
  try {
    // Cross-tenant: the user's own company is the scope, as it is for approvals.
    const target = await withTenantDb(ctxFrom(c), (tx) => getUserProfileById(tx, id))
    if (!target) return c.json({ error: 'User not found' }, 404)
    const kind = await sendAccessEmail(
      { effectiveCompanyId: target.company.id, isSuperAdmin: true },
      { ...actorFrom(c), callerRoleIds: c.get('user').roles.map((role) => role.id) },
      id,
    )
    return c.json({ kind })
  } catch (error) {
    if (error instanceof UserNotFoundError) return c.json({ error: error.message }, 404)
    if (error instanceof RoleNotGrantableError) return c.json({ error: error.message }, 403)
    if (error instanceof AccessEmailNotAllowedError) return c.json({ error: error.message }, 409)
    if (error instanceof AccessEmailSendError) return c.json({ error: error.message }, 502)
    throw error
  }
})
