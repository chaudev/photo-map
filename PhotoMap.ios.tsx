// Bản đồ iOS: Apple Maps (MapKit) native qua react-native-maps. Miễn phí, không cần key.
// Mỗi ghim hiển thị luôn ảnh thu nhỏ (kèm số ảnh nếu có nhiều hơn 1).
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { fmt } from './format';
import type { Group,PhotoMapHandle, PhotoMapProps } from './mapTypes';

const VIETNAM = { latitude: 16, longitude: 106, latitudeDelta: 18, longitudeDelta: 18 };

function PhotoPin({ g, onPress }: { g: Group; onPress: () => void }) {
  // marker được chụp thành ảnh tĩnh; phải đợi ảnh tải xong rồi mới tắt theo dõi
  const [loaded, setLoaded] = useState(!g.cover);
  useEffect(() => {
    const t = setTimeout(() => setLoaded(true), 4000); // phòng khi onLoad không bắn
    return () => clearTimeout(t);
  }, []);

  return (
    <Marker
      coordinate={{ latitude: g.lat, longitude: g.lng }}
      tracksViewChanges={!loaded}
      anchor={{ x: 0.5, y: 0.5 }}
      onPress={(e) => { e.stopPropagation?.(); onPress(); }}
    >
      <View style={s.wrap}>
        <View style={s.frame}>
          {g.cover ? (
            <Image
              source={{ uri: g.cover }}
              style={s.img}
              resizeMode="cover"
              onLoadEnd={() => setLoaded(true)}
            />
          ) : null}
        </View>
        {g.count > 1 && (
          <View style={s.badge}><Text style={s.badgeTxt}>{fmt(g.count)}</Text></View>
        )}
      </View>
    </Marker>
  );
}

const PhotoMap = forwardRef<PhotoMapHandle, PhotoMapProps>(function PhotoMap(
  { groups, fitToken, onPin, onTap, mapType = 'standard' }, ref,
) {
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const lastFit = useRef<number | null>(null);

  useImperativeHandle(ref, () => ({
    flyTo: (lat, lng) =>
      map.current?.animateToRegion(
        { latitude: lat, longitude: lng, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 600,
      ),
  }));

  useEffect(() => {
    if (!ready || lastFit.current === fitToken || !groups.length) return;
    lastFit.current = fitToken;
    if (groups.length === 1) {
      map.current?.animateToRegion(
        { latitude: groups[0].lat, longitude: groups[0].lng, latitudeDelta: 0.05, longitudeDelta: 0.05 }, 600,
      );
    } else {
      map.current?.fitToCoordinates(
        groups.map((g) => ({ latitude: g.lat, longitude: g.lng })),
        { edgePadding: { top: 140, right: 60, bottom: 160, left: 60 }, animated: true },
      );
    }
  }, [fitToken, groups, ready]);

  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      mapType={mapType}
      initialRegion={VIETNAM}
      onMapReady={() => setReady(true)}
      onPress={(e) => onTap(e.nativeEvent.coordinate.latitude, e.nativeEvent.coordinate.longitude)}
      showsUserLocation
      showsCompass={false}
    >
      {groups.map((g) => (
        <PhotoPin
          key={`${g.ids[0]}-${g.count}-${g.cover}`}
          g={g}
          onPress={() => onPin(g.ids)}
        />
      ))}
    </MapView>
  );
});

const SIZE = 28;
const s = StyleSheet.create({
  // chừa lề cho huy hiệu số ảnh để không bị cắt khi marker được chụp thành ảnh
  wrap: { width: SIZE + 14, height: SIZE + 14, alignItems: 'center', justifyContent: 'center' },
  frame: {
    width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 1.5, borderColor: '#fff',
    backgroundColor: '#e11d48', overflow: 'hidden',
  },
  img: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute', top: 0, right: 0, minWidth: 20, height: 20, borderRadius: 10,
    paddingHorizontal: 5, backgroundColor: '#e11d48', borderWidth: 1.5, borderColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
  },
  badgeTxt: { color: '#fff', fontWeight: '800', fontSize: 11 },
});

export default PhotoMap;
