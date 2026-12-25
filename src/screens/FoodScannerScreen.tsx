import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { launchCamera, launchImageLibrary, type Asset, type ImagePickerResponse } from 'react-native-image-picker';
import { Colors, DesignTokens } from '../theme/colors';
import { AmbientAuroraBackdrop, AuroraSurface } from '../components/common/AuroraSurface';
import { FoodNutritionEstimate } from '../types';
import { ActivityService } from '../services/activityService';
import { AuthService } from '../services/auth';
import { BackendApi } from '../services/backendApi';
import { adjustNutritionPortion } from '../services/foodNutrition';
import AppNoticeCard from '../components/common/AppNoticeCard';
import MealShareCardModal, { MealShareData } from '../components/share/MealShareCardModal';
import {
  Camera as CameraIcon,
  Sparkles,
  CheckCircle,
  Plus,
  Minus,
  Utensils,
  Image as ImageIcon,
  Save,
  Share2,
  Check,
  ChevronRight,
  ChevronDown,
  X,
} from 'lucide-react-native';

const MEAL_CATEGORIES = ['Breakfast', 'Lunch', 'Afternoon snack', 'Dinner'] as const;
type MealCategory = (typeof MEAL_CATEGORIES)[number];

type PreparedFoodImage = { uri: string; base64: string; mimeType: 'image/jpeg' | 'image/png'; width: number; height: number };

async function prepareFoodImage(asset: Asset): Promise<PreparedFoodImage> {
  const imageStarted = performance.now();
  const base64 = asset.base64;
  if (!base64) throw new Error('The selected image could not be encoded. Please choose another photo.');
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;

  console.info('[FoodScan] Image prepared', {
    imageProcessingMs: Math.round(performance.now() - imageStarted),
    width: asset.width,
    height: asset.height,
    compressedBytes: Math.floor(base64.length * 3 / 4) - padding,
    base64EncodingIncludedInImageProcessing: true,
  });
  return { uri: asset.uri || '', base64, mimeType: asset.type === 'image/png' ? 'image/png' : 'image/jpeg', width: asset.width || 0, height: asset.height || 0 };
}

function firstAsset(result: ImagePickerResponse): Asset | undefined {
  return result.didCancel || result.errorCode ? undefined : result.assets?.[0];
}

function nextFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

function mealIngredients(value: unknown): Array<Record<string, any>> {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function FoodScannerScreen({ navigation }: any) {
  const styles = useThemeStyles(createStyles);
  const { mode } = useTheme();
  const insets = useSafeAreaInsets();
  const [isScanning, setIsScanning] = useState(false);
  const [scanStage, setScanStage] = useState('');
  const scanInFlight = useRef(false);
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<MealCategory>('Lunch');
  const [categoryPickerVisible, setCategoryPickerVisible] = useState(false);
  const [portionGrams, setPortionGrams] = useState(350);
  const [isSaved, setIsSaved] = useState(false);
  const [mealId, setMealId] = useState<string | null>(null);
  const [recentMeals, setRecentMeals] = useState<Array<Record<string, any>>>([]);
  const [selectedMeal, setSelectedMeal] = useState<Record<string, any> | null>(null);
  const [shareMealData, setShareMealData] = useState<MealShareData | null>(null);
  const [screenNotice, setScreenNotice] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const requireSignIn = () => {
    if (BackendApi.hasAuthToken()) return true;
    Alert.alert(
      'Sign in to scan meals',
      'Food analysis and saving meals are linked to your account. Sign in or create an account to continue.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign in', onPress: () => navigation.navigate('Login') },
        { text: 'Create account', onPress: () => navigation.navigate('Signup') },
      ],
    );
    return false;
  };

  const loadMeals = async () => {
    if (!BackendApi.hasAuthToken()) return;
    try {
      // Load the user's saved entries, not just today's UTC date, so older
      // meals stay available from the diary and can be opened for details.
      const response = await BackendApi.getMeals();
      setRecentMeals(response.meals);
    } catch (error) {
      console.warn('[FoodScanner] Could not load saved meals', error);
      setScreenNotice({ message: 'Saved meal history is temporarily unavailable. You can still scan a new meal.', tone: 'error' });
    }
  };

  useEffect(() => {
    void loadMeals();
    const unsubscribe = navigation?.addListener?.('focus', () => { void loadMeals(); });
    return unsubscribe;
  }, [navigation]);

  const [scannedResult, setScannedResult] = useState<FoodNutritionEstimate | null>(null);

  const handleAdjustPortion = (delta: number) => {
    if (!scannedResult) return;
    const newWeight = Math.max(50, portionGrams + delta);
    setPortionGrams(newWeight);
    setIsSaved(false);
    setScannedResult(adjustNutritionPortion(scannedResult, newWeight));
  };

  const handlePickImage = async () => {
    if (!requireSignIn()) return;
    try {
      const response = await launchImageLibrary({
        mediaType: 'photo', selectionLimit: 1, includeBase64: true,
        maxWidth: 1440, maxHeight: 1440, quality: 0.7,
      });
      if (response.errorCode) throw new Error(response.errorMessage || 'Could not open your photo library. Please try again.');
      const asset = firstAsset(response);
      if (asset?.uri) {
        setSelectedImageUri(asset.uri);
        await runFoodScan(asset);
      }
    } catch (e: any) {
      setScreenNotice({ message: e?.message || 'Could not analyze this photo. Check your connection and try again.', tone: 'error' });
    }
  };

  const handleCaptureImage = async () => {
    if (!requireSignIn()) return;
    try {
      if (Platform.OS === 'android') {
        const cameraPermission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA, {
          title: 'Allow AVFIT to use your camera',
          message: 'Camera access lets you photograph a meal for nutrition analysis.',
          buttonPositive: 'Allow',
          buttonNegative: 'Not now',
        });
        if (cameraPermission !== PermissionsAndroid.RESULTS.GRANTED) {
          const permanentlyDenied = cameraPermission === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;
          throw new Error(permanentlyDenied
            ? 'Camera access is blocked. Open Android Settings > Apps > AVFIT > Permissions and allow Camera, or select a photo instead.'
            : 'Allow camera access to take a food photo, or select a photo from your gallery.');
        }
      }
      const response = await launchCamera({
        mediaType: 'photo', includeBase64: true, maxWidth: 1440, maxHeight: 1440, quality: 0.7,
        saveToPhotos: false,
      });
      if (response.errorCode) throw new Error(response.errorMessage || 'Could not open the camera. Check AVFIT camera permission in Settings.');
      const asset = firstAsset(response);
      if (asset?.uri) {
        setSelectedImageUri(asset.uri);
        await runFoodScan(asset);
      }
    } catch (e: any) {
      setScreenNotice({ message: e?.message || 'Could not analyze this photo. Check your connection and try again.', tone: 'error' });
    }
  };

  const runFoodScan = async (asset: Asset) => {
    if (scanInFlight.current) return;
    scanInFlight.current = true;
    setIsScanning(true);
    setScreenNotice(null);
    setScanStage('Preparing a 4:3 food photo…');
    setIsSaved(false);
    setMealId(null);
    setScannedResult(null);
    try {
      await nextFrame();
      const prepared = await prepareFoodImage(asset);
      setScanStage('Uploading the compressed photo securely…');
      await nextFrame();
      const result = await BackendApi.scanFood(prepared.base64, prepared.mimeType, () => {
        setScanStage('Sending photo and analyzing nutrition…');
      });
      setScanStage('Preparing nutrition results…');
      await nextFrame();
      setScannedResult(result);
      setPortionGrams(result.estimated_weight_g);
      setMealId(result.mealId || null);
      setScreenNotice({ message: 'Nutrition estimate is ready. Values are estimates; adjust the portion to match your meal.', tone: 'success' });
    } finally {
      scanInFlight.current = false;
      setIsScanning(false);
      setScanStage('');
    }
  };

  const handleSaveToDiary = async () => {
    if (!scannedResult) return;
    try {
      const meal = {
        dishName: scannedResult.dish_name,
        portionGrams,
        calories: scannedResult.calories,
        proteinG: scannedResult.protein_g,
        carbsG: scannedResult.carbs_g,
        fatG: scannedResult.fat_g,
        fiberG: scannedResult.fiber_g,
        sugarsG: scannedResult.sugars_g,
        saturatedFatG: scannedResult.saturated_fat_g,
        sodiumMg: scannedResult.sodium_mg,
        cholesterolMg: scannedResult.cholesterol_mg,
        confidence: scannedResult.confidence,
        healthTips: scannedResult.health_tips,
        ingredients: scannedResult.ingredients,
        mealType: selectedCategory === 'Afternoon snack' ? 'snack' : selectedCategory.toLowerCase(),
      };
      if (mealId) await BackendApi.updateMeal(mealId, meal);
      else {
        const saved: any = await BackendApi.createMeal(meal);
        setMealId(saved.meal?.id || null);
      }
      setIsSaved(true);
      await loadMeals();
      setScreenNotice({ message: `${scannedResult.dish_name} (${scannedResult.calories} kcal) saved to your ${selectedCategory} diary.`, tone: 'success' });
    } catch (e: any) {
      setScreenNotice({ message: e?.message || 'Could not save this meal. Please try again.', tone: 'error' });
    }
  };

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 14) }]}>
      <StatusBar barStyle={mode === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={Colors.background} />
      {mode === 'dark' && <AmbientAuroraBackdrop />}

      {/* Screen Header */}
      <View style={styles.topHeader}>
        <Text style={styles.screenTitle}>Food scan</Text>
        <View style={styles.aiBadge}>
          <Sparkles size={14} color={Colors.primary} />
          <Text style={styles.aiBadgeText}>AI Food Scan</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 130 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Meal category is a compact dropdown so it does not crowd the scanner. */}
        <TouchableOpacity style={styles.categoryDropdown} onPress={() => setCategoryPickerVisible(true)} accessibilityRole="button" accessibilityLabel={`Meal category, ${selectedCategory}. Choose another category.`}>
          <View><Text style={styles.categoryHint}>MEAL CATEGORY</Text><Text style={styles.categoryDropdownValue}>{selectedCategory}</Text></View>
          <ChevronDown size={19} color={Colors.primary} />
        </TouchableOpacity>

        {screenNotice && <>
          <AppNoticeCard message={screenNotice.message} tone={screenNotice.tone} compact />
          {!BackendApi.hasAuthToken() && <TouchableOpacity style={styles.signInButton} onPress={() => navigation.navigate('Login')}>
            <Text style={styles.signInButtonText}>Sign in to scan and save meals</Text>
          </TouchableOpacity>}
        </>}

        {/* Viewfinder Camera Box with NOURIQ Corner Reticle */}
        <View style={styles.cameraBox}>
          {selectedImageUri ? (
            <Image source={{ uri: selectedImageUri }} style={styles.previewImage} resizeMode="contain" />
          ) : (
            <View style={styles.viewfinderCenter}>
              <View style={styles.cameraIconCircle}>
                <CameraIcon size={30} color={Colors.primaryLight} />
              </View>
              <Text style={styles.cameraPrompt}>Capture or choose a meal photo</Text>
            </View>
          )}

          {/* White Corner Reticle Brackets */}
          <View pointerEvents="none" style={[styles.reticleCorner, styles.reticleTL]} />
          <View pointerEvents="none" style={[styles.reticleCorner, styles.reticleTR]} />
          <View pointerEvents="none" style={[styles.reticleCorner, styles.reticleBL]} />
          <View pointerEvents="none" style={[styles.reticleCorner, styles.reticleBR]} />

          {isScanning && (
            <View style={styles.scanningOverlay}>
              <ActivityIndicator size="large" color={Colors.primaryLight} />
              <Text style={styles.scanningText}>{scanStage || 'Checking nutrition database…'}</Text>
            </View>
          )}
        </View>

        {/* Camera & Gallery Action Buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.captureBtn} onPress={handleCaptureImage} activeOpacity={0.8} disabled={isScanning}>
            <CameraIcon size={16} color={Colors.onWhitePill} />
            <Text style={styles.captureBtnText}>Take a photo</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.galleryBtn} onPress={handlePickImage} activeOpacity={0.8} disabled={isScanning}>
            <ImageIcon size={16} color={Colors.textPrimary} />
            <Text style={styles.galleryBtnText}>Select Photo</Text>
          </TouchableOpacity>
        </View>

        {!scannedResult && !isScanning && <View style={styles.resultCard}>
          <Text style={styles.ingredientsTitle}>Nutrition estimate</Text>
          <Text style={styles.dishSub}>Take a photo or choose one from your gallery. AI will estimate the food, portion, and nutrients.</Text>
        </View>}

        {/* Scanned Nutrition Results Card */}
        {scannedResult && <View style={styles.resultCard}>
          <View style={styles.dishHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.categoryHint}>{selectedCategory.toUpperCase()} · {new Date().toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase()}</Text>
              <Text style={styles.dishTitle}>{scannedResult.dish_name}</Text>
              <Text style={styles.dishSub}>{portionGrams} g serving · AI estimate</Text>
            </View>
            <View style={styles.confidencePill}>
              <CheckCircle size={12} color={Colors.success} />
              <Text style={styles.confidenceText}>{scannedResult.confidence}</Text>
            </View>
          </View>

          {/* NOURIQ Aurora Calorie Receipt */}
          <AuroraSurface style={styles.caloriesBanner} borderRadius={20}>
            <View style={styles.calorieHeroCopy}>
              <Text style={styles.calorieBigNumber}>{scannedResult.calories}</Text>
              <Text style={styles.calorieLabel}>CALORIES</Text>
              <View style={styles.portionControlRow}>
                <TouchableOpacity style={styles.portionBtn} onPress={() => handleAdjustPortion(-50)} accessibilityLabel="Reduce serving by 50 grams">
                  <Minus size={14} color={Colors.onAurora} />
                </TouchableOpacity>
                <Text style={styles.portionText}>{portionGrams}g</Text>
                <TouchableOpacity style={styles.portionBtn} onPress={() => handleAdjustPortion(50)} accessibilityLabel="Increase serving by 50 grams">
                  <Plus size={14} color={Colors.onAurora} />
                </TouchableOpacity>
              </View>
            </View>
            {selectedImageUri ? <Image source={{ uri: selectedImageUri }} style={styles.mealThumbnail} resizeMode="cover" /> : null}
          </AuroraSurface>

          {/* Segmented Macro Ratio Bar */}
          {(() => {
            const totalMacro = Math.max(1, Number(scannedResult.carbs_g || 0) + Number(scannedResult.fat_g || 0) + Number(scannedResult.protein_g || 0));
            return (
              <View style={styles.segmentedMacroBar}>
                <View style={[styles.segmentedSlice, { flex: Math.max(0.1, Number(scannedResult.carbs_g || 0) / totalMacro), backgroundColor: Colors.carbs }]} />
                <View style={[styles.segmentedSlice, { flex: Math.max(0.1, Number(scannedResult.fat_g || 0) / totalMacro), backgroundColor: Colors.fats }]} />
                <View style={[styles.segmentedSlice, { flex: Math.max(0.1, Number(scannedResult.protein_g || 0) / totalMacro), backgroundColor: Colors.proteins }]} />
              </View>
            );
          })()}

          <View style={styles.macroGrid}>
            <View style={[styles.macroBox, styles.proteinPill]}><Text style={styles.macroLabel}>PROTEIN</Text><Text style={styles.macroValue}>{scannedResult.protein_g}g</Text></View>
            <View style={[styles.macroBox, styles.carbsPill]}><Text style={styles.macroLabel}>CARBS</Text><Text style={styles.macroValue}>{scannedResult.carbs_g}g</Text></View>
            <View style={[styles.macroBox, styles.fatPill]}><Text style={[styles.macroLabel, styles.fatLabel]}>FATS</Text><Text style={[styles.macroValue, styles.fatValue]}>{scannedResult.fat_g}g</Text></View>
          </View>

          <Text style={styles.ingredientsTitle}>ON THE PLATE</Text>
          {scannedResult.ingredients?.length ? scannedResult.ingredients.map((item, idx) => (
            <View key={`${item.name}-${idx}`} style={styles.ingredientRow}>
              <View style={styles.ingredientCopy}><Text style={styles.ingredientName}>{item.name}</Text><Text style={styles.ingredientMeta}>{item.weight_g} g</Text></View>
              <Text style={styles.ingredientCalories}>{item.calories}<Text style={styles.calorieUnit}> kcal</Text></Text>
            </View>
          )) : <Text style={styles.dishSub}>Ingredient breakdown is unavailable for this estimate.</Text>}

          <View style={styles.nutrientRows}>
            <View style={styles.nutrientRow}><Text style={styles.ingredientName}>Fiber</Text><Text style={styles.ingredientMeta}>{scannedResult.fiber_g} g</Text></View>
            <View style={styles.nutrientRow}><Text style={styles.ingredientName}>Sugars</Text><Text style={styles.ingredientMeta}>{scannedResult.sugars_g ?? '—'} g</Text></View>
            <View style={styles.nutrientRow}><Text style={styles.ingredientName}>Saturated fat</Text><Text style={styles.ingredientMeta}>{scannedResult.saturated_fat_g ?? '—'} g</Text></View>
            <View style={styles.nutrientRow}><Text style={styles.ingredientName}>Sodium</Text><Text style={styles.ingredientMeta}>{scannedResult.sodium_mg ?? '—'} mg</Text></View>
            <View style={styles.nutrientRow}><Text style={styles.ingredientName}>Cholesterol</Text><Text style={styles.ingredientMeta}>{scannedResult.cholesterol_mg ?? '—'} mg</Text></View>
          </View>
          {!!scannedResult.health_tips && <Text style={styles.healthTip}>{scannedResult.health_tips}</Text>}

          {/* Save to Food Diary & Share Card Buttons */}
          <TouchableOpacity
            style={[styles.saveDiaryBtn, isSaved && styles.savedDiaryBtn]}
            onPress={handleSaveToDiary}
            activeOpacity={0.8}
          >
            {isSaved ? (
              <>
                <Check size={18} color="#FFFFFF" />
                <Text style={styles.saveDiaryBtnText}>Logged in {selectedCategory} Diary</Text>
              </>
            ) : (
              <>
                <Save size={18} color="#FFFFFF" />
                <Text style={styles.saveDiaryBtnText}>Save to {selectedCategory} Diary</Text>
              </>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveDiaryBtn, { backgroundColor: Colors.surfaceMuted, borderWidth: 1, borderColor: Colors.border, marginTop: 8 }]}
            onPress={() => setShareMealData({
              mealType: selectedCategory,
              dishName: scannedResult.dish_name,
              calories: scannedResult.calories,
              proteinG: scannedResult.protein_g,
              carbsG: scannedResult.carbs_g,
              fatG: scannedResult.fat_g,
              date: new Date(),
              imageUri: selectedImageUri || undefined,
              items: scannedResult.ingredients,
            })}
            activeOpacity={0.8}
          >
            <Share2 size={18} color={Colors.textPrimary} />
            <Text style={[styles.saveDiaryBtnText, { color: Colors.textPrimary }]}>Share AVFIT Meal Card</Text>
          </TouchableOpacity>
        </View>}

        {recentMeals.length > 0 && <View style={styles.diaryCard}>
          <Text style={styles.ingredientsTitle}>Saved Food Diary</Text>
          <Text style={styles.diarySubTitle}>Tap a meal to open its nutrition details.</Text>
          {recentMeals.map((meal) => <TouchableOpacity
            key={meal.id}
            style={styles.diaryMealRow}
            onPress={() => setSelectedMeal(meal)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={`Open ${meal.dish_name || 'saved meal'} nutrition details`}
          >
            <View style={styles.diaryMealMain}>
              <Text style={styles.ingredientName} numberOfLines={1}>{meal.dish_name || 'Saved meal'}</Text>
              <Text style={styles.diaryMealMeta}>
                {(meal.meal_type || 'meal').toString().replace(/^./, (letter: string) => letter.toUpperCase())}
                {meal.logged_at ? ` · ${new Date(meal.logged_at).toLocaleDateString()}` : ''}
              </Text>
            </View>
            <Text style={styles.ingredientMeta}>{Number(meal.calories || 0)} kcal</Text>
            <ChevronRight size={18} color={Colors.textSecondary} />
          </TouchableOpacity>)}
        </View>}
      </ScrollView>

      <Modal visible={categoryPickerVisible} transparent animationType="fade" onRequestClose={() => setCategoryPickerVisible(false)}>
        <TouchableOpacity activeOpacity={1} style={styles.categoryModalOverlay} onPress={() => setCategoryPickerVisible(false)}>
          <View style={styles.categoryMenu}>
            <View style={styles.categoryMenuHeader}><Text style={styles.categoryMenuTitle}>Choose meal</Text><TouchableOpacity onPress={() => setCategoryPickerVisible(false)} accessibilityLabel="Close meal category menu"><X size={19} color={Colors.textSecondary} /></TouchableOpacity></View>
            {MEAL_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return <TouchableOpacity key={category} style={[styles.categoryOption, active && styles.categoryOptionActive]} onPress={() => { setSelectedCategory(category); setCategoryPickerVisible(false); }} accessibilityRole="button" accessibilityState={{ selected: active }}>
                <Text style={[styles.categoryOptionText, active && styles.categoryOptionTextActive]}>{category}</Text>
                {active && <Check size={18} color={Colors.primary} />}
              </TouchableOpacity>;
            })}
          </View>
        </TouchableOpacity>
      </Modal>

      <Modal
        visible={!!selectedMeal}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedMeal(null)}
      >
        <View style={styles.mealModalOverlay}>
          <View style={[styles.mealModalCard, { paddingBottom: Math.max(insets.bottom + 20, 28) }]}>
            <View style={styles.mealModalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.mealModalTitle}>{selectedMeal?.dish_name || 'Meal details'}</Text>
                <Text style={styles.diarySubTitle}>
                  {selectedMeal?.logged_at ? new Date(selectedMeal.logged_at).toLocaleString() : 'Saved food diary entry'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.mealModalClose}
                onPress={() => setSelectedMeal(null)}
                accessibilityRole="button"
                accessibilityLabel="Close meal details"
              >
                <X size={20} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.mealCaloriesCard}>
                <Text style={styles.mealCaloriesValue}>{Number(selectedMeal?.calories || 0)}</Text>
                <Text style={styles.mealCaloriesLabel}>KCAL</Text>
                <Text style={styles.mealPortionText}>Estimated portion · {Number(selectedMeal?.portion_grams || 0)} g</Text>
              </View>
              <View style={styles.mealMacroGrid}>
                <View style={styles.mealMacroCell}><Text style={styles.mealMacroValue}>{Number(selectedMeal?.protein_g || 0)} g</Text><Text style={styles.mealMacroLabel}>Protein</Text></View>
                <View style={styles.mealMacroCell}><Text style={styles.mealMacroValue}>{Number(selectedMeal?.carbs_g || 0)} g</Text><Text style={styles.mealMacroLabel}>Carbs</Text></View>
                <View style={styles.mealMacroCell}><Text style={styles.mealMacroValue}>{Number(selectedMeal?.fat_g || 0)} g</Text><Text style={styles.mealMacroLabel}>Fat</Text></View>
                <View style={styles.mealMacroCell}><Text style={styles.mealMacroValue}>{Number(selectedMeal?.fiber_g || 0)} g</Text><Text style={styles.mealMacroLabel}>Fiber</Text></View>
              </View>
              <View style={styles.mealDetailRows}>
                <View style={styles.nutrientRow}><Text style={styles.ingredientName}>Meal</Text><Text style={styles.ingredientMeta}>{(selectedMeal?.meal_type || 'meal').toString()}</Text></View>
                <View style={styles.nutrientRow}><Text style={styles.ingredientName}>Sugars</Text><Text style={styles.ingredientMeta}>{Number(selectedMeal?.sugars_g || 0)} g</Text></View>
                <View style={styles.nutrientRow}><Text style={styles.ingredientName}>Saturated fat</Text><Text style={styles.ingredientMeta}>{Number(selectedMeal?.saturated_fat_g || 0)} g</Text></View>
                <View style={styles.nutrientRow}><Text style={styles.ingredientName}>Sodium</Text><Text style={styles.ingredientMeta}>{Number(selectedMeal?.sodium_mg || 0)} mg</Text></View>
                <View style={styles.nutrientRow}><Text style={styles.ingredientName}>Cholesterol</Text><Text style={styles.ingredientMeta}>{Number(selectedMeal?.cholesterol_mg || 0)} mg</Text></View>
              </View>
              {!!selectedMeal?.health_tips && <Text style={styles.healthTip}>{selectedMeal.health_tips}</Text>}
              {mealIngredients(selectedMeal?.ingredients).length > 0 && <>
                <Text style={[styles.ingredientsTitle, { marginTop: 12 }]}>Ingredients</Text>
                {mealIngredients(selectedMeal?.ingredients).map((item: any, index: number) => <View key={`${item.name || 'ingredient'}-${index}`} style={styles.ingredientRow}>
                  <Text style={[styles.ingredientName, { flex: 1, marginRight: 8 }]} numberOfLines={1}>{item.name || 'Ingredient'}</Text>
                  <Text style={styles.ingredientMeta}>{Number(item.weight_g || 0)} g · {Number(item.calories || 0)} kcal</Text>
                </View>)}
              </>}
            </ScrollView>
            {!!selectedMeal && (
              <TouchableOpacity
                style={[styles.saveDiaryBtn, { marginTop: 12 }]}
                onPress={() => {
                  const m = selectedMeal;
                  setSelectedMeal(null);
                  setShareMealData({
                    mealType: String(m.meal_type || 'Meal'),
                    dishName: String(m.dish_name || 'Logged Meal'),
                    calories: Number(m.calories || 0),
                    proteinG: Number(m.protein_g || 0),
                    carbsG: Number(m.carbs_g || 0),
                    fatG: Number(m.fat_g || 0),
                    date: m.logged_at || new Date(),
                    items: mealIngredients(m.ingredients) as any,
                  });
                }}
                activeOpacity={0.85}
              >
                <Share2 size={18} color="#FFFFFF" />
                <Text style={styles.saveDiaryBtnText}>Share AVFIT Meal Card</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
      <MealShareCardModal
        visible={!!shareMealData}
        meal={shareMealData}
        onClose={() => setShareMealData(null)}
      />
    </View>
  );
}

const createStyles = () => ({
  diaryCard: { backgroundColor: Colors.surface, borderRadius: DesignTokens.radius.card, padding: DesignTokens.spacing.md, marginTop: DesignTokens.spacing.sm, borderWidth: 1, borderColor: Colors.borderSubtle },
  signInButton: { alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: Colors.primary },
  signInButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  diarySubTitle: { color: Colors.textSecondary, fontSize: 13, marginTop: 2 },
  diaryMealRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.borderSubtle },
  diaryMealMain: { flex: 1, minWidth: 0 },
  diaryMealMeta: { color: Colors.textSecondary, fontSize: 12, marginTop: 3 },
  mealModalOverlay: { flex: 1, backgroundColor: 'rgba(20, 13, 10, 0.55)', justifyContent: 'flex-end' },
  mealModalCard: { maxHeight: '88%', backgroundColor: Colors.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20 },
  mealModalHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  mealModalTitle: { fontSize: 21, lineHeight: 27, fontWeight: '900', color: Colors.textPrimary },
  mealModalClose: { width: 42, height: 42, borderRadius: 21, backgroundColor: Colors.surfaceWarm, alignItems: 'center', justifyContent: 'center', marginLeft: 12 },
  mealCaloriesCard: { backgroundColor: Colors.primarySoft, borderRadius: 20, padding: 18, alignItems: 'center', marginBottom: 14 },
  mealCaloriesValue: { fontSize: 42, fontWeight: '900', color: Colors.primary },
  mealCaloriesLabel: { color: Colors.textSecondary, fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  mealPortionText: { color: Colors.textSecondary, fontSize: 13, marginTop: 6 },
  mealMacroGrid: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 14 },
  mealMacroCell: { alignItems: 'center', backgroundColor: Colors.surfaceWarm, borderRadius: 14, padding: 10, minWidth: '23%' },
  mealMacroValue: { color: Colors.textPrimary, fontSize: 18, fontWeight: '800' },
  mealMacroLabel: { color: Colors.textSecondary, fontSize: 13, marginTop: 3 },
  mealDetailRows: { backgroundColor: Colors.surfaceWarm, borderRadius: 14, paddingHorizontal: 12 },
  nutrientRows: { marginTop: 12, marginBottom: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: Colors.borderSubtle },
  nutrientRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.borderSubtle },
  healthTip: { color: Colors.textSecondary, fontSize: 13, lineHeight: 19, backgroundColor: Colors.accentSoft, padding: 12, borderRadius: 14, marginVertical: 8 },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: DesignTokens.content.horizontal,
    paddingTop: 12,
    paddingBottom: 8,
  },
  screenTitle: {
    fontSize: 27,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primarySoft,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 14,
    gap: 4,
  },
  aiBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.primary,
  },
  scrollContent: {
    paddingHorizontal: DesignTokens.content.horizontal,
  },
  categoryDropdown: { minHeight: 58, marginVertical: 12, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 17, borderWidth: 1, borderColor: Colors.borderSubtle, backgroundColor: Colors.surface },
  categoryHint: { color: Colors.textMuted, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  categoryDropdownValue: { color: Colors.textPrimary, fontSize: 15, fontWeight: '800', marginTop: 3 },
  categoryModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.62)', justifyContent: 'center', padding: 24 },
  categoryMenu: { backgroundColor: Colors.surface, borderRadius: 22, borderWidth: 1, borderColor: Colors.borderSubtle, padding: 16 },
  categoryMenuHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 12, marginBottom: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.borderSubtle },
  categoryMenuTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: '900' },
  categoryOption: { minHeight: 50, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 13 },
  categoryOptionActive: { backgroundColor: Colors.primarySoft },
  categoryOptionText: { color: Colors.textPrimary, fontSize: 14, fontWeight: '700' },
  categoryOptionTextActive: { color: Colors.primary, fontWeight: '900' },
  cameraBox: {
    height: 250,
    backgroundColor: Colors.surfaceWarm,
    borderRadius: DesignTokens.radius.card,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  previewImage: {
    width: '100%',
    height: '100%',
    backgroundColor: Colors.primarySoft,
  },
  viewfinderCenter: {
    alignItems: 'center',
  },
  cameraIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  cameraPrompt: {
    fontSize: 15,
    color: Colors.textSecondary,
    fontWeight: '700',
  },
  scanningOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(28, 43, 34, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  scanningText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  reticleCorner: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderColor: 'rgba(255,255,255,0.75)',
  },
  reticleTL: { top: 18, left: 18, borderTopWidth: 2.5, borderLeftWidth: 2.5, borderTopLeftRadius: 8 },
  reticleTR: { top: 18, right: 18, borderTopWidth: 2.5, borderRightWidth: 2.5, borderTopRightRadius: 8 },
  reticleBL: { bottom: 18, left: 18, borderBottomWidth: 2.5, borderLeftWidth: 2.5, borderBottomLeftRadius: 8 },
  reticleBR: { bottom: 18, right: 18, borderBottomWidth: 2.5, borderRightWidth: 2.5, borderBottomRightRadius: 8 },
  captureBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.navbarActiveBadge,
    minHeight: 52,
    paddingVertical: 14,
    borderRadius: 999,
    gap: 6,
  },
  captureBtnText: {
    color: Colors.onWhitePill,
    fontSize: 14.5,
    fontWeight: '800',
  },
  galleryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    minHeight: 52,
    paddingVertical: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    gap: 6,
  },
  galleryBtnText: {
    color: Colors.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  resultCard: {
    backgroundColor: Colors.surface,
    borderRadius: DesignTokens.radius.card,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  dishHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  dishTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  dishSub: {
    fontSize: 11.5,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  confidencePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primarySoft,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
    gap: 4,
    marginLeft: 6,
  },
  confidenceText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: Colors.primary,
  },
  caloriesBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 18,
    marginBottom: 12,
    minHeight: 118,
    gap: 10,
  },
  segmentedMacroBar: {
    flexDirection: 'row',
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
    gap: 3,
    marginBottom: 12,
  },
  segmentedSlice: {
    height: '100%',
    borderRadius: 4,
  },
  calorieHeroCopy: { flex: 1, minWidth: 0 },
  portionControlRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  mealThumbnail: { width: 84, height: 96, borderRadius: 16, borderWidth: 3, borderColor: '#FFFFFF', flexShrink: 0 },
  ingredientCopy: { flex: 1, gap: 3 },
  ingredientCalories: { fontSize: 18, color: Colors.textPrimary, fontWeight: '900' },
  calorieUnit: { fontSize: 10, fontWeight: '700', color: Colors.textSecondary },
  proteinPill: { backgroundColor: Colors.accentSoft, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 8 },
  carbsPill: { backgroundColor: Colors.primarySoft, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 8 },
  fatPill: { backgroundColor: Colors.accentYellow, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 8 },
  portionText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.onAurora,
    minWidth: 42,
    textAlign: 'center',
  },
  portionBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(124, 98, 184, 0.24)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calorieBigNumber: {
    fontSize: 48,
    lineHeight: 52,
    fontWeight: '800',
    color: Colors.onAurora,
    letterSpacing: -2,
  },
  calorieLabel: {
    fontSize: 10.5,
    fontWeight: '900',
    color: Colors.textSecondary,
    letterSpacing: 1.4,
  },
  macroGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 7,
    marginBottom: 18,
  },
  macroBox: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  macroValue: {
    fontSize: 12,
    fontWeight: '900',
    color: Colors.textPrimary,
  },
  macroLabel: {
    fontSize: 9,
    color: Colors.textSecondary,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  fatValue: {
    color: '#2D211D',
  },
  fatLabel: {
    color: '#5E4E45',
  },
  ingredientsTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: Colors.textSecondary,
    marginBottom: 8,
    letterSpacing: 1.1,
  },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 54,
    paddingHorizontal: 12,
    marginBottom: 7,
    backgroundColor: Colors.surfaceWarm,
    borderRadius: 15,
  },
  ingredientName: {
    fontSize: 13,
    color: Colors.textPrimary,
    fontWeight: '700',
  },
  ingredientMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  saveDiaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    paddingVertical: 15,
    borderRadius: 999,
    gap: 8,
    marginTop: 18,
  },
  savedDiaryBtn: {
    backgroundColor: Colors.accent,
  },
  saveDiaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
});
