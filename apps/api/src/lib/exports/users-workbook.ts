import type { AdminUserDto, UserDto } from '@schuco/contracts'

import { buildWorkbook } from './workbook'

/** The users list as a workbook; the platform-wide list (`AdminUserDto`) also has the company and dates. */
export const buildUsersWorkbook = (users: (UserDto | AdminUserDto)[]): Buffer => {
  const admin = users.some((user) => 'company' in user)
  return buildWorkbook([
    {
      name: 'Users',
      columns: ['Name', 'Email', 'Roles', 'Status', 'Business units', ...(admin ? ['Company', 'Created', 'Updated'] : [])],
      rows: users.map((user) => [
        user.name ?? '',
        user.email,
        user.roles.map((role) => role.name).join(', '),
        user.status,
        user.businessUnits.map((unit) => unit.name).join(', '),
        ...('company' in user ? [user.company.name, user.createdAt.slice(0, 10), user.updatedAt.slice(0, 10)] : []),
      ]),
    },
  ])
}
