// Bản đồ cho Android / web: WebView (Google Maps nếu có key, ngược lại OpenStreetMap)
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { buildMapHtml } from './mapHtml';
import { GOOGLE_MAPS_API_KEY } from './config';
import type { PhotoMapHandle, PhotoMapProps } from './mapTypes';

// WebView typings chưa khớp React 19 types -> ép kiểu cho gọn
const WebViewAny = WebView as unknown as React.ComponentType<any>;
const MAP_HTML = buildMapHtml(GOOGLE_MAPS_API_KEY);

const PhotoMap = forwardRef<PhotoMapHandle, PhotoMapProps>(function PhotoMap(
  { groups, fitToken, onPin, onTap, onError }, ref,
) {
  const web = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const fitRef = useRef(fitToken);
  const lastFit = useRef<number | null>(null);

  useImperativeHandle(ref, () => ({
    flyTo: (lat, lng) => web.current?.injectJavaScript(`flyTo(${lat}, ${lng}, 15); true;`),
  }));

  useEffect(() => {
    if (!ready) return;
    const fit = lastFit.current !== fitToken;
    lastFit.current = fitToken;
    web.current?.injectJavaScript(`setMarkers(${JSON.stringify(groups)}, ${fit}); true;`);
  }, [groups, fitToken, ready]);

  const onMessage = useCallback((e: WebViewMessageEvent) => {
    const m = JSON.parse(e.nativeEvent.data);
    if (m.type === 'ready') setReady(true);
    else if (m.type === 'pin') onPin(m.ids);
    else if (m.type === 'tap') onTap(m.lat, m.lng);
    else if (m.type === 'error') onError?.(m.message);
  }, [onPin, onTap, onError]);

  return (
    <WebViewAny
      ref={web}
      style={{ flex: 1 }}
      originWhitelist={['*']}
      source={{ html: MAP_HTML, baseUrl: 'https://localhost' }}
      onMessage={onMessage}
      javaScriptEnabled
    />
  );
});

export default PhotoMap;
