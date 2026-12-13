export type Role = 'Admin' | 'Organizer' | 'Moderator' | 'User';

export interface AccountUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio?: string | null;
  imageUrl?: string | null;
  roles: Role[];
  emailVerified: boolean;
  isProtectedOwner?: boolean;
  createdAt?: string;
}

export interface ActivityAttendeeItem {
  userId: string;
  username: string;
  displayName: string;
  imageUrl?: string | null;
  bio?: string | null;
  isHost: boolean;
  joinedAt: string;
}

export interface ActivityItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  date: string;
  city: string;
  venue: string;
  latitude: number;
  longitude: number;
  maxCapacity: number;
  priceCents: number;
  currency: string;
  coverImageUrl?: string | null;
  isCancelled: boolean;
  version: number;
  hostId: string;
  hostUsername: string;
  hostDisplayName: string;
  hostImageUrl?: string | null;
  attendeeCount: number;
  waitlistCount: number;
  activePendingOrders: number;
  remainingSeats: number;
  isSoldOut: boolean;
  isGoing: boolean;
  isHost: boolean;
  isWaitlisted: boolean;
  waitlistPosition: number | null;
  attendees: ActivityAttendeeItem[];
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface HomePageData {
  stats: {
    totalEvents: number;
    totalMembers: number;
    totalTicketsSold: number;
    totalCities: number;
  };
  featuredActivities: ActivityItem[];
  categories: { name: string; count: number }[];
  cities: { name: string; count: number }[];
}

export interface TicketOrderItem {
  id: string;
  activityId: string;
  activitySlug: string;
  activityTitle: string;
  activityDate: string;
  activityCity: string;
  activityVenue: string;
  activityCategory: string;
  activityCoverImageUrl?: string | null;
  status: 'Pending' | 'Paid' | 'Failed' | 'Refunded' | 'Expired';
  amountCents: number;
  currency: string;
  isSandbox: boolean;
  checkInCode: string | null;
  checkedInAt: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface CommentItem {
  id: string;
  body: string;
  activityId: string;
  createdAt: string;
  authorId: string;
  username: string;
  displayName: string;
  imageUrl?: string | null;
  roles: Role[];
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface ProfileDetails {
  id: string;
  username: string;
  displayName: string;
  bio?: string | null;
  imageUrl?: string | null;
  roles: Role[];
  followersCount: number;
  followingCount: number;
  hostedCount: number;
  attendingCount: number;
  isFollowing: boolean;
  photos: { id: string; url: string; isMain: boolean }[];
}
