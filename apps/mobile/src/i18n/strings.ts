import type { AppLanguage, ServiceType, SpokenLanguage } from '@carevisit/shared';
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
  /** `hour` is from 0 to 23. */
  greeting: (hour: number, name: string) => string;
  startsIn: (minutes: number) => string;
  lateBy: (minutes: number) => string;
  nextVisit: string;
  /** Shown while the caregiver is with a client, such as "With Robert since 8:58". */
  withClient: (name: string) => string;
  since: (time: string) => string;
  laterToday: string;
  finished: string;
  missed: string;
  allDone: string;
  dayOff: string;
  thisWeek: string;
  nextWeek: string;
  /** Monday first. */
  weekdays: readonly [string, string, string, string, string, string, string];
  back: string;
  services: Record<ServiceType, string>;
  directions: string;
  goodToKnow: string;
  whatToDo: string;
  /** Task names by key. A task that is not here shows the office's own words. */
  tasks: Partial<Record<string, string>>;
  taskDone: string;
  taskNotDone: string;
  taskNotSaved: string;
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
  greeting: (hour, name) =>
    `${hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}, ${name}`,
  startsIn: (minutes) => (minutes > 0 ? `Starts in ${minutes} min` : 'Starts now'),
  lateBy: (minutes) => `${minutes} min late`,
  nextVisit: 'Next visit',
  withClient: (name) => `With ${name}`,
  since: (time) => `since ${time}`,
  laterToday: 'Later today',
  finished: 'Finished',
  missed: 'Missed',
  allDone: 'You’re done for today',
  dayOff: 'No visits. Enjoy your day.',
  thisWeek: 'This week',
  nextWeek: 'Next week',
  weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  back: 'Back',
  services: {
    personal_care: 'Personal care',
    companion_care: 'Companion care',
    meal_help: 'Meal help',
  },
  directions: 'Directions',
  goodToKnow: 'Good to know',
  whatToDo: 'What to do',
  tasks: {
    bath: 'Help with bath',
    meal: 'Make breakfast',
    walk: 'Short walk',
    medicine: 'Remind about medicine',
  },
  taskDone: 'Done',
  taskNotDone: 'Not done',
  taskNotSaved: 'That was not saved. Check your internet and try again.',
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
  greeting: (hour, name) =>
    `${hour < 12 ? 'காலை வணக்கம்' : hour < 17 ? 'மதிய வணக்கம்' : 'மாலை வணக்கம்'}, ${name}`,
  startsIn: (minutes) => (minutes > 0 ? `${minutes} நிமிடத்தில் தொடங்கும்` : 'இப்போது தொடங்குகிறது'),
  lateBy: (minutes) => `${minutes} நிமிடம் தாமதம்`,
  nextVisit: 'அடுத்த வருகை',
  withClient: (name) => `${name} உடன்`,
  since: (time) => `${time} முதல்`,
  laterToday: 'இன்று பிறகு',
  finished: 'முடிந்தவை',
  missed: 'தவறியவை',
  allDone: 'இன்றைய வருகைகள் முடிந்தன',
  dayOff: 'வருகைகள் இல்லை. நன்றாக ஓய்வெடுங்கள்.',
  thisWeek: 'இந்த வாரம்',
  nextWeek: 'அடுத்த வாரம்',
  weekdays: ['தி', 'செ', 'பு', 'வி', 'வெ', 'ச', 'ஞா'],
  back: 'பின்செல்',
  services: {
    personal_care: 'தனிப்பட்ட பராமரிப்பு',
    companion_care: 'துணைப் பராமரிப்பு',
    meal_help: 'உணவு உதவி',
  },
  directions: 'வழி',
  goodToKnow: 'தெரிந்துகொள்ள',
  whatToDo: 'செய்ய வேண்டியவை',
  tasks: {
    bath: 'குளிக்க உதவி',
    meal: 'காலை உணவு',
    walk: 'சிறு நடை',
    medicine: 'மருந்து நினைவூட்டல்',
  },
  taskDone: 'முடிந்தது',
  taskNotDone: 'முடியவில்லை',
  taskNotSaved: 'அது சேமிக்கப்படவில்லை. இணையத்தைச் சரிபார்த்து மீண்டும் முயலவும்.',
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
  greeting: (hour, name) => `${hour < 12 ? 'सुप्रभात' : hour < 17 ? 'नमस्ते' : 'शुभ संध्या'}, ${name}`,
  startsIn: (minutes) => (minutes > 0 ? `${minutes} मिनट में शुरू` : 'अभी शुरू'),
  lateBy: (minutes) => `${minutes} मिनट की देरी`,
  nextVisit: 'अगली विज़िट',
  withClient: (name) => `${name} के साथ`,
  since: (time) => `${time} से`,
  laterToday: 'आज बाद में',
  finished: 'पूरी हुई',
  missed: 'छूटी हुई',
  allDone: 'आज की सभी विज़िट पूरी हुईं',
  dayOff: 'कोई विज़िट नहीं। दिन का आनंद लें।',
  thisWeek: 'इस हफ़्ते',
  nextWeek: 'अगले हफ़्ते',
  weekdays: ['सो', 'मं', 'बु', 'गु', 'शु', 'श', 'र'],
  back: 'वापस',
  services: {
    personal_care: 'व्यक्तिगत देखभाल',
    companion_care: 'साथ और देखभाल',
    meal_help: 'खाने में मदद',
  },
  directions: 'रास्ता',
  goodToKnow: 'ध्यान रखें',
  whatToDo: 'क्या करना है',
  tasks: {
    bath: 'नहाने में मदद',
    meal: 'नाश्ता बनाना',
    walk: 'थोड़ी सैर',
    medicine: 'दवा की याद दिलाना',
  },
  taskDone: 'हो गया',
  taskNotDone: 'नहीं हुआ',
  taskNotSaved: 'यह सेव नहीं हुआ। इंटरनेट जाँचें और फिर कोशिश करें।',
  loading: 'आपकी विज़िट लोड हो रही हैं',
  offline: 'कनेक्शन नहीं है। इंटरनेट जाँचें और फिर कोशिश करें।',
  loadFailed: 'आपकी विज़िट लोड नहीं हो सकीं।',
  tryAgain: 'फिर कोशिश करें',
};

export const strings: Record<AppLanguage, Strings> = { en, ta, hi };
