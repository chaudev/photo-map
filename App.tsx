import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Animated, Easing, FlatList, Image, Modal, Pressable,
  SafeAreaView, StyleSheet, Text, View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as MediaLibrary from 'expo-media-library/legacy';
import { Directory, File, Paths } from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';
import PhotoMap from './PhotoMap';
import { ExpandIcon, ModeIcon, NavigationIcon } from './icons';
import type { MapMode, PhotoMapHandle } from './mapTypes';
import { fmt } from './format';

const noopTap = () => {};

const MODES: { key: MapMode }[] = [{ key: 'standard' }, { key: 'hybrid' }, { key: 'satellite' }];

type Photo = { id: string; assetId?: string; uri: string; lat: number; lng: number; takenAt?: string };
type Pending = { uri: string; takenAt?: string };

const STORE_KEY ='photomap.photos.v1';

// ---- EXIF GPS -> độ thập phân ----
function toDecimal(v: any, ref?: string): number | undefined {
  if (v == null) return undefined;
  let n: number;
  if (typeof v === 'number') n = v;
  else if (Array.isArray(v)) n = Number(v[0]) + Number(v[1] || 0) / 60 + Number(v[2] || 0) / 3600;
  else n = parseFloat(String(v));
  if (!isFinite(n)) return undefined;
  if (ref === 'S' || ref === 'W') n = -Math.abs(n);
  return n;
}
function gpsFromExif(exif?: Record<string, any> | null): { lat: number; lng: number } | undefined {
  if (!exif) return undefined;
  const lat = toDecimal(exif.GPSLatitude, exif.GPSLatitudeRef);
  const lng = toDecimal(exif.GPSLongitude, exif.GPSLongitudeRef);
  if (lat == null || lng == null || (lat === 0 && lng === 0)) return undefined;
  return { lat, lng };
}

// Gom các ảnh gần nhau (~100m) thành một ghim
function groupPhotos(photos: Photo[]) {
  const map = new Map<string, { lat: number; lng: number; ids: string[]; cover: string }>();
  for (const p of photos) {
    const key = `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`;
    const g = map.get(key);
    if (g) g.ids.push(p.id);
    else map.set(key, { lat: p.lat, lng: p.lng, ids: [p.id], cover: p.uri });
  }
  return [...map.values()].map((g) => ({ ...g, count: g.ids.length }));
}

function persistPhoto(srcUri: string): string {
  try {
    const dir = new Directory(Paths.document, 'photos');
    if (!dir.exists) dir.create();
    const dest = new File(dir, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`);
    new File(srcUri).copy(dest);
    return dest.uri;
  } catch {
    return srcUri; // không copy được thì dùng đường dẫn gốc
  }
}

export default function App() {
  const mapRef = useRef<PhotoMapHandle>(null);
  const [fitToken, setFitToken] = useState(0);
  const [modeIdx, setModeIdx] = useState(0);
  const requestFit = useCallback(() => setFitToken((t) => t + 1), []);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [queue, setQueue] = useState<Pending[]>([]); // ảnh chưa có GPS, chờ chạm bản đồ
  const [viewIds, setViewIds] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [scan, setScan] = useState<{ done: number; total: number; found: number } | null>(null);

  // tải dữ liệu đã lưu
  useEffect(() => {
    AsyncStorage.getItem(STORE_KEY)
      .then((s) => s && setPhotos(JSON.parse(s)))
      .finally(() => { setLoaded(true); setFitToken((t) => t + 1); });
  }, []);
  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORE_KEY, JSON.stringify(photos));
  }, [photos, loaded]);

  const groups = useMemo(() => groupPhotos(photos), [photos]);

  const pickPhotos = useCallback(async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Cần quyền truy cập ảnh', 'Hãy cấp quyền thư viện ảnh trong Cài đặt.');
      return;
    }
    setBusy(true);
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        exif: true,
        quality: 0.8,
      });
      if (res.canceled) return;
      const withGps: Photo[] = [];
      const without: Pending[] = [];
      for (const a of res.assets) {
        const gps = gpsFromExif(a.exif as any);
        const takenAt = (a.exif as any)?.DateTimeOriginal as string | undefined;
        if (gps) {
          withGps.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            uri: persistPhoto(a.uri), ...gps, takenAt,
          });
        } else {
          without.push({ uri: a.uri, takenAt });
        }
      }
      if (withGps.length) {
        requestFit();
        setPhotos((p) => [...p, ...withGps]);
      }
      if (without.length) setQueue((q) => [...q, ...without]);
      if (without.length && !withGps.length) {
        Alert.alert('Ảnh không có vị trí', 'Chạm lên bản đồ để chọn nơi chụp cho từng ảnh.');
      }
    } finally {
      setBusy(false);
    }
  }, []);

  // Quét toàn bộ thư viện ảnh, chỉ lấy ảnh có GPS
  const scanAbort = useRef(false);
  const photosRef = useRef<Photo[]>([]);
  photosRef.current = photos;

  const scanLibrary = useCallback(async () => {
    const perm = await MediaLibrary.requestPermissionsAsync(false, ['photo']);
    if (!perm.granted) {
      Alert.alert('Cần quyền truy cập ảnh', 'Hãy cấp quyền thư viện ảnh trong Cài đặt.');
      return;
    }
    scanAbort.current = false;
    setScan({ done: 0, total: 0, found: 0 });
    const known = new Set(photosRef.current.map((p) => p.assetId).filter(Boolean));
    let after: string | undefined;
    let done = 0;
    let found = 0;
    let total = 0;
    try {
      for (;;) {
        const page = await MediaLibrary.getAssetsAsync({
          first: 100, after, mediaType: 'photo', sortBy: [[MediaLibrary.SortBy.creationTime, false]],
        });
        total = page.totalCount;
        const batch: Photo[] = [];
        const todo = page.assets.filter((a) => !known.has(a.id));
        // song song 8 ảnh một lúc
        for (let i = 0; i < todo.length; i += 8) {
          if (scanAbort.current) break;
          const infos = await Promise.all(
            todo.slice(i, i + 8).map((a) => MediaLibrary.getAssetInfoAsync(a).catch(() => null)),
          );
          for (const info of infos) {
            if (!info) continue;
            const loc = info.location;
            if (loc && (loc.latitude !== 0 || loc.longitude !== 0)) {
              batch.push({
                id: `a-${info.id}`, assetId: info.id, uri: info.localUri ?? info.uri,
                lat: loc.latitude, lng: loc.longitude,
                takenAt: info.creationTime ? new Date(info.creationTime).toLocaleString('vi-VN') : undefined,
              });
            }
          }
        }
        done += page.assets.length;
        found += batch.length;
        if (batch.length) {
          if (photosRef.current.length === 0) requestFit();
          setPhotos((p) => [...p, ...batch]);
        }
        setScan({ done, total, found });
        if (scanAbort.current || !page.hasNextPage) break;
        after = page.endCursor;
      }
    } finally {
      setScan(null);
      Alert.alert(
        scanAbort.current ? 'Đã dừng' : 'Quét xong',
        `Thêm ${fmt(found)} ảnh có vị trí (đã xét ${fmt(done)}/${fmt(total)} ảnh).`,
      );
    }
  }, []);

  const onPlus = useCallback(() => {
    Alert.alert('Thêm ảnh', undefined, [
      { text: 'Chọn từng ảnh…', onPress: pickPhotos },
      { text: 'Quét toàn bộ thư viện', onPress: scanLibrary },
      { text: 'Huỷ', style: 'cancel' },
    ]);
  }, [pickPhotos, scanLibrary]);

  const queueRef = useRef<Pending[]>([]);
  queueRef.current = queue;

  // chạm bản đồ: đặt vị trí cho ảnh đầu hàng đợi (ảnh không có GPS)
  const onMapTap = useCallback((lat: number, lng: number) => {
    const [first, ...rest] = queueRef.current;
    if (!first) return;
    queueRef.current = rest;
    setQueue(rest);
    setPhotos((p) => [
      ...p,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        uri: persistPhoto(first.uri), lat, lng, takenAt: first.takenAt,
      },
    ]);
  }, []);

  const onMapError = useCallback((msg: string) => Alert.alert('Lỗi bản đồ', msg), []);

  const goMyLocation = useCallback(async () => {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return;
    const pos = await Location.getCurrentPositionAsync({});
    mapRef.current?.flyTo(pos.coords.latitude, pos.coords.longitude);
  }, []);

  const viewPhotos = useMemo(
    () => (viewIds ? photos.filter((p) => viewIds.includes(p.id)) : []),
    [viewIds, photos],
  );

  const deletePhoto = (id: string) => {
    Alert.alert('Xoá ảnh này khỏi bản đồ?', undefined, [
      { text: 'Huỷ', style: 'cancel' },
      {
        text: 'Xoá', style: 'destructive',
        onPress: () => {
          setPhotos((p) => p.filter((x) => x.id !== id));
          setViewIds((ids) => {
            const next = (ids ?? []).filter((x) => x !== id);
            return next.length ? next : null;
          });
        },
      },
    ]);
  };

  // ---- toàn màn hình: ẩn hết nút, chạm 3 lần liên tiếp để mở lại ----
  const [fullscreen, setFullscreen] = useState(false);
  const [fsHint, setFsHint] = useState(false);
  const holdAnim = useRef(new Animated.Value(0)).current;

  const enterFullscreen = useCallback(() => {
    holdAnim.setValue(0);
    setFullscreen(true);
    setFsHint(true);
    setTimeout(() => setFsHint(false), 3500);
  }, [holdAnim]);

  // vùng thoát: góc dưới bên phải (chỗ các nút cũ), nhấn giữ ~1 giây
  const HOLD_MS = 1000;
  const startHold = useCallback(() => {
    holdAnim.setValue(0);
    Animated.timing(holdAnim, { toValue: 1, duration: HOLD_MS, easing: Easing.linear, useNativeDriver: true }).start();
  }, [holdAnim]);
  const endHold = useCallback(() => {
    holdAnim.stopAnimation();
    holdAnim.setValue(0);
  }, [holdAnim]);

  return (
    <View style={s.root}>
      <StatusBar style="dark" hidden={fullscreen} />
      <PhotoMap
        ref={mapRef}
        groups={groups}
        fitToken={fitToken}
        mapType={MODES[modeIdx].key}
        onPin={setViewIds}
        onTap={fullscreen ? noopTap : onMapTap}
        onError={onMapError}
      />

      {fullscreen && fsHint && (
        <View style={s.fsHint} pointerEvents="none">
          <Text style={s.fsHintTxt}>Nhấn giữ góc dưới bên phải khoảng 1 giây để hiện lại nút</Text>
        </View>
      )}

      {fullscreen && (
        <Pressable
          style={s.exitZone}
          delayLongPress={HOLD_MS}
          onPressIn={startHold}
          onPressOut={endHold}
          onLongPress={() => { endHold(); setFullscreen(false); }}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              s.exitRing,
              {
                opacity: holdAnim.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 0.35, 0.9] }),
                transform: [{ scale: holdAnim.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
              },
            ]}
          />
        </Pressable>
      )}

      {!fullscreen && (
      <SafeAreaView pointerEvents="box-none" style={s.overlay}>
        <View style={s.topBar} pointerEvents="none">
          <Text style={s.title}>Photo Map</Text>
          <Text style={s.sub}>{fmt(photos.length)} ảnh · {fmt(groups.length)} địa điểm</Text>
        </View>

        {scan && (
          <View style={s.banner}>
            <ActivityIndicator />
            <View style={{ flex: 1 }}>
              <Text style={s.bannerText}>
                Đang quét {fmt(scan.done)}/{fmt(scan.total)} ảnh · tìm thấy {fmt(scan.found)} ảnh có vị trí
              </Text>
            </View>
            <Pressable onPress={() => { scanAbort.current = true; }}>
              <Text style={s.skip}>Dừng</Text>
            </Pressable>
          </View>
        )}

        {queue.length > 0 && (
          <View style={s.banner}>
            <Image source={{ uri: queue[0].uri }} style={s.bannerImg} />
            <View style={{ flex: 1 }}>
              <Text style={s.bannerText}>Chạm lên bản đồ để đặt vị trí cho ảnh này ({fmt(queue.length)} ảnh còn lại)</Text>
            </View>
            <Pressable onPress={() => setQueue((q) => q.slice(1))}>
              <Text style={s.skip}>Bỏ qua</Text>
            </Pressable>
          </View>
        )}

        <View style={s.fabCol} pointerEvents="box-none">
          <Pressable style={({ pressed }) => [s.locBtn, pressed && s.pressed]} onPress={enterFullscreen}>
            <ExpandIcon />
          </Pressable>
          <Pressable
            style={({ pressed }) => [s.mode, pressed && s.pressed]}
            onPress={() => setModeIdx((i) => (i + 1) % MODES.length)}
          >
            <ModeIcon mode={MODES[modeIdx].key} />
          </Pressable>
          <Pressable style={({ pressed }) => [s.locBtn, pressed && s.pressed]} onPress={goMyLocation}>
            <NavigationIcon />
          </Pressable>
          <Pressable style={s.fab} onPress={onPlus} disabled={busy || !!scan}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.fabTxt}>＋</Text>}
          </Pressable>
        </View>
      </SafeAreaView>
      )}

      <Modal visible={!!viewIds} animationType="slide" onRequestClose={() => setViewIds(null)}>
        <SafeAreaView style={s.modal}>
          <View style={s.modalHead}>
            <Text style={s.modalTitle}>{fmt(viewPhotos.length)} ảnh tại đây</Text>
            <Pressable onPress={() => setViewIds(null)}><Text style={s.close}>Đóng</Text></Pressable>
          </View>
          <FlatList
            data={viewPhotos}
            keyExtractor={(p) => p.id}
            contentContainerStyle={{ padding: 12, gap: 12 }}
            renderItem={({ item }) => (
              <Pressable onLongPress={() => deletePhoto(item.id)}>
                <Image source={{ uri: item.uri }} style={s.photo} resizeMode="cover" />
                <Text style={s.caption}>
                  {item.takenAt ? item.takenAt.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$3/$2/$1') + ' · ' : ''}
                  {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                </Text>
              </Pressable>
            )}
            ListFooterComponent={<Text style={s.hint}>Nhấn giữ một ảnh để xoá</Text>}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#e8eef2' },
  map: { flex: 1 },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  topBar: {
    position: 'absolute', left: 16, bottom: 32, backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8,
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  title: { fontSize: 18, fontWeight: '800', color: '#111' },
  sub: { fontSize: 12, color: '#555', marginTop: 2 },
  banner: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 12, marginTop: 12, padding: 10,
    backgroundColor: '#fff', borderRadius: 14, elevation: 6,
  },
  bannerImg: { width: 48, height: 48, borderRadius: 8 },
  bannerText: { fontSize: 13, color: '#111' },
  skip: { color: '#e11d48', fontWeight: '700', padding: 6 },
  fabCol: { position: 'absolute', right: 16, bottom: 32, alignItems: 'center', gap: 12 },
  fab: {
    width: 60, height: 60, borderRadius: 30, backgroundColor: '#e11d48',
    alignItems: 'center', justifyContent: 'center', elevation: 6,
  },
  fabSmall: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#334155' },
  mode: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  locBtn: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  exitZone: {
    position: 'absolute', right: 0, bottom: 0, width: 130, height: 130,
    alignItems: 'center', justifyContent: 'center',
  },
  exitRing: {
    width: 84, height: 84, borderRadius: 42, backgroundColor: 'rgba(225,29,72,0.55)',
    borderWidth: 3, borderColor: '#fff',
  },
  fsHint: {
    position: 'absolute', top: 60, alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10,
  },
  fsHintTxt: { color: '#fff', fontSize: 13, fontWeight: '600' },
  pressed: { opacity: 0.7, transform: [{ scale: 0.96 }] },
  fabTxt: { color: '#fff', fontSize: 26, lineHeight: 30 },
  modal: { flex: 1, backgroundColor: '#fafafa' },
  modalHead: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#ccc',
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  close: { color: '#e11d48', fontSize: 16, fontWeight: '700' },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 12, backgroundColor: '#ddd' },
  caption: { marginTop: 4, color: '#555', fontSize: 12 },
  hint: { textAlign: 'center', color: '#999', marginTop: 8, fontSize: 12 },
});
