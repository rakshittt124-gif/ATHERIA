export type Role = 'client' | 'therapist' | 'admin';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  wellnessGoal: string | null;
}

export interface Therapist {
  id: string;
  slug: string;
  displayName: string;
  title: string;
  bio: string;
  focusAreas: string[];
  languages: string[];
  approaches: string[];
  experienceYears: number;
  feePaise: number;
  sessionMinutes: number;
  licenseBody: string;
  licenseNumber: string;
  photoUrl: string | null;
  verified: boolean;
  rating: number | null;
  reviewCount: number;
  sessionsCompleted: number;
  nextAvailableAt: string | null;
  city: string | null;
  locality: string | null;
  pincode: string | null;
  sessionModes: SessionMode[];
  clinicAddress: string | null;
  distanceKm: number | null;
  coords: { lat: number; lng: number } | null;
}

export type SessionMode = 'online' | 'in_person';

export interface Origin {
  label: string;
  city: string;
  lat: number;
  lng: number;
  precision: 'locality' | 'city' | 'pin-area' | 'device';
}

export interface TherapistPrivate extends Therapist {
  userId: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  verificationNote: string | null;
  razorpayAccountId: string | null;
  hasCoordinates: boolean;
  email?: string;
}

export interface Slot {
  id: string;
  startsAt: string;
  endsAt: string;
  status: 'open' | 'held' | 'booked';
  booking?: { id: string; reference: string; clientName: string } | null;
}

export type BookingStatus = 'pending_payment' | 'confirmed' | 'completed' | 'cancelled' | 'expired';

export interface Booking {
  id: string;
  reference: string;
  status: BookingStatus;
  startsAt: string;
  endsAt: string;
  note: string | null;
  amountPaise: number;
  therapistPayoutPaise: number;
  platformFeePaise: number;
  commissionBps: number;
  sessionMode: SessionMode;
  clinicAddress: string | null;
  createdAt: string;
  cancelledAt: string | null;
  cancelReason: string | null;
  client: { id: string; fullName?: string };
  therapist: { id: string; displayName: string; slug: string; photoUrl: string | null; title: string };
  payment: { status: string; provider: string; paymentId: string | null } | null;
  reviewed: boolean;
  reviewRating: number | null;
}

export interface Checkout {
  provider: 'razorpay' | 'mock';
  orderId: string;
  keyId: string | null;
  amountPaise: number;
  currency: 'INR';
  holdExpiresAt: string;
  prefill: { name: string; email: string };
}

export interface Meta {
  focusAreas: string[];
  languages: string[];
  therapistCount: number;
  cities: { city: string; count: number }[];
  places: string[];
  commissionBps: number;
  paymentsMode: 'razorpay' | 'mock';
  cancellationWindowHours: number;
  slotHoldMinutes: number;
}
