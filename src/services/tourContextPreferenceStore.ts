/**
 * Device-local tour context preferences (SecureStore).
 *
 * - Default tour: chosen by the rider in the tour picker, kept per rider
 *   profile on this device and never sent to the backend. Survives sign-out.
 * - Session tour: the tour picked for the current sign-in session, so an app
 *   restart keeps it. Cleared on every sign-in and sign-out.
 *
 * See docs/design/architecture.md § Tour context.
 */

import * as SecureStore from 'expo-secure-store';

import { DEFAULT_TOUR_CONTEXT_KEY, SESSION_TOUR_CONTEXT_KEY } from '../constants/storageKeys';
import { logger } from '../utils/logger';

const TAG = 'TourContextPreferenceStore';

type DefaultTourMap = Record<string, string>;

interface SessionTourChoice {
  profileId: string;
  tourId: string;
}

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await SecureStore.getItemAsync(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch (error) {
    logger.warn(TAG, `Failed to read ${key}`);
    logger.debug(TAG, `Read failure for ${key}`, error);
    return null;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await SecureStore.setItemAsync(key, JSON.stringify(value));
  } catch (error) {
    logger.warn(TAG, `Failed to write ${key}`);
    logger.debug(TAG, `Write failure for ${key}`, error);
  }
}

async function deleteKey(key: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch (error) {
    logger.warn(TAG, `Failed to clear ${key}`);
    logger.debug(TAG, `Clear failure for ${key}`, error);
  }
}

async function readDefaults(): Promise<DefaultTourMap> {
  const map = await readJson<DefaultTourMap>(DEFAULT_TOUR_CONTEXT_KEY);
  return map && typeof map === 'object' && !Array.isArray(map) ? map : {};
}

/** The rider's default tour on this device, or null. */
export async function getDefaultTourId(profileId: string): Promise<string | null> {
  const defaults = await readDefaults();
  const tourId = defaults[profileId];
  return typeof tourId === 'string' && tourId ? tourId : null;
}

export async function setDefaultTourId(profileId: string, tourId: string): Promise<void> {
  const defaults = await readDefaults();
  defaults[profileId] = tourId;
  await writeJson(DEFAULT_TOUR_CONTEXT_KEY, defaults);
}

export async function clearDefaultTourId(profileId: string): Promise<void> {
  const defaults = await readDefaults();
  if (!(profileId in defaults)) {
    return;
  }

  delete defaults[profileId];
  if (Object.keys(defaults).length === 0) {
    await deleteKey(DEFAULT_TOUR_CONTEXT_KEY);
    return;
  }
  await writeJson(DEFAULT_TOUR_CONTEXT_KEY, defaults);
}

/** The tour picked in this sign-in session for the given rider, or null. */
export async function getSessionTourId(profileId: string): Promise<string | null> {
  const choice = await readJson<SessionTourChoice>(SESSION_TOUR_CONTEXT_KEY);
  if (!choice || choice.profileId !== profileId || typeof choice.tourId !== 'string') {
    return null;
  }
  return choice.tourId || null;
}

export async function setSessionTourId(profileId: string, tourId: string): Promise<void> {
  await writeJson(SESSION_TOUR_CONTEXT_KEY, { profileId, tourId } satisfies SessionTourChoice);
}

/** Forget the session's tour choice. Call on every sign-in and sign-out. Never throws. */
export async function clearSessionTourId(): Promise<void> {
  await deleteKey(SESSION_TOUR_CONTEXT_KEY);
}
