export type Group = { lat: number; lng: number; count: number; ids: string[]; cover?: string };

export type PhotoMapHandle = { flyTo: (lat: number, lng: number) => void };

export type MapMode = 'standard' | 'hybrid' | 'satellite';

export type PhotoMapProps = {
  /** chế độ xem (chỉ bản iOS hỗ trợ) */
  mapType?: MapMode;
  groups: Group[];
  /** tăng giá trị này để yêu cầu bản đồ zoom vừa khít mọi ghim */
  fitToken: number;
  onPin: (ids: string[]) => void;
  onTap: (lat: number, lng: number) => void;
  onError?: (message: string) => void;
};
