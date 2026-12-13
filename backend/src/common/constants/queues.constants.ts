export const QUEUES = {
  MAIL: 'mail',
  MAINTENANCE: 'maintenance',
} as const;

export const MAIL_JOBS = {
  SEND_EMAIL: 'send-email',
} as const;

export const MAINTENANCE_JOBS = {
  EXPIRE_STALE_ORDERS: 'expire-stale-orders',
  SEND_UPCOMING_REMINDERS: 'send-upcoming-reminders',
  CLEANUP_PAYMENT_RECORDS: 'cleanup-payment-records',
  CLEANUP_OLD_NOTIFICATIONS: 'cleanup-old-notifications',
} as const;

export const DOMAIN_EVENTS = {
  WAITLIST_PROMOTED: 'waitlist.promoted',
  ACTIVITY_UPDATED: 'activity.updated',
  ACTIVITY_CANCELLED: 'activity.cancelled',
  TICKET_CONFIRMED: 'ticket.confirmed',
  TICKET_REFUNDED: 'ticket.refunded',
  USER_FOLLOWED: 'user.followed',
  ROLES_UPDATED: 'user.roles.updated',
} as const;
