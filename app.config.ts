/**
 * Dynamic Expo config — selects the app variant at build time.
 *
 * Static configuration stays in app.json. APP_VARIANT (set per EAS build
 * profile in eas.json) selects the store identity:
 * - dev (default): com.tourrider.app.dev, "Tour Rider (Dev)", scheme tour-rider-app-dev
 * - test: com.tourrider.app.test, "Tour Rider (Test)", scheme tour-rider-app-test
 * - production: com.tourrider.app, "Tour Rider", scheme tour-rider-app
 *
 * See docs/design/app-variants-and-environments.md.
 */

import { ExpoConfig, ConfigContext } from 'expo/config';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';

type Variant = 'dev' | 'test' | 'production';

const VARIANTS: Record<Variant, { id: string; name: string; scheme: string; icon: string; adaptiveIcon: string }> = {
  dev: {
    id: 'com.tourrider.app.dev',
    name: 'Tour Rider (Dev)',
    scheme: 'tour-rider-app-dev',
    icon: './assets/icon-dev.png',
    adaptiveIcon: './assets/adaptive-icon-dev.png',
  },
  test: {
    id: 'com.tourrider.app.test',
    name: 'Tour Rider (Test)',
    scheme: 'tour-rider-app-test',
    icon: './assets/icon-test.png',
    adaptiveIcon: './assets/adaptive-icon-test.png',
  },
  production: {
    id: 'com.tourrider.app',
    name: 'Tour Rider',
    scheme: 'tour-rider-app',
    icon: './assets/icon.png',
    adaptiveIcon: './assets/adaptive-icon.png',
  },
};

// dev when unset or empty; Production must be asked for explicitly. Unknown values fail.
const raw = (process.env.APP_VARIANT ?? '').trim() || 'dev';
if (!Object.prototype.hasOwnProperty.call(VARIANTS, raw)) {
  throw new Error(`Unknown APP_VARIANT "${raw}"; expected dev, test or production`);
}
const VARIANT = raw as Variant;
const V = VARIANTS[VARIANT];

/** EAS file variables resolve to a path; a string variable holds the JSON itself, so write it to a file. */
function resolveGoogleServicesFile(): string | undefined {
  const value = process.env.GOOGLE_SERVICES_JSON?.trim();
  if (!value) return undefined;
  if (!value.startsWith('{')) {
    if (!existsSync(resolve(__dirname, value))) {
      throw new Error(
        `GOOGLE_SERVICES_JSON is "${value}", which does not exist. Recreate it as an EAS variable of type "file" (not "string") with the file contents.`,
      );
    }
    return value;
  }
  const dir = join(__dirname, '.eas-generated');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'google-services.json');
  writeFileSync(file, value);
  return file;
}

const GOOGLE_SERVICES_FILE = resolveGoogleServicesFile();

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: V.name,
  slug: config.slug ?? 'tour-rider-app',
  scheme: V.scheme,
  icon: V.icon,
  ios: { ...config.ios, bundleIdentifier: V.id },
  android: {
    ...config.android,
    package: V.id,
    adaptiveIcon: {
      ...config.android?.adaptiveIcon,
      foregroundImage: V.adaptiveIcon,
    },
    ...(GOOGLE_SERVICES_FILE ? { googleServicesFile: GOOGLE_SERVICES_FILE } : {}),
  },
  extra: { ...config.extra, appVariant: VARIANT },
});
