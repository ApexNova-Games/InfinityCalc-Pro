import type {
  AIProviderConfig,
  CosmicQuantity,
  PlatformEditionConfig,
  ThemeConfig,
} from './types';

export const APP_NAME = 'InfinityCalc Pro';
export const STUDIO_NAME = 'ApexNova Games';
export const APEXNOVA_AI_URL = 'https://apexnova-ai.ai.studio';
export const APEXNOVA_MUSIC_URL = 'https://apexnova-music.ai.studio';
export const SINGAPORE_AI_URL = 'https://singapore-ai.ai.studio';

export const APEXNOVA_APPS = [
  {
    id: 'apexnova-ai',
    name: 'ApexNova AI',
    subtitle: 'Full standalone AI assistant & chat workspace',
    url: APEXNOVA_AI_URL,
    badge: 'AI APP',
  },
  {
    id: 'apexnova-music',
    name: 'ApexNova Music',
    subtitle: 'AI music & audio experience by ApexNova',
    url: APEXNOVA_MUSIC_URL,
    badge: 'MUSIC',
  },
  {
    id: 'singapore-ai',
    name: 'Singapore AI',
    subtitle: 'Regional AI assistant & web app',
    url: SINGAPORE_AI_URL,
    badge: 'AI APP',
  },
] as const;

export const DEFAULT_FOUNDER_EMAIL = 'khamesravansh@gmail.com';
export const UPI_ID = 'surbhibardia@okaxis';
export const UPI_MERCHANT_NAME = 'ApexNova Games';
export const UPI_AMOUNT_INR = 199;
export const PRO_PRICE_USD = '$4.99';
export const PRO_PRICE_INR = '₹199';
export const FREE_DOWNLOAD_DIGIT_LIMIT = 50_000;
export const PREVIEW_DIGIT_LIMIT = 5_000;

export function buildUpiDeepLink(upiId: string = UPI_ID): string {
  return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(UPI_MERCHANT_NAME)}&am=${UPI_AMOUNT_INR}&cu=INR&tn=${encodeURIComponent('InfinityCalc Pro Lifetime Unlock')}`;
}

export const UPI_DEEP_LINK = buildUpiDeepLink(UPI_ID);

export const THEMES: ThemeConfig[] = [
  {
    id: 'obsidian',
    name: 'Obsidian Precision',
    subtitle: 'Architectural dark slate with sapphire focus',
    isPro: false,
    swatchBg: '#0C0E12',
    swatchSurface: '#171C24',
    swatchAccent: '#38BDF8',
  },
  {
    id: 'daylight',
    name: 'Pure Daylight',
    subtitle: 'Crisp drafting paper with cobalt ink',
    isPro: false,
    swatchBg: '#F4F6F9',
    swatchSurface: '#FFFFFF',
    swatchAccent: '#1D4ED8',
  },
  {
    id: 'gold',
    name: 'Sovereign Gold',
    subtitle: 'Brushed obsidian and champagne brass',
    isPro: true,
    swatchBg: '#0C0A08',
    swatchSurface: '#1A1610',
    swatchAccent: '#D4AF37',
  },
  {
    id: 'matrix',
    name: 'Cyberpunk Matrix',
    subtitle: 'Deep terminal black with phosphor emerald',
    isPro: true,
    swatchBg: '#050806',
    swatchSurface: '#0D1712',
    swatchAccent: '#22C55E',
  },
  {
    id: 'casio',
    name: 'Retro Casio',
    subtitle: 'Classic olive LCD readout and graphite keys',
    isPro: true,
    swatchBg: '#20242A',
    swatchSurface: '#C7CEB2',
    swatchAccent: '#D97706',
  },
];

export const AI_PROVIDERS: AIProviderConfig[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    keyUrl: 'https://aistudio.google.com/apikey',
    keyUrlLabel: 'Get key from Google AI Studio',
    placeholder: 'AIzaSy...',
    hint: 'Stored only in this browser. Proxied ephemerally via server.',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o', 'o3-mini'],
    keyUrl: 'https://platform.openai.com/api-keys',
    keyUrlLabel: 'Get key from OpenAI',
    placeholder: 'sk-...',
    hint: 'Stored only in this browser. Calls OpenAI directly from your device.',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    defaultModel: 'openrouter/free',
    models: [
      'openrouter/free',
      'google/gemini-2.5-flash',
      'openai/gpt-4o-mini',
      'deepseek/deepseek-r1:free',
    ],
    keyUrl: 'https://openrouter.ai/keys',
    keyUrlLabel: 'Get key from OpenRouter',
    placeholder: 'sk-or-v1-...',
    hint: 'Supports free community models via openrouter/free with your own key.',
  },
];

export const PLATFORM_EDITIONS: PlatformEditionConfig[] = [
  {
    id: 'web',
    name: 'Web Edition',
    shortName: 'Web',
    storeName: 'Web / Custom Domain',
    category: 'web',
    allowsExternalUPI: true,
    allowsItchKeyUnlock: false,
    bridgeLabel: 'Direct Web & UPI Checkout',
    bridgeHint: 'UPI QR (surbhibardia@okaxis) and instant deep-link payment active.',
    policyNote: 'Direct UPI checkout is enabled for Web & India users.',
    priceLabel: `${PRO_PRICE_USD} / ${PRO_PRICE_INR}`,
    isConsole: false,
  },
  {
    id: 'google-play',
    name: 'Google Play Store Edition',
    shortName: 'Google Play',
    storeName: 'Android TWA · Google Play Billing',
    category: 'mobile',
    allowsExternalUPI: false,
    allowsItchKeyUnlock: false,
    bridgeLabel: 'Digital Goods API / AndroidBilling Bridge',
    bridgeHint: 'Uses native Google Play Billing (window.AndroidBilling or getDigitalGoodsService).',
    policyNote:
      'External UPI payment links are hidden in the Google Play edition to comply with Play Billing policy.',
    priceLabel: `${PRO_PRICE_USD} / ${PRO_PRICE_INR} (Play Billing)`,
    isConsole: false,
  },
  {
    id: 'apple-store',
    name: 'Apple App Store Edition',
    shortName: 'App Store',
    storeName: 'iOS / iPadOS · StoreKit IAP',
    category: 'mobile',
    allowsExternalUPI: false,
    allowsItchKeyUnlock: false,
    bridgeLabel: 'Apple StoreKit / webkit.messageHandlers Bridge',
    bridgeHint: 'Routes unlocks through native StoreKit In-App Purchase and Restore Purchases.',
    policyNote:
      'External UPI payment links are hidden in the App Store edition to comply with Apple IAP guidelines.',
    priceLabel: `${PRO_PRICE_USD} (App Store IAP)`,
    isConsole: false,
  },
  {
    id: 'itch',
    name: 'itch.io Edition',
    shortName: 'itch.io',
    storeName: 'HTML5 Web / Desktop · itch.io',
    category: 'web',
    allowsExternalUPI: true,
    allowsItchKeyUnlock: true,
    bridgeLabel: 'itch.io Supporter Tip & License Key Unlock',
    bridgeHint: 'Compatible with itch.io embeds, supporter keys (APEX-...), and direct UPI checkout.',
    policyNote: 'Both itch.io supporter license key activation and direct UPI checkout are available.',
    priceLabel: `${PRO_PRICE_USD} Tip / Key`,
    isConsole: false,
  },
  {
    id: 'microsoft-store',
    name: 'Microsoft Store Edition',
    shortName: 'MS Store',
    storeName: 'Windows · Microsoft Store IAP',
    category: 'desktop',
    allowsExternalUPI: false,
    allowsItchKeyUnlock: false,
    bridgeLabel: 'Windows Store IAP Hook (msStoreIAP)',
    bridgeHint: 'Desktop keyboard shortcuts (Ctrl+Enter, Ctrl+K, F1-F4) enabled.',
    policyNote: 'Uses Microsoft Store add-on hook for Windows desktop builds.',
    priceLabel: `${PRO_PRICE_USD} (Windows Store)`,
    isConsole: false,
  },
  {
    id: 'console-switch',
    name: 'Nintendo Switch Edition',
    shortName: 'Switch',
    storeName: 'Nintendo eShop · Gamepad Mode',
    category: 'console',
    allowsExternalUPI: false,
    allowsItchKeyUnlock: false,
    bridgeLabel: 'Nintendo eShop Add-On Hook',
    bridgeHint: 'TV safe-zone margins and D-Pad / Pro Controller navigation active.',
    policyNote: 'Console builds require registered developer SDK wrappers; Gamepad API preview is active.',
    priceLabel: `${PRO_PRICE_USD} (eShop)`,
    isConsole: true,
    gamepadPrompts: {
      confirm: 'A',
      back: 'B',
      tabPrev: 'L',
      tabNext: 'R',
    },
  },
  {
    id: 'console-xbox',
    name: 'Xbox Edition',
    shortName: 'Xbox',
    storeName: 'Xbox Store · Gamepad Mode',
    category: 'console',
    allowsExternalUPI: false,
    allowsItchKeyUnlock: false,
    bridgeLabel: 'Xbox Store Durable Add-On Hook',
    bridgeHint: 'TV safe-zone margins and Xbox controller navigation active.',
    policyNote: 'Console builds require registered developer SDK wrappers; Gamepad API preview is active.',
    priceLabel: `${PRO_PRICE_USD} (Xbox Store)`,
    isConsole: true,
    gamepadPrompts: {
      confirm: 'A',
      back: 'B',
      tabPrev: 'LB',
      tabNext: 'RB',
    },
  },
  {
    id: 'console-ps',
    name: 'PlayStation Edition',
    shortName: 'PlayStation',
    storeName: 'PlayStation Store · Gamepad Mode',
    category: 'console',
    allowsExternalUPI: false,
    allowsItchKeyUnlock: false,
    bridgeLabel: 'PlayStation Store Add-On Hook',
    bridgeHint: 'TV safe-zone margins and DualSense navigation active.',
    policyNote: 'Console builds require registered developer SDK wrappers; Gamepad API preview is active.',
    priceLabel: `${PRO_PRICE_USD} (PS Store)`,
    isConsole: true,
    gamepadPrompts: {
      confirm: '✕',
      back: '○',
      tabPrev: 'L1',
      tabNext: 'R1',
    },
  },
];

export const GIANT_PRESETS = [
  { label: '2^1,000,000', expr: '2^1000000', hint: '301,030 exact digits' },
  { label: '100,000!', expr: '100000!', hint: '456,574 exact digits' },
  { label: 'pi(50,000)', expr: 'pi(50000)', hint: '50,000 exact digits of Pi' },
  { label: 'fib(100,000)', expr: 'fib(100000)', hint: '20,899 exact digits' },
  { label: '999^999', expr: '999^999', hint: '2,997 exact digits' },
  { label: 'choose(5000,2500)', expr: 'choose(5000,2500)', hint: '1,504 exact digits' },
  { label: '10^100000000', expr: '10^100000000', hint: 'Beyond RAM tower form' },
  { label: '25000!', expr: '25000!', hint: '100,322 exact digits' },
];

export const AI_SOLVER_EXAMPLES = [
  'What is the factorial of 10,000?',
  'Compute 2 raised to the power of 262,144',
  'How many ways can you choose 500 items from 1,000?',
  'Calculate the 50,000th Fibonacci number',
  'Generate the first 20,000 digits of Pi',
  'If bacteria double every minute for 10,000 minutes, how many are there?',
];

export const COSMIC_QUANTITIES: CosmicQuantity[] = [
  {
    id: 'earth-pop',
    label: 'Human population on Earth',
    description: 'Approximate living people globally (~8.2 billion).',
    exponent: 9.91,
    display: '8.2 × 10⁹',
  },
  {
    id: 'sand-earth',
    label: 'Grains of sand on Earth',
    description: 'All beaches, deserts, and seabeds combined.',
    exponent: 18.88,
    display: '7.5 × 10¹⁸',
  },
  {
    id: 'stars-universe',
    label: 'Stars in observable universe',
    description: 'Across roughly two trillion galaxies.',
    exponent: 23.3,
    display: '2 × 10²³',
  },
  {
    id: 'water-molecules-drop',
    label: 'Atoms in the human body',
    description: 'Mostly hydrogen, oxygen, and carbon atoms.',
    exponent: 27.85,
    display: '7 × 10²⁷',
  },
  {
    id: 'atoms-earth',
    label: 'Atoms inside planet Earth',
    description: 'Mostly iron, oxygen, silicon, and magnesium.',
    exponent: 50.12,
    display: '1.3 × 10⁵⁰',
  },
  {
    id: 'atoms-universe',
    label: 'Atoms in observable universe',
    description: 'Estimated total baryonic atoms within 46.5B light-years.',
    exponent: 80,
    display: '10⁸⁰',
  },
  {
    id: 'googol',
    label: 'One Googol',
    description: '1 followed by exactly 100 zeros.',
    exponent: 100,
    display: '10¹⁰⁰',
  },
  {
    id: 'chess-games',
    label: 'Shannon number (chess games)',
    description: 'Conservative lower bound of legal chess games.',
    exponent: 120,
    display: '10¹²⁰',
  },
  {
    id: 'planck-universe',
    label: 'Planck volumes in observable universe',
    description: 'Smallest meaningful cubes of space packed into the cosmos.',
    exponent: 185.6,
    display: '4 × 10¹⁸⁵',
  },
  {
    id: 'rsa-2048',
    label: '2048-bit RSA key space',
    description: 'Rough scale of a standard 2048-bit cryptographic integer.',
    exponent: 616.5,
    display: '2²⁰⁴⁸',
  },
];
