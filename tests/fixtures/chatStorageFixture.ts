import Database from 'better-sqlite3';
import { copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface FixtureChat {
  pk: number;
  name: string | null;
  /** 0 = 1:1, 1 = group, 2..5 = other. */
  sessionType: number;
  contactJid?: string | null;
  lastMessageDate?: number | null;
}

export interface FixtureMessage {
  pk: number;
  chat: number;
  /** Apple seconds. */
  date: number | null;
  text: string | null;
  fromMe?: boolean;
  groupMember?: number | null;
  fromJid?: string | null;
  messageType?: number;
  /** Adds a ZWAMEDIAITEM row for this message with this ZTITLE (the caption). */
  mediaTitle?: string | null;
}

export interface FixtureGroupMember {
  pk: number;
  contactName: string | null;
  memberJid: string | null;
}

export interface FixturePushName {
  jid: string;
  pushName: string;
}

export interface FixtureData {
  chats: FixtureChat[];
  messages?: FixtureMessage[];
  groupMembers?: FixtureGroupMember[];
  pushNames?: FixturePushName[];
  /** Written after the base rows and left only in the -wal file. */
  walOnly?: FixtureMessage[];
}

const SCHEMA = `
CREATE TABLE ZWACHATSESSION (Z_PK INTEGER PRIMARY KEY, ZPARTNERNAME VARCHAR, ZSESSIONTYPE INTEGER, ZCONTACTJID VARCHAR, ZLASTMESSAGEDATE TIMESTAMP);
CREATE TABLE ZWAMESSAGE (Z_PK INTEGER PRIMARY KEY, ZCHATSESSION INTEGER, ZGROUPMEMBER INTEGER, ZISFROMME INTEGER, ZMESSAGEDATE TIMESTAMP, ZTEXT VARCHAR, ZFROMJID VARCHAR, ZMESSAGETYPE INTEGER);
CREATE TABLE ZWAGROUPMEMBER (Z_PK INTEGER PRIMARY KEY, ZCONTACTNAME VARCHAR, ZMEMBERJID VARCHAR);
CREATE TABLE ZWAPROFILEPUSHNAME (Z_PK INTEGER PRIMARY KEY, ZJID VARCHAR, ZPUSHNAME VARCHAR);
CREATE TABLE ZWAMEDIAITEM (Z_PK INTEGER PRIMARY KEY, ZMESSAGE INTEGER, ZTITLE VARCHAR);
CREATE INDEX ZWAMEDIAITEM_ZMESSAGE_INDEX ON ZWAMEDIAITEM (ZMESSAGE);
`;

const STORE = 'ChatStorage.sqlite';

function insertMessages(db: Database.Database, rows: FixtureMessage[]): void {
  const stmt = db.prepare(
    'INSERT INTO ZWAMESSAGE (Z_PK, ZCHATSESSION, ZGROUPMEMBER, ZISFROMME, ZMESSAGEDATE, ZTEXT, ZFROMJID, ZMESSAGETYPE) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  );
  const media = db.prepare('INSERT INTO ZWAMEDIAITEM (ZMESSAGE, ZTITLE) VALUES (?, ?)');
  for (const m of rows) {
    stmt.run(m.pk, m.chat, m.groupMember ?? null, m.fromMe ? 1 : 0, m.date, m.text, m.fromJid ?? null, m.messageType ?? 0);
    if (m.mediaTitle !== undefined) media.run(m.pk, m.mediaTitle);
  }
}

/**
 * Builds a minimal ChatStorage-shaped store in `dir`. The database is built in
 * a scratch dir and its three files are copied while the writer is still open,
 * so `walOnly` rows stay in `-wal` (closing would checkpoint them away).
 */
export function createFixtureStore(dir: string, data: FixtureData): void {
  const scratch = mkdtempSync(join(tmpdir(), 'wa-fixture-build-'));
  const path = join(scratch, STORE);
  const db = new Database(path);
  try {
    db.pragma('journal_mode = WAL');
    db.pragma('wal_autocheckpoint = 0');
    db.exec(SCHEMA);
    const chat = db.prepare(
      'INSERT INTO ZWACHATSESSION (Z_PK, ZPARTNERNAME, ZSESSIONTYPE, ZCONTACTJID, ZLASTMESSAGEDATE) VALUES (?, ?, ?, ?, ?)',
    );
    for (const c of data.chats) chat.run(c.pk, c.name, c.sessionType, c.contactJid ?? null, c.lastMessageDate ?? null);
    const member = db.prepare('INSERT INTO ZWAGROUPMEMBER (Z_PK, ZCONTACTNAME, ZMEMBERJID) VALUES (?, ?, ?)');
    for (const g of data.groupMembers ?? []) member.run(g.pk, g.contactName, g.memberJid);
    const push = db.prepare('INSERT INTO ZWAPROFILEPUSHNAME (ZJID, ZPUSHNAME) VALUES (?, ?)');
    for (const p of data.pushNames ?? []) push.run(p.jid, p.pushName);
    insertMessages(db, data.messages ?? []);
    // Move the base rows into the main file, then leave walOnly rows in the WAL.
    db.pragma('wal_checkpoint(TRUNCATE)');
    insertMessages(db, data.walOnly ?? []);
    for (const suffix of ['', '-wal', '-shm']) {
      if (existsSync(path + suffix)) copyFileSync(path + suffix, join(dir, STORE + suffix));
    }
  } finally {
    db.close();
    rmSync(scratch, { recursive: true, force: true });
  }
}
