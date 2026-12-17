export enum ToolName {
  ListChats = 'list_chats',
  GetHistory = 'get_history',
  SearchMessages = 'search_messages',
  GetStatus = 'get_status',
}

export const TOOL_DESCRIPTIONS: Record<ToolName, string> = {
  [ToolName.ListChats]:
    'Find chats (1:1 and groups) by name. Returns id, name, kind (direct/group/other) and lastMessageAt, newest first. limit default 20, max 100. Use the id or exact name as `chat` in other tools.',
  [ToolName.GetHistory]:
    "Messages of one chat and/or a date range, newest first. Requires chat or since. Without chat, only 1:1 chats unless include_groups is true. limit default 20, max 100; payload max 32 KB. Fields: id, time (local), chatId, chat, chatKind, sender ('me' = the user), text, media (image/video/audio/document/…; text is its caption); textTruncated marks a cut text. nextCursor continues the same query. For a word or name, use search_messages.",
  [ToolName.SearchMessages]:
    'Find messages containing a text, newest first. Hebrew-safe: ignores niqqud and direction marks and matches inside words. Optional chat, since, until. Without chat, only 1:1 chats unless include_groups is true. limit default 20, max 100; payload max 32 KB. Same fields as get_history. Prefer this over get_history when you know a word or name.',
  [ToolName.GetStatus]:
    'Freshness check: newest message time, snapshot time, whether WhatsApp is running, chat and text-message counts. Call it first when recency matters.',
};
