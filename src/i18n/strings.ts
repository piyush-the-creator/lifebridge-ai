import type {
  DetectedLanguage,
  IncidentType,
  UiLanguage,
  Urgency,
} from '../lib/analysis';

/**
 * Every user-facing string in the app, in English and Hindi.
 * `hi` must satisfy the exact same shape as `en`, so a missing
 * translation is a compile error, not a runtime surprise.
 */

export interface FeatureStrings {
  title: string;
  description: string;
}

export interface ExampleStrings {
  label: string;
  text: string;
}

export interface TrustPointStrings {
  title: string;
  body: string;
}

export interface UiStrings {
  brandName: string;
  tagline: string;
  navHome: string;
  primaryNavLabel: string;
  languageLabel: string;
  pageLoading: string;
  heroTitle: string;
  heroSubtitle: string;
  heroEmergency: string;
  call112Now: string;
  steps: {
    heading: string;
    report: FeatureStrings;
    analyze: FeatureStrings;
    act: FeatureStrings;
  };
  demo: {
    tryFlood: string;
    description: string;
    floodText: string;
    sampleImageCaption: string;
    sampleImageAlt: string;
  };
  featuresHeading: string;
  features: {
    smartInput: FeatureStrings;
    aiAnalysis: FeatureStrings;
    actionPlanner: FeatureStrings;
    resourceConnection: FeatureStrings;
    smartReporting: FeatureStrings;
    multilingualSupport: FeatureStrings;
  };
  input: {
    description: string;
    label: string;
    hint: string;
    placeholder: string;
    examplesLabel: string;
    examples: {
      flood: ExampleStrings;
      roadAccident: ExampleStrings;
      missingChild: ExampleStrings;
      medicalEmergency: ExampleStrings;
      missingPerson: ExampleStrings;
      foodShortage: ExampleStrings;
    };
    locationLabel: string;
    locationHint: string;
    locationPlaceholder: string;
    useMyLocation: string;
    locating: string;
    locationFound: string;
    locationDenied: string;
    locationUnavailable: string;
    locationUnsupported: string;
    coordinatesLabel: string;
    accuracyLabel: string;
    attachPhoto: string;
    removePhoto: string;
    photoPreviewAlt: string;
    photoProcessing: string;
    voiceStart: string;
    voiceStop: string;
    voiceListening: string;
    voiceError: string;
    submit: string;
    submitting: string;
    validationEmpty: string;
    validationImageType: string;
    validationImageSize: string;
    validationImageFailed: string;
  };
  loading: {
    heading: string;
    messages: string[];
  };
  error: {
    heading: string;
    body: string;
    retry: string;
  };
  result: {
    urgencyLabel: string;
    urgency: Record<Urgency, string>;
    incidentTypeLabel: string;
    incidentTypes: Record<IncidentType, string>;
    call112Title: string;
    call112Body: string;
    summaryHeading: string;
    reportedFactsHeading: string;
    reportedFactsNote: string;
    inferredRisksHeading: string;
    inferredRisksNote: string;
    emptyList: string;
    detectedLanguageLabel: string;
    detectedLanguages: Record<DetectedLanguage, string>;
    demoNote: string;
    analysisComplete: string;
  };
  actions: {
    doNowHeading: string;
    doNextHeading: string;
    avoidHeading: string;
    missingInfoHeading: string;
    missingInfoIntro: string;
    answerPlaceholder: string;
    reanalyze: string;
    reanalyzing: string;
  };
  resources: {
    intro: string;
    whenToCallLabel: string;
    callLabel: string;
    sourceLabel: string;
    disclaimer: string;
    empty: string;
  };
  history: {
    heading: string;
    intro: string;
    empty: string;
    open: string;
    delete: string;
    clearAll: string;
    confirmClear: string;
    cancel: string;
    deleted: string;
    cleared: string;
    opened: string;
    demo: string;
  };
  howItWorks: {
    heading: string;
    intro: string;
    points: TrustPointStrings[];
  };
  report: {
    intro: string;
    copy: string;
    copied: string;
    copyFailed: string;
    copyLink: string;
    linkCopied: string;
    linkCopyFailed: string;
    sharedOpened: string;
    whatsapp: string;
    download: string;
    print: string;
  };
  disclaimer: string;
  footerText: string;
  skipToContent: string;
  notFoundTitle: string;
  notFoundBody: string;
  backToHome: string;
}

const en: UiStrings = {
  brandName: 'LIFEBridge AI',
  tagline: 'Turning real-world crises into action',
  navHome: 'Home',
  primaryNavLabel: 'Primary',
  languageLabel: 'Language',
  pageLoading: 'Loading…',
  heroTitle: 'Describe the crisis. Get a clear plan.',
  heroSubtitle:
    'LIFEBridge AI turns a messy crisis report — text, photo or voice, in Hindi or English — into a structured triage, step-by-step actions and verified emergency contacts.',
  heroEmergency:
    'If someone is in immediate danger, do not wait for this tool.',
  call112Now: 'Call 112 now',
  steps: {
    heading: 'Three steps to a clear plan',
    report: {
      title: 'Report',
      description:
        'Describe the crisis in text, photo or voice, in Hindi or English.',
    },
    analyze: {
      title: 'Analyze',
      description:
        'AI checks the incident type, urgency, reported facts and risks.',
    },
    act: {
      title: 'Act',
      description:
        'Follow the action plan and call the matched verified helplines.',
    },
  },
  demo: {
    tryFlood: 'Try the flood example',
    description:
      'Fills in a flood example with a sample photo. You can edit it before analyzing.',
    floodText:
      'Children are stuck near the school, roads are blocked and water levels are rising.',
    sampleImageCaption: 'Sample image',
    sampleImageAlt:
      'Sample image of a flooded street, for illustration only, not a real incident',
  },
  featuresHeading: 'How LIFEBridge AI helps',
  features: {
    smartInput: {
      title: 'Smart Input',
      description:
        'Describe the problem in your own words, attach a photo, or speak instead of typing.',
    },
    aiAnalysis: {
      title: 'AI Analysis',
      description:
        'The report is classified by type and urgency, with reported facts kept separate from inferred risks.',
    },
    actionPlanner: {
      title: 'Action Planner',
      description:
        'Clear steps for what to do now, what to do next, and what to avoid.',
    },
    resourceConnection: {
      title: 'Resource Connection',
      description:
        'Matched to verified national helplines from a fixed directory. The AI never invents a phone number.',
    },
    smartReporting: {
      title: 'Smart Reporting',
      description:
        'One clean report you can copy, share on WhatsApp, download or print for responders.',
    },
    multilingualSupport: {
      title: 'Multilingual Support',
      description:
        'Full interface and analysis in English and Hindi, including Hindi voice input.',
    },
  },
  input: {
    description:
      'Write what happened, where, and who is affected. You can also attach a photo or use your voice.',
    label: 'Describe the problem',
    hint: 'Include the location, how many people are affected, and any immediate danger. Up to 4000 characters.',
    placeholder:
      'Example: Water has entered our village near the river and 40 families are stuck on rooftops…',
    examplesLabel: 'Try an example',
    examples: {
      flood: {
        label: 'Village flood',
        text: 'Flood water has entered our village near the river. Around 40 families are stuck on rooftops, drinking water is finished, and two elderly people need their regular medicines. The main road has been under water since morning.',
      },
      roadAccident: {
        label: 'Road accident (Hindi)',
        text: 'हाईवे पर दो गाड़ियों की टक्कर हो गई है। तीन लोग घायल हैं, एक व्यक्ति बेहोश है और खून बह रहा है। जगह शहर से करीब 10 किलोमीटर दूर है और यहाँ कोई एम्बुलेंस नहीं पहुँची है।',
      },
      missingChild: {
        label: 'Missing child',
        text: 'My 8-year-old daughter has been missing since 4 pm near the bus stand. She was wearing a blue school uniform and carrying a red bag. We have searched the nearby market but cannot find her.',
      },
      medicalEmergency: {
        label: 'Medical emergency (Hindi)',
        text: 'मेरे पिता को अचानक सीने में तेज दर्द हो रहा है और सांस लेने में तकलीफ है। वह पसीने से तर हैं और घर पर केवल मैं हूं। निकटतम अस्पताल करीब 8 किलोमीटर दूर है।',
      },
      missingPerson: {
        label: 'Missing person',
        text: 'My 68-year-old grandfather left home at 7 am for a walk and has not returned. He has memory problems, was wearing a brown sweater, and usually walks near the railway station. His phone is switched off.',
      },
      foodShortage: {
        label: 'Food shortage (Hindi)',
        text: 'बाढ़ के बाद हमारे मोहल्ले में 60 परिवारों के पास पीने का पानी और खाना लगभग खत्म हो गया है। बच्चे और बुजुर्ग भूखे हैं, दुकानें बंद हैं और राहत सामग्री अभी तक नहीं पहुंची है।',
      },
    },
    locationLabel: 'Location (optional)',
    locationHint:
      'Add a village, landmark, address or coordinates so responders can find the place.',
    locationPlaceholder: 'Example: Near Government School, Rampur village',
    useMyLocation: 'Use my location',
    locating: 'Finding location…',
    locationFound: 'Location added from your device. You can edit it.',
    locationDenied:
      'Location permission was denied. Type the location instead.',
    locationUnavailable:
      'Your location could not be found. Type the location instead.',
    locationUnsupported:
      'Location is not supported in this browser. Type it instead.',
    coordinatesLabel: 'Coordinates',
    accuracyLabel: 'accuracy about',
    attachPhoto: 'Attach a photo',
    removePhoto: 'Remove photo',
    photoPreviewAlt: 'Preview of the attached photo',
    photoProcessing: 'Preparing photo…',
    voiceStart: 'Speak instead of typing',
    voiceStop: 'Stop voice input',
    voiceListening: 'Listening… speak now. Tap stop when you are done.',
    voiceError:
      'Voice input stopped. Check microphone permission, or type instead.',
    submit: 'Analyze and get action plan',
    submitting: 'Analyzing…',
    validationEmpty:
      'Describe the problem in text, or attach a photo, before analyzing.',
    validationImageType:
      'That file type is not supported. Attach a JPEG, PNG or WebP photo.',
    validationImageSize:
      'That photo is larger than 10 MB. Attach a smaller photo.',
    validationImageFailed:
      'That photo could not be read. Try a different photo.',
  },
  loading: {
    heading: 'Analyzing your report',
    messages: [
      'Reading your report…',
      'Checking urgency and risks…',
      'Preparing your action plan…',
      'Matching verified helplines…',
    ],
  },
  error: {
    heading: 'Analysis could not be completed',
    body: 'Something went wrong while analyzing. Check your internet connection and try again. If you are running this locally, the analysis API needs `vercel dev` — plain `vite` cannot serve it.',
    retry: 'Try again',
  },
  result: {
    urgencyLabel: 'Urgency',
    urgency: {
      critical: 'Critical',
      high: 'High',
      medium: 'Medium',
      low: 'Low',
    },
    incidentTypeLabel: 'Incident type',
    incidentTypes: {
      flood: 'Flood',
      fire: 'Fire',
      'road-accident': 'Road accident',
      medical: 'Medical emergency',
      'missing-person': 'Missing person',
      violence: 'Violence or threat',
      'food-shortage': 'Food or water shortage',
      'public-safety': 'Public safety',
      other: 'Other',
    },
    call112Title: 'This is life-threatening. Call 112 now.',
    call112Body:
      '112 is India’s national emergency number for police, fire and ambulance. Call first, then follow the steps below.',
    summaryHeading: 'Summary',
    reportedFactsHeading: 'Reported facts',
    reportedFactsNote: 'Taken directly from your report or photo.',
    inferredRisksHeading: 'Inferred risks',
    inferredRisksNote:
      'Possible risks the AI inferred. These are not confirmed facts — verify them if you can.',
    emptyList: 'None reported.',
    detectedLanguageLabel: 'Language detected in your report',
    detectedLanguages: {
      en: 'English',
      hi: 'Hindi',
      hinglish: 'Hinglish (Hindi in Roman script)',
      other: 'Another language',
    },
    demoNote:
      'Demo mode: no AI key is configured, so this is a sample analysis generated locally, not a live AI response. Do not rely on it in a real emergency — call 112.',
    analysisComplete: 'Analysis complete. Your action plan is ready below.',
  },
  actions: {
    doNowHeading: 'Do now',
    doNextHeading: 'Do next',
    avoidHeading: 'Avoid',
    missingInfoHeading: 'Information still missing',
    missingInfoIntro:
      'Answering these questions helps responders and improves the plan. Answer what you can, then re-analyze.',
    answerPlaceholder: 'Your answer (optional)',
    reanalyze: 'Add answers and re-analyze',
    reanalyzing: 'Re-analyzing…',
  },
  resources: {
    intro:
      'These contacts are matched from a fixed directory of verified national helplines.',
    whenToCallLabel: 'When to call',
    callLabel: 'Call',
    sourceLabel: 'Source',
    disclaimer:
      'Numbers above are national helplines from a verified directory — the AI never generates phone numbers. Local numbers (district control room, nearest hospital or police station) vary, so verify them locally.',
    empty: 'No matched contacts for this report. In an emergency, call 112.',
  },
  report: {
    intro:
      'Share this structured report with responders, family or community groups.',
    copy: 'Copy report',
    copied: 'Report copied to clipboard.',
    copyFailed: 'Copy failed. Select the report text manually instead.',
    copyLink: 'Copy report link',
    linkCopied: 'Report link copied to clipboard.',
    linkCopyFailed: 'Copy failed. Copy the address from your browser instead.',
    sharedOpened: 'Shared report opened below.',
    whatsapp: 'Share on WhatsApp',
    download: 'Download .txt',
    print: 'Print report',
  },
  history: {
    heading: 'Report history',
    intro:
      'Completed reports are saved only in this browser on this device, newest first. Nothing is uploaded.',
    empty: 'No saved reports yet. Completed analyses will appear here.',
    open: 'Open report',
    delete: 'Delete',
    clearAll: 'Clear all history',
    confirmClear: 'Confirm clear all',
    cancel: 'Cancel',
    deleted: 'Saved report deleted.',
    cleared: 'Report history cleared.',
    opened: 'Saved report opened below.',
    demo: 'Demo analysis',
  },
  howItWorks: {
    heading: 'How it works, and why you can trust the output',
    intro:
      'LIFEBridge AI is built so the AI does the understanding, while verified facts stay verified.',
    points: [
      {
        title: 'AI classifies and plans',
        body: 'Gemini reads the text, photo or dictated report, identifies the incident type and urgency, and turns it into ordered actions. It is a triage aid, not a rescue service.',
      },
      {
        title: 'Contacts come only from a verified directory',
        body: 'The AI selects help categories only. Every phone number shown comes from a fixed directory of official helplines checked against government sources. The AI never generates a number.',
      },
      {
        title: 'Reported facts stay separate from inference',
        body: 'What you reported is labelled as reported. Possible risks the AI inferred are labelled as inference, and missing details become questions instead of guesses.',
      },
      {
        title: 'Guidance, not confirmed fact',
        body: 'Analysis can be wrong when information is incomplete. Verify details before acting, follow official instructions, and call 112 immediately if life is in danger.',
      },
    ],
  },
  disclaimer:
    'LIFEBridge AI supports decision-making; it does not replace emergency services, medical advice or official instructions. In immediate danger, call 112 first.',
  footerText: 'LIFEBridge AI — turning real-world crises into action.',
  skipToContent: 'Skip to main content',
  notFoundTitle: 'Page not found',
  notFoundBody: 'The page you are looking for does not exist or has moved.',
  backToHome: 'Back to home',
};

const hi: UiStrings = {
  brandName: 'LIFEBridge AI',
  tagline: 'वास्तविक संकट को कार्रवाई में बदलना',
  navHome: 'होम',
  primaryNavLabel: 'मुख्य नेविगेशन',
  languageLabel: 'भाषा',
  pageLoading: 'लोड हो रहा है…',
  heroTitle: 'संकट बताइए। स्पष्ट योजना पाइए।',
  heroSubtitle:
    'LIFEBridge AI किसी भी अव्यवस्थित संकट रिपोर्ट को — टेक्स्ट, फ़ोटो या आवाज़, हिंदी या अंग्रेज़ी में — व्यवस्थित ट्रायेज, चरण-दर-चरण कार्रवाई और सत्यापित आपातकालीन संपर्कों में बदल देता है।',
  heroEmergency: 'यदि कोई तत्काल खतरे में है, तो इस टूल का इंतज़ार न करें।',
  call112Now: 'अभी 112 पर कॉल करें',
  steps: {
    heading: 'स्पष्ट योजना के तीन चरण',
    report: {
      title: 'रिपोर्ट करें',
      description: 'संकट को टेक्स्ट, फ़ोटो या आवाज़ में, हिंदी या अंग्रेज़ी में बताइए।',
    },
    analyze: {
      title: 'विश्लेषण करें',
      description:
        'AI घटना का प्रकार, तात्कालिकता, बताए गए तथ्य और जोखिम जाँचता है।',
    },
    act: {
      title: 'कार्रवाई करें',
      description:
        'कार्रवाई योजना का पालन करें और मिलाई गई सत्यापित हेल्पलाइन पर कॉल करें।',
    },
  },
  demo: {
    tryFlood: 'बाढ़ का उदाहरण आज़माएँ',
    description:
      'नमूना फ़ोटो के साथ बाढ़ का उदाहरण भर देता है। विश्लेषण से पहले आप इसे बदल सकते हैं।',
    floodText: 'बच्चे स्कूल के पास फँसे हैं, सड़कें बंद हैं और पानी का स्तर बढ़ रहा है।',
    sampleImageCaption: 'नमूना तस्वीर',
    sampleImageAlt:
      'बाढ़ग्रस्त सड़क की नमूना तस्वीर, केवल उदाहरण के लिए, वास्तविक घटना नहीं',
  },
  featuresHeading: 'LIFEBridge AI कैसे मदद करता है',
  features: {
    smartInput: {
      title: 'स्मार्ट इनपुट (Smart Input)',
      description:
        'समस्या अपने शब्दों में बताइए, फ़ोटो लगाइए, या टाइप करने के बजाय बोलिए।',
    },
    aiAnalysis: {
      title: 'AI विश्लेषण (AI Analysis)',
      description:
        'रिपोर्ट का प्रकार और तात्कालिकता तय होती है, और बताए गए तथ्य अनुमानित जोखिमों से अलग रखे जाते हैं।',
    },
    actionPlanner: {
      title: 'कार्रवाई योजना (Action Planner)',
      description: 'अभी क्या करें, आगे क्या करें और क्या न करें — स्पष्ट चरणों में।',
    },
    resourceConnection: {
      title: 'संसाधन संपर्क (Resource Connection)',
      description:
        'एक निश्चित निर्देशिका से सत्यापित राष्ट्रीय हेल्पलाइन से मिलान। AI कभी फ़ोन नंबर नहीं बनाता।',
    },
    smartReporting: {
      title: 'स्मार्ट रिपोर्टिंग (Smart Reporting)',
      description:
        'एक साफ़ रिपोर्ट जिसे आप कॉपी कर सकते हैं, WhatsApp पर साझा कर सकते हैं, डाउनलोड या प्रिंट कर सकते हैं।',
    },
    multilingualSupport: {
      title: 'बहुभाषी सहायता (Multilingual Support)',
      description: 'पूरा इंटरफ़ेस और विश्लेषण अंग्रेज़ी और हिंदी में, हिंदी आवाज़ इनपुट सहित।',
    },
  },
  input: {
    description:
      'लिखिए कि क्या हुआ, कहाँ हुआ और कौन प्रभावित है। आप फ़ोटो भी लगा सकते हैं या आवाज़ का उपयोग कर सकते हैं।',
    label: 'समस्या का वर्णन करें',
    hint: 'स्थान, कितने लोग प्रभावित हैं और कोई तत्काल खतरा शामिल करें। अधिकतम 4000 अक्षर।',
    placeholder:
      'उदाहरण: नदी के पास हमारे गाँव में पानी घुस गया है और 40 परिवार छतों पर फँसे हैं…',
    examplesLabel: 'एक उदाहरण आज़माएँ',
    examples: {
      flood: {
        label: 'गाँव में बाढ़',
        text: 'Flood water has entered our village near the river. Around 40 families are stuck on rooftops, drinking water is finished, and two elderly people need their regular medicines. The main road has been under water since morning.',
      },
      roadAccident: {
        label: 'सड़क दुर्घटना (हिंदी)',
        text: 'हाईवे पर दो गाड़ियों की टक्कर हो गई है। तीन लोग घायल हैं, एक व्यक्ति बेहोश है और खून बह रहा है। जगह शहर से करीब 10 किलोमीटर दूर है और यहाँ कोई एम्बुलेंस नहीं पहुँची है।',
      },
      missingChild: {
        label: 'लापता बच्चा',
        text: 'My 8-year-old daughter has been missing since 4 pm near the bus stand. She was wearing a blue school uniform and carrying a red bag. We have searched the nearby market but cannot find her.',
      },
      medicalEmergency: {
        label: 'चिकित्सा आपातकाल (हिंदी)',
        text: 'मेरे पिता को अचानक सीने में तेज दर्द हो रहा है और सांस लेने में तकलीफ है। वह पसीने से तर हैं और घर पर केवल मैं हूं। निकटतम अस्पताल करीब 8 किलोमीटर दूर है।',
      },
      missingPerson: {
        label: 'लापता व्यक्ति',
        text: 'My 68-year-old grandfather left home at 7 am for a walk and has not returned. He has memory problems, was wearing a brown sweater, and usually walks near the railway station. His phone is switched off.',
      },
      foodShortage: {
        label: 'खाद्य कमी (हिंदी)',
        text: 'बाढ़ के बाद हमारे मोहल्ले में 60 परिवारों के पास पीने का पानी और खाना लगभग खत्म हो गया है। बच्चे और बुजुर्ग भूखे हैं, दुकानें बंद हैं और राहत सामग्री अभी तक नहीं पहुंची है।',
      },
    },
    locationLabel: 'स्थान (वैकल्पिक)',
    locationHint:
      'गाँव, पहचान-चिह्न, पता या निर्देशांक जोड़ें ताकि बचाव दल जगह तक पहुँच सके।',
    locationPlaceholder: 'उदाहरण: सरकारी स्कूल के पास, रामपुर गाँव',
    useMyLocation: 'मेरा स्थान उपयोग करें',
    locating: 'स्थान खोजा जा रहा है…',
    locationFound: 'आपके डिवाइस से स्थान जोड़ दिया गया है। आप इसे बदल सकते हैं।',
    locationDenied: 'स्थान की अनुमति नहीं मिली। इसके बजाय स्थान स्वयं लिखें।',
    locationUnavailable: 'आपका स्थान नहीं मिल सका। इसके बजाय स्थान स्वयं लिखें।',
    locationUnsupported: 'इस ब्राउज़र में स्थान सुविधा उपलब्ध नहीं है। स्थान स्वयं लिखें।',
    coordinatesLabel: 'निर्देशांक',
    accuracyLabel: 'सटीकता लगभग',
    attachPhoto: 'फ़ोटो लगाएँ',
    removePhoto: 'फ़ोटो हटाएँ',
    photoPreviewAlt: 'लगाई गई फ़ोटो का पूर्वावलोकन',
    photoProcessing: 'फ़ोटो तैयार हो रही है…',
    voiceStart: 'टाइप करने के बजाय बोलें',
    voiceStop: 'आवाज़ इनपुट बंद करें',
    voiceListening: 'सुन रहा है… अब बोलिए। हो जाने पर बंद करें दबाएँ।',
    voiceError: 'आवाज़ इनपुट बंद हो गया। माइक्रोफ़ोन अनुमति जाँचें, या टाइप करें।',
    submit: 'विश्लेषण करें और कार्रवाई योजना पाएँ',
    submitting: 'विश्लेषण हो रहा है…',
    validationEmpty: 'विश्लेषण से पहले समस्या टेक्स्ट में बताइए, या फ़ोटो लगाइए।',
    validationImageType:
      'यह फ़ाइल प्रकार समर्थित नहीं है। JPEG, PNG या WebP फ़ोटो लगाएँ।',
    validationImageSize: 'यह फ़ोटो 10 MB से बड़ी है। छोटी फ़ोटो लगाएँ।',
    validationImageFailed: 'यह फ़ोटो पढ़ी नहीं जा सकी। दूसरी फ़ोटो आज़माएँ।',
  },
  loading: {
    heading: 'आपकी रिपोर्ट का विश्लेषण हो रहा है',
    messages: [
      'आपकी रिपोर्ट पढ़ी जा रही है…',
      'तात्कालिकता और जोखिम जाँचे जा रहे हैं…',
      'आपकी कार्रवाई योजना तैयार हो रही है…',
      'सत्यापित हेल्पलाइन मिलाई जा रही हैं…',
    ],
  },
  error: {
    heading: 'विश्लेषण पूरा नहीं हो सका',
    body: 'विश्लेषण के दौरान कुछ गलत हो गया। अपना इंटरनेट कनेक्शन जाँचकर फिर कोशिश करें। यदि आप इसे स्थानीय रूप से चला रहे हैं, तो विश्लेषण API के लिए `vercel dev` चाहिए — केवल `vite` इसे नहीं चला सकता।',
    retry: 'फिर कोशिश करें',
  },
  result: {
    urgencyLabel: 'तात्कालिकता',
    urgency: {
      critical: 'अत्यंत गंभीर',
      high: 'उच्च',
      medium: 'मध्यम',
      low: 'कम',
    },
    incidentTypeLabel: 'घटना का प्रकार',
    incidentTypes: {
      flood: 'बाढ़',
      fire: 'आग',
      'road-accident': 'सड़क दुर्घटना',
      medical: 'चिकित्सा आपातकाल',
      'missing-person': 'लापता व्यक्ति',
      violence: 'हिंसा या धमकी',
      'food-shortage': 'खाद्य या पानी की कमी',
      'public-safety': 'सार्वजनिक सुरक्षा',
      other: 'अन्य',
    },
    call112Title: 'यह जानलेवा स्थिति है। अभी 112 पर कॉल करें।',
    call112Body:
      '112 पुलिस, अग्निशमन और एम्बुलेंस के लिए भारत का राष्ट्रीय आपातकालीन नंबर है। पहले कॉल करें, फिर नीचे के चरणों का पालन करें।',
    summaryHeading: 'सारांश',
    reportedFactsHeading: 'बताए गए तथ्य',
    reportedFactsNote: 'आपकी रिपोर्ट या फ़ोटो से सीधे लिए गए।',
    inferredRisksHeading: 'अनुमानित जोखिम',
    inferredRisksNote:
      'AI द्वारा अनुमानित संभावित जोखिम। ये पुष्ट तथ्य नहीं हैं — हो सके तो सत्यापित करें।',
    emptyList: 'कुछ नहीं बताया गया।',
    detectedLanguageLabel: 'आपकी रिपोर्ट में पहचानी गई भाषा',
    detectedLanguages: {
      en: 'अंग्रेज़ी',
      hi: 'हिंदी',
      hinglish: 'हिंग्लिश (रोमन लिपि में हिंदी)',
      other: 'कोई अन्य भाषा',
    },
    demoNote:
      'डेमो मोड: कोई AI कुंजी कॉन्फ़िगर नहीं है, इसलिए यह स्थानीय रूप से बनाई गई नमूना विश्लेषण है, लाइव AI प्रतिक्रिया नहीं। वास्तविक आपातकाल में इस पर निर्भर न रहें — 112 पर कॉल करें।',
    analysisComplete: 'विश्लेषण पूरा हुआ। आपकी कार्रवाई योजना नीचे तैयार है।',
  },
  actions: {
    doNowHeading: 'अभी करें',
    doNextHeading: 'आगे करें',
    avoidHeading: 'न करें',
    missingInfoHeading: 'अभी भी कमी वाली जानकारी',
    missingInfoIntro:
      'इन प्रश्नों के उत्तर देने से बचाव दल को मदद मिलती है और योजना बेहतर होती है। जो बता सकें बताइए, फिर पुनः विश्लेषण करें।',
    answerPlaceholder: 'आपका उत्तर (वैकल्पिक)',
    reanalyze: 'उत्तर जोड़कर पुनः विश्लेषण करें',
    reanalyzing: 'पुनः विश्लेषण हो रहा है…',
  },
  resources: {
    intro: 'ये संपर्क सत्यापित राष्ट्रीय हेल्पलाइन की निश्चित निर्देशिका से मिलाए गए हैं।',
    whenToCallLabel: 'कब कॉल करें',
    callLabel: 'कॉल करें',
    sourceLabel: 'स्रोत',
    disclaimer:
      'ऊपर के नंबर सत्यापित निर्देशिका की राष्ट्रीय हेल्पलाइन हैं — AI कभी फ़ोन नंबर नहीं बनाता। स्थानीय नंबर (ज़िला नियंत्रण कक्ष, निकटतम अस्पताल या थाना) अलग-अलग होते हैं, इसलिए उन्हें स्थानीय रूप से सत्यापित करें।',
    empty:
      'इस रिपोर्ट के लिए कोई मिलता-जुलता संपर्क नहीं है। आपातकाल में 112 पर कॉल करें।',
  },
  report: {
    intro: 'यह व्यवस्थित रिपोर्ट बचाव दल, परिवार या सामुदायिक समूहों के साथ साझा करें।',
    copy: 'रिपोर्ट कॉपी करें',
    copied: 'रिपोर्ट क्लिपबोर्ड पर कॉपी हो गई।',
    copyFailed: 'कॉपी विफल रही। रिपोर्ट टेक्स्ट स्वयं चुनें।',
    copyLink: 'रिपोर्ट लिंक कॉपी करें',
    linkCopied: 'रिपोर्ट लिंक क्लिपबोर्ड पर कॉपी हो गया।',
    linkCopyFailed: 'कॉपी विफल रही। अपने ब्राउज़र से पता स्वयं कॉपी करें।',
    sharedOpened: 'साझा रिपोर्ट नीचे खोल दी गई है।',
    whatsapp: 'WhatsApp पर साझा करें',
    download: '.txt डाउनलोड करें',
    print: 'रिपोर्ट प्रिंट करें',
  },
  history: {
    heading: 'रिपोर्ट इतिहास',
    intro:
      'पूरी हुई रिपोर्ट केवल इस डिवाइस के इस ब्राउज़र में सहेजी जाती हैं, सबसे नई पहले। कुछ भी अपलोड नहीं होता।',
    empty: 'अभी कोई सहेजी रिपोर्ट नहीं है। पूरे हुए विश्लेषण यहाँ दिखेंगे।',
    open: 'रिपोर्ट खोलें',
    delete: 'हटाएँ',
    clearAll: 'पूरा इतिहास साफ़ करें',
    confirmClear: 'पूरा साफ़ करना पुष्ट करें',
    cancel: 'रद्द करें',
    deleted: 'सहेजी रिपोर्ट हटा दी गई।',
    cleared: 'रिपोर्ट इतिहास साफ़ हो गया।',
    opened: 'सहेजी रिपोर्ट नीचे खोल दी गई है।',
    demo: 'डेमो विश्लेषण',
  },
  howItWorks: {
    heading: 'यह कैसे काम करता है, और परिणाम पर भरोसा क्यों करें',
    intro:
      'LIFEBridge AI इस प्रकार बनाया गया है कि AI समझने का काम करे, जबकि सत्यापित तथ्य सत्यापित ही रहें।',
    points: [
      {
        title: 'AI वर्गीकरण और योजना बनाता है',
        body: 'Gemini टेक्स्ट, फ़ोटो या बोली गई रिपोर्ट पढ़ता है, घटना का प्रकार और तात्कालिकता पहचानता है, और उसे क्रमबद्ध कार्रवाइयों में बदलता है। यह ट्रायेज सहायता है, बचाव सेवा नहीं।',
      },
      {
        title: 'संपर्क केवल सत्यापित निर्देशिका से आते हैं',
        body: 'AI केवल सहायता की श्रेणियाँ चुनता है। दिखाया गया हर फ़ोन नंबर सरकारी स्रोतों से जाँची गई आधिकारिक हेल्पलाइन की निश्चित निर्देशिका से आता है। AI कभी नंबर नहीं बनाता।',
      },
      {
        title: 'बताए गए तथ्य अनुमान से अलग रहते हैं',
        body: 'जो आपने बताया है वह बताया गया तथ्य कहलाता है। AI द्वारा अनुमानित संभावित जोखिम अनुमान के रूप में चिह्नित होते हैं, और कमी वाली जानकारी अनुमान के बजाय प्रश्न बनती है।',
      },
      {
        title: 'मार्गदर्शन है, पुष्ट तथ्य नहीं',
        body: 'जानकारी अधूरी हो तो विश्लेषण गलत हो सकता है। कार्रवाई से पहले विवरण सत्यापित करें, आधिकारिक निर्देशों का पालन करें, और जान खतरे में हो तो तुरंत 112 पर कॉल करें।',
      },
    ],
  },
  disclaimer:
    'LIFEBridge AI निर्णय लेने में सहायता करता है; यह आपातकालीन सेवाओं, चिकित्सा सलाह या आधिकारिक निर्देशों का विकल्प नहीं है। तत्काल खतरे में पहले 112 पर कॉल करें।',
  footerText: 'LIFEBridge AI — वास्तविक संकट को कार्रवाई में बदलना।',
  skipToContent: 'मुख्य सामग्री पर जाएँ',
  notFoundTitle: 'पृष्ठ नहीं मिला',
  notFoundBody: 'आप जिस पृष्ठ को खोज रहे हैं वह मौजूद नहीं है या स्थानांतरित हो गया है।',
  backToHome: 'होम पर वापस जाएँ',
};

export const strings: Record<UiLanguage, UiStrings> = { en, hi };
