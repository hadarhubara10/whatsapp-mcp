import { MediaKind } from '../types.js';

/**
 * ZMESSAGETYPE → attachment kind. 1/2/3/8/11/15 verified on the user's store
 * by file extension (2026-12-17); 4 (contact) and 5 (location) by row shape.
 */
const MEDIA_BY_TYPE = new Map<number, MediaKind>([
  [1, MediaKind.Image],
  [2, MediaKind.Video],
  [3, MediaKind.Audio],
  [4, MediaKind.Contact],
  [5, MediaKind.Location],
  [8, MediaKind.Document],
  [11, MediaKind.Gif],
  [15, MediaKind.Sticker],
]);

export const MEDIA_MESSAGE_TYPES: readonly number[] = [...MEDIA_BY_TYPE.keys()];

export const mediaKindOf = (messageType: number | null): MediaKind | null =>
  messageType === null ? null : (MEDIA_BY_TYPE.get(messageType) ?? null);
