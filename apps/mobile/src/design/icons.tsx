import Svg, { Path } from 'react-native-svg';
import { Platform } from 'react-native';
import { useTheme } from './theme';

/**
 * Rent Alert icon set: 24-unit stroke icons drawn for this app, including local ones
 * (polytank, prepaid meter, borehole, walled compound). Shapes marked fill:true are solid.
 */
type Shape = string | { d: string; fill: true };

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const dot = (cx: number, cy: number, r = 1.1): Shape => ({ d: circle(cx, cy, r), fill: true });

const ICONS = {
  radar: [dot(12, 12, 2), 'M8 8a5.7 5.7 0 0 0 0 8', 'M16 8a5.7 5.7 0 0 1 0 8', 'M5.2 5.2a9.6 9.6 0 0 0 0 13.6', 'M18.8 5.2a9.6 9.6 0 0 1 0 13.6'],
  heart: ['M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z'],
  heartFilled: [{ d: 'M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z', fill: true }],
  bell: ['M6 16v-5a6 6 0 1 1 12 0v5l1.6 2H4.4z', 'M10 20.5a2 2 0 0 0 4 0'],
  chat: ['M4 5h16v11H9.5L4 20z'],
  user: [circle(12, 8.5, 3.5), 'M5 20a7 7 0 0 1 14 0'],
  house: ['M4 11l8-6.5 8 6.5', 'M6.5 9.5V20h11V9.5', 'M10 20v-5h4v5'],
  list: ['M9 6h11M9 12h11M9 18h11', dot(4.5, 6), dot(4.5, 12), dot(4.5, 18)],
  back: ['M15 5l-7 7 7 7'],
  forward: ['M9 5l7 7-7 7'],
  down: ['M6 9l6 6 6-6'],
  up: ['M6 15l6-6 6 6'],
  close: ['M6 6l12 12M18 6L6 18'],
  search: [circle(11, 11, 6.5), 'M16 16l4.5 4.5'],
  filter: ['M4 7h10M18 7h2M4 17h4M12 17h8', circle(16, 7, 2), circle(10, 17, 2)],
  share: ['M12 15V3', 'M7 8l5-5 5 5', 'M5 13v7h14v-7'],
  phone: ['M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z'],
  whatsapp: ['M4 20l1.3-4A8.5 8.5 0 1 1 8 18.7z', 'M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8c-1-.4-1.8-1.2-2.2-2.2l.8-1-1-2z'],
  navigate: [{ d: 'M12 2.5 20 21l-8-4-8 4z', fill: true }],
  speaker: ['M4 10v4h3l5 4V6L7 10z', 'M16 9a4 4 0 0 1 0 6', 'M18.5 6.5a7.5 7.5 0 0 1 0 11'],
  stop: [{ d: 'M7 7h10v10H7z', fill: true }],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  plus: ['M12 5v14M5 12h14'],
  minus: ['M5 12h14'],
  camera: ['M4 8h3l2-2.5h6L17 8h3v11H4z', circle(12, 13, 3.5)],
  image: ['M4 5h16v14H4z', 'M4 16l5-5 4 4 3-3 4 4', circle(15.5, 9, 1.5)],
  trash: ['M4 7h16', 'M9 7V4.5h6V7', 'M6.5 7l1 13h9l1-13'],
  pencil: ['M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5z', 'M13.5 7l3 3'],
  pin: ['M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z', circle(12, 10, 2.3)],
  locate: [circle(12, 12, 7), dot(12, 12, 2.4), 'M12 2v3M12 19v3M2 12h3M19 12h3'],
  car: ['M4 16.5V12l2.2-5.5h11.6L20 12v4.5', 'M4 12h16', 'M4 16.5h16', circle(7.5, 16.5, 1.8), circle(16.5, 16.5, 1.8)],
  walk: [circle(13, 4.5, 1.8), 'M10 21l2-6 3 3v3', 'M8.5 12l2.5-4.5 4 1.5 2 3', 'M12 15l-1-6'],
  clock: [circle(12, 12, 8.5), 'M12 7.5V12l3 2'],
  calendar: ['M4 6h16v14H4z', 'M4 10h16', 'M8 3.5v4M16 3.5v4'],
  shield: ['M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z', 'M12 8v5', 'M12 16h.01'],
  flag: ['M5 21V4', 'M5 4h12l-2 4 2 4H5'],
  star: ['M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.9z'],
  eye: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z', circle(12, 12, 3)],
  info: [circle(12, 12, 9), 'M12 11v5.5', 'M12 7.8h.01'],
  warning: ['M12 3.5l9.5 16.5h-19z', 'M12 10v4.5', 'M12 17.3h.01'],
  globe: [circle(12, 12, 9), 'M3 12h18', 'M12 3c2.6 2.5 3.8 5.5 3.8 9s-1.2 6.5-3.8 9c-2.6-2.5-3.8-5.5-3.8-9S9.4 5.5 12 3z'],
  textSize: ['M3 18l4.5-11L12 18', 'M4.6 14h5.8', 'M14 18l3-7.5 3 7.5', 'M15 15.5h4'],
  wave: ['M3 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0'],
  simple: ['M3 6h18v12H3z', 'M7.5 12h9'],
  copy: ['M8 8h11v12H8z', 'M5 16V4h11'],
  gear: [circle(12, 12, 3), 'M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1'],
  logout: ['M10 5H5v14h5', 'M14 8l4 4-4 4', 'M18 12H9'],
  lock: ['M6 11h12v9H6z', 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3'],
  idCard: ['M3 6h18v12H3z', circle(8.5, 11, 2), 'M5.5 15.5a3 3 0 0 1 6 0', 'M14 10h4M14 13.5h4'],
  document: ['M6 3h8l4 4v14H6z', 'M14 3v4h4', 'M9 12h6M9 16h6'],
  refresh: ['M20 11a8 8 0 1 0-2.3 5.7', 'M20 5v6h-6'],
  send: ['M4 12l16-8-6 16-2.5-6.5z', 'M11.5 13.5L20 4'],
  bolt: ['M13 3L5 13.5h6L10 21l8-10.5h-6z'],
  door: ['M6 21V4h12v17', 'M3.5 21h17', 'M14.5 12.5h.01'],
  // Amenities
  water_pipe: ['M3 8h8a4 4 0 0 1 4 4v1', 'M6 5h5M8.5 5v3', 'M15 16c0 1.4-1.2 2.4-1.2 3.4a1.2 1.2 0 0 0 2.4 0c0-1-1.2-2-1.2-3.4z'],
  water_polytank: ['M6.5 7c0-1.4 2.5-2.5 5.5-2.5s5.5 1.1 5.5 2.5v11c0 1.4-2.5 2.5-5.5 2.5s-5.5-1.1-5.5-2.5z', 'M6.5 11h11', 'M6.5 15h11'],
  water_borehole: ['M8 21V9h4v12', 'M6 21h12', 'M12 11h4l2-3', 'M10 9V6', 'M15.5 15c0 1-.8 1.7-.8 2.4a.8.8 0 0 0 1.6 0c0-.7-.8-1.4-.8-2.4z'],
  meter_prepaid_own: ['M5 3h14v18H5z', 'M8 6h8v4H8z', 'M8.5 14h1M11.5 14h1M14.5 14h1M8.5 17h1M11.5 17h1M14.5 17h1'],
  meter_shared: ['M5 3h14v18H5z', 'M8 6h8v4H8z', 'M9 14.5a3 3 0 0 1 6 0', circle(12, 17.5, 1.2)],
  backup_power: ['M13 3L5 13.5h6L10 21l8-10.5h-6z'],
  private_bath: ['M4 12h16v2a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z', 'M6 12V6a2 2 0 0 1 4 0', 'M7 19l-1 2M17 19l1 2'],
  private_toilet: ['M7 3h7v6H7z', 'M5 11h14a7 7 0 0 1-14 0z', 'M9 18l-1 3h8l-1-3'],
  private_kitchen: ['M5 10h14v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z', 'M3 10h18', 'M9.5 7c0-1.4 1-2 1-3.2M14 7c0-1.4 1-2 1-3.2'],
  porch: ['M4 10l8-6 8 6', 'M6 10v10h12V10', 'M9 20v-3h6v3'],
  parking: ['M5 3h14v18H5z', 'M10 17V7h3a3 3 0 0 1 0 6h-3'],
  walled_gated: ['M3 20V6M21 20V6M3 9h18M3 20h18M7.5 9v11M12 9v11M16.5 9v11'],
  security: ['M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z', 'M8.5 12l2.5 2.5 4.5-5'],
  tarred_road: ['M7 3L4 21', 'M17 3l3 18', 'M12 4v3M12 10.5v3M12 17v3'],
  tiled: ['M4 4h16v16H4z', 'M4 12h16M12 4v16'],
  pop_ceiling: ['M3 5h18', 'M5 5v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V5', 'M12 9v4', circle(12, 15.5, 2.5)],
  wardrobe: ['M5 3h14v18H5z', 'M12 3v18', 'M10 11v2M14 11v2'],
  ceiling_fan: ['M12 4v4', circle(12, 10, 2), 'M10 10.5L4 13', 'M14 10.5l6 2.5', 'M12 12v6'],
  air_conditioning: ['M12 3v18', 'M4.2 7.5l15.6 9', 'M4.2 16.5l15.6-9', 'M9.5 4.5L12 7l2.5-2.5', 'M9.5 19.5L12 17l2.5 2.5'],
  furnished: ['M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3', 'M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3z', 'M5 18v2M19 18v2'],
} satisfies Record<string, Shape[]>;

export type IconName = keyof typeof ICONS;

export function hasIcon(name: string): name is IconName {
  return name in ICONS;
}

export function Icon({
  name,
  size = 24,
  color,
  strokeWidth = 1.9,
}: {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  const { c } = useTheme();
  const ink = color ?? c.ink;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      // RN-only accessibility props; react-native-web would pass them to the DOM as unknown attributes.
      {...(Platform.OS === 'web' ? null : ({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const))}
    >
      {(ICONS[name] as Shape[]).map((shape, i) =>
        typeof shape === 'string' ? (
          <Path key={i} d={shape} stroke={ink} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <Path key={i} d={shape.d} fill={ink} />
        ),
      )}
    </Svg>
  );
}
