/** Photos of the problem, taken with the camera or chosen with the system picker (phone builds). */
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { PHOTO_LIMITS } from '@shared/attachment';
import type { Attachment, PhotoSource } from '@shared/attachment';

import type { PhotoError } from '@/attachments/photo-logic';
import type { StringKey } from '@/i18n/strings';
import { attachPhoto, photoSize, photoUri } from '@/platform/attachments';
import { features } from '@/platform/features';
import { useDraft } from '@/state/draft';
import { usePreferences } from '@/state/preferences';
import { colors, radius, size, space } from '@/theme/tokens';

import { Button, ButtonRow } from './Button';
import { Notice, Section, StateView } from './Surface';
import { Txt } from './Txt';

const ERRORS: Record<PhotoError, StringKey> = {
  'camera-denied': 'errCameraDenied',
  'camera-blocked': 'errCameraBlocked',
  'camera-unavailable': 'errCameraUnavailable',
  format: 'errPhotoFormat',
  'too-large': 'errPhotoLarge',
  failed: 'errPhotoFailed',
};

/** One stored photo, or a plain note that its file is gone. */
export function SavedPhoto({
  photo,
  number,
  thumbnail,
}: {
  photo: Attachment;
  number: number;
  /** A small square preview beside its actions, instead of the whole picture. */
  thumbnail?: boolean;
}) {
  const { t } = usePreferences();
  const [broken, setBroken] = useState(false);

  if (broken || photoSize(photo.fileName) === null) {
    return (
      <Notice testID="photo-missing" tone="warning">
        {t('photoMissing')}
      </Notice>
    );
  }
  // Very tall or very wide photos are shown whole, inside a sensible frame.
  const shape = Math.min(1.78, Math.max(0.75, photo.width / photo.height));
  return (
    <Image
      testID="photo-preview"
      accessibilityLabel={t('photoNumber', { n: number })}
      source={{ uri: photoUri(photo.fileName) }}
      style={thumbnail ? [styles.frame, styles.thumbnail] : [styles.frame, styles.full, { aspectRatio: shape }]}
      resizeMode={thumbnail ? 'cover' : 'contain'}
      onError={() => setBroken(true)}
    />
  );
}

function SourceButtons({
  disabled,
  onChoose,
}: {
  disabled: boolean;
  onChoose: (source: PhotoSource) => void;
}) {
  const { t } = usePreferences();
  return (
    <ButtonRow>
      <Button
        testID="take-photo"
        grow="medium"
        variant="secondary"
        icon="camera"
        label={t('takePhoto')}
        disabled={disabled}
        onPress={() => onChoose('camera')}
      />
      <Button
        testID="upload-photo"
        grow="medium"
        variant="secondary"
        icon="gallery"
        label={t('uploadPhoto')}
        disabled={disabled}
        onPress={() => onChoose('library')}
      />
    </ButtonRow>
  );
}

export function PhotoEvidence({ onBusyChange }: { onBusyChange?: (busy: boolean) => void }) {
  const { t } = usePreferences();
  const { draft, addPhoto, removePhoto } = useDraft();
  const photos = draft?.photos ?? [];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PhotoError | null>(null);
  const [replacing, setReplacing] = useState<string | null>(null);

  async function choose(source: PhotoSource, replaces?: string) {
    if (busy) return;
    setBusy(true);
    onBusyChange?.(true);
    setError(null);
    const result = await attachPhoto(source);
    // Cancelling changes nothing.
    if (result.status === 'added') {
      addPhoto(result.attachment, replaces);
      setReplacing(null);
    } else if (result.status === 'error') setError(result.error);
    setBusy(false);
    onBusyChange?.(false);
  }

  return (
    <Section title={t('photoEvidence')}>
      <Txt variant="small" color={colors.textMuted}>
        {t('photoHint', { n: PHOTO_LIMITS.count })}
      </Txt>

      {photos.map((photo, index) => (
        <View key={photo.id} style={styles.item}>
          <View style={styles.row}>
            <SavedPhoto photo={photo} number={index + 1} thumbnail />
            <View style={styles.about}>
              <Txt variant="small" weight="semibold">
                {t('photoNumber', { n: index + 1 })}
              </Txt>
              <View style={styles.actions}>
                <Button
                  testID="replace-photo"
                  variant="text"
                  label={t('replacePhoto')}
                  disabled={busy}
                  onPress={() => setReplacing(photo.id)}
                />
                <Button
                  testID="remove-photo"
                  variant="text"
                  label={t('removePhoto')}
                  disabled={busy}
                  onPress={() => {
                    setError(null);
                    removePhoto(photo.id);
                  }}
                />
              </View>
            </View>
          </View>
          {replacing === photo.id ? (
            <>
              <SourceButtons disabled={busy} onChoose={(source) => choose(source, photo.id)} />
              <Button variant="text" label={t('cancel')} onPress={() => setReplacing(null)} />
            </>
          ) : null}
        </View>
      ))}

      {busy ? <StateView busy message={t('photoPreparing')} /> : null}
      {error ? (
        <Notice testID="photo-error" tone="error">
          {t(ERRORS[error])}
        </Notice>
      ) : null}
      {error === 'camera-blocked' && features.openSettings ? (
        <Button variant="secondary" label={t('openSettings')} onPress={features.openSettings} />
      ) : null}

      {photos.length < PHOTO_LIMITS.count ? (
        replacing ? null : (
          <SourceButtons disabled={busy} onChoose={(source) => choose(source)} />
        )
      ) : (
        <Txt variant="small" color={colors.textMuted}>
          {t('photoLimit', { n: PHOTO_LIMITS.count })}
        </Txt>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  item: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  about: { flex: 1, gap: space.xs },
  // Pulled out so that the first label lines up with the title above it.
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.sm },
  frame: {
    borderRadius: radius.control,
    borderWidth: size.hairline,
    borderColor: colors.divider,
    backgroundColor: colors.surface,
  },
  thumbnail: { width: size.thumbnail, height: size.thumbnail },
  full: { width: '100%' },
});
