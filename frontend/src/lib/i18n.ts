import type { CaseEvent, DocSummary, Outcome, OutcomeKey } from "./types";
import { formatDate, formatINR, parseDate } from "./utils";

export type Lang = "en" | "hi" | "mr";

export const LANGUAGES: { code: Lang; label: string; short: string; htmlLang: string }[] = [
  { code: "en", label: "English", short: "EN", htmlLang: "en" },
  { code: "hi", label: "हिंदी", short: "हिं", htmlLang: "hi" },
  { code: "mr", label: "मराठी", short: "मर", htmlLang: "mr" },
];

type Dict = Record<string, string>;

const en: Dict = {
  demo: "Synthetic demo · no real bank or police records",
  caseRef: "Case {number}",
  language: "Language",
  signOut: "Sign out",
  switchPersona: "Switch persona",
  notifications: "Notifications",
  retry: "Try again",
  loadErrorTitle: "We could not load your case",
  loadErrorBody: "This may be a temporary connection problem. Your hold and documents are not affected.",
  loading: "Loading your case…",

  titleActive: "Money on hold in your account",
  titlePartial: "Part of your money has been released",
  titleResolved: "Your hold has been released",
  asOf: "Updated {date}",
  onHold: "On hold",
  usableNow: "Usable now",
  totalBalance: "Total balance",
  balanceSplit: "How your {total} balance is split",
  holdReleased: "Hold released",
  holdActive: "Hold active",
  holdEscalated: "With police for direction",
  accountMasked: "Account {number}",

  whyTitle: "Why this money is on hold",
  whyFallback:
    "The bank traced {amount} credited to your account on {date} to a cyber fraud reported to the police. The bank must hold this amount until it checks your proof.",
  orderedBy: "Ordered by",
  holdPlacedOn: "Hold placed on {date}",
  notFinding: "A hold is not a finding that you did anything wrong.",

  todoTitle: "What to do now",
  todoUploadTitle: "Send your proof to the bank",
  todoUploadBody:
    "Upload the invoice, delivery record, chat screenshot and bank statement below. Send what you have — you can add more later.",
  todoUploadCta: "Upload proof",
  todoUploadOverdueTitle: "Your reply date has passed — send your proof now",
  todoUploadOverdueBody:
    "You can still upload proof and the bank will review it. Sending it now helps avoid further delay.",
  todoWaitTitle: "The bank is reviewing your proof",
  todoWaitBody:
    "You do not need to do anything right now. The bank must record its decision by {date} ({days}). The reason will appear on this page in your language.",
  todoWaitNeutralTitle: "The bank is reviewing this case",
  todoWaitNeutralBody:
    "You do not need to do anything right now. The bank must record its decision by {date} ({days}). The reason will appear on this page in your language.",
  todoDecisionOverdueTitle: "The bank’s decision date has passed",
  todoDecisionOverdueBody:
    "The planned decision date was {date}. You do not need to do anything. The bank must decide as soon as possible, and the hold cannot continue past {maxDate} without a police direction.",
  todoEndTitle: "The hold ends by {date}",
  todoEndBody:
    "If the bank has not made a decision by then, the hold cannot continue after that date unless the police direct it to continue. You can still upload proof if you have not already.",
  todoPoliceBody:
    "The police have directed that the hold continue until {date}. You do not need to do anything now. Upload any proof you have so the bank can review it.",
  todoNoActionTitle: "No action needed",
  todoNoActionBody: "The hold has been released. The money is back in your usable balance.",
  todoPartialTitle: "Part of your money has been released",
  todoPartialBody:
    "{amount} has been released so far. The bank is still reviewing the rest of the hold. Read the reason below and upload any proof that is still missing.",

  progressTitle: "Progress",
  stepHold: "Hold placed",
  stepReply: "Your reply",
  stepDecision: "Bank decision",
  stepEnd: "Hold ends",
  stepNow: "Now",
  stepDone: "Done",
  stepNext: "Next",
  stepPlacedOn: "Placed on {date}",
  stepReplyDone: "Received on {date}",
  stepReplyDue: "Due {date}",
  stepReplyOverdue: "Was due {date}",
  stepNoReplyClosed: "Closed when the bank decided",
  stepDecisionDone: "Recorded on {date}",
  stepDecisionReviewing: "In review",
  stepDecisionWait: "After your reply",
  stepDecisionOverdue: "Overdue since {date}",
  stepEndReleased: "Money released on {date}",
  stepEndPartial: "{amount} released so far",
  stepEndContinues: "Hold continues",
  stepEndWait: "By {date}",

  decisionsTitle: "Decisions and reasons",
  decisionFromBank: "Decision by the bank",
  decisionFromPolice: "Direction from the police",
  reasonBank: "Reason recorded by the bank",
  reasonPolice: "Reason recorded by the police",
  reasonGeneric: "Reason recorded",
  amountReleased: "Amount released",
  decidedBy: "Decided by {name}",
  directedBy: "Directed by {name}",
  onDate: "On {date}",
  shownInEnglish: "This reason is shown in English because a {language} version was not recorded.",
  earlierDecisions: "Earlier decisions ({count})",
  noReason: "No reason was recorded.",

  datesTitle: "Important dates",
  dlResponse: "Your reply due",
  dlDecision: "Bank decision due",
  dlMaxHold: "Maximum hold date",
  dlResponseHelp: "Send your proof by this date so the bank can review it.",
  dlDecisionHelp: "The bank aims to record its decision by this date.",
  dlMaxHoldHelp:
    "Without a police direction, the hold cannot continue after this date.",
  stCompleted: "Done",
  stOverdue: "Overdue",
  stDueSoon: "Due soon",
  stUpcoming: "Upcoming",
  daysOverdueOne: "by {n} day",
  daysOverdueMany: "by {n} days",
  daysLeftOne: "in {n} day",
  daysLeftMany: "in {n} days",
  completedOn: "Completed {date}",
  dueOn: "Due {date}",
  overdueSince: "Was due {date}",
  releasedOnDeadline: "Released on {date}",
  closedWithDecision: "Closed with the decision on {date}",

  proofTitle: "Your proof",
  proofIntro:
    "Upload what you have. Each file is read automatically to check the amount and date, and a person at the bank reviews the original before any decision.",
  proofRequired: "Required",
  proofSuggested: "Helps the review",
  proofUploaded: "Uploaded",
  proofNotUploaded: "Not uploaded yet",
  proofNotesTitle: "Notes from the automatic reading",
  proofMissingRequired: "Still needed",
  proofMissingSuggested: "Useful if you have it",
  cat_proof_invoice: "Invoice from the supplier",
  cat_proof_delivery: "Delivery or service-completion record",
  cat_proof_chat: "Chat screenshot showing the order",
  cat_statement: "Bank statement showing the credit",
  catProofHeading: "Required proof",
  catOptionalHeading: "Also helps",

  uploadWhat: "What are you uploading?",
  uploadHelp_proof_invoice: "The bill the supplier sent you for the goods or services.",
  uploadHelp_proof_delivery: "Proof that the goods arrived or the work was finished — delivery note, challan or receipt.",
  uploadHelp_proof_chat: "Screenshot of the order or payment conversation with the buyer or supplier.",
  uploadHelp_statement: "A CSV or PDF statement that shows the credit in your account.",
  uploadChoose: "Choose a file",
  uploadDrop: "or drag and drop it here",
  uploadTypes: "PDF, JPG, PNG or CSV · up to 10 MB",
  uploadSelected: "Selected file",
  uploadRemove: "Remove file",
  uploadSubmit: "Upload proof",
  uploading: "Uploading and reading…",
  uploadProgress: "Your file is being uploaded and read automatically.",
  uploadSuccessTitle: "Proof uploaded",
  uploadSuccessBody: "The bank can now review this document. It is listed below with the automatic reading.",
  uploadErrNoFile: "Choose a file to upload first.",
  uploadErrCategory: "Choose what you are uploading.",
  uploadErrType: "This type of file is not accepted. Upload a PDF, JPG, PNG or CSV file that matches its contents.",
  uploadErrSize: "That file is too large. The limit is 10 MB.",
  uploadErrEmpty: "That file is empty. Choose another file.",
  uploadErrGeneric: "The upload did not finish. Check your connection and try again.",
  dropActive: "Drop the file to select it",

  docAutomated: "Automatic reading",
  docAutomatedDisclaimer:
    "An automatic reading helps the bank review faster. It does not decide anything, and a person at the bank checks the original.",
  readingImageFallback:
    "This image arrived, but the automatic reader could not read text from it. A reviewer can read the original file.",
  checkAmount: "Amount",
  checkDate: "Date",
  checkMatch: "Matches the hold",
  checkAmountMismatch: "A different amount was found",
  checkAmountNotFound: "Amount not found in the reading",
  checkDateMatch: "Matches the credit date",
  checkDateMismatch: "A different date was found",
  checkDateNotFound: "Date not found in the reading",
  checkExpectedAmount: "Amount on hold: {value}",
  checkFoundAmounts: "Amounts read: {value}",
  checkExpectedDate: "Credit date: {value}",
  checkFoundDates: "Dates read: {value}",
  flagInjection:
    "This file contains text that looks like an instruction to the reader. It was treated only as evidence and was not followed.",
  flagJudgement:
    "Part of the automatic reading looked like a judgement, so it was left out. Only facts were kept.",
  flagOther: "Reviewer note: {message}",
  docOriginalReading: "Show the automatic reading text (English)",
  docHideReading: "Hide the automatic reading text",
  docModel: "Read by {model}",
  docOpen: "Open original",
  docSha: "File fingerprint (SHA-256)",
  docFlagsTitle: "Reviewer alerts",
  openDocA11y: "Open original file {name}",
  viewerTitle: "Original document",
  viewerLoading: "Opening the original file…",
  viewerError: "The original file could not be shown here. Try downloading it.",
  viewerDownload: "Download",
  viewerClose: "Close",
  viewerUnavailable: "Preview is not available for this file type in the browser.",
  viewerNewTab: "Open in new tab",
  viewerText: "Text in the file",

  yourDocsTitle: "Documents you have sent",
  yourDocsEmpty: "You have not sent any documents yet. Use the form above to add the first one.",
  yourDocsEmptyResolved: "No documents were uploaded for this case.",
  uploadedOn: "Uploaded {date}",
  docStatusAnalyzed: "Read automatically",
  docStatusUploaded: "Received",

  timelineTitle: "What has happened so far",
  timelineEmpty: "No activity yet. Events will appear here as your case moves forward.",
  evHoldPlaced: "A hold of {amount} was placed on your account.",
  evProofUploaded: "You uploaded a document: {label}.",
  evReplyRecorded: "Your reply was recorded. The bank can now review your proof.",
  evDecisionRelease: "The bank decided to release the hold in full.",
  evDecisionPartial: "The bank decided to release {amount} from the hold.",
  evDecisionContinue: "The bank decided to continue the hold.",
  evDecisionEscalate: "The bank sent the case for police review.",
  evPoliceDirection: "The police directed that the hold continue. The reason is under “Decisions and reasons”.",
  evGeneric: "An update was added to your case.",

  footerNote: "Synthetic demo data. No real bank or police records are used.",
  privacyNote: "This page shows only your account and your case.",
  lastUpdated: "Last updated {time}",

  notifTitle: "Notifications",
  notifMarkAll: "Mark all as read",
  notifEmpty: "You’re all caught up. Reminders will appear here when a date is near.",
  notifError: "Reminders could not be loaded.",
  notifResponseDue: "Send your proof",
  notifResponseOverdue: "Your reply is overdue",
  notifDecisionDue: "The bank must decide soon",
  notifDecisionOverdue: "Decision date has passed",
  notifResponseBody: "For case {case}, your reply is {when} ({date}).",
  notifDecisionBody: "The bank’s decision on case {case} is {when} (planned date {date}).",
  whenOverdue1: "overdue by 1 day",
  whenOverdueN: "overdue by {n} days",
  whenDue0: "due today",
  whenDue1: "due tomorrow",
  whenDueN: "due in {n} days",
  releasedSoFar: "Released so far: {amount}",
  resolvedProofNote: "The hold has been released, so you do not need to upload more proof.",
  proofStatusReady: "Ready for review",
  proofStatusNeedsMore: "More proof needed",
  proofStatusNotStarted: "No proof sent yet",
};

const hi: Dict = {
  demo: "सिंथेटिक डेमो · कोई वास्तविक बैंक या पुलिस रिकॉर्ड नहीं",
  caseRef: "केस {number}",
  language: "भाषा",
  signOut: "साइन आउट",
  switchPersona: "परसोना बदलें",
  notifications: "सूचनाएँ",
  retry: "फिर कोशिश करें",
  loadErrorTitle: "हम आपका केस लोड नहीं कर सके",
  loadErrorBody: "यह अस्थायी कनेक्शन समस्या हो सकती है। आपके होल्ड और दस्तावेज़ों पर इसका असर नहीं है।",
  loading: "आपका केस लोड हो रहा है…",

  titleActive: "आपके खाते में रोकी गई राशि",
  titlePartial: "आपकी कुछ राशि जारी कर दी गई है",
  titleResolved: "आपका होल्ड जारी कर दिया गया है",
  asOf: "{date} को अपडेट किया गया",
  onHold: "रोकी गई राशि",
  usableNow: "अभी उपलब्ध",
  totalBalance: "कुल शेष",
  balanceSplit: "आपका {total} का शेष कैसे बँटा है",
  holdReleased: "होल्ड जारी",
  holdActive: "होल्ड सक्रिय",
  holdEscalated: "पुलिस निर्देश के लिए प्रेषित",
  accountMasked: "खाता {number}",

  whyTitle: "यह राशि क्यों रोकी गई है",
  whyFallback:
    "{date} को आपके खाते में आए {amount} पुलिस में दर्ज साइबर धोखाधड़ी से जुड़े पाए गए हैं। आपके सबूत जाँचने तक बैंक को यह राशि रोकनी होती है।",
  orderedBy: "आदेश दिया",
  holdPlacedOn: "होल्ड {date} को लगाया गया",
  notFinding: "होल्ड का अर्थ यह नहीं है कि आपने कुछ गलत किया है।",

  todoTitle: "अब क्या करें",
  todoUploadTitle: "बैंक को अपने सबूत भेजें",
  todoUploadBody:
    "नीचे इनवॉइस, डिलीवरी रिकॉर्ड, चैट स्क्रीनशॉट और बैंक स्टेटमेंट अपलोड करें। जो आपके पास है वह भेजें — बाकी बाद में जोड़ सकते हैं।",
  todoUploadCta: "सबूत अपलोड करें",
  todoUploadOverdueTitle: "आपके जवाब की तारीख बीत गई है — अब अपने सबूत भेजें",
  todoUploadOverdueBody:
    "आप अब भी सबूत अपलोड कर सकते हैं और बैंक उसकी समीक्षा करेगा। अभी भेजने से और देरी से बचने में मदद मिलेगी।",
  todoWaitTitle: "बैंक आपके सबूत की समीक्षा कर रहा है",
  todoWaitBody:
    "अभी आपको कुछ करने की ज़रूरत नहीं है। बैंक को {date} ({days}) तक अपना निर्णय दर्ज करना है। कारण आपकी भाषा में इसी पेज पर दिखाई देगा।",
  todoWaitNeutralTitle: "बैंक इस केस की समीक्षा कर रहा है",
  todoWaitNeutralBody:
    "अभी आपको कुछ करने की ज़रूरत नहीं है। बैंक को {date} ({days}) तक अपना निर्णय दर्ज करना है। कारण आपकी भाषा में इसी पेज पर दिखाई देगा।",
  todoDecisionOverdueTitle: "बैंक के निर्णय की तारीख बीत गई है",
  todoDecisionOverdueBody:
    "निर्णय की नियोजित तारीख {date} थी। आपको कुछ करने की ज़रूरत नहीं है। बैंक को जल्द से जल्द निर्णय लेना होगा, और पुलिस निर्देश के बिना होल्ड {maxDate} के बाद जारी नहीं रह सकता।",
  todoEndTitle: "होल्ड {date} तक समाप्त होगा",
  todoEndBody:
    "अगर तब तक बैंक कोई निर्णय नहीं लेता, तो पुलिस निर्देश के बिना उस तारीख के बाद होल्ड जारी नहीं रह सकता। अगर आपने अभी तक सबूत अपलोड नहीं किए हैं, तो आप वे अपलोड कर सकते हैं।",
  todoPoliceBody:
    "पुलिस ने {date} तक होल्ड जारी रखने का निर्देश दिया है। अभी आपको कुछ करने की ज़रूरत नहीं है। बैंक की समीक्षा के लिए अपने सबूत अपलोड करें।",
  todoNoActionTitle: "किसी कार्रवाई की ज़रूरत नहीं",
  todoNoActionBody: "होल्ड जारी कर दिया गया है। राशि आपके उपलब्ध शेष में वापस आ गई है।",
  todoPartialTitle: "आपकी कुछ राशि जारी कर दी गई है",
  todoPartialBody:
    "अब तक {amount} जारी किए जा चुके हैं। बैंक बाकी होल्ड की समीक्षा कर रहा है। नीचे कारण पढ़ें और बाकी ज़रूरी सबूत अपलोड करें।",

  progressTitle: "प्रगति",
  stepHold: "होल्ड लगाया गया",
  stepReply: "आपका जवाब",
  stepDecision: "बैंक का निर्णय",
  stepEnd: "होल्ड समाप्ति",
  stepNow: "अभी",
  stepDone: "पूरा",
  stepNext: "आगे",
  stepPlacedOn: "{date} को लगाया गया",
  stepReplyDone: "{date} को प्राप्त हुआ",
  stepReplyDue: "{date} तक देना है",
  stepReplyOverdue: "{date} को देना था",
  stepNoReplyClosed: "बैंक के निर्णय के साथ बंद",
  stepDecisionDone: "{date} को दर्ज हुआ",
  stepDecisionReviewing: "समीक्षा में",
  stepDecisionWait: "आपके जवाब के बाद",
  stepDecisionOverdue: "{date} से अतिदेय",
  stepEndReleased: "{date} को राशि जारी हुई",
  stepEndPartial: "अब तक {amount} जारी",
  stepEndContinues: "होल्ड जारी है",
  stepEndWait: "{date} तक",

  decisionsTitle: "निर्णय और कारण",
  decisionFromBank: "बैंक का निर्णय",
  decisionFromPolice: "पुलिस का निर्देश",
  reasonBank: "बैंक द्वारा दर्ज कारण",
  reasonPolice: "पुलिस द्वारा दर्ज कारण",
  reasonGeneric: "दर्ज कारण",
  amountReleased: "जारी की गई राशि",
  decidedBy: "{name} द्वारा निर्णय",
  directedBy: "{name} द्वारा निर्देश",
  onDate: "{date} को",
  shownInEnglish: "यह कारण अंग्रेज़ी में दिखाया गया है क्योंकि {language} संस्करण दर्ज नहीं किया गया था।",
  earlierDecisions: "पहले के निर्णय ({count})",
  noReason: "कोई कारण दर्ज नहीं किया गया।",

  datesTitle: "महत्वपूर्ण तारीखें",
  dlResponse: "आपके जवाब की अंतिम तारीख",
  dlDecision: "बैंक के निर्णय की अंतिम तारीख",
  dlMaxHold: "अधिकतम होल्ड तारीख",
  dlResponseHelp: "अपने सबूत इस तारीख तक भेजें ताकि बैंक उनकी समीक्षा कर सके।",
  dlDecisionHelp: "बैंक इस तारीख तक अपना निर्णय दर्ज करने का प्रयास करता है।",
  dlMaxHoldHelp: "पुलिस निर्देश के बिना इस तारीख के बाद होल्ड जारी नहीं रह सकता।",
  stCompleted: "पूरा",
  stOverdue: "समय बीत गया",
  stDueSoon: "जल्द देय",
  stUpcoming: "आगामी",
  daysOverdueOne: "{n} दिन की देरी",
  daysOverdueMany: "{n} दिन की देरी",
  daysLeftOne: "{n} दिन में",
  daysLeftMany: "{n} दिन में",
  completedOn: "{date} को पूरा हुआ",
  dueOn: "{date} तक देय",
  overdueSince: "{date} को देना था",
  releasedOnDeadline: "{date} को जारी हुआ",
  closedWithDecision: "{date} को निर्णय के साथ बंद",

  proofTitle: "आपके सबूत",
  proofIntro:
    "जो आपके पास है वह अपलोड करें। हर फ़ाइल को राशि और तारीख जाँचने के लिए अपने आप पढ़ा जाता है, और किसी भी निर्णय से पहले बैंक का एक व्यक्ति मूल दस्तावेज़ देखता है।",
  proofRequired: "आवश्यक",
  proofSuggested: "समीक्षा में मददगार",
  proofUploaded: "अपलोड हो गया",
  proofNotUploaded: "अभी अपलोड नहीं हुआ",
  proofNotesTitle: "स्वचालित पठन से नोट्स",
  proofMissingRequired: "अभी ज़रूरी है",
  proofMissingSuggested: "अगर हो तो उपयोगी",
  cat_proof_invoice: "आपूर्तिकर्ता का इनवॉइस",
  cat_proof_delivery: "डिलीवरी या काम पूरा होने का रिकॉर्ड",
  cat_proof_chat: "ऑर्डर की चैट स्क्रीनशॉट",
  cat_statement: "क्रेडिट दिखाने वाला बैंक स्टेटमेंट",
  catProofHeading: "आवश्यक सबूत",
  catOptionalHeading: "ये भी मदद करते हैं",

  uploadWhat: "आप क्या अपलोड कर रहे हैं?",
  uploadHelp_proof_invoice: "आपूर्तिकर्ता ने सामान या सेवा के लिए आपको जो बिल भेजा है।",
  uploadHelp_proof_delivery: "सबूत कि सामान पहुँच गया या काम पूरा हो गया — डिलीवरी नोट, चालान या रसीद।",
  uploadHelp_proof_chat: "खरीदार या आपूर्तिकर्ता के साथ ऑर्डर या भुगतान की बातचीत का स्क्रीनशॉट।",
  uploadHelp_statement: "CSV या PDF स्टेटमेंट जो आपके खाते में आया क्रेडिट दिखाता है।",
  uploadChoose: "फ़ाइल चुनें",
  uploadDrop: "या उसे यहाँ खींचकर छोड़ें",
  uploadTypes: "PDF, JPG, PNG या CSV · अधिकतम 10 MB",
  uploadSelected: "चुनी गई फ़ाइल",
  uploadRemove: "फ़ाइल हटाएँ",
  uploadSubmit: "सबूत अपलोड करें",
  uploading: "अपलोड और पठन हो रहा है…",
  uploadProgress: "आपकी फ़ाइल अपलोड होकर अपने आप पढ़ी जा रही है।",
  uploadSuccessTitle: "सबूत अपलोड हो गया",
  uploadSuccessBody: "बैंक अब इस दस्तावेज़ की समीक्षा कर सकता है। यह स्वचालित पठन के साथ नीचे सूचीबद्ध है।",
  uploadErrNoFile: "पहले अपलोड करने के लिए एक फ़ाइल चुनें।",
  uploadErrCategory: "चुनें कि आप क्या अपलोड कर रहे हैं।",
  uploadErrType: "यह फ़ाइल प्रकार स्वीकार नहीं है। ऐसी PDF, JPG, PNG या CSV फ़ाइल अपलोड करें जो उसके विवरण से मेल खाती हो।",
  uploadErrSize: "यह फ़ाइल बहुत बड़ी है। सीमा 10 MB है।",
  uploadErrEmpty: "यह फ़ाइल खाली है। कोई दूसरी फ़ाइल चुनें।",
  uploadErrGeneric: "अपलोड पूरा नहीं हुआ। अपना कनेक्शन जाँचें और फिर कोशिश करें।",
  dropActive: "फ़ाइल चुनने के लिए उसे यहाँ छोड़ें",

  docAutomated: "स्वचालित पठन",
  docAutomatedDisclaimer:
    "स्वचालित पठन से बैंक की समीक्षा तेज़ होती है। यह कोई निर्णय नहीं लेता, और बैंक का एक व्यक्ति मूल दस्तावेज़ जाँचता है।",
  readingImageFallback:
    "यह इमेज मिली है, लेकिन स्वचालित पाठक उससे टेक्स्ट नहीं पढ़ सका। समीक्षक मूल फ़ाइल देख सकता है।",
  checkAmount: "राशि",
  checkDate: "तारीख",
  checkMatch: "होल्ड से मेल खाती है",
  checkAmountMismatch: "कोई दूसरी राशि मिली",
  checkAmountNotFound: "पठन में राशि नहीं मिली",
  checkDateMatch: "क्रेडिट तारीख से मेल खाती है",
  checkDateMismatch: "कोई दूसरी तारीख मिली",
  checkDateNotFound: "पठन में तारीख नहीं मिली",
  checkExpectedAmount: "रोकी गई राशि: {value}",
  checkFoundAmounts: "पढ़ी गई राशियाँ: {value}",
  checkExpectedDate: "क्रेडिट तारीख: {value}",
  checkFoundDates: "पढ़ी गई तारीखें: {value}",
  flagInjection:
    "इस फ़ाइल में ऐसा टेक्स्ट है जो पढ़ने वाले के लिए निर्देश जैसा लगता है। इसे केवल सबूत माना गया और इसका पालन नहीं किया गया।",
  flagJudgement:
    "स्वचालित पठन का कुछ हिस्सा निर्णय जैसा लगा, इसलिए उसे हटा दिया गया। केवल तथ्य रखे गए।",
  flagOther: "समीक्षक नोट: {message}",
  docOriginalReading: "स्वचालित पठन का टेक्स्ट दिखाएँ (अंग्रेज़ी)",
  docHideReading: "स्वचालित पठन का टेक्स्ट छिपाएँ",
  docModel: "{model} द्वारा पढ़ा गया",
  docOpen: "मूल फ़ाइल खोलें",
  docSha: "फ़ाइल फ़िंगरप्रिंट (SHA-256)",
  docFlagsTitle: "समीक्षक अलर्ट",
  openDocA11y: "मूल फ़ाइल {name} खोलें",
  viewerTitle: "मूल दस्तावेज़",
  viewerLoading: "मूल फ़ाइल खोली जा रही है…",
  viewerError: "मूल फ़ाइल यहाँ नहीं दिखाई जा सकी। उसे डाउनलोड करके देखें।",
  viewerDownload: "डाउनलोड करें",
  viewerClose: "बंद करें",
  viewerUnavailable: "इस फ़ाइल प्रकार का प्रीव्यू ब्राउज़र में उपलब्ध नहीं है।",
  viewerNewTab: "नए टैब में खोलें",
  viewerText: "फ़ाइल में टेक्स्ट",

  yourDocsTitle: "आपके भेजे गए दस्तावेज़",
  yourDocsEmpty: "आपने अभी तक कोई दस्तावेज़ नहीं भेजा है। पहला दस्तावेज़ जोड़ने के लिए ऊपर दिया फ़ॉर्म इस्तेमाल करें।",
  yourDocsEmptyResolved: "इस केस के लिए कोई दस्तावेज़ अपलोड नहीं किया गया।",
  uploadedOn: "{date} को अपलोड किया",
  docStatusAnalyzed: "स्वचालित रूप से पढ़ा गया",
  docStatusUploaded: "प्राप्त हुआ",

  timelineTitle: "अब तक क्या हुआ",
  timelineEmpty: "अभी कोई गतिविधि नहीं। आपका केस आगे बढ़ने पर घटनाएँ यहाँ दिखेंगी।",
  evHoldPlaced: "आपके खाते पर {amount} का होल्ड लगाया गया।",
  evProofUploaded: "आपने एक दस्तावेज़ अपलोड किया: {label}।",
  evReplyRecorded: "आपका जवाब दर्ज हो गया। अब बैंक आपके सबूतों की समीक्षा कर सकता है।",
  evDecisionRelease: "बैंक ने पूरा होल्ड जारी करने का निर्णय लिया।",
  evDecisionPartial: "बैंक ने होल्ड में से {amount} जारी करने का निर्णय लिया।",
  evDecisionContinue: "बैंक ने होल्ड जारी रखने का निर्णय लिया।",
  evDecisionEscalate: "बैंक ने केस पुलिस समीक्षा के लिए भेजा।",
  evPoliceDirection: "पुलिस ने होल्ड जारी रखने का निर्देश दिया। कारण “निर्णय और कारण” में है।",
  evGeneric: "आपके केस में एक अपडेट जोड़ा गया।",

  footerNote: "सिंथेटिक डेमो डेटा। कोई वास्तविक बैंक या पुलिस रिकॉर्ड इस्तेमाल नहीं होता।",
  privacyNote: "यह पेज केवल आपका खाता और आपका केस दिखाता है।",
  lastUpdated: "अंतिम अपडेट {time}",

  notifTitle: "सूचनाएँ",
  notifMarkAll: "सभी को पढ़ा हुआ चिह्नित करें",
  notifEmpty: "अभी कोई नई सूचना नहीं है। कोई तारीख नज़दीक आने पर अनुस्मारक यहाँ दिखेंगे।",
  notifError: "अनुस्मारक लोड नहीं हो सके।",
  notifResponseDue: "अपने सबूत भेजें",
  notifResponseOverdue: "आपका जवाब अतिदेय है",
  notifDecisionDue: "बैंक को जल्द निर्णय लेना है",
  notifDecisionOverdue: "निर्णय की तारीख बीत गई है",
  notifResponseBody: "केस {case} में आपका जवाब {when} ({date})।",
  notifDecisionBody: "केस {case} पर बैंक का निर्णय {when} (नियोजित तारीख {date})।",
  whenOverdue1: "1 दिन से अतिदेय",
  whenOverdueN: "{n} दिन से अतिदेय",
  whenDue0: "आज देय",
  whenDue1: "कल देय",
  whenDueN: "{n} दिन में देय",
  releasedSoFar: "अब तक जारी: {amount}",
  resolvedProofNote: "होल्ड जारी हो चुका है, इसलिए आपको और सबूत अपलोड करने की ज़रूरत नहीं है।",
  proofStatusReady: "समीक्षा के लिए तैयार",
  proofStatusNeedsMore: "और सबूत चाहिए",
  proofStatusNotStarted: "अभी कोई सबूत नहीं भेजा गया",
};

const mr: Dict = {
  demo: "कृत्रिम डेमो · वास्तविक बँक किंवा पोलिस नोंदी नाहीत",
  caseRef: "केस {number}",
  language: "भाषा",
  signOut: "साइन आउट",
  switchPersona: "परसोना बदला",
  notifications: "सूचना",
  retry: "पुन्हा प्रयत्न करा",
  loadErrorTitle: "तुमचा केस लोड करता आला नाही",
  loadErrorBody: "ही तात्पुरती कनेक्शन समस्या असू शकते. तुमच्या होल्ड आणि दस्तऐवजांवर याचा परिणाम होत नाही.",
  loading: "तुमचा केस लोड होत आहे…",

  titleActive: "तुमच्या खात्यातील रोखलेली रक्कम",
  titlePartial: "तुमची काही रक्कम सोडण्यात आली आहे",
  titleResolved: "तुमचा होल्ड सोडण्यात आला आहे",
  asOf: "{date} रोजी अद्ययावत",
  onHold: "रोखलेली रक्कम",
  usableNow: "आता वापरता येणारी",
  totalBalance: "एकूण शिल्लक",
  balanceSplit: "तुमची {total} शिल्लक कशी विभागली आहे",
  holdReleased: "होल्ड सोडला",
  holdActive: "होल्ड सक्रिय",
  holdEscalated: "पोलिस निर्देशासाठी पाठवले",
  accountMasked: "खाते {number}",

  whyTitle: "ही रक्कम का रोखली आहे",
  whyFallback:
    "{date} रोजी तुमच्या खात्यात आलेली {amount} पोलिसांत नोंदवलेल्या सायबर फसवणुकीशी जोडलेली आढळली आहे. तुमचे पुरावे तपासेपर्यंत बँकेला ही रक्कम रोखून ठेवावी लागते.",
  orderedBy: "आदेश दिला",
  holdPlacedOn: "होल्ड {date} रोजी लावला",
  notFinding: "होल्ड म्हणजे तुम्ही काही चूक केली असा अर्थ नाही.",

  todoTitle: "आता काय करावे",
  todoUploadTitle: "बँकेला तुमचे पुरावे पाठवा",
  todoUploadBody:
    "खाली इनव्हॉइस, डिलिव्हरी रेकॉर्ड, चॅट स्क्रीनशॉट आणि बँक स्टेटमेंट अपलोड करा. तुमच्याकडे जे आहे ते पाठवा — उरलेले नंतर जोडता येईल.",
  todoUploadCta: "पुरावा अपलोड करा",
  todoUploadOverdueTitle: "तुमच्या उत्तराची तारीख उलटली आहे — आता पुरावे पाठवा",
  todoUploadOverdueBody:
    "तुम्ही आता देखील पुरावे अपलोड करू शकता आणि बँक त्यांची तपासणी करेल. लगेच पाठवल्यास आणखी विलंब टळेल.",
  todoWaitTitle: "बँक तुमच्या पुराव्यांची तपासणी करत आहे",
  todoWaitBody:
    "आत्ता तुम्हाला काही करण्याची गरज नाही. बँकेने {date} ({days}) पर्यंत आपला निर्णय नोंदवायचा आहे. कारण तुमच्या भाषेत याच पानावर दिसेल.",
  todoWaitNeutralTitle: "बँक या केसची तपासणी करत आहे",
  todoWaitNeutralBody:
    "आत्ता तुम्हाला काही करण्याची गरज नाही. बँकेने {date} ({days}) पर्यंत आपला निर्णय नोंदवायचा आहे. कारण तुमच्या भाषेत याच पानावर दिसेल.",
  todoDecisionOverdueTitle: "बँकेच्या निर्णयाची तारीख उलटली आहे",
  todoDecisionOverdueBody:
    "निर्णयाची नियोजित तारीख {date} होती. तुम्हाला काही करण्याची गरज नाही. बँकेने लवकरात लवकर निर्णय घ्यावा, आणि पोलिस निर्देशाशिवाय होल्ड {maxDate} नंतर सुरू राहू शकत नाही.",
  todoEndTitle: "होल्ड {date} पर्यंत संपेल",
  todoEndBody:
    "तोपर्यंत बँकेने निर्णय घेतला नाही, तर पोलिस निर्देशाशिवाय त्या तारखेनंतर होल्ड सुरू राहू शकत नाही. तुम्ही अजून पुरावे अपलोड केले नसल्यास ते अपलोड करू शकता.",
  todoPoliceBody:
    "पोलिसांनी {date} पर्यंत होल्ड सुरू ठेवण्याचे निर्देश दिले आहेत. आत्ता तुम्हाला काही करण्याची गरज नाही. बँकेच्या तपासणीसाठी तुमचे पुरावे अपलोड करा.",
  todoNoActionTitle: "कोणतीही कृती आवश्यक नाही",
  todoNoActionBody: "होल्ड सोडण्यात आला आहे. रक्कम तुमच्या वापरता येणाऱ्या शिल्लकेत परत आली आहे.",
  todoPartialTitle: "तुमची काही रक्कम सोडण्यात आली आहे",
  todoPartialBody:
    "आतापर्यंत {amount} सोडण्यात आले आहेत. बँक उर्वरित होल्डची तपासणी करत आहे. खालील कारण वाचा आणि उरलेले आवश्यक पुरावे अपलोड करा.",

  progressTitle: "प्रगती",
  stepHold: "होल्ड लावला",
  stepReply: "तुमचे उत्तर",
  stepDecision: "बँकेचा निर्णय",
  stepEnd: "होल्ड संपणे",
  stepNow: "आता",
  stepDone: "पूर्ण",
  stepNext: "पुढे",
  stepPlacedOn: "{date} रोजी लावला",
  stepReplyDone: "{date} रोजी मिळाले",
  stepReplyDue: "{date} पर्यंत द्यायचे",
  stepReplyOverdue: "{date} रोजी द्यायचे होते",
  stepNoReplyClosed: "बँकेच्या निर्णयासह बंद",
  stepDecisionDone: "{date} रोजी नोंदवला",
  stepDecisionReviewing: "तपासणीत",
  stepDecisionWait: "तुमच्या उत्तरानंतर",
  stepDecisionOverdue: "{date} पासून मुदतबाहेर",
  stepEndReleased: "{date} रोजी रक्कम सोडली",
  stepEndPartial: "आतापर्यंत {amount} सोडले",
  stepEndContinues: "होल्ड सुरू आहे",
  stepEndWait: "{date} पर्यंत",

  decisionsTitle: "निर्णय आणि कारणे",
  decisionFromBank: "बँकेचा निर्णय",
  decisionFromPolice: "पोलिसांचे निर्देश",
  reasonBank: "बँकेने नोंदवलेले कारण",
  reasonPolice: "पोलिसांनी नोंदवलेले कारण",
  reasonGeneric: "नोंदवलेले कारण",
  amountReleased: "सोडलेली रक्कम",
  decidedBy: "{name} यांनी निर्णय दिला",
  directedBy: "{name} यांचे निर्देश",
  onDate: "{date} रोजी",
  shownInEnglish: "हे कारण इंग्रजीत दाखवले आहे कारण {language} आवृत्ती नोंदवलेली नव्हती.",
  earlierDecisions: "आधीचे निर्णय ({count})",
  noReason: "कोणतेही कारण नोंदवलेले नाही.",

  datesTitle: "महत्त्वाच्या तारखा",
  dlResponse: "तुमच्या उत्तराची शेवटची तारीख",
  dlDecision: "बँकेच्या निर्णयाची शेवटची तारीख",
  dlMaxHold: "कमाल होल्ड तारीख",
  dlResponseHelp: "तुमचे पुरावे या तारखेपर्यंत पाठवा जेणेकरून बँक त्यांची तपासणी करू शकेल.",
  dlDecisionHelp: "बँक या तारखेपर्यंत आपला निर्णय नोंदवण्याचा प्रयत्न करते.",
  dlMaxHoldHelp: "पोलिस निर्देशाशिवाय या तारखेनंतर होल्ड सुरू राहू शकत नाही.",
  stCompleted: "पूर्ण",
  stOverdue: "मुदत उलटली",
  stDueSoon: "लवकरच देय",
  stUpcoming: "येणारी",
  daysOverdueOne: "{n} दिवसाचा विलंब",
  daysOverdueMany: "{n} दिवसांचा विलंब",
  daysLeftOne: "{n} दिवसांत",
  daysLeftMany: "{n} दिवसांत",
  completedOn: "{date} रोजी पूर्ण",
  dueOn: "{date} पर्यंत देय",
  overdueSince: "{date} रोजी द्यायचे होते",
  releasedOnDeadline: "{date} रोजी सोडली",
  closedWithDecision: "{date} रोजी निर्णयासह बंद",

  proofTitle: "तुमचे पुरावे",
  proofIntro:
    "तुमच्याकडे जे आहे ते अपलोड करा. प्रत्येक फाइल रक्कम आणि तारीख तपासण्यासाठी आपोआप वाचली जाते, आणि कोणत्याही निर्णयापूर्वी बँकेतील एक व्यक्ती मूळ दस्तऐवज तपासते.",
  proofRequired: "आवश्यक",
  proofSuggested: "तपासणीसाठी उपयुक्त",
  proofUploaded: "अपलोड झाले",
  proofNotUploaded: "अजून अपलोड झाले नाही",
  proofNotesTitle: "स्वयंचलित वाचनातील नोंदी",
  proofMissingRequired: "अजून आवश्यक",
  proofMissingSuggested: "असल्यास उपयुक्त",
  cat_proof_invoice: "पुरवठादाराचे इनव्हॉइस",
  cat_proof_delivery: "डिलिव्हरी किंवा काम पूर्ण झाल्याचा रेकॉर्ड",
  cat_proof_chat: "ऑर्डरचा चॅट स्क्रीनशॉट",
  cat_statement: "क्रेडिट दर्शवणारे बँक स्टेटमेंट",
  catProofHeading: "आवश्यक पुरावे",
  catOptionalHeading: "हे देखील उपयुक्त",

  uploadWhat: "तुम्ही काय अपलोड करत आहात?",
  uploadHelp_proof_invoice: "वस्तू किंवा सेवेसाठी पुरवठादाराने पाठवलेले बिल.",
  uploadHelp_proof_delivery: "वस्तू पोहोचल्या किंवा काम पूर्ण झाले याचा पुरावा — डिलिव्हरी नोट, चलन किंवा पावती.",
  uploadHelp_proof_chat: "खरेदीदार किंवा पुरवठादारासोबतच्या ऑर्डर किंवा पेमेंट चर्चेचा स्क्रीनशॉट.",
  uploadHelp_statement: "तुमच्या खात्यात आलेले क्रेडिट दाखवणारे CSV किंवा PDF स्टेटमेंट.",
  uploadChoose: "फाइल निवडा",
  uploadDrop: "किंवा ती येथे ड्रॅग आणि ड्रॉप करा",
  uploadTypes: "PDF, JPG, PNG किंवा CSV · कमाल 10 MB",
  uploadSelected: "निवडलेली फाइल",
  uploadRemove: "फाइल काढा",
  uploadSubmit: "पुरावा अपलोड करा",
  uploading: "अपलोड आणि वाचन सुरू आहे…",
  uploadProgress: "तुमची फाइल अपलोड होत आहे आणि आपोआप वाचली जात आहे.",
  uploadSuccessTitle: "पुरावा अपलोड झाला",
  uploadSuccessBody: "बँक आता या दस्तऐवजाची तपासणी करू शकते. तो स्वयंचलित वाचनासह खाली सूचीबद्ध आहे.",
  uploadErrNoFile: "आधी अपलोड करण्यासाठी फाइल निवडा.",
  uploadErrCategory: "तुम्ही काय अपलोड करत आहात ते निवडा.",
  uploadErrType: "हा फाइल प्रकार स्वीकारला जात नाही. त्याच्या मजकुराशी जुळणारी PDF, JPG, PNG किंवा CSV फाइल अपलोड करा.",
  uploadErrSize: "ही फाइल खूप मोठी आहे. मर्यादा 10 MB आहे.",
  uploadErrEmpty: "ही फाइल रिकामी आहे. दुसरी फाइल निवडा.",
  uploadErrGeneric: "अपलोड पूर्ण झाले नाही. तुमचे कनेक्शन तपासा आणि पुन्हा प्रयत्न करा.",
  dropActive: "फाइल निवडण्यासाठी ती येथे सोडा",

  docAutomated: "स्वयंचलित वाचन",
  docAutomatedDisclaimer:
    "स्वयंचलित वाचनामुळे बँकेची तपासणी वेगवान होते. ते कोणताही निर्णय घेत नाही, आणि बँकेतील एक व्यक्ती मूळ दस्तऐवज तपासते.",
  readingImageFallback:
    "ही इमेज मिळाली आहे, पण स्वयंचलित वाचकाला तिच्यातील मजकूर वाचता आला नाही. तपासणी करणारा मूळ फाइल पाहू शकतो.",
  checkAmount: "रक्कम",
  checkDate: "तारीख",
  checkMatch: "होल्डशी जुळते",
  checkAmountMismatch: "वेगळी रक्कम आढळली",
  checkAmountNotFound: "वाचनात रक्कम आढळली नाही",
  checkDateMatch: "क्रेडिट तारखेशी जुळते",
  checkDateMismatch: "वेगळी तारीख आढळली",
  checkDateNotFound: "वाचनात तारीख आढळली नाही",
  checkExpectedAmount: "रोखलेली रक्कम: {value}",
  checkFoundAmounts: "वाचलेल्या रकमा: {value}",
  checkExpectedDate: "क्रेडिट तारीख: {value}",
  checkFoundDates: "वाचलेल्या तारखा: {value}",
  flagInjection:
    "या फाइलमध्ये वाचणाऱ्यासाठी सूचनेसारखा दिसणारा मजकूर आहे. तो केवळ पुरावा म्हणून घेतला गेला आणि त्याचे पालन केले गेले नाही.",
  flagJudgement:
    "स्वयंचलित वाचनाचा काही भाग निर्णयासारखा वाटला, म्हणून तो वगळला. फक्त तथ्ये ठेवली.",
  flagOther: "तपासणीकर्त्याची नोंद: {message}",
  docOriginalReading: "स्वयंचलित वाचनाचा मजकूर दाखवा (इंग्रजी)",
  docHideReading: "स्वयंचलित वाचनाचा मजकूर लपवा",
  docModel: "{model} द्वारे वाचले",
  docOpen: "मूळ फाइल उघडा",
  docSha: "फाइल फिंगरप्रिंट (SHA-256)",
  docFlagsTitle: "तपासणीकर्त्यासाठी सूचना",
  openDocA11y: "मूळ फाइल {name} उघडा",
  viewerTitle: "मूळ दस्तऐवज",
  viewerLoading: "मूळ फाइल उघडत आहे…",
  viewerError: "मूळ फाइल येथे दाखवता आली नाही. ती डाउनलोड करून पहा.",
  viewerDownload: "डाउनलोड",
  viewerClose: "बंद करा",
  viewerUnavailable: "या फाइल प्रकाराचे पूर्वावलोकन ब्राउझरमध्ये उपलब्ध नाही.",
  viewerNewTab: "नवीन टॅबमध्ये उघडा",
  viewerText: "फाइलमधील मजकूर",

  yourDocsTitle: "तुम्ही पाठवलेले दस्तऐवज",
  yourDocsEmpty: "तुम्ही अजून कोणताही दस्तऐवज पाठवलेला नाही. पहिला जोडण्यासाठी वरील फॉर्म वापरा.",
  yourDocsEmptyResolved: "या केससाठी कोणतेही दस्तऐवज अपलोड केलेले नाहीत.",
  uploadedOn: "{date} रोजी अपलोड केले",
  docStatusAnalyzed: "आपोआप वाचले",
  docStatusUploaded: "प्राप्त झाले",

  timelineTitle: "आतापर्यंत काय घडले",
  timelineEmpty: "अजून कोणतीही हालचाल नाही. तुमचा केस पुढे सरकल्यावर घटना येथे दिसतील.",
  evHoldPlaced: "तुमच्या खात्यावर {amount} चा होल्ड लावण्यात आला.",
  evProofUploaded: "तुम्ही एक दस्तऐवज अपलोड केला: {label}.",
  evReplyRecorded: "तुमचे उत्तर नोंदवले गेले. आता बँक तुमच्या पुराव्यांची तपासणी करू शकते.",
  evDecisionRelease: "बँकेने संपूर्ण होल्ड सोडण्याचा निर्णय घेतला.",
  evDecisionPartial: "बँकेने होल्डमधून {amount} सोडण्याचा निर्णय घेतला.",
  evDecisionContinue: "बँकेने होल्ड सुरू ठेवण्याचा निर्णय घेतला.",
  evDecisionEscalate: "बँकेने केस पोलिस तपासणीसाठी पाठवला.",
  evPoliceDirection: "पोलिसांनी होल्ड सुरू ठेवण्याचे निर्देश दिले. कारण “निर्णय आणि कारणे” मध्ये आहे.",
  evGeneric: "तुमच्या केसवर एक अद्ययावत नोंद जोडली गेली.",

  footerNote: "कृत्रिम डेमो डेटा. वास्तविक बँक किंवा पोलिस नोंदी वापरल्या जात नाहीत.",
  privacyNote: "हे पान केवळ तुमचे खाते आणि तुमचा केस दाखवते.",
  lastUpdated: "शेवटचे अद्ययावत {time}",

  notifTitle: "सूचना",
  notifMarkAll: "सर्व वाचलेले म्हणून चिन्हांकित करा",
  notifEmpty: "सध्या कोणतीही नवीन सूचना नाही. तारीख जवळ आल्यावर स्मरणपत्रे येथे दिसतील.",
  notifError: "स्मरणपत्रे लोड करता आली नाहीत.",
  notifResponseDue: "तुमचे पुरावे पाठवा",
  notifResponseOverdue: "तुमच्या उत्तराची मुदत उलटली आहे",
  notifDecisionDue: "बँकेला लवकरच निर्णय घ्यावा लागेल",
  notifDecisionOverdue: "निर्णयाची तारीख उलटली आहे",
  notifResponseBody: "केस {case} मध्ये तुमचे उत्तर {when} ({date}).",
  notifDecisionBody: "केस {case} वरील बँकेचा निर्णय {when} (नियोजित तारीख {date}).",
  whenOverdue1: "1 दिवसापासून मुदतबाहेर",
  whenOverdueN: "{n} दिवसांपासून मुदतबाहेर",
  whenDue0: "आज देय",
  whenDue1: "उद्या देय",
  whenDueN: "{n} दिवसांत देय",
  releasedSoFar: "आतापर्यंत सोडलेली रक्कम: {amount}",
  resolvedProofNote: "होल्ड सोडला गेला आहे, त्यामुळे तुम्हाला आणखी पुरावे अपलोड करण्याची गरज नाही.",
  proofStatusReady: "तपासणीसाठी तयार",
  proofStatusNeedsMore: "आणखी पुरावे आवश्यक",
  proofStatusNotStarted: "अजून कोणताही पुरावा पाठवलेला नाही",
};

const DICTS: Record<Lang, Dict> = { en, hi, mr };

export function t(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  let text = DICTS[lang]?.[key] ?? DICTS.en[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

export const REASON_TEMPLATES: Record<Lang, (p: { amount: string; date: string; count: number }) => string> = {
  en: (p) =>
    `A cyber-fraud complaint traces ${p.amount} of the money credited to your account on ${p.date} (across ${p.count} credit${p.count === 1 ? "" : "s"}) to money reported as fraud. Bank policy requires us to hold that amount until we check your proof.`,
  hi: (p) =>
    `साइबर धोखाधड़ी की शिकायत के अनुसार, ${p.date} को आपके खाते में आए ${p.amount} (कुल ${p.count} क्रेडिट में से) धोखाधड़ी की रिपोर्ट की गई राशि से जुड़े पाए गए हैं। बैंक की नीति के तहत आपके सबूत जाँचने तक हमें यह राशि रोकनी होती है।`,
  mr: (p) =>
    `सायबर फसवणुकीच्या तक्रारीनुसार, ${p.date} रोजी तुमच्या खात्यात आलेली ${p.amount} (एकूण ${p.count} क्रेडिटपैकी) फसवणूक झाल्याची नोंद असलेल्या रकमेशी जोडलेली आढळली आहे. बँकेच्या धोरणानुसार तुमचे पुरावे तपासेपर्यंत आम्हाला ही रक्कम रोखून ठेवावी लागते.`,
};

export function localizeHoldReason(
  lang: Lang,
  reasonCode: string,
  params: { credit_date?: string; credit_amount_paise?: number; credit_count?: number },
): string {
  const date = formatDate(params.credit_date, lang);
  const amount = formatINR(params.credit_amount_paise ?? 0);
  const count = params.credit_count ?? 1;
  if (reasonCode === "traced_fraud_credit") return REASON_TEMPLATES[lang]({ amount, date, count });
  return t(lang, "whyFallback", { amount, date });
}

export const OUTCOME_KEYS: Record<OutcomeKey, string> = {
  release: "out_release",
  partial_release: "out_partial_release",
  continue_hold: "out_continue_hold",
  escalate: "out_escalate",
};

const OUTCOME_LABELS: Record<Lang, Record<OutcomeKey, string>> = {
  en: {
    release: "Release in full",
    partial_release: "Partial release",
    continue_hold: "Continue hold",
    escalate: "Escalate to police",
  },
  hi: {
    release: "पूरा होल्ड जारी",
    partial_release: "आंशिक जारी",
    continue_hold: "होल्ड जारी रखें",
    escalate: "पुलिस को भेजें",
  },
  mr: {
    release: "संपूर्ण होल्ड सोडा",
    partial_release: "अंशतः सोडा",
    continue_hold: "होल्ड सुरू ठेवा",
    escalate: "पोलिसांकडे पाठवा",
  },
};

export function outcomeLabel(lang: Lang, outcome: OutcomeKey | string): string {
  const dict = OUTCOME_LABELS[lang] as Record<string, string>;
  return dict[outcome] ?? OUTCOME_LABELS.en[outcome as OutcomeKey] ?? String(outcome).replace(/_/g, " ");
}

/** Holder-facing outcome names (softened where the internal term is directive). */
const HOLDER_OUTCOME: Record<Lang, Record<OutcomeKey, string>> = {
  en: {
    release: "Hold released in full",
    partial_release: "Partial release",
    continue_hold: "Hold continues",
    escalate: "Sent for police review",
  },
  hi: {
    release: "होल्ड पूरी तरह जारी",
    partial_release: "आंशिक जारी",
    continue_hold: "होल्ड जारी है",
    escalate: "पुलिस समीक्षा के लिए भेजा गया",
  },
  mr: {
    release: "होल्ड संपूर्णपणे सोडला",
    partial_release: "अंशतः सोडले",
    continue_hold: "होल्ड सुरू आहे",
    escalate: "पोलिस तपासणीसाठी पाठवले",
  },
};

export function holderOutcomeLabel(lang: Lang, outcome: OutcomeKey | string): string {
  const dict = HOLDER_OUTCOME[lang] as Record<string, string>;
  return dict[outcome] ?? HOLDER_OUTCOME.en[outcome as OutcomeKey] ?? String(outcome).replace(/_/g, " ");
}

/** Pick the recorded reason in the holder's language; reports when it falls back to English. */
export function reasonForLang(outcome: Pick<Outcome, "reason" | "reason_hi" | "reason_mr">, lang: Lang): { text: string; translated: boolean } {
  if (lang === "hi") return outcome.reason_hi ? { text: outcome.reason_hi, translated: true } : { text: outcome.reason, translated: false };
  if (lang === "mr") return outcome.reason_mr ? { text: outcome.reason_mr, translated: true } : { text: outcome.reason, translated: false };
  return { text: outcome.reason, translated: true };
}

/** Known checker/analyzer notes (which are generated in English on the server). */
const MISSING_MAP: Record<string, { hi: string; mr: string }> = {
  "Text could not be read from this image automatically. The original file is available for manual review.": {
    hi: "इस इमेज का टेक्स्ट अपने आप नहीं पढ़ा जा सका। मूल फ़ाइल मैन्युअल समीक्षा के लिए उपलब्ध है।",
    mr: "या इमेजमधील मजकूर आपोआप वाचता आला नाही. मूळ फाइल मॅन्युअल तपासणीसाठी उपलब्ध आहे.",
  },
  "No credit entries could be read from the statement.": {
    hi: "स्टेटमेंट में कोई क्रेडिट एंट्री नहीं पढ़ी जा सकी।",
    mr: "स्टेटमेंटमध्ये कोणतीही क्रेडिट नोंद वाचता आली नाही.",
  },
  "Statement dates could not be read.": {
    hi: "स्टेटमेंट की तारीखें नहीं पढ़ी जा सकीं।",
    mr: "स्टेटमेंटच्या तारखा वाचता आल्या नाहीत.",
  },
  "A single credit equal to the held amount was not found in this statement.": {
    hi: "इस स्टेटमेंट में रोकी गई राशि के बराबर का कोई एक क्रेडिट नहीं मिला।",
    mr: "या स्टेटमेंटमध्ये रोखलेल्या रकमेएवढा एकही क्रेडिट आढळला नाही.",
  },
  "Invoice number": { hi: "इनवॉइस नंबर", mr: "इनव्हॉइस क्रमांक" },
  "Invoice date": { hi: "इनवॉइस की तारीख", mr: "इनव्हॉइसची तारीख" },
  "Invoice amount": { hi: "इनवॉइस की राशि", mr: "इनव्हॉइसची रक्कम" },
  "Buyer and supplier names": { hi: "खरीदार और आपूर्तिकर्ता के नाम", mr: "खरेदीदार आणि पुरवठादाराची नावे" },
  "Supplier GSTIN or tax identifier": {
    hi: "आपूर्तिकर्ता का GSTIN या टैक्स आईडी",
    mr: "पुरवठादाराचा GSTIN किंवा कर ओळख क्रमांक",
  },
  "Delivery date": { hi: "डिलीवरी की तारीख", mr: "डिलिव्हरीची तारीख" },
  "Recipient name": { hi: "प्राप्तकर्ता का नाम", mr: "प्राप्तकर्त्याचे नाव" },
  "Recipient acknowledgement": { hi: "प्राप्तकर्ता की पुष्टि", mr: "प्राप्तकर्त्याची पोच" },
  "Visible date on the chat": { hi: "चैट पर दिखाई देने वाली तारीख", mr: "चॅटवर दिसणारी तारीख" },
  "Amount discussed in the chat": { hi: "चैट में बताई गई राशि", mr: "चॅटमध्ये नमूद केलेली रक्कम" },
  "Sender identity cannot be verified from a screenshot alone": {
    hi: "केवल स्क्रीनशॉट से प्रेषक की पहचान सत्यापित नहीं की जा सकती",
    mr: "फक्त स्क्रीनशॉटवरून पाठवणाऱ्याची ओळख पटवता येत नाही",
  },
  "No readable text was found in the document.": {
    hi: "दस्तावेज़ में पढ़ने योग्य कोई टेक्स्ट नहीं मिला।",
    mr: "दस्तऐवजात वाचनीय मजकूर आढळला नाही.",
  },
};

const PROOF_ITEM_KEYS: Record<string, string> = {
  missing_proof_invoice: "cat_proof_invoice",
  missing_proof_delivery: "cat_proof_delivery",
  missing_proof_chat: "cat_proof_chat",
  missing_statement: "cat_statement",
};

export function localizeMissingItem(lang: Lang, code: string, text: string): string {
  if (code && PROOF_ITEM_KEYS[code]) return t(lang, PROOF_ITEM_KEYS[code]);
  if (lang === "en") return text;
  return MISSING_MAP[text]?.[lang] ?? text;
}

export function localizeFlag(lang: Lang, code: string, message: string): string {
  if (code === "instruction_like_text") return t(lang, "flagInjection");
  if (code === "judgement_language_removed") return t(lang, "flagJudgement");
  if (lang === "en") return message;
  return t(lang, "flagOther", { message });
}

export function localizedSummaryNarrative(lang: Lang, summary: DocSummary): string {
  if (summary.extracted.extraction === "image_no_text") return t(lang, "readingImageFallback");
  return summary.summary;
}

/** Holder timeline: rebuild each event from its structured metadata so it can be read in all three languages. */
export function holderEventText(lang: Lang, event: CaseEvent): string {
  const meta = event.metadata || {};
  switch (event.event_type) {
    case "hold_placed":
      return t(lang, "evHoldPlaced", { amount: formatINR(Number(meta.amount_paise ?? 0)) });
    case "proof_uploaded": {
      const cat = String(meta.category ?? "");
      const label = t(lang, `cat_${cat}`);
      return t(lang, "evProofUploaded", { label: label.toLowerCase() });
    }
    case "reply_recorded":
      return t(lang, "evReplyRecorded");
    case "decision": {
      const outcome = String(meta.outcome ?? "");
      if (outcome === "release") return t(lang, "evDecisionRelease");
      if (outcome === "partial_release")
        return t(lang, "evDecisionPartial", { amount: formatINR(Number(meta.amount_paise ?? 0)) });
      if (outcome === "continue_hold") return t(lang, "evDecisionContinue");
      if (outcome === "escalate") return t(lang, "evDecisionEscalate");
      return event.body;
    }
    case "police_direction":
      return t(lang, "evPoliceDirection");
    default:
      return lang === "en" ? event.body : t(lang, "evGeneric");
  }
}

/** Holder reminders are materialised in English on the server; rebuild them from structured fields. */
export function holderNotificationText(lang: Lang, item: { kind: string; meta: Record<string, unknown>; due_at: string | null; title: string; body: string }, now: Date = new Date()): { title: string; body: string } {
  const due = parseDate(item.due_at);
  const isResponse = item.kind === "response_due";
  const overdue = item.meta?.status === "overdue" || (due ? due.getTime() < now.getTime() : false);
  let when = "";
  if (overdue) {
    const n = due ? Math.max(1, Math.ceil((now.getTime() - due.getTime()) / 86400000)) : 1;
    when = n === 1 ? t(lang, "whenOverdue1") : t(lang, "whenOverdueN", { n });
  } else if (due) {
    const n = Math.max(0, Math.ceil((due.getTime() - now.getTime()) / 86400000));
    when = n <= 0 ? t(lang, "whenDue0") : n === 1 ? t(lang, "whenDue1") : t(lang, "whenDueN", { n });
  }
  const caseNo = String(item.meta?.case_number ?? "");
  const date = formatDate(item.due_at, lang);
  const titleKey = isResponse
    ? overdue ? "notifResponseOverdue" : "notifResponseDue"
    : overdue ? "notifDecisionOverdue" : "notifDecisionDue";
  const bodyKey = isResponse ? "notifResponseBody" : "notifDecisionBody";
  return { title: t(lang, titleKey), body: t(lang, bodyKey, { case: caseNo, when, date }) };
}

/** Short phrase for a number of days remaining: "in 8 days", "due today", "5 days overdue". */
export function whenPhrase(lang: Lang, days: number): string {
  if (days < 0) {
    const n = Math.abs(days);
    if (lang === "hi") return `${n} दिन से अतिदेय`;
    if (lang === "mr") return `${n} दिवसांपासून मुदतबाहेर`;
    return `${n} day${n === 1 ? "" : "s"} overdue`;
  }
  if (days === 0) return t(lang, "whenDue0");
  if (lang === "hi") return `${days} दिन में`;
  if (lang === "mr") return `${days} दिवसांत`;
  return days === 1 ? "in 1 day" : `in ${days} days`;
}
