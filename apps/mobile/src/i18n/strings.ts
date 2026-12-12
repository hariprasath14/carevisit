import type { AppLanguage, SpokenLanguage } from '@carevisit/shared';
import type { PhoneSignInProblem } from '../lib/account';

/** Each language's own name, the same on every screen. */
export const languageNames: Record<AppLanguage, string> = {
  en: 'English',
  ta: 'தமிழ்',
  hi: 'हिन्दी',
};

export interface Strings {
  today: string;
  schedule: string;
  you: string;
  welcome: string;
  welcomeMore: string;
  email: string;
  password: string;
  show: string;
  hide: string;
  showPassword: string;
  hidePassword: string;
  forgot: string;
  forgotHelp: string;
  signIn: string;
  signingIn: string;
  signOut: string;
  signInProblems: Record<PhoneSignInProblem, string>;
  appLanguage: string;
  speakNotesIn: string;
  spoken: Record<SpokenLanguage, string>;
  visitsToday: (count: number) => string;
  scheduleSoon: string;
  loading: string;
  offline: string;
  loadFailed: string;
  tryAgain: string;
}

const en: Strings = {
  today: 'Today',
  schedule: 'Schedule',
  you: 'You',
  welcome: 'Good care starts at the door',
  welcomeMore: 'Sign in to see your visits.',
  email: 'Email',
  password: 'Password',
  show: 'Show',
  hide: 'Hide',
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  forgot: 'Forgot password?',
  forgotHelp: 'Call your agency. They can set a new password for you.',
  signIn: 'Sign in',
  signingIn: 'Signing in',
  signOut: 'Sign out',
  signInProblems: {
    wrong: 'That email or password is not right.',
    wait: 'Too many tries. Wait 15 minutes, then try again.',
    offline: 'No connection. Check your internet and try again.',
    other: 'Something went wrong. Try again.',
    office: 'This account is for office staff. Use the dashboard on a computer.',
  },
  appLanguage: 'App language',
  speakNotesIn: 'I speak my notes in',
  spoken: {
    'ta-IN': 'Tamil',
    'hi-IN': 'Hindi',
    'es-US': 'Spanish',
    'tl-PH': 'Tagalog',
    'en-US': 'English',
  },
  visitsToday: (count) =>
    count === 0 ? 'No visits today' : count === 1 ? '1 visit today' : `${count} visits today`,
  scheduleSoon: 'Your week will appear here.',
  loading: 'Loading your visits',
  offline: 'No connection. Check your internet and try again.',
  loadFailed: 'Your visits could not be loaded.',
  tryAgain: 'Try again',
};

// The Tamil and Hindi still need a check by a fluent reader.
const ta: Strings = {
  today: 'இன்று',
  schedule: 'அட்டவணை',
  you: 'நீங்கள்',
  welcome: 'நல்ல பராமரிப்பு வாசலில் தொடங்குகிறது',
  welcomeMore: 'உங்கள் வருகைகளைப் பார்க்க உள்நுழையவும்.',
  email: 'மின்னஞ்சல்',
  password: 'கடவுச்சொல்',
  show: 'காட்டு',
  hide: 'மறை',
  showPassword: 'கடவுச்சொல்லைக் காட்டு',
  hidePassword: 'கடவுச்சொல்லை மறை',
  forgot: 'கடவுச்சொல் மறந்துவிட்டதா?',
  forgotHelp: 'உங்கள் அலுவலகத்தை அழைக்கவும். அவர்கள் புதிய கடவுச்சொல் தருவார்கள்.',
  signIn: 'உள்நுழையவும்',
  signingIn: 'உள்நுழைகிறது',
  signOut: 'வெளியேறு',
  signInProblems: {
    wrong: 'மின்னஞ்சல் அல்லது கடவுச்சொல் தவறு.',
    wait: 'பல முறை முயன்றுவிட்டீர்கள். 15 நிமிடம் கழித்து மீண்டும் முயலவும்.',
    offline: 'இணைப்பு இல்லை. இணையத்தைச் சரிபார்த்து மீண்டும் முயலவும்.',
    other: 'ஏதோ தவறு நடந்தது. மீண்டும் முயலவும்.',
    office: 'இது அலுவலகப் பணியாளர்களுக்கான கணக்கு. கணினியில் டாஷ்போர்டைப் பயன்படுத்தவும்.',
  },
  appLanguage: 'செயலியின் மொழி',
  speakNotesIn: 'குறிப்புகளைப் பேசும் மொழி',
  spoken: {
    'ta-IN': 'தமிழ்',
    'hi-IN': 'இந்தி',
    'es-US': 'ஸ்பானிஷ்',
    'tl-PH': 'டகாலோக்',
    'en-US': 'ஆங்கிலம்',
  },
  visitsToday: (count) =>
    count === 0 ? 'இன்று வருகைகள் இல்லை' : count === 1 ? 'இன்று 1 வருகை' : `இன்று ${count} வருகைகள்`,
  scheduleSoon: 'உங்கள் வார அட்டவணை இங்கே தோன்றும்.',
  loading: 'உங்கள் வருகைகள் ஏற்றப்படுகின்றன',
  offline: 'இணைப்பு இல்லை. இணையத்தைச் சரிபார்த்து மீண்டும் முயலவும்.',
  loadFailed: 'உங்கள் வருகைகளை ஏற்ற முடியவில்லை.',
  tryAgain: 'மீண்டும் முயலவும்',
};

const hi: Strings = {
  today: 'आज',
  schedule: 'शेड्यूल',
  you: 'आप',
  welcome: 'अच्छी देखभाल दरवाज़े से शुरू होती है',
  welcomeMore: 'अपनी विज़िट देखने के लिए साइन इन करें।',
  email: 'ईमेल',
  password: 'पासवर्ड',
  show: 'दिखाएँ',
  hide: 'छिपाएँ',
  showPassword: 'पासवर्ड दिखाएँ',
  hidePassword: 'पासवर्ड छिपाएँ',
  forgot: 'पासवर्ड भूल गए?',
  forgotHelp: 'अपने ऑफ़िस को कॉल करें। वे आपको नया पासवर्ड देंगे।',
  signIn: 'साइन इन करें',
  signingIn: 'साइन इन हो रहा है',
  signOut: 'साइन आउट',
  signInProblems: {
    wrong: 'ईमेल या पासवर्ड सही नहीं है।',
    wait: 'बहुत बार कोशिश हो चुकी है। 15 मिनट बाद फिर कोशिश करें।',
    offline: 'कनेक्शन नहीं है। इंटरनेट जाँचें और फिर कोशिश करें।',
    other: 'कुछ गड़बड़ हो गई। फिर कोशिश करें।',
    office: 'यह खाता ऑफ़िस के कर्मचारियों के लिए है। कंप्यूटर पर डैशबोर्ड का इस्तेमाल करें।',
  },
  appLanguage: 'ऐप की भाषा',
  speakNotesIn: 'वॉइस नोट की भाषा',
  spoken: {
    'ta-IN': 'तमिल',
    'hi-IN': 'हिन्दी',
    'es-US': 'स्पेनिश',
    'tl-PH': 'टैगालॉग',
    'en-US': 'अंग्रेज़ी',
  },
  visitsToday: (count) => (count === 0 ? 'आज कोई विज़िट नहीं' : `आज ${count} विज़िट`),
  scheduleSoon: 'आपका पूरा हफ़्ता यहाँ दिखेगा।',
  loading: 'आपकी विज़िट लोड हो रही हैं',
  offline: 'कनेक्शन नहीं है। इंटरनेट जाँचें और फिर कोशिश करें।',
  loadFailed: 'आपकी विज़िट लोड नहीं हो सकीं।',
  tryAgain: 'फिर कोशिश करें',
};

export const strings: Record<AppLanguage, Strings> = { en, ta, hi };
