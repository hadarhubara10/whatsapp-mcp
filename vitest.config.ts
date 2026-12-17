import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Time tests assert Asia/Jerusalem midnights and DST days; pin the zone.
    env: { WHATSAPP_MCP_TZ: 'Asia/Jerusalem' },
  },
});
