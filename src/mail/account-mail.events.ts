/**
 * Events the account mail service emits (with @nestjs/event-emitter). The notification module
 * reacts to them without the mail module knowing about it.
 */
export const AccountMailEvents = {
  FIRST_ACCESS_FAILED: 'account-mail.first-access-failed',
} as const;

/** The first-access link of a new user could not be sent: the admins must resend it. */
export interface FirstAccessMailFailedEvent {
  user: { id: string; name: string; email: string };
}
