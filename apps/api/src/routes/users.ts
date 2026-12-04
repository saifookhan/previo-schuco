import {
  inviteUserRequestSchema,
  inviteUserResponseSchema,
  updateUserRequestSchema,
  updateUserResponseSchema,
  usersListResponseSchema,
} from '@schuco/contracts'
import { Hono } from 'hono'

import { profileToUserDto, toUserDto } from '../lib/user-dto'
import {
  InvalidBusinessUnitsError,
  InviteConflictError,
  RoleNotGrantableError,
  UnknownRoleError,
  AccessEmailNotAllowedError,
  AccessEmailSendError,
  UserNotFoundError,
  UserUpdateRejectedError,
  exportCompanyUsers,
  inviteUser,
  listUsersForCompany,
  sendAccessEmail,
  updateCompanyUser,
} from '../services/users-service'
import { download } from '../lib/exports/download'
import { isUuid } from '../lib/uuid'
import type { AuthVariables } from '../middleware/auth'
import { requireAuth, requirePermission, requireRoles } from '../middleware/auth'

/** Tenant-scoped user management for company admins. */
export const users = new Hono<{ Variables: AuthVariables }>()

/**
 * List users in the authenticated user's company (or, for a super-admin
 * sending X-Tenant-Id, the company they're acting as — see ADR 0008).
 */
users.get('/', requireAuth, requireRoles(['company-admin', 'super-admin']), async (c) => {
  const rows = await listUsersForCompany({
    effectiveCompanyId: c.get('effectiveCompanyId'),
    isSuperAdmin: c.get('isSuperAdmin'),
  })
  const payload = { users: rows.map(toUserDto) }
  const parsed = usersListResponseSchema.safeParse(payload)

  if (!parsed.success) {
    return c.json({ error: 'Internal response validation failed' }, 500)
  }

  return c.json(parsed.data)
})

/**
 * Request a new user in the caller's own company (ADR 0004). Self-scoped
 * — a company-admin can never invite into another company; `companyId`
 * in the request body, if present, is ignored in favor of the caller's
 * own company (the cross-tenant path is POST /api/admin/invites
 * instead). Stage 3: this always requires approval — the created user
 * starts `'pending_approval'`, and no invite email goes out until a
 * super-admin calls POST /api/admin/users/:id/approve.
 */
users.post('/', requireAuth, requireRoles(['company-admin']), async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsedBody = inviteUserRequestSchema.safeParse(body)
  if (!parsedBody.success) {
    return c.json({ error: 'Invalid request body', details: parsedBody.error.issues }, 400)
  }

  const ctx = {
    effectiveCompanyId: c.get('effectiveCompanyId'),
    isSuperAdmin: c.get('isSuperAdmin'),
  }

  let profile
  try {
    profile = await inviteUser(
      ctx,
      {
        actorUserId: c.get('actorUserId'),
        actorCompanyId: c.get('user').company.id,
        callerRoleIds: c.get('user').roles.map((r) => r.id),
        requestId: c.get('requestId'),
      },
      ctx.effectiveCompanyId,
      parsedBody.data,
      true, // requiresApproval — a company-admin's own invite always needs a super-admin's sign-off (Stage 3)
    )
  } catch (error) {
    if (error instanceof UnknownRoleError) {
      return c.json({ error: error.message }, 400)
    }
    if (error instanceof RoleNotGrantableError) {
      return c.json({ error: error.message }, 403)
    }
    if (error instanceof InvalidBusinessUnitsError) {
      return c.json({ error: error.message }, 400)
    }
    if (error instanceof InviteConflictError) {
      return c.json({ error: error.message }, 409)
    }
    throw error
  }

  const parsed = inviteUserResponseSchema.safeParse({ user: profileToUserDto(profile) })
  if (!parsed.success) {
    return c.json({ error: 'Internal response validation failed' }, 500)
  }

  return c.json(parsed.data, 201)
})

/**
 * Edit a user of the caller's company (or, for a super-admin, the company they act as):
 * name, roles, active/inactive. Email is the sign-in identity and isn't editable here.
 */
// Same gate as the role list the edit dialog loads (GET /api/roles), plus the admin roles.
users.patch('/:id', requireAuth, requireRoles(['company-admin', 'super-admin']), requirePermission('users.manage'), async (c) => {
  const id = c.req.param('id') ?? ''
  if (!isUuid(id)) {
    return c.json({ error: 'User not found' }, 404)
  }
  const parsedBody = updateUserRequestSchema.safeParse(await c.req.json().catch(() => null))
  if (!parsedBody.success) {
    return c.json({ error: parsedBody.error.issues[0]?.message ?? 'Invalid request body', details: parsedBody.error.issues }, 400)
  }

  let profile
  try {
    profile = await updateCompanyUser(
      { effectiveCompanyId: c.get('effectiveCompanyId'), isSuperAdmin: c.get('isSuperAdmin') },
      {
        actorUserId: c.get('actorUserId'),
        actorCompanyId: c.get('user').company.id,
        callerRoleIds: c.get('user').roles.map((r) => r.id),
        requestId: c.get('requestId'),
      },
      id,
      parsedBody.data,
    )
  } catch (error) {
    if (error instanceof UserNotFoundError) {
      return c.json({ error: error.message }, 404)
    }
    if (error instanceof UnknownRoleError || error instanceof UserUpdateRejectedError) {
      return c.json({ error: error.message }, 400)
    }
    if (error instanceof RoleNotGrantableError) {
      return c.json({ error: error.message }, 403)
    }
    throw error
  }

  const parsed = updateUserResponseSchema.safeParse({ user: profileToUserDto(profile) })
  if (!parsed.success) {
    return c.json({ error: 'Internal response validation failed' }, 500)
  }
  return c.json(parsed.data)
})

/** The company's users as an Excel file. */
users.get('/export', requireAuth, requireRoles(['company-admin', 'super-admin']), requirePermission('users.manage'), async (c) =>
  download(await exportCompanyUsers({ effectiveCompanyId: c.get('effectiveCompanyId'), isSuperAdmin: c.get('isSuperAdmin') }), 'users', 'xlsx'),
)

/**
 * Sends a user of the caller's company the invite email again (account not set up yet) or a
 * password-reset email (active account); they choose their own password from the link.
 */
users.post('/:id/access-email', requireAuth, requireRoles(['company-admin', 'super-admin']), requirePermission('users.manage'), async (c) => {
  const id = c.req.param('id') ?? ''
  if (!isUuid(id)) {
    return c.json({ error: 'User not found' }, 404)
  }

  try {
    const kind = await sendAccessEmail(
      { effectiveCompanyId: c.get('effectiveCompanyId'), isSuperAdmin: c.get('isSuperAdmin') },
      {
        actorUserId: c.get('actorUserId'),
        actorCompanyId: c.get('user').company.id,
        callerRoleIds: c.get('user').roles.map((role) => role.id),
        requestId: c.get('requestId'),
      },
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
