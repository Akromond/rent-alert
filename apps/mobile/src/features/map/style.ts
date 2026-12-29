import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { PROVIDER_GOOGLE, type MapStyleElement } from 'react-native-maps';

/** Google Maps everywhere, except Expo Go on iPhone, which only ships Apple Maps (handy for local testing). */
export const mapProvider =
  Platform.OS === 'ios' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient ? undefined : PROVIDER_GOOGLE;

/** Google Maps in muted earth tones: fewer shops and bus stops, roads in shea and gold. */
export const MAP_STYLE_LIGHT: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#EDE4D3' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#5B5248' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#F7F2EA' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: '#D6DEC5' }] },
  { featureType: 'poi.school', stylers: [{ visibility: 'simplified' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#FFFDF9' }] },
  { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#F6DDB0' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#F2C98A' }] },
  { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#BFD3D6' }] },
  { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#1C1915' }] },
];

export const MAP_STYLE_DARK: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#141A2B' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#9AA3BF' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#141A2B' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: '#1A2A2A' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2C3452' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3A4266' }] },
  { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0F1422' }] },
  { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#F4EEE4' }] },
];
