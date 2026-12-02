import React from 'react';
import ComponentCreator from '@docusaurus/ComponentCreator';

export default [
  {
    path: '/de/search',
    component: ComponentCreator('/de/search', '7a5'),
    exact: true
  },
  {
    path: '/de/',
    component: ComponentCreator('/de/', 'a72'),
    routes: [
      {
        path: '/de/',
        component: ComponentCreator('/de/', '564'),
        routes: [
          {
            path: '/de/',
            component: ComponentCreator('/de/', 'e92'),
            routes: [
              {
                path: '/de/api',
                component: ComponentCreator('/de/api', '5c0'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/demo-data',
                component: ComponentCreator('/de/demo-data', '55c'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/demo-logins',
                component: ComponentCreator('/de/demo-logins', '71c'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/email-mailpit',
                component: ComponentCreator('/de/email-mailpit', '64a'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/excel-format',
                component: ComponentCreator('/de/excel-format', 'e18'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/features/admin-panel',
                component: ComponentCreator('/de/features/admin-panel', 'fdb'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/features/partners',
                component: ComponentCreator('/de/features/partners', '193'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/features/product-families',
                component: ComponentCreator('/de/features/product-families', '945'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/features/quotes',
                component: ComponentCreator('/de/features/quotes', 'fdc'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/features/roles-and-permissions',
                component: ComponentCreator('/de/features/roles-and-permissions', '609'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/features/sharing',
                component: ComponentCreator('/de/features/sharing', '3f8'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/features/users-and-onboarding',
                component: ComponentCreator('/de/features/users-and-onboarding', '5af'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/known-gaps',
                component: ComponentCreator('/de/known-gaps', 'e30'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/pricing',
                component: ComponentCreator('/de/pricing', 'dad'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/release-notes',
                component: ComponentCreator('/de/release-notes', 'f83'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/reporting-bugs',
                component: ComponentCreator('/de/reporting-bugs', '86a'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/testing-checklist',
                component: ComponentCreator('/de/testing-checklist', '801'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/urls',
                component: ComponentCreator('/de/urls', '1ed'),
                exact: true,
                sidebar: "docs"
              },
              {
                path: '/de/',
                component: ComponentCreator('/de/', '34b'),
                exact: true,
                sidebar: "docs"
              }
            ]
          }
        ]
      }
    ]
  },
  {
    path: '*',
    component: ComponentCreator('*'),
  },
];
