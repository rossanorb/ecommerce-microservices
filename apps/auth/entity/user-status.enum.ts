export enum UserStatus {
  PENDING_VERIFICATION = 'pending_verification',
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  DEACTIVATED = 'deactivated',
}

export const USER_STATUS_VALUES: readonly UserStatus[] =
  Object.values(UserStatus);

export const USER_STATUS_CHECK_SQL = `"status" IN (${USER_STATUS_VALUES.map(
  (status) => `'${status}'`,
).join(', ')})`;
