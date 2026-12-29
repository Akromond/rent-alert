import * as ImagePicker from 'expo-image-picker';

export type Picked = { uri: string; width: number; height: number };

const toPicked = (r: ImagePicker.ImagePickerResult): Picked[] =>
  r.canceled ? [] : r.assets.map((a) => ({ uri: a.uri, width: a.width, height: a.height }));

export async function takePhoto(opts: { selfie?: boolean } = {}): Promise<Picked | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return null;
  const r = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 0.9,
    cameraType: opts.selfie ? ImagePicker.CameraType.front : ImagePicker.CameraType.back,
  });
  return toPicked(r)[0] ?? null;
}

export async function pickPhotos(limit: number): Promise<Picked[]> {
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.9,
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    orderedSelection: true,
  });
  return toPicked(r);
}
