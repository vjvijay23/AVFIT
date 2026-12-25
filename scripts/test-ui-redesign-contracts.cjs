'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const cases = [];
function read(relative) { return fs.readFileSync(path.join(root, relative), 'utf8'); }
function check(id, title, expected, fn) {
  let actual = '';
  let passed = false;
  try { const value = fn(); passed = value === true; actual = passed ? 'Observed expected source/asset contract.' : String(value); }
  catch (error) { actual = error?.message || String(error); }
  cases.push({ id, title, expected, actual, status: passed ? 'Pass' : 'Fail' });
}
const pages = [
  ['P01','Welcome','src/screens/auth/AuthWelcomeScreen.tsx','AuthWelcome'],
  ['P02','Sign up','src/screens/auth/SignupScreen.tsx','Signup'],
  ['P03','Login','src/screens/auth/LoginScreen.tsx','Login'],
  ['P04','OTP verification','src/screens/auth/OtpVerificationScreen.tsx','OtpVerification'],
  ['P05','Set PIN','src/screens/auth/SetPinScreen.tsx','SetPin'],
  ['P06','Fitness onboarding','src/screens/onboarding/FitnessOnboardingScreen.tsx','FitnessOnboarding'],
  ['P07','Home dashboard','src/screens/DashboardScreen.tsx','Dashboard'],
  ['P08','Move tracker','src/screens/ActivityTrackerScreen.tsx','Activity'],
  ['P09','Live walking analyzer','src/modules/walking-analyzer/LiveWalkingAnalyzerScreen.tsx','LiveWalkingAnalyzer'],
  ['P10','Record activity','src/screens/activity/RecordActivityScreen.tsx','RecordActivity'],
  ['P11','Activity summary','src/screens/activity/ActivitySummaryScreen.tsx','ActivitySummary'],
  ['P12','Activity history/detail','src/screens/ActivityTrackerScreen.tsx','ActivityHistory'],
  ['P13','Train / exercise library','src/screens/ActivityTrackerScreen.tsx','Gym'],
  ['P14','Gym workout','src/screens/activity/GymWorkoutScreen.tsx','GymWorkout'],
  ['P15','Exercise details','src/screens/activity/GymWorkoutDetailScreen.tsx','GymWorkoutDetail'],
  ['P16','Food scanner','src/screens/FoodScannerScreen.tsx','FoodScanner'],
  ['P17','Nutrition diary','src/screens/DietPlanScreen.tsx','Diet'],
  ['P18','Diet plan','src/screens/DietPlanScreen.tsx','DietPlan'],
  ['P19','AI training plan','src/screens/DashboardScreen.tsx','Dashboard'],
  ['P20','Community','src/screens/CommunityScreen.tsx','Community'],
  ['P21','Achievements','src/screens/achievements/AchievementsScreen.tsx','Achievements'],
  ['P22','Profile and settings','src/screens/profile/ProfileEditScreen.tsx','ProfileEdit'],
];
const nav = read('src/navigation/RootNavigator.tsx');
for (const [id,label,relative,route] of pages) {
  const file = path.join(root,relative);
  check(`${id}-01`,`${label}: screen source exists`,relative,()=>fs.existsSync(file));
  const source = fs.existsSync(file) ? fs.readFileSync(file,'utf8') : '';
  check(`${id}-02`,`${label}: exports a renderable screen component`,'React component export',()=>/export\s+(?:default\s+)?(?:function|const)\s+[A-Za-z_$][\w$]*/.test(source));
  check(`${id}-03`,`${label}: route is registered in root navigation`,route,()=>new RegExp(`name=["']${route}["']`).test(nav));
  check(`${id}-04`,`${label}: uses shared theme or palette tokens`,'useThemeStyles, useTheme, or shared Colors',()=>/useThemeStyles|useTheme\(|Colors\./.test(source));
  check(`${id}-05`,`${label}: has actionable interaction controls`,'TouchableOpacity, Pressable, or onPress',()=>/(TouchableOpacity|Pressable|onPress)/.test(source));
  check(`${id}-06`,`${label}: supports scroll, list, keyboard-safe content, or modal flow`,'ScrollView, FlatList, SectionList, KeyboardAvoidingView, or Modal',()=>/(ScrollView|FlatList|SectionList|KeyboardAvoidingView|Modal)/.test(source));
  check(`${id}-07`,`${label}: exposes an accessible control name, role, or state`,'accessibilityLabel, accessibilityRole, or accessibilityState',()=>/accessibility(Label|Role|State)/.test(source));
}

const colors = read('src/theme/colors.ts');
const theme = read('src/theme/ThemeContext.tsx');
const food = read('src/screens/FoodScannerScreen.tsx');
const logo = read('src/components/common/AvfitLogo.tsx');
const app = JSON.parse(read('app.json')).expo;
const nativeColors = read('android/app/src/main/res/values/colors.xml');
const dashboard = read('src/screens/DashboardScreen.tsx');
const ai = read('src/components/dashboard/AITrainingCoachCard.tsx');
const brandChecks = [
  ['BRAND-01','Light palette uses a soft neutral canvas','#F6F4F2',()=>colors.includes('#F6F4F2')],
  ['BRAND-02','Light palette uses a clean near-white surface','#FFFDFC',()=>colors.includes('#FFFDFC')],
  ['BRAND-03','Coral is used as the primary action color','#CF6B56',()=>colors.includes('#CF6B56')],
  ['BRAND-04','Dark mode uses a deep ink canvas','#111013',()=>colors.includes('#111013')],
  ['BRAND-05','Sage green is retained as a supporting accent','#68A891',()=>colors.includes('#68A891')],
  ['BRAND-06','Dark mode uses Nouriq plum, coral, sage and ink colors','plum, coral, sage and ink',()=>/dark:/.test(colors)&&colors.includes('#9759B7')&&colors.includes('#68A891')],
  ['BRAND-07','System and explicit theme selection remain supported','system, light and dark',()=>/preference === 'system'/.test(theme)&&/setPreference/.test(theme)],
  ['BRAND-08','Reusable spacing and radius tokens are defined without geometry overrides','spacing and radius scale',()=>/spacing:\s*\{/.test(colors)&&/radius:\s*\{/.test(colors)&&!(/paddingHorizontal.*\+\s*\d/.test(theme))],
  ['BRAND-09','Screens define explicit touch sizes instead of mutated global geometry','screen-level touch target sizing',()=>/minHeight:\s*(?:4[8-9]|[5-9]\d)/.test(dashboard)],
  ['BRAND-10','Bottom navigation uses shared active and inactive tokens','theme palette nav tints',()=>/tabBarActiveTintColor:\s*Colors\.primary/.test(nav)&&/tabBarInactiveTintColor:\s*Colors\.textMuted/.test(nav)],
  ['BRAND-11','AVFIT logo uses its updated Nouriq-aligned brand mark','avfit-mountain-mark.png',()=>logo.includes('avfit-mountain-mark.png')],
  ['BRAND-12','Logo wordmark reads colors from shared theme tokens','primary and text tokens',()=>logo.includes('Colors.primary')&&logo.includes('Colors.textPrimary')],
  ['BRAND-13','Launcher icon asset is configured for Android and app shell','assets/icon.png',()=>app.icon==='./assets/icon.png'],
  ['BRAND-14','Adaptive icon uses a plum tile','#3A2E45 in app config',()=>app.android.adaptiveIcon.backgroundColor==='#3A2E45'],
  ['BRAND-15','App splash uses the updated mark and neutral canvas','assets/splash.png and neutral canvas',()=>app.splash?.image==='./assets/splash.png'&&app.splash?.backgroundColor==='#F6F4F2'],
  ['BRAND-16','Native Android adaptive launcher uses the plum tile','#3A2E45',()=>nativeColors.includes('<color name="iconBackground">#3A2E45</color>')],
  ['BRAND-17','Native Android splash uses the updated mark and neutral canvas','new splash resource and color',()=>fs.existsSync(path.join(root,'android/app/src/main/res/drawable-nodpi/avfit_splash_mark.png'))&&nativeColors.includes('<color name="splashscreen_background">#F6F4F2</color>')],
  ['BRAND-18','Food result groups date, meal type and dish identity before calories','editorial meal header ordering',()=>{const result=food.slice(food.indexOf('{/* Scanned Nutrition Results Card */}'));return result.indexOf('selectedCategory.toUpperCase()')<result.indexOf('scannedResult.dish_name')&&result.indexOf('scannedResult.dish_name')<result.indexOf('scannedResult.calories');}],
  ['BRAND-19','Food result leads with an oversized calorie hero','large number typography',()=>/fontSize:\s*52/.test(food)&&/ESTIMATED KCAL/.test(food)===false&&/CALORIES/.test(food)],
  ['BRAND-20','Food macros render as three compact named lozenges','protein, carbs and fats chips',()=>food.includes('proteinPill')&&food.includes('carbsPill')&&food.includes('fatPill')],
  ['BRAND-21','Food result has editorial ingredient heading','ON THE PLATE',()=>food.includes('ON THE PLATE')],
  ['BRAND-22','Meal photo is surfaced as a result thumbnail','mealThumbnail',()=>food.includes('styles.mealThumbnail')&&food.includes('selectedImageUri')],
  ['BRAND-23','Serving size remains adjustable from the result','plus/minus handlers',()=>food.includes('handleAdjustPortion(-50)')&&food.includes('handleAdjustPortion(50)')],
  ['BRAND-24','Saving a scan continues to use existing meal backend methods','createMeal and updateMeal',()=>food.includes('BackendApi.createMeal(meal)')&&food.includes('BackendApi.updateMeal(mealId, meal)')],
  ['BRAND-25','Macro estimate is still persisted with the selected meal category','mealType and macro fields',()=>food.includes('proteinG: scannedResult.protein_g')&&food.includes('mealType: selectedCategory')],
  ['BRAND-26','Meal category remains a dropdown selection','picker state and modal',()=>food.includes('setCategoryPickerVisible(true)')&&food.includes('MEAL_CATEGORIES.map')],
  ['BRAND-27','Food diary retains saved meal details interaction','selected meal details modal',()=>food.includes('setSelectedMeal(meal)')&&food.includes('mealModalCard')],
  ['BRAND-28','Macro lozenge uses protein label and value','PROTEIN label',()=>food.includes('>PROTEIN</Text>')&&food.includes('scannedResult.protein_g')],
  ['BRAND-29','Macro lozenge uses carbs label and value','CARBS label',()=>food.includes('>CARBS</Text>')&&food.includes('scannedResult.carbs_g')],
  ['BRAND-30','Macro lozenge uses fats label and value','FATS label',()=>food.includes('>FATS</Text>')&&food.includes('scannedResult.fat_g')],
  ['BRAND-31','App theme supports the user-selected mode at runtime','mode selection and saved preference',()=>theme.includes('setPreferenceState(next)')&&theme.includes('SecureStorage.setItemAsync')],
  ['BRAND-32','Food screen has explicit accessibility text for selecting meal type','meal category accessible action',()=>food.includes('Choose another category.')],
  ['BRAND-33','Dashboard activity summary adopts the reference daily-activity hierarchy','Daily activity header',()=>dashboard.includes('Daily activity')],
  ['BRAND-34','Dashboard metric rows no longer use the old small progress bars','number-first rows with activity rings',()=>!dashboard.includes('styles.activityTrackFill')&&dashboard.includes('ActivityHeartRings')],
  ['BRAND-35','Dashboard shows steps, active minutes and calories once in one summary','three distinct daily metrics',()=>dashboard.includes('label="Steps"')&&dashboard.includes('label="Active minutes"')&&dashboard.includes('label="Calories"')],
  ['BRAND-36','Daily step summary carries a visible steps unit','steps suffix',()=>dashboard.includes('suffix="steps"')],
  ['AI-01','Dashboard retains its interactive training recommendation widget','AITrainingCoachCard',()=>dashboard.includes('AITrainingCoachCard')],
  ['AI-02','AI training widget still retrieves its recommendation through the existing backend service','recommendation API call',()=>dashboard.includes('getTrainingRecommendation')],
];
for (const [id,title,expected,fn] of brandChecks) check(id,title,expected,fn);

function pngSize(relative) {
  const b=fs.readFileSync(path.join(root,relative));
  if (b.readUInt32BE(0)!==0x89504e47) throw new Error(`${relative}: invalid PNG signature`);
  return [b.readUInt32BE(16),b.readUInt32BE(20)];
}
for (const [id,file,size] of [['ASSET-01','assets/icon.png',1024],['ASSET-02','assets/adaptive-icon.png',1024],['ASSET-03','assets/avfit-mountain-mark.png',512],['ASSET-04','assets/splash.png',512]]) {
  check(id,`${file}: generated with expected dimensions`,`${size} x ${size}`,()=>{const d=pngSize(file);return d[0]===size&&d[1]===size;});
}
for (const [density,size] of [['mdpi',48],['hdpi',72],['xhdpi',96],['xxhdpi',144],['xxxhdpi',192]]) {
  const file=`android/app/src/main/res/mipmap-${density}/ic_launcher.png`;
  check(`ASSET-${density.toUpperCase()}-01`,`${density} launcher icon has expected density size`,`${size} x ${size}`,()=>{const d=pngSize(file);return d[0]===size&&d[1]===size;});
  check(`ASSET-${density.toUpperCase()}-02`,`${density} rounded launcher icon is present`,`${size} x ${size}`,()=>{const d=pngSize(file.replace('ic_launcher.png','ic_launcher_round.png'));return d[0]===size&&d[1]===size;});
  check(`ASSET-${density.toUpperCase()}-03`,`${density} adaptive foreground has expected safe-area canvas`,`${size*3} x ${size*3}`,()=>{const d=pngSize(file.replace('ic_launcher.png','ic_launcher_foreground.png'));return d[0]===size*3&&d[1]===size*3;});
}
check('BACKEND-01','Backend implementation files are not modified in this redesign','no backend paths in working diff',()=>{
  const changed=execFileSync('git',['diff','--name-only'],{cwd:root,encoding:'utf8'}).split(/\r?\n/).filter(Boolean);
  return !changed.some(p=>/^backend\//i.test(p)||/^src\/services\/backend/i.test(p));
});
check('NAV-01','Navigation source continues to use vector icon components','lucide-react-native or SVG icons',()=>/lucide-react-native|Svg/.test(nav));
check('PLAN-01','Test plan covers the complete screen inventory','22 screen IDs',()=>pages.every(p=>read('docs/APP_UI_REDESIGN_TEST_PLAN.md').includes(p[0])));

const result={suite:'AVFIT UI redesign source and asset contracts',type:'source/asset contract checks; device interaction cases are tracked separately',total:cases.length,passed:cases.filter(c=>c.status==='Pass').length,failed:cases.filter(c=>c.status==='Fail').length,cases};
console.log(JSON.stringify(result,null,2));
if(result.failed) process.exitCode=1;
