// App entry: background tasks are registered before the router so the OS can run them
// while the app is closed (geofences on iOS, the location service on Android).
import './src/features/alerts/tasks';
import 'expo-router/entry';
