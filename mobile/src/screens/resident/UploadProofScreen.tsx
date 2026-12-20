import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Camera, FileText, ImageIcon, ShieldAlert, UploadCloud, X } from 'lucide-react-native';
import { ApiError, generateIdempotencyKey } from '../../api/client';
import { uploadPaymentProof } from '../../api/endpoints';
import { UploadSubmissionResponse } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import {
  Badge,
  Banner,
  Button,
  Card,
  ScreenContainer,
  statusToBadgeTone,
  TextField,
} from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import { LocalFileCandidate, validateProofFile } from '../../utils/fileValidation';
import { formatInrAmount, formatOptionalText } from '../../utils/format';
import { RADII, SPACING, TYPOGRAPHY } from '../../theme/tokens';

interface SelectedProof {
  uri: string;
  name: string;
  mimeType: string;
  size?: number | null;
  idempotencyKey: string;
}

export function UploadProofScreen({ onViewSubmissions }: { onViewSubmissions: () => void }) {
  const { colors } = useTheme();
  const { activeMembership } = useAuth();
  const societyId = activeMembership?.society_id;
  const flats = activeMembership?.flats || [];

  const [selectedFlatId, setSelectedFlatId] = useState<number | undefined>(
    flats.find((f) => f.is_primary)?.flat_id ?? flats[0]?.flat_id
  );
  const [hintText, setHintText] = useState('');
  const [selectedFile, setSelectedFile] = useState<SelectedProof | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadSubmissionResponse | null>(null);

  const acceptCandidate = (candidate: LocalFileCandidate) => {
    setError(null);
    setResult(null);
    const check = validateProofFile(candidate);
    if (!check.valid) {
      setError(check.error || 'Invalid file selected.');
      return;
    }
    setSelectedFile({
      uri: candidate.uri,
      name: check.sanitizedName,
      mimeType: check.resolvedMimeType,
      size: candidate.size,
      idempotencyKey: generateIdempotencyKey('proof'),
    });
  };

  const handleCamera = async () => {
    if (uploading) return;
    setError(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setError('Camera permission was denied. Enable camera access or choose from gallery/files.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    acceptCandidate({
      uri: asset.uri,
      name: asset.fileName || `camera-proof-${Date.now()}.jpg`,
      mimeType: asset.mimeType || 'image/jpeg',
      size: asset.fileSize ?? null,
    });
  };

  const handleGallery = async () => {
    if (uploading) return;
    setError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError('Photo library permission was denied. Enable photo access or pick a file.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.9,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    acceptCandidate({
      uri: asset.uri,
      name: asset.fileName || `gallery-proof-${Date.now()}.jpg`,
      mimeType: asset.mimeType || 'image/jpeg',
      size: asset.fileSize ?? null,
    });
  };

  const handleDocument = async () => {
    if (uploading) return;
    setError(null);
    const res = await DocumentPicker.getDocumentAsync({
      type: ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    acceptCandidate({
      uri: asset.uri,
      name: asset.name,
      mimeType: asset.mimeType || null,
      size: asset.size ?? null,
    });
  };

  const handleUpload = async () => {
    if (!societyId || !selectedFile || uploading) return;
    setUploading(true);
    setError(null);
    try {
      const response = await uploadPaymentProof(
        societyId,
        {
          uri: selectedFile.uri,
          name: selectedFile.name,
          type: selectedFile.mimeType,
        },
        {
          flatId: selectedFlatId,
          hintText: hintText.trim() || undefined,
          idempotencyKey: selectedFile.idempotencyKey,
        }
      );
      setResult(response);
      setSelectedFile(null);
      setHintText('');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Upload failed. Tap Upload again to safely retry with the same idempotency key.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <ScreenContainer>
      <Text style={[styles.title, { color: colors.text }]}>Upload Payment Proof</Text>
      <Text style={[styles.subtitle, { color: colors.textMuted }]}>
        Supported formats: PNG, JPEG, WEBP, or PDF up to 5 MB.
      </Text>

      <Banner
        tone="warning"
        message="A payment screenshot or PDF is a claim only. AI extraction and UTR matching do NOT credit your ledger — only an authorized admin or treasurer approval backed by a confirmed bank record credits your account."
      />

      {error && <Banner tone="danger" message={error} />}

      {flats.length > 1 && (
        <Card>
          <Text style={[styles.fieldTitle, { color: colors.textSecondary }]}>Select Flat</Text>
          <View style={styles.chipWrap}>
            {flats.map((f) => {
              const selected = f.flat_id === selectedFlatId;
              return (
                <Pressable
                  key={f.flat_id}
                  onPress={() => setSelectedFlatId(f.flat_id)}
                  style={[
                    styles.chip,
                    { borderColor: colors.border, backgroundColor: colors.surfaceMuted },
                    selected && { borderColor: colors.primary, backgroundColor: colors.primarySoft },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '700',
                      color: selected ? colors.primary : colors.textSecondary,
                    }}
                  >
                    {f.unit_number}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      )}

      <Card>
        <TextField
          label="Optional Note / Reference Hint"
          value={hintText}
          onChangeText={setHintText}
          placeholder="e.g. Paid November maintenance via GPay"
          editable={!uploading}
        />

        <Text style={[styles.fieldTitle, { color: colors.textSecondary, marginTop: 4 }]}>
          Choose Proof Source
        </Text>
        <View style={styles.sourceGrid}>
          <Pressable
            onPress={handleCamera}
            disabled={uploading}
            accessibilityRole="button"
            accessibilityLabel="Take photo with camera"
            style={[styles.sourceBtn, { borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
          >
            <Camera size={22} color={colors.primary} />
            <Text style={[styles.sourceLabel, { color: colors.text }]}>Camera</Text>
          </Pressable>

          <Pressable
            onPress={handleGallery}
            disabled={uploading}
            accessibilityRole="button"
            accessibilityLabel="Choose image from gallery"
            style={[styles.sourceBtn, { borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
          >
            <ImageIcon size={22} color={colors.primary} />
            <Text style={[styles.sourceLabel, { color: colors.text }]}>Gallery</Text>
          </Pressable>

          <Pressable
            onPress={handleDocument}
            disabled={uploading}
            accessibilityRole="button"
            accessibilityLabel="Choose PDF or image file"
            style={[styles.sourceBtn, { borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
          >
            <FileText size={22} color={colors.primary} />
            <Text style={[styles.sourceLabel, { color: colors.text }]}>Files / PDF</Text>
          </Pressable>
        </View>

        {selectedFile && (
          <View
            style={[
              styles.previewBox,
              { borderColor: colors.borderStrong, backgroundColor: colors.surfaceElevated },
            ]}
          >
            <View style={styles.previewRow}>
              {selectedFile.mimeType.startsWith('image/') ? (
                <Image source={{ uri: selectedFile.uri }} style={styles.thumb} />
              ) : (
                <View style={[styles.pdfThumb, { backgroundColor: colors.primarySoft }]}>
                  <FileText size={24} color={colors.primary} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={1}>
                  {selectedFile.name}
                </Text>
                <Text style={[styles.fileMeta, { color: colors.textMuted }]}>
                  {selectedFile.mimeType}
                  {typeof selectedFile.size === 'number'
                    ? ` • ${(selectedFile.size / 1024).toFixed(1)} KB`
                    : ''}
                </Text>
              </View>
              {!uploading && (
                <Pressable
                  onPress={() => setSelectedFile(null)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Clear selected file"
                >
                  <X size={18} color={colors.textMuted} />
                </Pressable>
              )}
            </View>

            <Button
              title={uploading ? 'Uploading & Extracting...' : 'Submit Payment Proof'}
              onPress={handleUpload}
              loading={uploading}
            />
          </View>
        )}

        {!selectedFile && !result && (
          <View style={styles.emptyPrompt}>
            <UploadCloud size={26} color={colors.textMuted} />
            <Text style={[styles.emptyPromptText, { color: colors.textMuted }]}>
              Select a UPI screenshot or bank receipt PDF above to submit.
            </Text>
          </View>
        )}
      </Card>

      {result && (
        <Card style={{ borderColor: colors.primary }}>
          <View style={styles.resultHeader}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.resultTitle, { color: colors.text }]}>
                Submission #{result.submission_id ?? result.id}
              </Text>
              <Text style={[styles.resultMsg, { color: colors.textSecondary }]}>
                {result.message || result.review_notes || 'Submission queued for review.'}
              </Text>
            </View>
            <Badge label={result.status} tone={statusToBadgeTone(result.status)} />
          </View>

          {result.extraction && (
            <View style={[styles.claimBox, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
              <View style={styles.claimHeader}>
                <ShieldAlert size={14} color={colors.info} />
                <Text style={[styles.claimHeaderText, { color: colors.info }]}>
                  Advisory AI Extraction (Not Yet Credited)
                </Text>
              </View>
              <Text style={[styles.claimLine, { color: colors.text }]}>
                Amount: {formatInrAmount(result.extraction.amount)} • UTR:{' '}
                {formatOptionalText(result.extraction.utr)}
              </Text>
              <Text style={[styles.claimLine, { color: colors.textMuted }]}>
                Date: {formatOptionalText(result.extraction.transaction_date)} • Recipient:{' '}
                {formatOptionalText(result.extraction.recipient, 'N/A')}
              </Text>
            </View>
          )}

          <Button title="Track Submission Status" variant="secondary" onPress={onViewSubmissions} />
        </Card>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: { ...TYPOGRAPHY.h1 },
  subtitle: { ...TYPOGRAPHY.caption },
  fieldTitle: { ...TYPOGRAPHY.caption, fontWeight: '700' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderRadius: RADII.pill,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  sourceGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  sourceBtn: {
    flex: 1,
    minHeight: 78,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 8,
  },
  sourceLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  previewBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: SPACING.md,
    gap: SPACING.md,
    marginTop: 6,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: RADII.sm,
  },
  pdfThumb: {
    width: 56,
    height: 56,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileName: {
    fontSize: 13,
    fontWeight: '700',
  },
  fileMeta: {
    ...TYPOGRAPHY.micro,
  },
  emptyPrompt: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 6,
  },
  emptyPromptText: {
    ...TYPOGRAPHY.caption,
    textAlign: 'center',
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  resultTitle: { ...TYPOGRAPHY.h3 },
  resultMsg: { ...TYPOGRAPHY.caption, marginTop: 2 },
  claimBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  claimHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  claimHeaderText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  claimLine: {
    fontSize: 13,
    fontWeight: '600',
  },
});
