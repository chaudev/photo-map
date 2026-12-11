import Svg, { Circle, Line, Path, Polygon, Polyline } from 'react-native-svg';
import type { MapMode } from './mapTypes';

type P = { size?: number; color?: string };

const base = (size: number, color: string) => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
  stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
});

/** bản đồ thường */
export const MapIcon = ({ size = 22, color = '#1f2937' }: P) => (
  <Svg {...base(size, color)}>
    <Polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
    <Line x1="8" y1="2" x2="8" y2="18" />
    <Line x1="16" y1="6" x2="16" y2="22" />
  </Svg>
);

/** chế độ lai */
export const LayersIcon = ({ size = 22, color = '#1f2937' }: P) => (
  <Svg {...base(size, color)}>
    <Polygon points="12 2 2 7 12 12 22 7 12 2" />
    <Polyline points="2 17 12 22 22 17" />
    <Polyline points="2 12 12 17 22 12" />
  </Svg>
);

/** vệ tinh */
export const GlobeIcon = ({ size = 22, color = '#1f2937' }: P) => (
  <Svg {...base(size, color)}>
    <Circle cx="12" cy="12" r="10" />
    <Line x1="2" y1="12" x2="22" y2="12" />
    <Path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  </Svg>
);

/** vị trí của tôi: vòng ngắm + chấm tâm */
export const NavigationIcon = ({ size = 24, color = '#2563eb' }: P) => (
  <Svg {...base(size, color)} strokeWidth={1.8}>
    <Circle cx="12" cy="12" r="7" />
    <Circle cx="12" cy="12" r="3" fill={color} stroke="none" />
    <Line x1="12" y1="1.5" x2="12" y2="4.5" />
    <Line x1="12" y1="19.5" x2="12" y2="22.5" />
    <Line x1="1.5" y1="12" x2="4.5" y2="12" />
    <Line x1="19.5" y1="12" x2="22.5" y2="12" />
  </Svg>
);

/** toàn màn hình */
export const ExpandIcon = ({ size = 22, color = '#1f2937' }: P) => (
  <Svg {...base(size, color)}>
    <Path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
  </Svg>
);

export const ModeIcon = ({ mode, ...p }: P & { mode: MapMode }) =>
  mode === 'standard' ? <MapIcon {...p} /> : mode === 'hybrid' ? <LayersIcon {...p} /> : <GlobeIcon {...p} />;
