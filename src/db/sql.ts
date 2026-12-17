import { MEDIA_MESSAGE_TYPES } from './mediaKind.js';

/** Rows that are real text messages (get_status counts these): alias `m` is ZWAMESSAGE. */
export const TEXT_MESSAGE_FILTER = 'm.ZTEXT IS NOT NULL AND m.ZMESSAGEDATE > 0';

export const STATUS_SQL = `
SELECT (SELECT COUNT(*) FROM ZWACHATSESSION) AS chats,
       COUNT(*) AS textMessages,
       MAX(m.ZMESSAGEDATE) AS latest
FROM ZWAMESSAGE m
WHERE ${TEXT_MESSAGE_FILTER}`;

const CHAT_COLUMNS = `s.Z_PK AS id, COALESCE(s.ZPARTNERNAME, '') AS name,
       s.ZSESSIONTYPE AS sessionType, s.ZLASTMESSAGEDATE AS last`;

export const LIST_CHATS_SQL = `
SELECT ${CHAT_COLUMNS}
FROM ZWACHATSESSION s
WHERE @q IS NULL OR instr(wa_norm(s.ZPARTNERNAME), @q) > 0
ORDER BY s.ZLASTMESSAGEDATE DESC, s.Z_PK DESC
LIMIT @limit`;

export const CHAT_BY_ID_SQL = `SELECT ${CHAT_COLUMNS} FROM ZWACHATSESSION s WHERE s.Z_PK = @id`;

export const CHATS_BY_NAME_SQL = `
SELECT ${CHAT_COLUMNS}
FROM ZWACHATSESSION s
WHERE wa_norm(s.ZPARTNERNAME) = @q
ORDER BY s.ZLASTMESSAGEDATE DESC, s.Z_PK DESC`;

/**
 * Sender, first non-empty of: 'me'; the saved group-contact name; the 1:1
 * partner name; the push name of the member (or sender) JID; the member JID;
 * the sender JID.
 */
const SENDER = `CASE WHEN m.ZISFROMME = 1 THEN 'me' ELSE COALESCE(
    NULLIF(gm.ZCONTACTNAME, ''),
    CASE WHEN s.ZSESSIONTYPE = 0 THEN NULLIF(s.ZPARTNERNAME, '') END,
    (SELECT NULLIF(p.ZPUSHNAME, '') FROM ZWAPROFILEPUSHNAME p
      WHERE p.ZJID = COALESCE(gm.ZMEMBERJID, m.ZFROMJID) LIMIT 1),
    NULLIF(gm.ZMEMBERJID, ''),
    NULLIF(m.ZFROMJID, ''),
    '') END`;

/** Text, else the attachment caption (ZWAMEDIAITEM.ZTITLE); alias `mi` is ZWAMEDIAITEM. */
const SHOWN_TEXT = `COALESCE(m.ZTEXT, NULLIF(mi.ZTITLE, ''))`;

/** Text messages plus attachments of a known kind; system rows stay out. */
const MESSAGE_FILTER = `m.ZMESSAGEDATE > 0 AND (m.ZTEXT IS NOT NULL OR m.ZMESSAGETYPE IN (${MEDIA_MESSAGE_TYPES.join(', ')}))`;

/** Messages newest first; `where` are extra AND-ed conditions using named params. */
export const messagesSql = (where: string[]): string => `
SELECT m.Z_PK AS pk, m.ZMESSAGEDATE AS date, s.Z_PK AS chatId,
       COALESCE(s.ZPARTNERNAME, '') AS chatName, s.ZSESSIONTYPE AS sessionType,
       ${SENDER} AS sender, COALESCE(${SHOWN_TEXT}, '') AS text, m.ZMESSAGETYPE AS messageType
FROM ZWAMESSAGE m
JOIN ZWACHATSESSION s ON s.Z_PK = m.ZCHATSESSION
LEFT JOIN ZWAGROUPMEMBER gm ON gm.Z_PK = m.ZGROUPMEMBER
LEFT JOIN ZWAMEDIAITEM mi ON mi.ZMESSAGE = m.Z_PK
WHERE ${[MESSAGE_FILTER, ...where].join(' AND ')}
ORDER BY m.ZMESSAGEDATE DESC, m.Z_PK DESC
LIMIT @limit`;

export const FILTER = {
  chat: 'm.ZCHATSESSION = @chatId',
  directOnly: 's.ZSESSIONTYPE = 0',
  /** include_groups adds groups only, never "other" chats (status, broadcast lists). */
  directOrGroup: 's.ZSESSIONTYPE IN (0, 1)',
  since: 'm.ZMESSAGEDATE >= @since',
  until: 'm.ZMESSAGEDATE < @until',
  before: '(m.ZMESSAGEDATE < @beforeDate OR (m.ZMESSAGEDATE = @beforeDate AND m.Z_PK < @beforePk))',
  text: `instr(wa_norm(${SHOWN_TEXT}), @q) > 0`,
} as const;
