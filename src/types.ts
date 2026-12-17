import type { SnapshotManager } from './snapshot/snapshotManager.js';

export interface ServerDeps {
  snapshots: SnapshotManager;
}

export enum ChatKind {
  Direct = 'direct',
  Group = 'group',
  Other = 'other',
}

/** Attachment kinds; the file itself is never read. */
export enum MediaKind {
  Image = 'image',
  Video = 'video',
  Audio = 'audio',
  Contact = 'contact',
  Location = 'location',
  Document = 'document',
  Gif = 'gif',
  Sticker = 'sticker',
}

export interface ChatRef {
  id: number;
  name: string;
  kind: ChatKind;
}

export interface MessageRow {
  pk: number;
  /** Apple seconds (since 2001-01-01 UTC). */
  date: number;
  chatId: number;
  chatName: string;
  chatKind: ChatKind;
  sender: string;
  /** ZTEXT, or the attachment's caption, or ''. */
  text: string;
  media: MediaKind | null;
}

export interface Cursor {
  date: number;
  pk: number;
}

export interface OutMessage {
  id: number;
  time: string;
  chatId: number;
  chat: string;
  chatKind: ChatKind;
  sender: string;
  text: string;
  media?: MediaKind;
  textTruncated?: true;
}

export interface Page {
  messages: OutMessage[];
  nextCursor: string | null;
}

export interface StatusReport {
  snapshotTakenAt: string;
  latestMessageAt: string | null;
  whatsappRunning: boolean;
  chats: number;
  textMessages: number;
}
