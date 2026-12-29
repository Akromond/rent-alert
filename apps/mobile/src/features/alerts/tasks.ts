import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { GEOFENCE_TASK, LOCATION_TASK, handleGeofence, handlePosition } from './engine';

/**
 * Background tasks must be defined when the JavaScript bundle loads, before any screen,
 * so the OS can run them while the app is closed. Imported from the app entry (index.ts).
 */
TaskManager.defineTask<{ eventType: Location.GeofencingEventType; region: Location.LocationRegion }>(
  GEOFENCE_TASK,
  async ({ data, error }) => {
    if (error || !data?.region?.identifier) return;
    await handleGeofence(data.region.identifier, data.eventType === Location.GeofencingEventType.Enter);
  },
);

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  const last = data.locations[data.locations.length - 1]!;
  await handlePosition({ latitude: last.coords.latitude, longitude: last.coords.longitude }, last.coords.speed ?? null);
});
