import { homedir } from 'node:os';
import { join } from 'node:path';

/** WhatsApp Desktop's shared container. Only ever touched with `/bin/cp -c`. */
export const WA_CONTAINER_DIR = join(
  homedir(),
  'Library',
  'Group Containers',
  'group.net.whatsapp.WhatsApp.shared',
);

export const STORE_FILES = [
  'ChatStorage.sqlite',
  'ChatStorage.sqlite-wal',
  'ChatStorage.sqlite-shm',
] as const;

export const MAIN_STORE_FILE = STORE_FILES[0];

export const SERVER_NAME = 'whatsapp';
export const SERVER_VERSION = '0.1.0';

export const ENVELOPE_TAG = 'untrusted_whatsapp_data';

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;
export const MAX_PAYLOAD_BYTES = 32_768;

/** Seconds between 1970-01-01 and 2001-01-01 (Core Data reference date). */
export const APPLE_EPOCH_OFFSET_S = 978_307_200;
/** IANA time zone for output times and date inputs: WHATSAPP_MCP_TZ, else the system's zone. */
export const TIMEZONE = process.env.WHATSAPP_MCP_TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;

export const SNAPSHOT_TTL_MS = 60_000;
export const QUICK_CHECK_RETRY_DELAY_MS = 2_000;
export const SNAPSHOT_DIR_PREFIX = 'wa-snap-';
/** A live snapshot is at most one TTL old; older `wa-snap-*` folders are crash leftovers. */
export const STALE_SNAPSHOT_MS = 2 * SNAPSHOT_TTL_MS;
