export type OpenApiDocument = {
  openapi: '3.0.3'
  info: {
    title: string
    version: string
    description: string
  }
  servers: Array<{ url: string; description: string }>
  tags: Array<{ name: string; description: string }>
  paths: Record<string, unknown>
  components: Record<string, unknown>
}

export type OpenApiOptions = {
  /** Core BFF base URL (apps/api). */
  apiUrl: string
}

const ref = (name: string): { $ref: string } => ({ $ref: `#/components/schemas/${name}` })

const jsonResponse = (
  description: string,
  schemaRef: string,
): { description: string; content: { 'application/json': { schema: { $ref: string } } } } => ({
  description,
  content: {
    'application/json': {
      schema: ref(schemaRef),
    },
  },
})

const idParam = (name: string) => ({ name, in: 'path', required: true, schema: { type: 'string', format: 'uuid' } })
const versionParam = { name: 'version', in: 'query', required: false, schema: { type: 'integer', minimum: 1 } }
const jsonBody = (description: string) => ({ required: true, description, content: { 'application/json': { schema: { type: 'object' } } } })
const badRequest = () => ({ '400': { description: 'Invalid body', content: { 'application/json': { schema: ref('ErrorResponse') } } } })
const notFound = (description: string) => ({ '404': { description, content: { 'application/json': { schema: ref('ErrorResponse') } } } })

const errorResponses = (): Record<string, unknown> => ({
  '401': {
    description: 'Missing or invalid authentication',
    content: { 'application/json': { schema: ref('ErrorResponse') } },
  },
  '403': {
    description: 'Forbidden — insufficient role or inactive user',
    content: { 'application/json': { schema: ref('ErrorResponse') } },
  },
})

/** One connection change on the Partners page (`/api/partners/{companyId}/...`). */
const partnerAction = (summary: string, description: string, operationId: string, ok: string): Record<string, unknown> => ({
  tags: ['Partners'],
  summary,
  description,
  operationId,
  security: [{ bearerAuth: [] }],
  parameters: [{ name: 'companyId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
  responses: {
    '200': { description: ok },
    '404': {
      description: 'Unknown or inactive company, or one that cannot be a client or supplier of the caller',
      content: { 'application/json': { schema: ref('ErrorResponse') } },
    },
    '409': { description: 'The connection is not in a state that allows this', content: { 'application/json': { schema: ref('ErrorResponse') } } },
    ...errorResponses(),
  },
})

/**
 * Build the PREVIO OpenAPI document for the core API.
 * @param options - Base URL of the API (relative when served by the deployment itself)
 */
export const buildOpenApiDocument = (options: OpenApiOptions): OpenApiDocument => {
  const apiUrl = options.apiUrl || '/'

  return {
    openapi: '3.0.3',
    info: {
      title: 'PREVIO Platform API',
      version: '0.1.0',
      description: [
        'OpenAPI specification for the PREVIO Schuco platform.',
        '',
        'Every path below is served by the host this document was loaded from.',
        'Try it out uses that host (a relative server URL), not a localhost port.',
        '',
        '**Authentication**',
        '- `Authorization: Bearer <session JWT>` (a demo-login session too, while `ALLOW_DEV_LOGIN=true`)',
      ].join('\n'),
    },
    servers: [{ url: apiUrl, description: 'This server' }],
    tags: [
      { name: 'Platform', description: 'Health checks and API documentation' },
      { name: 'Auth & RBAC', description: 'Session user profile and tenant context' },
      { name: 'Users', description: 'Tenant-scoped user management (company-admin)' },
      { name: 'Admin', description: 'Cross-tenant platform administration (super-admin)' },
      { name: 'Products', description: 'Product families (the catalog)' },
      { name: 'Partners', description: 'Connections between clients and suppliers, and the notifications about them' },
      { name: 'Quotes', description: 'Sales quotes built from the product-family catalog: versions, saves and print data' },
      { name: 'Company', description: 'The company profile printed on quotes: fiscal data, branches, sales contacts and saved texts' },
    ],
    paths: {
      '/health': {
        get: {
          tags: ['Platform'],
          summary: 'Health check',
          operationId: 'getHealth',
          responses: {
            '200': jsonResponse('Service is healthy', 'HealthResponse'),
          },
        },
      },
      '/openapi.json': {
        get: {
          tags: ['Platform'],
          summary: 'OpenAPI specification (JSON)',
          operationId: 'getOpenApiSpec',
          responses: {
            '200': {
              description: 'OpenAPI 3.0 document',
              content: { 'application/json': { schema: { type: 'object' } } },
            },
          },
        },
      },
      '/docs': {
        get: {
          tags: ['Platform'],
          summary: 'Swagger UI',
          operationId: 'getSwaggerUi',
          responses: {
            '200': { description: 'Interactive Swagger UI (HTML)' },
          },
        },
      },
      '/api/me': {
        get: {
          tags: ['Auth & RBAC'],
          summary: 'Current authenticated user',
          description: 'Returns user profile with role, company, and business unit scopes.',
          operationId: 'getMe',
          security: [{ bearerAuth: [] }],
          responses: {
            '200': jsonResponse('Authenticated user profile', 'MeResponse'),
            ...errorResponses(),
          },
        },
      },
      '/api/users': {
        get: {
          tags: ['Users'],
          summary: 'List company users',
          description: 'Returns users in the authenticated company-admin tenant. Excludes cognitoSub and cross-company fields.',
          operationId: 'listCompanyUsers',
          security: [{ bearerAuth: [] }],
          responses: {
            '200': jsonResponse('Tenant user list', 'UsersListResponse'),
            ...errorResponses(),
          },
        },
      },
      '/api/users/{id}': {
        patch: {
          tags: ['Users'],
          summary: 'Edit a company user',
          description:
            "Company-admin (own company) or super-admin (acting company). Changes the name, roles and active/inactive status; email can't be changed. Every role added or removed must be one the caller can grant. Only a super-admin may edit a super-admin. Nobody can deactivate themselves or remove their own Super Admin / Company Admin role, and the company keeps at least one active Company Admin.",
          operationId: 'updateCompanyUser',
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateUserRequest') } } },
          responses: {
            '200': jsonResponse('The user as saved', 'UpdateUserResponse'),
            '400': { description: 'Invalid fields, unknown role, a self-lockout, or removing the last active Company Admin', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            '403': { description: "The caller can't grant these roles", content: { 'application/json': { schema: ref('ErrorResponse') } } },
            '404': { description: "No such user in the caller's company", content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...errorResponses(),
          },
        },
      },
      '/api/admin/users': {
        get: {
          tags: ['Admin'],
          summary: 'List all platform users',
          description: 'Cross-tenant user directory for super-admins. Includes cognitoSub, company, and timestamps.',
          operationId: 'listAdminUsers',
          security: [{ bearerAuth: [] }],
          responses: {
            '200': jsonResponse('Platform user list', 'AdminUsersListResponse'),
            ...errorResponses(),
          },
        },
      },
      '/api/audit-log': {
        get: {
          tags: ['Admin'],
          summary: 'Audit log (read-only)',
          description:
            'Newest first, keyset-paged via `nextCursor`. Company admins see their own company; super-admins see every company and may filter with `companyId`. A date-only `to` includes that whole day.',
          operationId: 'listAuditLog',
          security: [{ bearerAuth: [] }],
          parameters: [
            ...['companyId', 'actorUserId', 'resourceType', 'resourceId', 'requestId', 'from', 'to', 'cursor'].map((name) => ({
              name,
              in: 'query',
              required: false,
              schema: { type: 'string' },
            })),
            { name: 'limit', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 100, default: 50 } },
          ],
          responses: {
            '200': jsonResponse('One page of audit entries', 'AuditLogListResponse'),
            '400': { description: 'Invalid filter or cursor', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...errorResponses(),
          },
        },
      },
      ...Object.fromEntries(
        (
          [
            ['/api/sales-quotes/{id}/history', 'getQuoteHistory', "A quote's change history — for anyone who can see the quote (quote.view)."],
            [
              '/api/product-families/{id}/history',
              'getProductFamilyHistory',
              "A product family's change history — owning company and super-admin only (403 for a company it was shared with).",
            ],
          ] as const
        ).map(([path, operationId, description]) => [
          path,
          {
            get: {
              tags: ['Audit'],
              summary: 'Record history (read-only)',
              description: `${description} Newest first, paged via \`nextCursor\`.`,
              operationId,
              security: [{ bearerAuth: [] }],
              parameters: [
                { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
                { name: 'cursor', in: 'query', required: false, schema: { type: 'string' } },
                { name: 'limit', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
              ],
              responses: {
                '200': jsonResponse('One page of history entries', 'AuditLogListResponse'),
                '404': { description: 'No such record, or not visible to the caller', content: { 'application/json': { schema: ref('ErrorResponse') } } },
                ...errorResponses(),
              },
            },
          },
        ]),
      ),
      '/api/product-families/import/preview': {
        post: {
          tags: ['Products'],
          summary: 'Check a product family workbook without saving it',
          description:
            'Parses the uploaded Excel in memory and returns what it holds (family name, counts, warnings). Nothing is written. Needs catalog.edit.',
          operationId: 'previewProductFamilyImport',
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: { 'multipart/form-data': { schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } } },
          },
          responses: {
            '200': jsonResponse('What the workbook holds', 'ProductFamilyImportPreview'),
            '400': { description: 'Missing file, or the workbook cannot be imported', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...errorResponses(),
          },
        },
      },
      ...Object.fromEntries(
        (
          [
            ['/api/product-families/import', 'importProductFamily', 'Imports the workbook as a new product family.'],
            [
              '/api/product-families/{id}/new-version',
              'createProductFamilyVersion',
              'Imports the workbook as the next version of this family. The older version keeps its own dates.',
            ],
          ] as const
        ).map(([path, operationId, description]) => [
          path,
          {
            post: {
              tags: ['Products'],
              summary: 'Save an uploaded product family workbook',
              description: `${description} Needs catalog.edit. Send the same file the preview checked, plus the fields the user confirmed.`,
              operationId,
              security: [{ bearerAuth: [] }],
              ...(path.includes('{id}')
                ? { parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }] }
                : {}),
              requestBody: {
                required: true,
                content: { 'multipart/form-data': { schema: ref('ProductFamilyImportForm') } },
              },
              responses: {
                '201': { description: 'Created; body is `{ family }`' },
                '400': { description: 'Invalid fields, or the workbook cannot be imported', content: { 'application/json': { schema: ref('ErrorResponse') } } },
                ...errorResponses(),
              },
            },
          },
        ]),
      ),
      '/api/product-families/{id}/duplicate': {
        post: {
          tags: ['Products'],
          summary: 'Copy a product family',
          description:
            'Deep-copies the family (lines, characteristics, price tables, relations, images) under the name, price validity and publish choice the user confirmed. Needs catalog.edit on the owning company.',
          operationId: 'duplicateProductFamily',
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          requestBody: { required: true, content: { 'application/json': { schema: ref('DuplicateProductFamilyRequest') } } },
          responses: {
            '201': { description: 'Created; body is `{ family }`' },
            '400': { description: 'Invalid fields', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            '404': { description: 'No such family, or not visible to the caller', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...errorResponses(),
          },
        },
      },
      '/api/product-families/{id}/price-validity': {
        put: {
          tags: ['Products'],
          summary: "Change the days a family's prices can be used on new quote positions",
          description: 'Owning company (catalog.edit) or super-admin. Existing quote positions are not affected.',
          operationId: 'setProductFamilyPriceValidity',
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          requestBody: { required: true, content: { 'application/json': { schema: ref('PriceValidity') } } },
          responses: {
            '200': jsonResponse('The saved dates', 'PriceValidity'),
            '400': { description: 'Invalid dates', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            '404': { description: 'No such family, or not owned by the caller', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...errorResponses(),
          },
        },
      },
      '/api/product-families/{id}/ready-for-invoicing': {
        patch: {
          tags: ['Products'],
          summary: 'Mark a product family ready (or not) for invoicing',
          description:
            'Only families that are ready for invoicing (and published, with prices valid today) can be added to quotes. Owning company (catalog.edit) or super-admin. Existing quote positions are not affected.',
          operationId: 'setProductFamilyReadyForInvoicing',
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { type: 'object', required: ['readyForInvoicing'], properties: { readyForInvoicing: { type: 'boolean' } } },
              },
            },
          },
          responses: {
            '200': { description: 'Saved; body is `{ ok: true }`' },
            '400': { description: 'Missing or invalid `readyForInvoicing`', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            '404': { description: 'No such family, or not owned by the caller', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...errorResponses(),
          },
        },
      },
      '/api/product-families/{id}/has-price-list': {
        patch: {
          tags: ['Products'],
          summary: 'Set whether a product family has a price list ("Con listino")',
          description:
            'Information shown in the quote builder; it does not stop the family from being quoted. Owning company (catalog.edit) or super-admin.',
          operationId: 'setProductFamilyHasPriceList',
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { type: 'object', required: ['hasPriceList'], properties: { hasPriceList: { type: 'boolean' } } },
              },
            },
          },
          responses: {
            '200': { description: 'Saved; body is `{ ok: true }`' },
            '400': { description: 'Missing or invalid `hasPriceList`', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            '404': { description: 'No such family, or not owned by the caller', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...errorResponses(),
          },
        },
      },
      '/api/product-families/{id}/library': {
        patch: {
          tags: ['Products'],
          summary: 'Put a product family in, or take it out of, the caller\'s company library ("In libreria")',
          description:
            "Each company decides for itself, for its own families and those shared with it. Out of the library, the company's quote builder no longer offers the family and only users with catalog.share see it in the list; existing quote positions are not affected. Needs catalog.share.",
          operationId: 'setProductFamilyLibrary',
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { type: 'object', required: ['inLibrary'], properties: { inLibrary: { type: 'boolean' } } },
              },
            },
          },
          responses: {
            '200': { description: 'Saved; body is `{ ok: true }`' },
            '400': { description: 'Missing or invalid `inLibrary`', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            '404': { description: 'No such family, or not visible to the caller', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...errorResponses(),
          },
        },
      },
      '/api/partners': {
        get: {
          tags: ['Partners'],
          summary: "Companies the caller's company can connect with, and the status of each connection",
          description:
            "Clients can receive the caller's product families; suppliers can share theirs with it. Statuses: none, sent (the caller asked), received (waiting for the caller), connected. Only connected companies can share families. Needs partners.manage.",
          operationId: 'listPartners',
          security: [{ bearerAuth: [] }],
          responses: {
            '200': { description: '`{ tabs: { clients, suppliers }, companies: [{ id, name, address, branches, isClient, isSupplier, status }] }`' },
            ...errorResponses(),
          },
        },
      },
      '/api/partners/{companyId}/request': {
        post: partnerAction(
          'Ask a company to connect',
          "Accepts its request instead when it already asked. The other company's partner managers get a notification and an email. Needs partners.manage.",
          'requestPartnerConnection',
          '`{ status }`: sent, or connected',
        ),
      },
      '/api/partners/{companyId}/accept': {
        post: partnerAction('Accept the request a company sent', 'Needs partners.manage.', 'acceptPartnerConnection', '`{ status: "connected" }`'),
      },
      '/api/partners/{companyId}/reject': {
        post: partnerAction(
          'Refuse the request a company sent',
          'The other company is told and may ask again. Needs partners.manage.',
          'rejectPartnerConnection',
          '`{ status: "none" }`',
        ),
      },
      '/api/partners/{companyId}': {
        delete: partnerAction(
          'Withdraw a request, or remove a connection',
          'Removing a connection also stops every family share between the two companies, both ways. Needs partners.manage.',
          'removePartnerConnection',
          '`{ status: "none" }`',
        ),
      },
      '/api/notifications': {
        get: {
          tags: ['Partners'],
          summary: "The signed-in user's newest notifications and unread count",
          operationId: 'listNotifications',
          security: [{ bearerAuth: [] }],
          responses: {
            '200': { description: '`{ notifications: [{ id, type, otherCompanyId, otherCompanyName, actionable, readAt, createdAt }], unreadCount }`' },
            ...errorResponses(),
          },
        },
      },
      '/api/notifications/read': {
        post: {
          tags: ['Partners'],
          summary: "Mark all of the signed-in user's notifications read",
          operationId: 'markNotificationsRead',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: '`{ ok: true }`' }, ...errorResponses() },
        },
      },
      '/api/product-families': {
        get: {
          tags: ['Products'],
          summary: 'List product families visible to the caller',
          description: "The caller's own families, plus published families shared with them. Needs catalog.view. Same payload the /app/product-families page loads.",
          operationId: 'listProductFamilies',
          security: [{ bearerAuth: [] }],
          responses: {
            '200': {
              description: 'Product families',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['families'],
                    properties: { families: { type: 'array', items: { type: 'object' } } },
                  },
                },
              },
            },
            ...errorResponses(),
          },
        },
        post: {
          tags: ['Products'],
          summary: 'Create an empty product family',
          description:
            'A draft with no lines, characteristics or images. Needs catalog.edit. Excel import stays available. Dates and the publish choice are set here; later text edits use PATCH.',
          operationId: 'createProductFamily',
          security: [{ bearerAuth: [] }],
          requestBody: { required: true, content: { 'application/json': { schema: ref('CreateProductFamilyRequest') } } },
          responses: {
            '201': { description: 'The new family summary (`{ family }`)' },
            ...badRequest(),
            ...errorResponses(),
          },
        },
      },
      '/api/product-families/{id}': {
        get: {
          tags: ['Products'],
          summary: 'Product family detail',
          description: 'Lines, characteristics, matrices, relations and images. An id that is not a UUID is 404, the same as an unknown id.',
          operationId: 'getProductFamily',
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: {
            '200': { description: 'Family detail' },
            '404': { description: 'No such family, or the id is not a UUID', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...errorResponses(),
          },
        },
        patch: {
          tags: ['Products'],
          summary: 'Edit a product family’s text',
          description:
            'Name, technical name, category, brand, distributor, descriptions and note. A blank string clears a field. Price validity, publish and the other flags stay on their own routes. Needs catalog.edit and the family must be editable.',
          operationId: 'updateProductFamilyDetails',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id')],
          requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateProductFamilyDetailsRequest') } } },
          responses: {
            '200': { description: 'The updated family summary (`{ family }`)' },
            ...badRequest(),
            '409': { description: 'The family is locked by the edit policy', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...notFound('No such family, or not editable by the caller'),
            ...errorResponses(),
          },
        },
      },
      '/api/product-families/{id}/lines': {
        post: {
          tags: ['Products'],
          summary: 'Add a product line',
          description:
            'Appends a line. `price` is a formula plus a base value, or a width × height table (`kind: "matrix"`). `characteristicIds` are the main characteristics that apply; omit them for none. Needs catalog.edit.',
          operationId: 'createProductLine',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id')],
          requestBody: { required: true, content: { 'application/json': { schema: ref('CreateProductLineRequest') } } },
          responses: {
            '201': { description: 'The new line (`{ line }`)' },
            ...badRequest(),
            '409': { description: 'The family is locked by the edit policy', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...notFound('No such family'),
            ...errorResponses(),
          },
        },
      },
      '/api/product-families/{id}/lines/{lineId}': {
        patch: {
          tags: ['Products'],
          summary: 'Edit a product line',
          description:
            'Any of name, description, units, minimum, discount, markup, installation hours, which characteristics apply, and the price. Sending `price` switches between a formula and a price table. Sending `formula` and `value` without `price` keeps the current table. Needs catalog.edit.',
          operationId: 'updateProductLine',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id'), idParam('lineId')],
          requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateProductLineRequest') } } },
          responses: {
            '200': { description: 'The updated line (`{ line }`)' },
            ...badRequest(),
            '409': { description: 'The family is locked by the edit policy', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...notFound('No such line in this family'),
            ...errorResponses(),
          },
        },
        delete: {
          tags: ['Products'],
          summary: 'Delete a product line',
          description: 'Removes the line and its price table when nothing else uses that table. Needs catalog.edit.',
          operationId: 'deleteProductLine',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id'), idParam('lineId')],
          responses: {
            '200': { description: '`{ ok: true }`' },
            '409': { description: 'The family is locked by the edit policy', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...notFound('No such line in this family'),
            ...errorResponses(),
          },
        },
      },
      '/api/product-families/{id}/characteristics': {
        post: {
          tags: ['Products'],
          summary: 'Add a characteristic or an option',
          description:
            'A body with only `name` adds a main characteristic and links it to every current product line. A body with `parentId` adds an option under that characteristic, with the same price choice as a line. Needs catalog.edit.',
          operationId: 'createProductFamilyCharacteristic',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id')],
          requestBody: { required: true, content: { 'application/json': { schema: ref('CreateCharacteristicRequest') } } },
          responses: {
            '201': { description: 'The new characteristic (`{ characteristic }`)' },
            ...badRequest(),
            '409': { description: 'The family is locked by the edit policy', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...notFound('No such family'),
            ...errorResponses(),
          },
        },
      },
      '/api/product-families/{id}/characteristics/{characteristicId}': {
        patch: {
          tags: ['Products'],
          summary: 'Edit a characteristic or an option',
          description:
            'A main characteristic accepts a new name. An option also accepts minimum, discount, markup, installation hours and a price (formula or a table). A price on a main characteristic is rejected. Needs catalog.edit.',
          operationId: 'updateProductFamilyCharacteristic',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id'), idParam('characteristicId')],
          requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateCharacteristicRequest') } } },
          responses: {
            '200': { description: 'The updated characteristic (`{ characteristic }`)' },
            ...badRequest(),
            '409': { description: 'The family is locked by the edit policy', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...notFound('No such characteristic in this family'),
            ...errorResponses(),
          },
        },
        delete: {
          tags: ['Products'],
          summary: 'Delete a characteristic or an option',
          description: 'Deleting a main characteristic also deletes its options. Needs catalog.edit.',
          operationId: 'deleteProductFamilyCharacteristic',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id'), idParam('characteristicId')],
          responses: {
            '200': { description: '`{ ok: true }`' },
            '409': { description: 'The family is locked by the edit policy', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...notFound('No such characteristic in this family'),
            ...errorResponses(),
          },
        },
      },
      '/api/product-families/{id}/images': {
        post: {
          tags: ['Products'],
          summary: 'Upload a product family image',
          description: 'PNG, JPEG, GIF, WebP or BMP, at most 8 MB. Optional `title`. Needs catalog.edit.',
          operationId: 'addProductFamilyImage',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id')],
          requestBody: {
            required: true,
            content: { 'multipart/form-data': { schema: ref('ProductFamilyImageUpload') } },
          },
          responses: {
            '201': { description: 'The new image (`{ image }`)' },
            ...badRequest(),
            '409': { description: 'The family is locked by the edit policy', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...notFound('No such family'),
            ...errorResponses(),
          },
        },
      },
      '/api/product-families/{id}/images/{imageId}': {
        patch: {
          tags: ['Products'],
          summary: 'Set or clear an image title',
          description: 'A blank title clears it. Needs catalog.edit.',
          operationId: 'updateProductFamilyImage',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id'), idParam('imageId')],
          requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateProductFamilyImageRequest') } } },
          responses: {
            '200': { description: 'The updated image (`{ image }`)' },
            ...badRequest(),
            '409': { description: 'The family is locked by the edit policy', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...notFound('No such image in this family'),
            ...errorResponses(),
          },
        },
        delete: {
          tags: ['Products'],
          summary: 'Remove a product family image',
          description: 'The file is deleted when no other family (a copy) still uses it. Needs catalog.edit.',
          operationId: 'deleteProductFamilyImage',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id'), idParam('imageId')],
          responses: {
            '200': { description: '`{ ok: true }`' },
            '409': { description: 'The family is locked by the edit policy', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...notFound('No such image in this family'),
            ...errorResponses(),
          },
        },
      },
      '/api/product-families/{id}/versions': {
        get: {
          tags: ['Products'],
          summary: "The family's version graph",
          description:
            "Like a git graph: the chain of versions `{id}` belongs to (oldest first), the copies made from any of them with Duplicate (`branches`, each with its own versions), the family the chain's first version was copied from (`origin`) and the `edges` between them. Only what the caller can see — a company the family was shared with only gets the published ones. With `steps=true`, also `steps`: how many changes of each kind (added, removed, economic, description) lie along every edge; this compares every version, so it is slower.",
          operationId: 'listProductFamilyVersions',
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
            { name: 'steps', in: 'query', required: false, schema: { type: 'string', enum: ['true', 'false'], default: 'false' } },
            {
              name: 'graph',
              in: 'query',
              required: false,
              description: '`false` leaves out the copies (`branches` empty) when only the chain and the original are needed.',
              schema: { type: 'string', enum: ['true', 'false'], default: 'true' },
            },
          ],
          responses: {
            '200': { description: 'Versions and the change counts between neighbours' },
            '404': { description: 'No such family, or not visible to the caller', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...errorResponses(),
          },
        },
      },
      '/api/product-families/{id}/compare/{otherId}': {
        get: {
          tags: ['Products'],
          summary: 'Compare two versions of a family',
          description:
            'Two versions of a family, or a copy and its original (anything in the version graph). What changed from the older of the two to the newer one, as a tree: section (details, product lines, options) → item → field. Each change is added, removed, economic (prices, formulas, discounts, markups, price tables, validity) or description (texts and settings). Lines and options are matched by name.',
          operationId: 'compareProductFamilyVersions',
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
            { name: 'otherId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
          ],
          responses: {
            '200': { description: 'The changes, and how many there are of each kind' },
            '404': {
              description: 'Either family is not visible to the caller, or they are not in the same version graph',
              content: { 'application/json': { schema: ref('ErrorResponse') } },
            },
            ...errorResponses(),
          },
        },
      },
      '/api/product-families/{id}/shares': {
        get: {
          tags: ['Products'],
          summary: 'Companies this family is shared with',
          description: 'Owning company (catalog.share). This is the path the app calls — there is no separate shares collection.',
          operationId: 'getProductFamilyShares',
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: {
            '200': jsonResponse('Current shares and companies that could be added', 'FamilySharesResponse'),
            '404': { description: 'No such family, or not owned by the caller', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...errorResponses(),
          },
        },
        put: {
          tags: ['Products'],
          summary: 'Replace the companies this family is shared with',
          operationId: 'updateProductFamilyShares',
          security: [{ bearerAuth: [] }],
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          requestBody: { required: true, content: { 'application/json': { schema: ref('UpdateFamilySharesRequest') } } },
          responses: {
            '200': jsonResponse('Shares after the update', 'FamilySharesResponse'),
            '400': { description: 'Invalid body', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            '404': { description: 'No such family, or not owned by the caller', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...errorResponses(),
          },
        },
      },
      '/api/dashboard': {
        get: {
          tags: ['Quotes'],
          summary: "Sales dashboard for the caller's company",
          description:
            'KPI, funnel, attention, follow-up, win rate and price-list health (quote.view). ' +
            'period=week|month|year (default week, Thursday–Wednesday, Europe/Rome). ' +
            'Quotes whose customer or reference starts with TEST are omitted unless includeTest=1. ' +
            'A sales associate sees only quotes they created; a company admin, sales manager or super-admin sees the company and may pass salespersonId. ' +
            'Totals are IVA excluded.',
          operationId: 'getDashboard',
          security: [{ bearerAuth: [] }],
          parameters: [
            { name: 'period', in: 'query', required: false, schema: { type: 'string', enum: ['week', 'month', 'year'] } },
            { name: 'includeTest', in: 'query', required: false, schema: { type: 'string', enum: ['1', 'true'] } },
            { name: 'salespersonId', in: 'query', required: false, schema: { type: 'string', format: 'uuid' } },
          ],
          responses: {
            '200': { description: 'Dashboard for the requested period' },
            '400': { description: 'Invalid period or salespersonId', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...errorResponses(),
          },
        },
      },
      '/api/sales-quotes': {
        get: {
          tags: ['Quotes'],
          summary: "List the caller's sales quotes",
          description: 'One row per quote with its latest version (quote.view). There is no /api/quotes collection.',
          operationId: 'listSalesQuotes',
          security: [{ bearerAuth: [] }],
          responses: {
            '200': {
              description: 'Sales quotes',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['quotes'],
                    properties: { quotes: { type: 'array', items: { type: 'object' } } },
                  },
                },
              },
            },
            ...errorResponses(),
          },
        },
        post: {
          tags: ['Quotes'],
          summary: 'Create a quote',
          description: 'A draft with an empty version 1, the default closing blocks and the caller as sales contact (quote.edit).',
          operationId: 'createSalesQuote',
          security: [{ bearerAuth: [] }],
          requestBody: jsonBody('{ reference, header: { customerName, customerFiscalCode, customerAddress, customerCity, projectLocation } }'),
          responses: { '201': { description: 'The quote with its first version' }, ...badRequest(), ...errorResponses() },
        },
      },
      '/api/sales-quotes/price-lines': {
        post: {
          tags: ['Quotes'],
          summary: 'Catalog price of quote lines',
          description: 'The €/pz, unit and installation hours each line would be saved with, or why it cannot be priced (quote.edit).',
          operationId: 'priceSalesQuoteLines',
          security: [{ bearerAuth: [] }],
          requestBody: jsonBody('{ lines: [{ key, productFamilyId, productLineId, widthMm, heightMm, options: [{ characteristicId, subCharacteristicId }] }] }'),
          responses: { '200': { description: '{ lines: [{ key, ok, unitPrice, installationHours, unit, minApplied } | { key, ok: false, error }] }' }, ...badRequest(), ...errorResponses() },
        },
      },
      '/api/sales-quotes/{id}': {
        get: {
          tags: ['Quotes'],
          summary: 'Sales quote detail',
          description: 'The quote, its versions, one version (`version`, default the latest) and whether each catalog family on it can still price it.',
          operationId: 'getSalesQuote',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id'), versionParam],
          responses: { '200': { description: 'Quote, versions, version document and family status' }, ...notFound('No such quote or version'), ...errorResponses() },
        },
      },
      '/api/sales-quotes/{id}/print': {
        get: {
          tags: ['Quotes'],
          summary: 'Data of the printed quote',
          description: "One version with the company's fiscal data, the branch heading the pages and the sales contact (quote.view).",
          operationId: 'getSalesQuotePrint',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id'), versionParam],
          responses: { '200': { description: 'Print data' }, ...notFound('No such quote or version'), ...errorResponses() },
        },
      },
      '/api/sales-quotes/{id}/versions/{versionId}': {
        put: {
          tags: ['Quotes'],
          summary: 'Save a quote version',
          description:
            '`mode: update` fixes a draft in place; `mode: newVersion` saves the document as the next version. Catalog lines are repriced on the server; every save is kept with what it changed (quote.edit).',
          operationId: 'saveSalesQuoteVersion',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id'), idParam('versionId')],
          requestBody: jsonBody('{ document, mode: "update" | "newVersion", baseRevision }'),
          responses: {
            '200': { description: 'The quote at the saved version' },
            ...badRequest(),
            ...notFound('No such quote or version'),
            '409': { description: 'The version was saved by someone else since `baseRevision`', content: { 'application/json': { schema: ref('ErrorResponse') } } },
            ...errorResponses(),
          },
        },
      },
      '/api/sales-quotes/{id}/versions/{versionId}/status': {
        post: {
          tags: ['Quotes'],
          summary: 'Change the status of a version',
          description: 'draft → sent; sent → accepted or rejected; accepted ↔ rejected. Sending is refused while a family on it is not valid (quote.edit).',
          operationId: 'setSalesQuoteVersionStatus',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id'), idParam('versionId')],
          requestBody: jsonBody('{ status }'),
          responses: { '200': { description: 'The quote at that version' }, ...badRequest(), ...notFound('No such quote or version'), ...errorResponses() },
        },
      },
      '/api/sales-quotes/{id}/versions/{versionId}/revisions': {
        get: {
          tags: ['Quotes'],
          summary: 'Saves of a version',
          description: 'Newest first, each with who saved it and what changed (quote.view).',
          operationId: 'listSalesQuoteRevisions',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id'), idParam('versionId')],
          responses: { '200': { description: '{ revisions }' }, ...notFound('No such quote or version'), ...errorResponses() },
        },
      },
      '/api/sales-quotes/{id}/versions/{versionId}/revisions/{revision}': {
        get: {
          tags: ['Quotes'],
          summary: 'One save of a version, with its document',
          operationId: 'getSalesQuoteRevision',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('id'), idParam('versionId'), { name: 'revision', in: 'path', required: true, schema: { type: 'integer', minimum: 1 } }],
          responses: { '200': { description: 'The revision and its document' }, ...notFound('No such revision'), ...errorResponses() },
        },
      },
      '/api/company/profile': {
        get: {
          tags: ['Company'],
          summary: 'Company profile for printed quotes',
          description: 'Fiscal data, branches (logo, colour, contacts, users) and sales contacts (quote.view).',
          operationId: 'getCompanyProfile',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: '{ profile, businessUnits, salesContacts }' }, ...notFound('No such company'), ...errorResponses() },
        },
        put: {
          tags: ['Company'],
          summary: 'Update the fiscal data',
          operationId: 'updateCompanyProfile',
          security: [{ bearerAuth: [] }],
          requestBody: jsonBody('{ name, vatNumber, fiscalAddress, fiscalCode, sdiCode, email, pecEmail, phone } (users.manage)'),
          responses: { '200': { description: 'The profile after the update' }, ...badRequest(), ...errorResponses() },
        },
      },
      '/api/company/business-units': {
        post: {
          tags: ['Company'],
          summary: 'Add a branch',
          operationId: 'createBusinessUnit',
          security: [{ bearerAuth: [] }],
          requestBody: jsonBody('{ name, address, email, phone, primaryColor, logoDataUrl, userIds } (users.manage)'),
          responses: { '201': { description: 'The profile after the change' }, ...badRequest(), ...errorResponses() },
        },
      },
      '/api/company/business-units/{unitId}': {
        put: {
          tags: ['Company'],
          summary: 'Update a branch',
          operationId: 'updateBusinessUnit',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('unitId')],
          requestBody: jsonBody('{ name, address, email, phone, primaryColor, logoDataUrl, userIds } (users.manage)'),
          responses: { '200': { description: 'The profile after the change' }, ...badRequest(), ...notFound('No such branch'), ...errorResponses() },
        },
        delete: {
          tags: ['Company'],
          summary: 'Remove a branch',
          operationId: 'deleteBusinessUnit',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('unitId')],
          responses: { '200': { description: 'The profile after the change' }, ...notFound('No such branch'), ...errorResponses() },
        },
      },
      '/api/company/sales-contacts/{userId}': {
        put: {
          tags: ['Company'],
          summary: "Set a sales contact's phone",
          operationId: 'updateSalesContact',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('userId')],
          requestBody: jsonBody('{ phone } (users.manage)'),
          responses: { '200': { description: 'The profile after the change' }, ...badRequest(), ...notFound('No such user'), ...errorResponses() },
        },
      },
      '/api/company/text-templates': {
        get: {
          tags: ['Company'],
          summary: 'Saved texts for quotes',
          operationId: 'listTextTemplates',
          security: [{ bearerAuth: [] }],
          responses: { '200': { description: '{ templates }' }, ...errorResponses() },
        },
        post: {
          tags: ['Company'],
          summary: 'Save a text',
          operationId: 'createTextTemplate',
          security: [{ bearerAuth: [] }],
          requestBody: jsonBody('{ name, html } (quote.edit; the HTML is sanitized)'),
          responses: { '201': { description: 'The saved text' }, ...badRequest(), ...errorResponses() },
        },
      },
      '/api/company/text-templates/{templateId}': {
        put: {
          tags: ['Company'],
          summary: 'Update a saved text',
          operationId: 'updateTextTemplate',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('templateId')],
          requestBody: jsonBody('{ name, html } (quote.edit)'),
          responses: { '200': { description: 'The saved text' }, ...badRequest(), ...notFound('No such text'), ...errorResponses() },
        },
        delete: {
          tags: ['Company'],
          summary: 'Delete a saved text',
          operationId: 'deleteTextTemplate',
          security: [{ bearerAuth: [] }],
          parameters: [idParam('templateId')],
          responses: { '200': { description: '{ ok: true }' }, ...notFound('No such text'), ...errorResponses() },
        },
      },
    },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Session JWT minted by the web app',
        },
      },
      schemas: {
        FamilyShareItem: {
          type: 'object',
          description: 'What a share gives the recipient for one product line or option (a sub-characteristic).',
          required: ['kind', 'id', 'discountPct', 'markupPct', 'installationHours'],
          properties: {
            kind: { type: 'string', enum: ['line', 'option'] },
            id: { type: 'string', format: 'uuid' },
            discountPct: { type: 'number', minimum: 0, maximum: 100 },
            markupPct: { type: 'number', minimum: 0, maximum: 10000, description: '"Out of 100": 100 = no markup, 130 = ×1.3' },
            installationHours: { type: 'number', minimum: 0, description: 'Installation hours per unit' },
          },
        },
        FamilySharesResponse: {
          type: 'object',
          required: ['items', 'shares', 'previous', 'targets'],
          properties: {
            items: {
              type: 'array',
              description: "Every line and option of this version, with the family's own values as the default",
              items: {
                allOf: [
                  ref('FamilyShareItem'),
                  {
                    type: 'object',
                    required: ['name', 'characteristicName'],
                    properties: { name: { type: 'string' }, characteristicName: { type: 'string', nullable: true } },
                  },
                ],
              },
            },
            shares: {
              type: 'array',
              items: {
                type: 'object',
                required: ['companyId', 'companyName', 'items'],
                properties: {
                  companyId: { type: 'string', format: 'uuid' },
                  companyName: { type: 'string' },
                  items: { type: 'array', items: ref('FamilyShareItem') },
                },
              },
            },
            previous: {
              type: 'array',
              description: 'Values given to a company on another version of the family, matched to this version by name',
              items: {
                type: 'object',
                required: ['companyId', 'items'],
                properties: {
                  companyId: { type: 'string', format: 'uuid' },
                  items: { type: 'array', items: ref('FamilyShareItem') },
                },
              },
            },
            targets: {
              type: 'array',
              items: {
                type: 'object',
                required: ['id', 'name'],
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  name: { type: 'string' },
                },
              },
            },
          },
        },
        UpdateFamilySharesRequest: {
          type: 'object',
          required: ['shares'],
          properties: {
            shares: {
              type: 'array',
              items: {
                type: 'object',
                required: ['companyId', 'items'],
                properties: {
                  companyId: { type: 'string', format: 'uuid' },
                  items: { type: 'array', items: ref('FamilyShareItem'), description: 'A line or option left out gets its default' },
                },
              },
            },
          },
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            error: { oneOf: [{ type: 'string' }, { type: 'object' }] },
          },
          required: ['error'],
        },
        ValidationError: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: {
                formErrors: { type: 'array', items: { type: 'string' } },
                fieldErrors: { type: 'object', additionalProperties: { type: 'array', items: { type: 'string' } } },
              },
            },
          },
        },
        HealthResponse: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['ok'] },
            service: { type: 'string' },
          },
          required: ['status', 'service'],
        },
        MeResponse: {
          type: 'object',
          properties: { user: { $ref: '#/components/schemas/UserProfile' } },
          required: ['user'],
        },
        UserProfile: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            cognitoSub: { type: 'string', nullable: true },
            email: { type: 'string', format: 'email' },
            name: { type: 'string', nullable: true },
            status: { type: 'string', enum: ['pending_approval', 'invited', 'invite_failed', 'active', 'inactive'] },
            role: {
              type: 'object',
              properties: {
                id: { type: 'string', enum: ['super-admin', 'company-admin', 'super-user', 'user'] },
                name: { type: 'string' },
                description: { type: 'string' },
              },
            },
            company: {
              type: 'object',
              properties: {
                id: { type: 'string', format: 'uuid' },
                name: { type: 'string' },
                capabilities: {
                  type: 'object',
                  properties: {
                    platform: { type: 'boolean' },
                    manufacturer: { type: 'boolean' },
                    supplier: { type: 'boolean' },
                    client: { type: 'boolean' },
                  },
                },
                vatNumber: { type: 'string' },
              },
            },
            businessUnits: {
              type: 'array',
              items: { $ref: '#/components/schemas/BusinessUnitScope' },
            },
            permissions: {
              type: 'array',
              description: 'Effective permissions (saved role matrix intersected with company capabilities).',
              items: { type: 'string' },
            },
          },
        },
        BusinessUnitScope: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            name: { type: 'string' },
            canEdit: { type: 'boolean' },
          },
        },
        UserDto: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            email: { type: 'string', format: 'email' },
            name: { type: 'string', nullable: true },
            status: { type: 'string', enum: ['pending_approval', 'invited', 'invite_failed', 'active', 'inactive'] },
            role: {
              type: 'object',
              properties: {
                id: { type: 'string', enum: ['super-admin', 'company-admin', 'super-user', 'user'] },
                name: { type: 'string' },
              },
            },
            businessUnits: {
              type: 'array',
              items: { $ref: '#/components/schemas/BusinessUnitScope' },
            },
          },
        },
        UpdateUserResponse: {
          type: 'object',
          required: ['user'],
          properties: { user: { $ref: '#/components/schemas/UserDto' } },
        },
        UpdateUserRequest: {
          type: 'object',
          required: ['name', 'roleIds'],
          properties: {
            name: { type: 'string', maxLength: 200, description: 'Blank clears the name' },
            roleIds: { type: 'array', minItems: 1, items: { type: 'string' } },
            status: { type: 'string', enum: ['active', 'inactive'], description: 'Only for users who have accepted their invite' },
          },
        },
        AdminUserDto: {
          allOf: [
            { $ref: '#/components/schemas/UserDto' },
            {
              type: 'object',
              properties: {
                cognitoSub: { type: 'string', nullable: true },
                company: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    name: { type: 'string' },
                    capabilities: {
                  type: 'object',
                  properties: {
                    platform: { type: 'boolean' },
                    manufacturer: { type: 'boolean' },
                    supplier: { type: 'boolean' },
                    client: { type: 'boolean' },
                  },
                },
                  },
                },
                createdAt: { type: 'string', format: 'date-time' },
                updatedAt: { type: 'string', format: 'date-time' },
              },
            },
          ],
        },
        UsersListResponse: {
          type: 'object',
          properties: {
            users: { type: 'array', items: { $ref: '#/components/schemas/UserDto' } },
          },
          required: ['users'],
        },
        AdminUsersListResponse: {
          type: 'object',
          properties: {
            users: { type: 'array', items: { $ref: '#/components/schemas/AdminUserDto' } },
          },
          required: ['users'],
        },
        AuditLogEntry: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            createdAt: { type: 'string', format: 'date-time' },
            action: { type: 'string', example: 'quote.add_position' },
            resourceType: { type: 'string', example: 'quote' },
            resourceId: { type: 'string', nullable: true },
            metadata: { type: 'object', nullable: true },
            requestId: { type: 'string', nullable: true },
            jobId: { type: 'string', nullable: true },
            actorType: { type: 'string', enum: ['user', 'system'] },
            actor: {
              type: 'object',
              nullable: true,
              properties: { id: { type: 'string' }, name: { type: 'string', nullable: true }, email: { type: 'string', nullable: true } },
            },
            actorCompany: {
              type: 'object',
              nullable: true,
              properties: { id: { type: 'string' }, name: { type: 'string', nullable: true } },
            },
            company: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string', nullable: true } } },
          },
          required: ['id', 'createdAt', 'action', 'resourceType', 'actorType', 'company'],
        },
        AuditLogListResponse: {
          type: 'object',
          properties: {
            entries: { type: 'array', items: { $ref: '#/components/schemas/AuditLogEntry' } },
            nextCursor: { type: 'string', nullable: true },
          },
          required: ['entries', 'nextCursor'],
        },
        PriceValidity: {
          type: 'object',
          description: 'Both days inclusive, in Italian time (Europe/Rome). A null `priceValidTo` means until further notice.',
          properties: {
            priceValidFrom: { type: 'string', format: 'date' },
            priceValidTo: { type: 'string', format: 'date', nullable: true },
          },
          required: ['priceValidFrom', 'priceValidTo'],
        },
        CreateProductFamilyRequest: {
          type: 'object',
          required: ['name', 'priceValidFrom'],
          properties: {
            name: { type: 'string', maxLength: 200 },
            technicalName: { type: 'string', maxLength: 200, nullable: true },
            category: { type: 'string', maxLength: 200, nullable: true },
            brand: { type: 'string', maxLength: 200, nullable: true },
            distributor: { type: 'string', maxLength: 200, nullable: true },
            description1: { type: 'string', maxLength: 4000, nullable: true },
            description2: { type: 'string', maxLength: 4000, nullable: true },
            note: { type: 'string', maxLength: 8000, nullable: true },
            priceValidFrom: { type: 'string', format: 'date' },
            priceValidTo: { type: 'string', format: 'date', nullable: true, description: 'Null means until further notice' },
            publish: { type: 'boolean', default: false },
            readyForInvoicing: { type: 'boolean', default: false },
          },
        },
        UpdateProductFamilyDetailsRequest: {
          type: 'object',
          description: 'At least one field. A null or blank string clears an optional text field.',
          properties: {
            name: { type: 'string', maxLength: 200 },
            technicalName: { type: 'string', maxLength: 200, nullable: true },
            category: { type: 'string', maxLength: 200, nullable: true },
            brand: { type: 'string', maxLength: 200, nullable: true },
            distributor: { type: 'string', maxLength: 200, nullable: true },
            description1: { type: 'string', maxLength: 4000, nullable: true },
            description2: { type: 'string', maxLength: 4000, nullable: true },
            note: { type: 'string', maxLength: 8000, nullable: true },
          },
        },
        PriceMode: {
          oneOf: [
            {
              type: 'object',
              required: ['kind', 'formula', 'value'],
              properties: {
                kind: { type: 'string', enum: ['formula'] },
                formula: { type: 'string', description: 'A formula in valore, B and H. A known Excel price type fills this in.' },
                value: { type: 'number', description: 'Base value (`valore`)' },
              },
            },
            {
              type: 'object',
              required: ['kind', 'widths', 'heights', 'matrix'],
              properties: {
                kind: { type: 'string', enum: ['matrix'] },
                widths: { type: 'array', items: { type: 'number' } },
                heights: { type: 'array', items: { type: 'number' } },
                matrix: { type: 'array', items: { type: 'array', items: { type: 'number', nullable: true } } },
              },
            },
          ],
        },
        CreateProductLineRequest: {
          type: 'object',
          required: ['name', 'unitName', 'unitSymbol', 'price'],
          properties: {
            name: { type: 'string', maxLength: 200 },
            description: { type: 'string', nullable: true, maxLength: 4000 },
            unitName: { type: 'string', maxLength: 100 },
            unitSymbol: { type: 'string', maxLength: 100 },
            minValue: { type: 'number', nullable: true },
            discountPct: { type: 'number', nullable: true, minimum: 0, maximum: 100 },
            markupPct: { type: 'number', nullable: true },
            installationHoursPerUnit: { type: 'number', nullable: true },
            price: { $ref: '#/components/schemas/PriceMode' },
            characteristicIds: { type: 'array', items: { type: 'string', format: 'uuid' }, description: 'Main characteristics that apply to this line. Replaces the current set.' },
          },
        },
        UpdateProductLineRequest: {
          type: 'object',
          description: 'At least one field. `price` switches between a formula and a price table.',
          properties: {
            name: { type: 'string', maxLength: 200 },
            description: { type: 'string', nullable: true },
            unitName: { type: 'string' },
            unitSymbol: { type: 'string' },
            formula: { type: 'string' },
            value: { type: 'number' },
            minValue: { type: 'number', nullable: true },
            discountPct: { type: 'number', nullable: true },
            markupPct: { type: 'number', nullable: true },
            installationHoursPerUnit: { type: 'number', nullable: true },
            price: { $ref: '#/components/schemas/PriceMode' },
            characteristicIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
          },
        },
        CreateCharacteristicRequest: {
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string', maxLength: 200 },
            parentId: { type: 'string', format: 'uuid', nullable: true, description: 'Set to add an option under this characteristic. Omit for a main characteristic.' },
            minValue: { type: 'number', nullable: true },
            discountPct: { type: 'number', nullable: true },
            markupPct: { type: 'number', nullable: true },
            installationHoursPerUnit: { type: 'number', nullable: true },
            price: { $ref: '#/components/schemas/PriceMode', description: 'Required for an option. Rejected on a main characteristic.' },
          },
        },
        UpdateCharacteristicRequest: {
          type: 'object',
          description: 'At least one field. A main characteristic accepts `name` only.',
          properties: {
            name: { type: 'string', maxLength: 200 },
            formula: { type: 'string', nullable: true },
            value: { type: 'number', nullable: true },
            minValue: { type: 'number', nullable: true },
            discountPct: { type: 'number', nullable: true },
            markupPct: { type: 'number', nullable: true },
            installationHoursPerUnit: { type: 'number', nullable: true },
            price: { $ref: '#/components/schemas/PriceMode' },
          },
        },
        ProductFamilyImageUpload: {
          type: 'object',
          required: ['file'],
          properties: {
            file: { type: 'string', format: 'binary' },
            title: { type: 'string', maxLength: 200, description: 'Optional. Blank stores no title.' },
          },
        },
        UpdateProductFamilyImageRequest: {
          type: 'object',
          required: ['title'],
          properties: {
            title: { type: 'string', maxLength: 200, nullable: true },
          },
        },
        DuplicateProductFamilyRequest: {
          type: 'object',
          required: ['name', 'priceValidFrom', 'priceValidTo', 'publish'],
          properties: {
            name: { type: 'string', maxLength: 200 },
            priceValidFrom: { type: 'string', format: 'date' },
            priceValidTo: { type: 'string', format: 'date', nullable: true, description: 'Null means until further notice' },
            publish: { type: 'boolean', description: 'Publish the copy right away instead of saving a draft' },
            readyForInvoicing: { type: 'boolean', default: false, description: 'Offer the copy for new quote positions' },
            technicalName: {
              type: 'string',
              maxLength: 200,
              nullable: true,
              description: "The copy's own technical name. Left out keeps the original's; blank or null clears it",
            },
          },
        },
        ProductFamilyImportForm: {
          type: 'object',
          required: ['file', 'priceValidFrom'],
          properties: {
            file: { type: 'string', format: 'binary' },
            name: { type: 'string', description: "Overrides the workbook's family name; blank keeps it" },
            priceValidFrom: { type: 'string', format: 'date' },
            priceValidTo: { type: 'string', format: 'date', description: 'Blank = until further notice' },
            publish: { type: 'string', enum: ['true', 'false'], description: 'Publish right away (default false: saved as a draft)' },
            readyForInvoicing: {
              type: 'string',
              enum: ['true', 'false'],
              description: 'Offer the family for new quote positions (default false)',
            },
          },
        },
        ProductFamilyImportPreview: {
          type: 'object',
          properties: {
            fileName: { type: 'string' },
            family: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                technicalName: { type: 'string', nullable: true },
                category: { type: 'string', nullable: true },
                brand: { type: 'string', nullable: true },
              },
            },
            counts: {
              type: 'object',
              properties: Object.fromEntries(
                ['productLines', 'characteristics', 'options', 'priceTables', 'relations', 'images'].map((key) => [key, { type: 'integer' }]),
              ),
            },
            warnings: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  code: { type: 'string', enum: ['relationUnknownLine', 'relationUnknownCharacteristic', 'duplicateLineName', 'duplicateCharacteristicName'] },
                  productLine: { type: 'string' },
                  characteristic: { type: 'string' },
                },
                required: ['code'],
              },
            },
          },
          required: ['fileName', 'family', 'counts', 'warnings'],
        },
        Product: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            type: { type: 'string' },
            nameEn: { type: 'string' },
            nameIt: { type: 'string' },
            nameDe: { type: 'string' },
            baseRate: { type: 'number' },
            imageUrl: { type: 'string', nullable: true },
          },
        },
        QuoteConfiguration: {
          type: 'object',
          required: ['productType', 'widthMm', 'heightMm', 'glazing', 'security', 'color', 'quantity'],
          properties: {
            productType: { type: 'string', enum: ['window', 'door', 'sliding', 'folding'] },
            widthMm: { type: 'integer', minimum: 1 },
            heightMm: { type: 'integer', minimum: 1 },
            glazing: { type: 'string', enum: ['double', 'triple', 'acoustic'] },
            security: { type: 'string', enum: ['standard', 'enhanced', 'premium'] },
            color: { type: 'string', enum: ['white', 'anthracite', 'silver', 'wood'] },
            quantity: { type: 'integer', minimum: 1 },
          },
        },
        QuoteLineItem: {
          type: 'object',
          properties: {
            label: { type: 'string' },
            amount: { type: 'number' },
          },
        },
        QuoteResult: {
          type: 'object',
          properties: {
            areaSqM: { type: 'number' },
            lineItems: { type: 'array', items: { $ref: '#/components/schemas/QuoteLineItem' } },
            subtotal: { type: 'number' },
            vatRate: { type: 'number' },
            vatAmount: { type: 'number' },
            total: { type: 'number' },
            currency: { type: 'string', enum: ['EUR'] },
            feasible: { type: 'boolean' },
            feasibilityNotes: { type: 'array', items: { type: 'string' } },
          },
        },
        Quote: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            reference: { type: 'string' },
            customerName: { type: 'string' },
            customerEmail: { type: 'string', nullable: true },
            productType: { type: 'string' },
            widthMm: { type: 'integer' },
            heightMm: { type: 'integer' },
            glazing: { type: 'string' },
            security: { type: 'string' },
            color: { type: 'string' },
            quantity: { type: 'integer' },
            subtotal: { type: 'number' },
            vatAmount: { type: 'number' },
            total: { type: 'number' },
            locale: { type: 'string' },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        ProductFamily: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            quoteReference: { type: 'string' },
            name: { type: 'string' },
            sortOrder: { type: 'integer' },
            total: { type: 'number' },
            isValid: { type: 'boolean' },
            validityNote: { type: 'string', nullable: true },
            isAlternative: { type: 'boolean' },
          },
        },
        CreateQuoteRequest: {
          allOf: [
            { $ref: '#/components/schemas/QuoteConfiguration' },
            {
              type: 'object',
              required: ['customerName'],
              properties: {
                customerName: { type: 'string', minLength: 1 },
                customerEmail: { type: 'string', format: 'email' },
                locale: { type: 'string', enum: ['it', 'en', 'de'], default: 'it' },
              },
            },
          ],
        },
        CreateQuoteResponse: {
          type: 'object',
          properties: {
            quote: { $ref: '#/components/schemas/Quote' },
            calculation: { $ref: '#/components/schemas/QuoteResult' },
          },
        },
        QuoteDetailResponse: {
          type: 'object',
          properties: {
            quote: { $ref: '#/components/schemas/Quote' },
            families: { type: 'array', items: { $ref: '#/components/schemas/ProductFamily' } },
          },
        },
        ValidateConfigurationResponse: {
          type: 'object',
          properties: {
            valid: { type: 'boolean' },
            errors: { type: 'array', items: { type: 'string' } },
          },
        },
        UploadRequest: {
          type: 'object',
          required: ['filename', 'contentType', 'purpose'],
          properties: {
            filename: { type: 'string' },
            contentType: { type: 'string' },
            quoteReference: { type: 'string' },
            purpose: { type: 'string', enum: ['attachment', 'import', 'export'] },
          },
        },
        UploadResponse: {
          type: 'object',
          properties: {
            fileId: { type: 'string', format: 'uuid' },
            uploadUrl: { type: 'string', format: 'uri' },
            expiresAt: { type: 'string', format: 'date-time' },
          },
        },
        FileMetadata: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            filename: { type: 'string' },
            contentType: { type: 'string' },
            sizeBytes: { type: 'integer', minimum: 0 },
            quoteReference: { type: 'string', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
            downloadUrl: { type: 'string', format: 'uri' },
          },
        },
        RenderPdfRequest: {
          type: 'object',
          required: ['quoteReference'],
          properties: {
            quoteReference: { type: 'string' },
            locale: { type: 'string', enum: ['it', 'en', 'de'], default: 'it' },
            template: { type: 'string', enum: ['standard', 'branded'], default: 'standard' },
          },
        },
        RenderPdfResponse: {
          type: 'object',
          properties: {
            fileId: { type: 'string', format: 'uuid' },
            downloadUrl: { type: 'string', format: 'uri' },
            expiresAt: { type: 'string', format: 'date-time' },
          },
        },
        ImportExcelResponse: {
          type: 'object',
          properties: {
            importedRows: { type: 'integer', minimum: 0 },
            quoteReferences: { type: 'array', items: { type: 'string' } },
            warnings: { type: 'array', items: { type: 'string' } },
          },
        },
      },
    },
  }
}
