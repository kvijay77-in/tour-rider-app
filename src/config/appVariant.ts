/**
 * Build-time app variant (Dev / Test / Production).
 *
 * app.config.ts writes APP_VARIANT into `extra.appVariant`. A missing or
 * unknown value is treated as dev, so it is never mistaken for Production.
 *
 * See docs/design/app-variants-and-environments.md.
 */

import Constants from 'expo-constants';

export type AppVariant = 'dev' | 'test' | 'production';
export type EnvBannerLabel = 'DEV' | 'TEST';

export function getAppVariant(): AppVariant {
  const variant = Constants.expoConfig?.extra?.appVariant;
  return variant === 'test' || variant === 'production' ? variant : 'dev';
}

/**
 * Label of the environment strip, or null when no strip is shown: always in
 * Production, and in Dev/Test when EXPO_PUBLIC_ENV_BANNER is `off` (for clean
 * screenshots). Any other value keeps the strip on.
 */
export function getEnvBannerLabel(): EnvBannerLabel | null {
  const variant = getAppVariant();
  if (variant === 'production') return null;
  if (process.env.EXPO_PUBLIC_ENV_BANNER?.trim().toLowerCase() === 'off') return null;
  return variant === 'test' ? 'TEST' : 'DEV';
}
