import movekitIndex from '../data/movekitIndex.json';

/** Exercise-guide service backed by MoveKit's 697-exercise 3D MP4 database + local coaching guides. */
const demoRequests = new Map<string, Promise<ExerciseDemo | null>>();

export type ExerciseDemo = {
  id: string;
  name: string;
  description?: string;
  instructions: string[];
  formCues: string[];
  commonMistakes: string[];
  breathing?: string;
  videos: { male?: string; female?: string };
  thumbnails: { male?: string; female?: string };
  frames?: string[];
};

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  return typeof value === 'string' ? [value] : [];
}

function findMovekitMatch(name: string): { id: string; name: string; poster?: string; preview?: string } | null {
  const list = Array.isArray(movekitIndex) ? (movekitIndex as Array<Record<string, any>>) : [];
  const target = normalize(name);
  if (!target) return null;
  const tokens = target.split(' ').filter((t) => t.length > 1);

  let best: Record<string, any> | null = null;
  let bestScore = 0;

  for (const item of list) {
    const itemName = normalize(String(item?.name || ''));
    const aliases = asStringList(item?.aliases).map(normalize);
    if (itemName === target || aliases.includes(target)) {
      best = item;
      bestScore = 10;
      break;
    }
    const searchable = [itemName, ...aliases].join(' ');
    const itemTokens = new Set(searchable.split(' '));
    const overlap = tokens.length ? tokens.filter((t) => itemTokens.has(t)).length / tokens.length : 0;
    const bonus = itemName.includes(target) || target.includes(itemName) ? 0.3 : 0;
    const score = overlap + bonus;
    if (score > bestScore && overlap >= 0.5) {
      bestScore = score;
      best = item;
    }
  }

  if (!best) return null;
  return {
    id: String(best.id || best.slug || ''),
    name: String(best.name || name),
    poster: typeof best.poster === 'string' ? best.poster : undefined,
    preview: typeof best.preview === 'string' ? best.preview : undefined,
  };
}

function buildLocalExerciseGuide(name: string): ExerciseDemo {
  const key = normalize(name);
  const presets: Array<{ match: RegExp; description: string; instructions: string[]; formCues: string[]; commonMistakes: string[]; breathing: string }> = [
    {
      match: /push.?up|chest press|bench press|fly/,
      description: 'Targets the chest, front shoulders, and triceps with controlled eccentric lowering.',
      instructions: [
        'Set your hands slightly wider than shoulder-width and brace your core and glutes.',
        'Lower with control for 2–3 seconds until your chest nears the floor or bar.',
        'Press forcefully back to full extension without locking elbows harshly.',
      ],
      formCues: ['Keep elbows at a 45° angle from your torso', 'Maintain a neutral spine and ribcage'],
      commonMistakes: ['Flaring elbows straight out to 90°', 'Letting lower back sag or hips drop'],
      breathing: 'Inhale as you lower; exhale strongly as you press up.',
    },
    {
      match: /squat|lunge|leg press|calf/,
      description: 'Builds lower-body strength across quads, glutes, hamstrings, and core stability.',
      instructions: [
        'Stand with feet shoulder-width apart and toes turned slightly outward.',
        'Sit hips back and bend knees while keeping your chest proud and heels planted.',
        'Drive through mid-foot and heels to stand tall at the top.',
      ],
      formCues: ['Track knees over your 2nd and 3rd toes', 'Brace core before descending'],
      commonMistakes: ['Knees caving inward on the ascent', 'Heels lifting off the floor'],
      breathing: 'Inhale deeply at the top, brace, and exhale past the sticking point.',
    },
    {
      match: /row|pull.?up|lat|deadlift|back/,
      description: 'Strengthens the upper/mid back, lats, rear delts, and posterior chain.',
      instructions: [
        'Hinge or grip firmly with a long, neutral spine and shoulders pulled down away from ears.',
        'Initiate the pull by squeezing your shoulder blades together.',
        'Pause briefly at peak contraction, then lower smoothly under control.',
      ],
      formCues: ['Lead with your elbows, not your wrists', 'Keep neck neutral throughout'],
      commonMistakes: ['Rounding the lower back', 'Using momentum or jerking the weight'],
      breathing: 'Exhale during the pull; inhale during the controlled return.',
    },
    {
      match: /plank|crunch|abs|core|twist/,
      description: 'Develops deep core stability, abdominal endurance, and spinal control.',
      instructions: [
        'Engage your abs by gently tucking your pelvis and bracing as if expecting a tap.',
        'Hold or move slowly through each rep without swinging your legs or neck.',
        'Keep steady tension in the midsection for the entire set.',
      ],
      formCues: ['Ribs tucked down toward pelvis', 'Smooth, controlled tempo'],
      commonMistakes: ['Holding breath during holds', 'Pulling on the neck during crunches'],
      breathing: 'Maintain rhythmic, shallow nasal inhales and steady exhales.',
    },
  ];
  const matched = presets.find((p) => p.match.test(key)) || {
    description: `Controlled strength movement for ${name} focusing on full range of motion and joint stability.`,
    instructions: [
      'Set up in a balanced stance with core braced and shoulders packed.',
      'Perform the working phase with crisp power and pause 1 second at peak tension.',
      'Lower smoothly over 2–3 seconds to keep tension on the target muscle.',
    ],
    formCues: ['Control the eccentric (lowering) phase', 'Keep posture tall and core braced'],
    commonMistakes: ['Rushing reps with momentum', 'Cutting range of motion short'],
    breathing: 'Exhale on exertion; inhale on the return phase.',
  };

  return {
    id: `local-${key.replace(/\s+/g, '-')}`,
    name,
    description: matched.description,
    instructions: matched.instructions,
    formCues: matched.formCues,
    commonMistakes: matched.commonMistakes,
    breathing: matched.breathing,
    videos: {},
    thumbnails: {},
    frames: [],
  };
}

async function fetchExerciseDemo(name: string): Promise<ExerciseDemo | null> {
  const localFallback = buildLocalExerciseGuide(name);
  const match = findMovekitMatch(name);

  return {
    ...localFallback,
    id: match?.id || localFallback.id,
    name: match?.name || localFallback.name,
    videos: match?.preview ? { male: match.preview, female: match.preview } : {},
    thumbnails: match?.poster ? { male: match.poster, female: match.poster } : {},
    frames: match?.poster ? [match.poster] : [],
  };
}

export function findExerciseDemo(name: string): Promise<ExerciseDemo | null> {
  const key = normalize(name);
  let request = demoRequests.get(key);
  if (!request) {
    request = fetchExerciseDemo(name).catch((error) => {
      demoRequests.delete(key);
      throw error;
    });
    demoRequests.set(key, request);
  }
  return request;
}
