import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import * as FileSystem from 'expo-file-system';
import { FileText, X } from 'lucide-react-native';
import { ApiError, downloadPrivateProof } from '../../api/client';
import { Banner, Button } from '../ui';
import { useTheme } from '../../theme/ThemeContext';
import { RADII, SPACING, TYPOGRAPHY } from '../../theme/tokens';

export function ProofPreviewModal({
  visible,
  societyId,
  submissionId,
  onClose,
}: {
  visible: boolean;
  societyId: number;
  submissionId: number | null;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(false);
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !submissionId) {
      return;
    }

    let active = true;
    let cleanupFn: (() => Promise<void>) | null = null;

    Promise.resolve().then(() => {
      if (!active) return;
      setLocalUri(null);
      setMimeType('');
      setError(null);
      setLoading(true);
    });

    downloadPrivateProof(societyId, submissionId)
      .then((res) => {
        if (!active) {
          res.cleanup();
          return;
        }
        cleanupFn = res.cleanup;
        setLocalUri(res.localUri);
        setMimeType(res.mimeType);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load payment proof.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      cleanupFn?.();
    };
  }, [visible, societyId, submissionId]);

  const handleOpenPdf = async () => {
    if (!localUri) return;
    try {
      const file = new FileSystem.File(localUri);
      if (await file.canPreview()) {
        await file.preview({ mimeType: 'application/pdf' });
      } else {
        await Linking.openURL(localUri);
      }
    } catch {
      setError('No PDF viewer available on this device.');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: '#0c1714' }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            Private Payment Proof {submissionId ? `#${submissionId}` : ''}
          </Text>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Close proof preview"
            style={styles.closeBtn}
          >
            <X size={22} color="#f3eee2" />
          </Pressable>
        </View>

        <View style={styles.body}>
          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color="#d9c9a0" />
              <Text style={styles.hint}>Downloading authenticated proof...</Text>
            </View>
          ) : error ? (
            <View style={styles.errorWrap}>
              <Banner tone="danger" message={error} />
            </View>
          ) : localUri && mimeType === 'application/pdf' ? (
            <View style={styles.pdfCard}>
              <FileText size={44} color="#d9c9a0" />
              <Text style={styles.pdfTitle}>PDF Receipt Ready</Text>
              <Text style={styles.hint}>
                Stored temporarily in private app cache. Deleted automatically when closed.
              </Text>
              <Button title="Open PDF Viewer" onPress={handleOpenPdf} style={{ marginTop: 12 }} />
            </View>
          ) : localUri ? (
            <Image
              source={{ uri: localUri }}
              style={styles.image}
              resizeMode="contain"
              accessibilityLabel={`Payment proof for submission ${submissionId}`}
            />
          ) : null}
        </View>

        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <Button title="Close Preview" variant="secondary" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 48,
    paddingBottom: 14,
    paddingHorizontal: SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  headerTitle: {
    ...TYPOGRAPHY.h3,
    color: '#fdfbf6',
  },
  closeBtn: {
    padding: 8,
  },
  body: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.md,
  },
  center: {
    alignItems: 'center',
    gap: 12,
  },
  hint: {
    color: 'rgba(243,238,226,0.75)',
    fontSize: 13,
    textAlign: 'center',
  },
  errorWrap: {
    width: '100%',
  },
  pdfCard: {
    alignItems: 'center',
    gap: 8,
    padding: 24,
    borderRadius: RADII.lg,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    width: '100%',
  },
  pdfTitle: {
    ...TYPOGRAPHY.h2,
    color: '#fdfbf6',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  footer: {
    padding: SPACING.lg,
    borderTopWidth: 1,
  },
});
