import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';
import Share, { Social } from 'react-native-share';
import { CheckCircle2, Download, Share2, X } from 'lucide-react-native';
import { Colors } from '../../theme/colors';
import { useThemeStyles } from '../../theme/ThemeContext';
import AvfitLogo from '../common/AvfitLogo';

export type MealShareItem = {
  name: string;
  weight_g?: number;
  calories: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
};

export type MealShareData = {
  mealType: string;
  dishName: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  date?: Date | string;
  imageUri?: string;
  items?: MealShareItem[];
};

export default function MealShareCardModal({
  visible,
  meal,
  onClose,
}: {
  visible: boolean;
  meal: MealShareData | null;
  onClose: () => void;
}) {
  const styles = useThemeStyles(createStyles);
  const insets = useSafeAreaInsets();
  const cardRef = useRef<View>(null);
  const [sharing, setSharing] = useState(false);
  const [savedToast, setSavedToast] = useState('');
  const [cardTheme, setCardTheme] = useState<'terracotta' | 'avfit'>('terracotta');

  if (!meal) return null;

  const parsedDate = meal.date ? new Date(meal.date) : new Date();
  const formattedDate = parsedDate
    .toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })
    .toUpperCase();
  const mealTitle = meal.mealType
    ? meal.mealType.charAt(0).toUpperCase() + meal.mealType.slice(1).toLowerCase()
    : 'Meal';

  const plateItems: MealShareItem[] =
    meal.items && meal.items.length > 0
      ? meal.items.slice(0, 4)
      : [
          {
            name: meal.dishName,
            weight_g: 100,
            calories: meal.calories,
            protein_g: meal.proteinG,
            carbs_g: meal.carbsG,
            fat_g: meal.fatG,
          },
        ];

  const handleCaptureAndShare = async (mode: 'share' | 'save' | 'instagram' | 'snapchat') => {
    if (!cardRef.current || sharing) return;
    setSharing(true);
    setSavedToast('');
    try {
      const uri = await captureRef(cardRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      });
      const fileUrl = uri.startsWith('file://') ? uri : `file://${uri}`;
      const shareMessage = `Logged ${meal.dishName} (${Math.round(meal.calories)} cal) on AVFIT`;
      if (mode === 'instagram') {
        try {
          await Share.shareSingle({
            social: Social.InstagramStories,
            backgroundImage: fileUrl,
            appId: 'com.avfit.app',
          } as any);
          return;
        } catch {
          // Fallback to standard share sheet if Instagram Stories intent is unavailable.
        }
      } else if (mode === 'snapchat') {
        try {
          await Share.shareSingle({
            social: Social.Snapchat,
            url: fileUrl,
            type: 'image/png',
            message: shareMessage,
          } as any);
          return;
        } catch {
          // Fallback to standard share sheet if Snapchat is not installed.
        }
      }
      await Share.open({
        url: fileUrl,
        type: 'image/png',
        title: `${mealTitle} · ${Math.round(meal.calories)} cal`,
        message: shareMessage,
        failOnCancel: false,
      });
      if (mode === 'save') {
        setSavedToast('Meal card ready to save or share.');
      }
    } catch (err: any) {
      if (err?.message && !/cancel|dismiss/i.test(err.message)) {
        Alert.alert('Share Meal Card', 'Could not export the meal card image right now.');
      }
    } finally {
      setSharing(false);
    }
  };

  const isDarkCard = cardTheme === 'avfit';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.backdrop, { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.topBar}>
          <Text style={styles.topTitle}>Share Meal Card</Text>
          <View style={styles.themeToggle}>
            <TouchableOpacity
              style={[styles.themeChip, cardTheme === 'terracotta' && styles.themeChipActive]}
              onPress={() => setCardTheme('terracotta')}
            >
              <Text style={[styles.themeChipText, cardTheme === 'terracotta' && styles.themeChipTextActive]}>Warm</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.themeChip, cardTheme === 'avfit' && styles.themeChipActive]}
              onPress={() => setCardTheme('avfit')}
            >
              <Text style={[styles.themeChipText, cardTheme === 'avfit' && styles.themeChipTextActive]}>AVFIT</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} accessibilityLabel="Close meal share card">
            <X size={20} color={Colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Capturable Meal Card */}
          <View
            ref={cardRef}
            collapsable={false}
            style={[
              styles.shareCard,
              { backgroundColor: isDarkCard ? '#1C1726' : '#C67364' },
            ]}
          >
            {/* Top Cream Corner Accent */}
            <View
              style={[
                styles.cornerGlow,
                { backgroundColor: isDarkCard ? 'rgba(139, 92, 246, 0.25)' : '#F1E8CA' },
              ]}
            />

            <View style={styles.cardHeaderRow}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={[styles.cardDate, { color: isDarkCard ? '#C4B5FD' : '#2D211D' }]}>
                  {formattedDate}
                </Text>
                <Text style={[styles.cardMealType, { color: isDarkCard ? '#FFFFFF' : '#241B18' }]}>
                  {mealTitle}
                </Text>
                <View style={styles.calRow}>
                  <Text style={[styles.cardCalories, { color: isDarkCard ? '#FFFFFF' : '#241B18' }]}>
                    {Math.round(meal.calories)}
                  </Text>
                  <Text style={[styles.cardCalUnit, { color: isDarkCard ? '#DDD6FE' : '#FFFFFF' }]}>
                    cal
                  </Text>
                </View>
              </View>

              {meal.imageUri ? (
                <View style={styles.polaroidFrame}>
                  <Image source={{ uri: meal.imageUri }} style={styles.polaroidImage} resizeMode="cover" />
                </View>
              ) : null}
            </View>

            {/* Macro Pills */}
            <View style={styles.macroPillRow}>
              <View style={[styles.macroPill, { backgroundColor: '#241B18', transform: [{ rotate: '-2deg' }] }]}>
                <Text style={[styles.macroPillText, { color: '#FFFFFF' }]}>
                  PROTEIN {Math.round(meal.proteinG)}g
                </Text>
              </View>
              <View style={[styles.macroPill, { backgroundColor: '#B8DEC8', transform: [{ rotate: '1.5deg' }] }]}>
                <Text style={[styles.macroPillText, { color: '#1F2D24' }]}>
                  CARBS {Math.round(meal.carbsG)}g
                </Text>
              </View>
              <View style={[styles.macroPill, { backgroundColor: '#F3EAD1', transform: [{ rotate: '-1deg' }] }]}>
                <Text style={[styles.macroPillText, { color: '#3B2F23' }]}>
                  FATS {Math.round(meal.fatG)}g
                </Text>
              </View>
            </View>

            {/* ON THE PLATE */}
            <Text style={[styles.onPlateLabel, { color: isDarkCard ? '#C4B5FD' : '#3E2722' }]}>
              ON THE PLATE
            </Text>

            <View style={{ gap: 8 }}>
              {plateItems.map((item, idx) => (
                <View
                  key={`${item.name}-${idx}`}
                  style={[
                    styles.plateRow,
                    { backgroundColor: isDarkCard ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.16)' },
                  ]}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text
                      style={[styles.plateItemName, { color: isDarkCard ? '#FFFFFF' : '#241B18' }]}
                      numberOfLines={1}
                    >
                      {item.name}
                    </Text>
                    <Text style={[styles.plateItemSub, { color: isDarkCard ? '#D1D5DB' : '#4A312B' }]}>
                      {Math.round(item.weight_g || 100)} g · P {Math.round(item.protein_g || 0)} · C{' '}
                      {Math.round(item.carbs_g || 0)} · F {Math.round(item.fat_g || 0)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.plateItemCal, { color: isDarkCard ? '#FFFFFF' : '#241B18' }]}>
                      {Math.round(item.calories)}
                    </Text>
                    <Text style={[styles.plateItemCalUnit, { color: isDarkCard ? '#D1D5DB' : '#4A312B' }]}>
                      cal
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            {/* Footer Branding */}
            <View style={styles.cardFooter}>
              <View style={styles.footerBrand}>
                <AvfitLogo size={20} showWordmark={false} />
                <Text style={[styles.footerBrandText, { color: isDarkCard ? '#FFFFFF' : '#241B18' }]}>
                  AVFIT
                </Text>
              </View>
              <Text style={[styles.footerHandle, { color: isDarkCard ? '#C4B5FD' : '#241B18' }]}>
                @AVFIT
              </Text>
            </View>
          </View>

          {!!savedToast && (
            <View style={styles.toastRow}>
              <CheckCircle2 size={16} color={Colors.success} />
              <Text style={styles.toastText}>{savedToast}</Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => handleCaptureAndShare('instagram')}
            disabled={sharing}
            activeOpacity={0.85}
          >
            <Text style={styles.secondaryBtnText}>Instagram</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => handleCaptureAndShare('snapchat')}
            disabled={sharing}
            activeOpacity={0.85}
          >
            <Text style={styles.secondaryBtnText}>Snapchat</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => handleCaptureAndShare('share')}
            disabled={sharing}
            activeOpacity={0.85}
          >
            {sharing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Share2 size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Share</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = () => ({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 9, 15, 0.94)',
    paddingHorizontal: 18,
  },
  topBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: 14,
  },
  topTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' as const },
  themeToggle: {
    flexDirection: 'row' as const,
    backgroundColor: Colors.surface,
    borderRadius: 999,
    padding: 3,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  themeChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  themeChipActive: { backgroundColor: Colors.primary },
  themeChipText: { color: Colors.textSecondary, fontSize: 11, fontWeight: '700' as const },
  themeChipTextActive: { color: '#FFFFFF' },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surface,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  scrollContent: { alignItems: 'center' as const, paddingBottom: 16 },
  shareCard: {
    width: '100%' as const,
    borderRadius: 24,
    padding: 20,
    overflow: 'hidden' as const,
  },
  cornerGlow: {
    position: 'absolute' as const,
    top: -48,
    right: -48,
    width: 170,
    height: 170,
    borderRadius: 85,
  },
  cardHeaderRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'flex-start' as const },
  cardDate: { fontSize: 11, fontWeight: '800' as const, letterSpacing: 1 },
  cardMealType: { fontSize: 30, fontWeight: '900' as const, marginTop: 2 },
  calRow: { flexDirection: 'row' as const, alignItems: 'baseline' as const, gap: 6, marginTop: -2 },
  cardCalories: { fontSize: 52, fontWeight: '900' as const, letterSpacing: -2 },
  cardCalUnit: { fontSize: 20, fontWeight: '800' as const },
  polaroidFrame: {
    width: 96,
    height: 108,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    padding: 4,
    transform: [{ rotate: '4deg' }],
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  polaroidImage: { width: '100%' as const, height: '100%' as const, borderRadius: 10 },
  macroPillRow: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8, marginTop: 14, marginBottom: 18 },
  macroPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  macroPillText: { fontSize: 11, fontWeight: '900' as const, letterSpacing: 0.4 },
  onPlateLabel: { fontSize: 11, fontWeight: '800' as const, letterSpacing: 1.1, marginBottom: 8 },
  plateRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
  },
  plateItemName: { fontSize: 15, fontWeight: '800' as const },
  plateItemSub: { fontSize: 11, fontWeight: '600' as const, marginTop: 2 },
  plateItemCal: { fontSize: 17, fontWeight: '900' as const },
  plateItemCalUnit: { fontSize: 10, fontWeight: '700' as const },
  cardFooter: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginTop: 20,
    paddingTop: 10,
  },
  footerBrand: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 7 },
  footerBrandText: { fontSize: 14, fontWeight: '900' as const, letterSpacing: 0.5 },
  footerHandle: { fontSize: 12, fontWeight: '800' as const, letterSpacing: 0.6 },
  toastRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, marginTop: 12 },
  toastText: { color: Colors.success, fontSize: 13, fontWeight: '700' as const },
  actionRow: { flexDirection: 'row' as const, gap: 10, paddingTop: 10 },
  secondaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: 999,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 8,
  },
  secondaryBtnText: { color: Colors.textPrimary, fontSize: 15, fontWeight: '700' as const },
  primaryBtn: {
    flex: 2,
    height: 48,
    borderRadius: 999,
    backgroundColor: Colors.primary,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' as const },
});
