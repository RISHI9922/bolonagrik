/** Asks before anything the citizen has written or said would be replaced. */
import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import { colors, layout, radius, space } from '@/theme/tokens';

import { Button } from './Button';
import { Txt } from './Txt';

export function ConfirmDialog({
  visible,
  title,
  message,
  keepLabel,
  replaceLabel,
  onKeep,
  onReplace,
}: {
  visible: boolean;
  title: string;
  message: string;
  /** The safe choice, shown first and strongest. */
  keepLabel: string;
  replaceLabel: string;
  onKeep: () => void;
  onReplace: () => void;
}) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onKeep}>
      <View style={styles.scrim}>
        <View style={styles.panel} accessibilityViewIsModal>
          <ScrollView contentContainerStyle={styles.content}>
            <Txt variant="heading">{title}</Txt>
            <Txt>{message}</Txt>
            <Button testID="dialog-keep" label={keepLabel} onPress={onKeep} />
            <Button
              testID="dialog-replace"
              variant="secondary"
              label={replaceLabel}
              onPress={onReplace}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: space.xl,
    backgroundColor: colors.scrim,
  },
  panel: {
    width: '100%',
    maxWidth: layout.maxWidth - space.xxl * 2,
    maxHeight: '100%',
    borderRadius: radius.sheet,
    backgroundColor: colors.background,
  },
  content: { gap: space.md, padding: space.xl },
});
