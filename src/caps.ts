export const MAX_ACTIVE_SESSIONS_PER_USER = 3;
export const MAX_STORAGE_BYTES_PER_USER = 64 * 1024 * 1024;
export const MAX_PHONE_NUMBERS_PER_USER = 5;

export type UserCaps = {
  activeSessions: number;
  maxActiveSessions: number;
  storageBytes: number;
  maxStorageBytes: number;
  phoneNumbers: number;
  maxPhoneNumbers: number;
};
