// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 The Codicil Authors
//
// Browser end-to-end tests against the production build, served on the
// origin the vault was compiled for (passkeys are bound to it).

import { defineConfig } from '@playwright/test';

// The vault accepts passkeys from any origin as long as `http://localhost:5173`
// (it checks the relying party, `localhost`, and the origin's length), so the
// suite can run on another four-digit port when 5173 is taken: E2E_PORT=5199.
const port = Number(process.env.E2E_PORT ?? 5173);

// E2E_BASE_URL runs the suite against an app that is already served, such as the hosted copy
// (deploy/README.md): no local server is started, and passkeys are made for that address.
const hosted = process.env.E2E_BASE_URL?.replace(/\/+$/, '');

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: hosted ?? `http://localhost:${port}`,
    // Chrome asks before a page on the internet may call this computer, which is where the proof
    // server is. A person answers Allow once; here it is granted.
    permissions: hosted ? ['local-network-access'] : undefined,
    // CI installs Playwright's Chromium; locally, PW_CHANNEL=chrome uses the installed Chrome.
    channel: process.env.PW_CHANNEL || undefined,
    trace: 'retain-on-failure',
  },
  webServer: hosted ? undefined : {
    command: `npx vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
