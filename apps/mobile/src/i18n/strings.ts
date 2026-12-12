import type {
  AppLanguage,
  ConcernType,
  ReasonCode,
  ServiceType,
  SpokenLanguage,
} from '@carevisit/shared';
import type { CheckProblem } from '../lib/use-check';
import type { ReviewProblem } from '../lib/use-note-review';
import type { VoiceNoteProblem } from '../lib/use-voice-note';

/** "40 m", or "1.2 km" from a kilometre up. */
const inMetres = (metres: number, m: string, km: string): string =>
  metres < 1000 ? `${Math.round(metres)} ${m}` : `${(metres / 1000).toFixed(1)} ${km}`;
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
  checkIn: string;
  checkOut: string;
  checkInFrom: (time: string) => string;
  checkInClosed: string;
  close: string;
  distance: (metres: number) => string;
  finding: string;
  checkingIn: string;
  checkingOut: string;
  atDoor: (name: string) => string;
  checkedInAt: (time: string) => string;
  checkedOutAt: (time: string) => string;
  awayFrom: (distance: string, name: string) => string;
  youAreLate: (minutes: number) => string;
  tellWhyIn: string;
  tellWhyOut: string;
  reasons: Record<ReasonCode, (name: string) => string>;
  reasonComment: string;
  sendAndCheckIn: string;
  sendAndCheckOut: string;
  unticked: (count: number) => string;
  untickedMore: string;
  backToTasks: string;
  checkProblems: Record<CheckProblem, { title: string; more: string }>;
  openSettings: string;
  recordNote: string;
  howWas: (name: string) => string;
  /** What to talk about in a note. */
  howWasMore: string;
  speakIn: Record<SpokenLanguage, string>;
  tapToStart: string;
  tapToFinish: string;
  cancel: string;
  sendingNote: string;
  writingNote: string;
  yourNote: string;
  checkYourNote: string;
  isItRight: string;
  officeWillKnow: string;
  concerns: Record<ConcernType, string>;
  notRight: string;
  /** For a worry the caregiver took off. */
  willNotBeSent: (concern: string) => string;
  undo: string;
  saveNote: string;
  changeIt: string;
  changeYourNote: string;
  englishWillMatch: string;
  changeEnglish: string;
  onlyEnglish: string;
  doneChanging: string;
  noteNotSaved: Record<ReviewProblem, string>;
  noteSaved: string;
  savedForOffice: string;
  dayAndTime: (day: string, time: string) => string;
  noteNotFinished: string;
  noteInEnglish: string;
  whatYouSaid: string;
  recordAgain: string;
  noteProblems: Record<VoiceNoteProblem, { title: string; more: string }>;
  doneAt: (name: string) => string;
  tasksDone: (done: number, all: number) => string;
  reasonSent: string;
  nextIs: (name: string, time: string) => string;
  backToToday: string;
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
  checkIn: 'Check in',
  checkOut: 'Check out',
  checkInFrom: (time) => `You can check in from ${time}`,
  checkInClosed: 'The time for this visit is over. If you were there, call your office.',
  close: 'Close',
  distance: (metres) => inMetres(metres, 'm', 'km'),
  finding: 'Finding you',
  checkingIn: 'Checking you in',
  checkingOut: 'Checking you out',
  atDoor: (name) => `You’re at ${name}’s door`,
  checkedInAt: (time) => `Checked in at ${time}`,
  checkedOutAt: (time) => `Checked out at ${time}`,
  awayFrom: (distance, name) => `You’re ${distance} from ${name}’s door`,
  youAreLate: (minutes) => `You’re ${minutes} min late`,
  tellWhyIn: 'Tell the office why, and you can still check in.',
  tellWhyOut: 'Tell the office why, and you can still check out.',
  reasons: {
    client_elsewhere: (name) => `${name} is somewhere else today`,
    gps_wrong: () => 'My GPS is wrong',
    address_wrong: () => 'The address is wrong',
    transport_delay: () => 'Getting here took longer',
    previous_visit_ran_over: () => 'My last visit ran over',
    other: () => 'Something else',
  },
  reasonComment: 'More for the office (optional)',
  sendAndCheckIn: 'Send and check in',
  sendAndCheckOut: 'Send and check out',
  unticked: (count) => (count === 1 ? '1 task is not ticked' : `${count} tasks are not ticked`),
  untickedMore: 'You cannot tick tasks after you check out.',
  backToTasks: 'Back to the tasks',
  checkProblems: {
    denied: {
      title: 'CareVisit needs your location',
      more: 'It is used only when you check in or out. Allow it in your phone’s settings.',
    },
    off: { title: 'Location is off', more: 'Turn on location on your phone, then try again.' },
    not_found: {
      title: 'We could not find you',
      more: 'Go outside or near a window, then try again.',
    },
    offline: { title: 'No connection', more: 'Check your internet and try again.' },
    not_saved: {
      title: 'That was not saved',
      more: 'Try again. If it still does not work, call your office.',
    },
  },
  openSettings: 'Open settings',
  recordNote: 'Record a note',
  howWas: (name) => `How was ${name} today?`,
  howWasMore: 'Meals, mood, moving around, any pain.',
  speakIn: {
    'ta-IN': 'Speak in Tamil',
    'hi-IN': 'Speak in Hindi',
    'es-US': 'Speak in Spanish',
    'tl-PH': 'Speak in Tagalog',
    'en-US': 'Speak in English',
  },
  tapToStart: 'Tap to start',
  tapToFinish: 'Tap when you finish',
  cancel: 'Cancel',
  sendingNote: 'Sending',
  writingNote: 'Writing it down',
  yourNote: 'Your note',
  checkYourNote: 'Check your note',
  isItRight: 'Did we get that right?',
  officeWillKnow: 'The office will be told about:',
  concerns: {
    pain: 'Pain',
    fall: 'A fall',
    confusion: 'Confusion',
    eating_less: 'Eating less',
    other: 'Something else',
  },
  notRight: 'Not right',
  willNotBeSent: (concern) => `${concern}. Will not be sent`,
  undo: 'Undo',
  saveNote: 'Yes, save it',
  changeIt: 'Change it',
  changeYourNote: 'Change your note',
  englishWillMatch: 'We will update the English to match, then you can check it again.',
  changeEnglish: 'Change the English',
  onlyEnglish: 'Your own words stay as they are.',
  doneChanging: 'Done changing',
  noteNotSaved: {
    offline: 'No connection. Check your internet and try again.',
    not_saved: 'That was not saved. Try again.',
    changed: 'Your note has changed. Read it again before you save it.',
  },
  noteSaved: 'Note saved',
  savedForOffice: 'Saved for the office',
  dayAndTime: (day, time) => `${day} at ${time}`,
  noteNotFinished: 'Your note is not finished',
  noteInEnglish: 'In English, for the office',
  whatYouSaid: 'What you said',
  recordAgain: 'Record again',
  noteProblems: {
    denied: {
      title: 'CareVisit needs your microphone',
      more: 'It is used only while you record a note. Allow it in your phone’s settings.',
    },
    recorder: { title: 'The recording did not work', more: 'Try again.' },
    offline: {
      title: 'No connection',
      more: 'Your recording is still on your phone. Check your internet and try again.',
    },
    not_saved: {
      title: 'Your recording was not sent',
      more: 'It is still on your phone. Try again. If it still does not work, call your office.',
    },
    too_many: {
      title: 'Too many recordings today',
      more: 'Call your office and tell them about this visit.',
    },
    no_speech: {
      title: 'We could not hear you',
      more: 'Hold the phone closer and record again.',
    },
    service: {
      title: 'We could not write your note',
      more: 'What you said is safe. Try again in a minute.',
    },
  },
  doneAt: (name) => `All done at ${name}’s`,
  tasksDone: (done, all) => `${done} of ${all} tasks done`,
  reasonSent: 'Your reason was sent to the office.',
  nextIs: (name, time) => `Next is ${name} at ${time}`,
  backToToday: 'Back to today',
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
  checkIn: 'வந்துவிட்டேன்',
  checkOut: 'வருகையை முடி',
  checkInFrom: (time) => `${time} முதல் வருகையைத் தொடங்கலாம்`,
  checkInClosed: 'இந்த வருகையின் நேரம் முடிந்துவிட்டது. நீங்கள் அங்கே இருந்திருந்தால் அலுவலகத்தை அழைக்கவும்.',
  close: 'மூடு',
  distance: (metres) => inMetres(metres, 'மீ', 'கி.மீ'),
  finding: 'உங்கள் இடத்தைத் தேடுகிறோம்',
  checkingIn: 'வருகையைப் பதிவு செய்கிறோம்',
  checkingOut: 'வருகையை முடிக்கிறோம்',
  atDoor: (name) => `${name} வீட்டு வாசலில் இருக்கிறீர்கள்`,
  checkedInAt: (time) => `${time}-க்கு வருகை பதிவானது`,
  checkedOutAt: (time) => `${time}-க்கு வருகை முடிந்தது`,
  awayFrom: (distance, name) => `${name} வீட்டிலிருந்து ${distance} தொலைவில் இருக்கிறீர்கள்`,
  youAreLate: (minutes) => `${minutes} நிமிடம் தாமதமாக வந்திருக்கிறீர்கள்`,
  tellWhyIn: 'காரணத்தை அலுவலகத்துக்குச் சொன்னால் தொடரலாம்.',
  tellWhyOut: 'காரணத்தை அலுவலகத்துக்குச் சொன்னால் வருகையை முடிக்கலாம்.',
  reasons: {
    client_elsewhere: (name) => `${name} இன்று வேறு இடத்தில் இருக்கிறார்`,
    gps_wrong: () => 'என் GPS தவறாக உள்ளது',
    address_wrong: () => 'முகவரி தவறு',
    transport_delay: () => 'வர அதிக நேரம் ஆனது',
    previous_visit_ran_over: () => 'முந்தைய வருகை நீண்டுவிட்டது',
    other: () => 'வேறு காரணம்',
  },
  reasonComment: 'அலுவலகத்துக்கு மேலும் விவரம் (விரும்பினால்)',
  sendAndCheckIn: 'அனுப்பிவிட்டுத் தொடங்கு',
  sendAndCheckOut: 'அனுப்பிவிட்டு முடி',
  unticked: (count) => (count === 1 ? '1 பணி குறிக்கப்படவில்லை' : `${count} பணிகள் குறிக்கப்படவில்லை`),
  untickedMore: 'வருகையை முடித்த பிறகு பணிகளைக் குறிக்க முடியாது.',
  backToTasks: 'பணிகளுக்குத் திரும்பு',
  checkProblems: {
    denied: {
      title: 'உங்கள் இருப்பிடம் தேவை',
      more: 'வருகையைத் தொடங்கும்போதும் முடிக்கும்போதும் மட்டுமே பயன்படுத்துவோம். போன் அமைப்புகளில் அனுமதிக்கவும்.',
    },
    off: {
      title: 'இருப்பிடம் அணைக்கப்பட்டுள்ளது',
      more: 'போனில் இருப்பிடத்தை இயக்கி மீண்டும் முயலவும்.',
    },
    not_found: {
      title: 'உங்கள் இடத்தைக் கண்டறிய முடியவில்லை',
      more: 'வெளியே அல்லது ஜன்னல் அருகே சென்று மீண்டும் முயலவும்.',
    },
    offline: { title: 'இணைப்பு இல்லை', more: 'இணையத்தைச் சரிபார்த்து மீண்டும் முயலவும்.' },
    not_saved: {
      title: 'அது சேமிக்கப்படவில்லை',
      more: 'மீண்டும் முயலவும். அப்போதும் முடியாவிட்டால் அலுவலகத்தை அழைக்கவும்.',
    },
  },
  openSettings: 'அமைப்புகளைத் திற',
  recordNote: 'குறிப்பைப் பேசுங்கள்',
  howWas: (name) => `${name} இன்று எப்படி இருந்தார்?`,
  howWasMore: 'உணவு, மனநிலை, நடமாட்டம், வலி.',
  speakIn: {
    'ta-IN': 'தமிழில் பேசுங்கள்',
    'hi-IN': 'இந்தியில் பேசுங்கள்',
    'es-US': 'ஸ்பானிஷில் பேசுங்கள்',
    'tl-PH': 'டகாலோக்கில் பேசுங்கள்',
    'en-US': 'ஆங்கிலத்தில் பேசுங்கள்',
  },
  tapToStart: 'தொடங்கத் தட்டவும்',
  tapToFinish: 'முடித்ததும் தட்டவும்',
  cancel: 'ரத்து செய்',
  sendingNote: 'அனுப்புகிறோம்',
  writingNote: 'எழுதுகிறோம்',
  yourNote: 'உங்கள் குறிப்பு',
  checkYourNote: 'குறிப்பைச் சரிபாருங்கள்',
  isItRight: 'இது சரியாக உள்ளதா?',
  officeWillKnow: 'அலுவலகத்துக்குத் தெரிவிக்கப்படுவது:',
  concerns: {
    pain: 'வலி',
    fall: 'விழுந்தது',
    confusion: 'குழப்பம்',
    eating_less: 'குறைவாகச் சாப்பிடுவது',
    other: 'வேறு மாற்றம்',
  },
  notRight: 'சரியில்லை',
  willNotBeSent: (concern) => `${concern}. அனுப்பப்படாது`,
  undo: 'திரும்பச் சேர்',
  saveNote: 'சரி, சேமி',
  changeIt: 'மாற்று',
  changeYourNote: 'குறிப்பை மாற்றுங்கள்',
  englishWillMatch: 'ஆங்கிலக் குறிப்பையும் அதற்கேற்ப மாற்றுவோம். பிறகு மீண்டும் சரிபார்க்கலாம்.',
  changeEnglish: 'ஆங்கிலக் குறிப்பை மாற்று',
  onlyEnglish: 'உங்கள் சொந்த வார்த்தைகள் அப்படியே இருக்கும்.',
  doneChanging: 'மாற்றி முடித்தேன்',
  noteNotSaved: {
    offline: 'இணைப்பு இல்லை. இணையத்தைச் சரிபார்த்து மீண்டும் முயலவும்.',
    not_saved: 'சேமிக்கப்படவில்லை. மீண்டும் முயலவும்.',
    changed: 'உங்கள் குறிப்பு மாறியுள்ளது. மீண்டும் படித்த பிறகு சேமிக்கவும்.',
  },
  noteSaved: 'குறிப்பு சேமிக்கப்பட்டது',
  savedForOffice: 'அலுவலகத்துக்குச் சேமிக்கப்பட்டது',
  dayAndTime: (day, time) => `${day}, ${time}`,
  noteNotFinished: 'உங்கள் குறிப்பு முடியவில்லை',
  noteInEnglish: 'அலுவலகத்துக்கு, ஆங்கிலத்தில்',
  whatYouSaid: 'நீங்கள் சொன்னது',
  recordAgain: 'மீண்டும் பேசுங்கள்',
  noteProblems: {
    denied: {
      title: 'மைக்ரோஃபோன் அனுமதி தேவை',
      more: 'குறிப்பைப் பதிவு செய்யும்போது மட்டுமே பயன்படுத்துவோம். போன் அமைப்புகளில் அனுமதிக்கவும்.',
    },
    recorder: { title: 'பதிவு செய்ய முடியவில்லை', more: 'மீண்டும் முயலவும்.' },
    offline: {
      title: 'இணைப்பு இல்லை',
      more: 'உங்கள் பதிவு போனில் பத்திரமாக உள்ளது. இணையத்தைச் சரிபார்த்து மீண்டும் முயலவும்.',
    },
    not_saved: {
      title: 'உங்கள் பதிவு அனுப்பப்படவில்லை',
      more: 'அது போனில் உள்ளது. மீண்டும் முயலவும். அப்போதும் முடியாவிட்டால் அலுவலகத்தை அழைக்கவும்.',
    },
    too_many: {
      title: 'இன்று அதிகப் பதிவுகள் செய்துவிட்டீர்கள்',
      more: 'அலுவலகத்தை அழைத்து இந்த வருகையைப் பற்றிச் சொல்லுங்கள்.',
    },
    no_speech: {
      title: 'உங்கள் குரல் கேட்கவில்லை',
      more: 'போனை அருகில் வைத்து மீண்டும் பேசுங்கள்.',
    },
    service: {
      title: 'உங்கள் குறிப்பை எழுத முடியவில்லை',
      more: 'நீங்கள் சொன்னது பத்திரமாக உள்ளது. ஒரு நிமிடம் கழித்து மீண்டும் முயலவும்.',
    },
  },
  doneAt: (name) => `${name} வீட்டு வருகை முடிந்தது`,
  tasksDone: (done, all) => `${all} பணிகளில் ${done} முடிந்தன`,
  reasonSent: 'உங்கள் காரணம் அலுவலகத்துக்கு அனுப்பப்பட்டது.',
  nextIs: (name, time) => `அடுத்து ${name}, ${time}`,
  backToToday: 'இன்றைய பக்கத்துக்குச் செல்',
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
  checkIn: 'चेक इन करें',
  checkOut: 'चेक आउट करें',
  checkInFrom: (time) => `आप ${time} से चेक इन कर सकते हैं`,
  checkInClosed: 'इस विज़िट का समय खत्म हो गया है। अगर आप वहाँ थे, तो ऑफ़िस को फ़ोन करें।',
  close: 'बंद करें',
  distance: (metres) => inMetres(metres, 'मी', 'किमी'),
  finding: 'आपकी जगह ढूँढ रहे हैं',
  checkingIn: 'चेक इन हो रहा है',
  checkingOut: 'चेक आउट हो रहा है',
  atDoor: (name) => `आप ${name} के दरवाज़े पर हैं`,
  checkedInAt: (time) => `${time} पर चेक इन हो गया`,
  checkedOutAt: (time) => `${time} पर चेक आउट हो गया`,
  awayFrom: (distance, name) => `आप ${name} के घर से ${distance} दूर हैं`,
  youAreLate: (minutes) => `आपको ${minutes} मिनट की देरी हुई है`,
  tellWhyIn: 'ऑफ़िस को कारण बताएँ, फिर भी चेक इन हो जाएगा।',
  tellWhyOut: 'ऑफ़िस को कारण बताएँ, फिर भी चेक आउट हो जाएगा।',
  reasons: {
    client_elsewhere: (name) => `${name} आज कहीं और हैं`,
    gps_wrong: () => 'मेरा GPS गलत है',
    address_wrong: () => 'पता गलत है',
    transport_delay: () => 'पहुँचने में ज़्यादा समय लगा',
    previous_visit_ran_over: () => 'पिछली विज़िट लंबी चली',
    other: () => 'कुछ और',
  },
  reasonComment: 'ऑफ़िस के लिए और जानकारी (ज़रूरी नहीं)',
  sendAndCheckIn: 'भेजें और चेक इन करें',
  sendAndCheckOut: 'भेजें और चेक आउट करें',
  unticked: (count) => `${count} काम पर निशान नहीं है`,
  untickedMore: 'चेक आउट के बाद काम पर निशान नहीं लगा सकते।',
  backToTasks: 'काम की सूची पर वापस जाएँ',
  checkProblems: {
    denied: {
      title: 'आपकी लोकेशन चाहिए',
      more: 'इसका उपयोग सिर्फ़ चेक इन और चेक आउट के समय होता है। फ़ोन की सेटिंग में इसकी अनुमति दें।',
    },
    off: { title: 'लोकेशन बंद है', more: 'फ़ोन में लोकेशन चालू करें, फिर कोशिश करें।' },
    not_found: {
      title: 'आपकी जगह नहीं मिली',
      more: 'बाहर या खिड़की के पास जाएँ, फिर कोशिश करें।',
    },
    offline: { title: 'कनेक्शन नहीं है', more: 'इंटरनेट जाँचें और फिर कोशिश करें।' },
    not_saved: {
      title: 'यह सेव नहीं हुआ',
      more: 'फिर कोशिश करें। तब भी न हो, तो ऑफ़िस को फ़ोन करें।',
    },
  },
  openSettings: 'सेटिंग खोलें',
  recordNote: 'नोट रिकॉर्ड करें',
  howWas: (name) => `आज ${name} का हाल कैसा रहा?`,
  howWasMore: 'खाना, मूड, चलना-फिरना, कोई दर्द।',
  speakIn: {
    'ta-IN': 'तमिल में बोलें',
    'hi-IN': 'हिन्दी में बोलें',
    'es-US': 'स्पेनिश में बोलें',
    'tl-PH': 'टैगालॉग में बोलें',
    'en-US': 'अंग्रेज़ी में बोलें',
  },
  tapToStart: 'शुरू करने के लिए टैप करें',
  tapToFinish: 'पूरा होने पर टैप करें',
  cancel: 'रद्द करें',
  sendingNote: 'भेज रहे हैं',
  writingNote: 'लिख रहे हैं',
  yourNote: 'आपका नोट',
  checkYourNote: 'अपना नोट जाँचें',
  isItRight: 'क्या यह सही है?',
  officeWillKnow: 'ऑफ़िस को इसकी जानकारी दी जाएगी:',
  concerns: {
    pain: 'दर्द',
    fall: 'गिरना',
    confusion: 'उलझन',
    eating_less: 'कम खाना',
    other: 'कोई और बदलाव',
  },
  notRight: 'सही नहीं है',
  willNotBeSent: (concern) => `${concern}। नहीं भेजा जाएगा`,
  undo: 'वापस जोड़ें',
  saveNote: 'हाँ, सेव करें',
  changeIt: 'बदलें',
  changeYourNote: 'अपना नोट बदलें',
  englishWillMatch: 'अंग्रेज़ी नोट भी इसी के अनुसार बदलेगा। फिर आप उसे दोबारा जाँच सकते हैं।',
  changeEnglish: 'अंग्रेज़ी नोट बदलें',
  onlyEnglish: 'आपके अपने शब्द वैसे ही रहेंगे।',
  doneChanging: 'बदलाव पूरा',
  noteNotSaved: {
    offline: 'कनेक्शन नहीं है। इंटरनेट जाँचें और फिर कोशिश करें।',
    not_saved: 'सेव नहीं हुआ। फिर कोशिश करें।',
    changed: 'आपका नोट बदल गया है। सेव करने से पहले इसे फिर से पढ़ें।',
  },
  noteSaved: 'नोट सेव हो गया',
  savedForOffice: 'ऑफ़िस के लिए सेव हो गया',
  dayAndTime: (day, time) => `${day}, ${time}`,
  noteNotFinished: 'आपका नोट पूरा नहीं हुआ',
  noteInEnglish: 'ऑफ़िस के लिए, अंग्रेज़ी में',
  whatYouSaid: 'आपने जो कहा',
  recordAgain: 'फिर से रिकॉर्ड करें',
  noteProblems: {
    denied: {
      title: 'माइक्रोफ़ोन की अनुमति चाहिए',
      more: 'इसका उपयोग सिर्फ़ नोट रिकॉर्ड करते समय होता है। फ़ोन की सेटिंग में इसकी अनुमति दें।',
    },
    recorder: { title: 'रिकॉर्डिंग नहीं हो सकी', more: 'फिर कोशिश करें।' },
    offline: {
      title: 'कनेक्शन नहीं है',
      more: 'आपकी रिकॉर्डिंग फ़ोन में सुरक्षित है। इंटरनेट जाँचें और फिर कोशिश करें।',
    },
    not_saved: {
      title: 'आपकी रिकॉर्डिंग नहीं भेजी गई',
      more: 'वह फ़ोन में है। फिर कोशिश करें। तब भी न हो, तो ऑफ़िस को फ़ोन करें।',
    },
    too_many: {
      title: 'आज बहुत ज़्यादा रिकॉर्डिंग हो गईं',
      more: 'ऑफ़िस को फ़ोन करके इस विज़िट के बारे में बताएँ।',
    },
    no_speech: {
      title: 'आपकी आवाज़ सुनाई नहीं दी',
      more: 'फ़ोन पास रखें और फिर से रिकॉर्ड करें।',
    },
    service: {
      title: 'आपका नोट नहीं लिखा जा सका',
      more: 'आपने जो कहा वह सुरक्षित है। एक मिनट बाद फिर कोशिश करें।',
    },
  },
  doneAt: (name) => `${name} के यहाँ काम पूरा हुआ`,
  tasksDone: (done, all) => `${all} में से ${done} काम पूरे`,
  reasonSent: 'आपका कारण ऑफ़िस को भेज दिया गया।',
  nextIs: (name, time) => `अगली विज़िट ${name}, ${time}`,
  backToToday: 'आज पर वापस जाएँ',
  loading: 'आपकी विज़िट लोड हो रही हैं',
  offline: 'कनेक्शन नहीं है। इंटरनेट जाँचें और फिर कोशिश करें।',
  loadFailed: 'आपकी विज़िट लोड नहीं हो सकीं।',
  tryAgain: 'फिर कोशिश करें',
};

export const strings: Record<AppLanguage, Strings> = { en, ta, hi };
