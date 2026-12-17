import { ChatKind } from '../types.js';

/** ZSESSIONTYPE: 0 = 1:1, 1 = group, anything else (2..5) = other. */
export const DIRECT_SESSION_TYPE = 0;
const GROUP_SESSION_TYPE = 1;

export const sessionTypeToKind = (sessionType: number | null): ChatKind =>
  sessionType === DIRECT_SESSION_TYPE
    ? ChatKind.Direct
    : sessionType === GROUP_SESSION_TYPE
      ? ChatKind.Group
      : ChatKind.Other;
