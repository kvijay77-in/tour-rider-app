/** Shared loading helpers for the rider's tours and the events of a tour. */

import { getEvents, getEventBootstrap } from '../../services/api/eventApi';
import { getProfileTourParticipations, getTours } from '../../services/api/tourApi';
import { sortEventToursActiveFirst } from '../../utils/eventPresentation';
import type { EventDefinition } from '../../types/event';
import type { Tour } from '../../types/tour';

export type RiderTour = { tour: Tour; riderId: string };

/** The tours endpoint may return an array, `{ items }` or `{ tours }`. */
function extractTours(payload: unknown): Tour[] {
  if (Array.isArray(payload)) return payload as Tour[];
  if (payload && typeof payload === 'object') {
    const { items, tours } = payload as { items?: unknown; tours?: unknown };
    if (Array.isArray(items)) return items as Tour[];
    if (Array.isArray(tours)) return tours as Tour[];
  }
  return [];
}

/** Tours the rider took part in, active tour first. Throws when the lists cannot be loaded. */
export async function loadRiderTours(
  profileId: string,
  activeTour: Tour | null | undefined,
  enrollment: { riderId: string } | null | undefined,
): Promise<RiderTour[]> {
  const [participationResponse, toursResponse] = await Promise.all([
    getProfileTourParticipations(profileId),
    getTours(),
  ]);
  if (!participationResponse.success || !toursResponse.success) {
    throw new Error(participationResponse.error?.message ?? toursResponse.error?.message ?? 'Tour list unavailable');
  }

  const tourById = new Map(extractTours(toursResponse.data).map((tour) => [tour.tourId, tour]));
  // The active tour is already known locally; never lose it to a catalog gap.
  if (activeTour && !tourById.has(activeTour.tourId)) tourById.set(activeTour.tourId, activeTour);

  const riderIdByTour = new Map<string, string>();
  // Applicants without a Rider ID yet are not tour riders.
  for (const p of participationResponse.data?.items ?? []) {
    if (p.riderId) riderIdByTour.set(p.tourId, p.riderId);
  }
  if (enrollment && activeTour && !riderIdByTour.has(activeTour.tourId)) {
    riderIdByTour.set(activeTour.tourId, enrollment.riderId);
  }

  const tours = [...riderIdByTour.keys()]
    .map((tourId) => tourById.get(tourId))
    .filter((tour): tour is Tour => tour !== undefined);
  return sortEventToursActiveFirst(tours, activeTour?.tourId)
    .map((tour) => ({ tour, riderId: riderIdByTour.get(tour.tourId) ?? '' }))
    .filter((item) => item.riderId !== '');
}

export type TourEvents = {
  /** Every event of the tour, except registration (APPLICANT) events. */
  all: EventDefinition[];
  /** Events with an ACTIVE occurrence. `null` when that could not be determined. */
  active: EventDefinition[] | null;
  /** Every other event of the tour (historical). Empty when `active` is `null`. */
  past: EventDefinition[];
};

/**
 * The registration (APPLICANT) events of a tour open for registration, from
 * the caller-aware bootstrap, which serves them to riders without a Rider ID.
 * Throws when they cannot be loaded.
 */
export async function loadRegistrationEvents(tourId: string): Promise<EventDefinition[]> {
  const response = await getEventBootstrap(tourId);
  if (!response.success) throw new Error(response.error?.message ?? 'Registration events unavailable');
  return (response.data?.events ?? []).filter((event) => event.participantScope === 'APPLICANT');
}

/** Splits a tour's events into active and historical ones. Throws when events cannot be loaded. */
export async function loadTourEvents(tourId: string): Promise<TourEvents> {
  const [eventsResponse, bootstrapResponse] = await Promise.all([
    getEvents(tourId),
    getEventBootstrap(tourId).catch(() => null),
  ]);
  if (!eventsResponse.success) throw new Error(eventsResponse.error?.message ?? 'Event data unavailable');
  // Registration events appear only in the Join a Tour journey.
  const events = (eventsResponse.data?.items ?? []).filter((event) => event.participantScope !== 'APPLICANT');

  if (!bootstrapResponse?.success) return { all: events, active: null, past: [] };
  const activeIds = new Set((bootstrapResponse.data?.activeOccurrences ?? []).map((o) => o.eventId));
  return {
    all: events,
    active: events.filter((event) => activeIds.has(event.eventId)),
    past: events.filter((event) => !activeIds.has(event.eventId)),
  };
}
