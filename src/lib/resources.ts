import type { ResourceCategory, UiLanguage, Urgency } from './analysis';

/**
 * Verified helpline directory.
 *
 * Every number below was verified on 13 December 2026 against the
 * National Portal of India helpline directory (india.gov.in) and
 * corroborating government sources (Ministry of Home Affairs / ERSS,
 * NDMA, Ministry of Health and Family Welfare for Tele-MANAS, Indian
 * Cyber Crime Coordination Centre for 1930, Ministry of Social
 * Justice and Empowerment for Elderline).
 *
 * This is the ONLY place phone numbers come from. The AI picks
 * categories; it never produces a number. Do not add an entry here
 * without verifying it against an official government source first.
 */

export interface ResourceContact {
  id: string;
  /** Dialable exactly as written; safe to use in a tel: link. */
  number: string;
  categories: readonly ResourceCategory[];
  name: Record<UiLanguage, string>;
  whenToCall: Record<UiLanguage, string>;
  /** Where the number was verified. */
  source: string;
}

const PORTAL = 'National Portal of India helpline directory (india.gov.in)';

export const RESOURCE_DIRECTORY: readonly ResourceContact[] = [
  {
    id: 'erss-112',
    number: '112',
    categories: ['emergency', 'police', 'fire', 'ambulance', 'disaster'],
    name: {
      en: 'Emergency Response Support System (ERSS) — integrated emergency number',
      hi: 'आपातकालीन प्रतिक्रिया सहायता प्रणाली (ERSS) — एकीकृत आपातकालीन नंबर',
    },
    whenToCall: {
      en: 'Any life-threatening emergency. One number for police, fire, ambulance and disaster help.',
      hi: 'जान को खतरा हो तो किसी भी आपात स्थिति में। पुलिस, अग्निशमन, एम्बुलेंस और आपदा सहायता के लिए एक ही नंबर।',
    },
    source: `${PORTAL}; Ministry of Home Affairs (ERSS)`,
  },
  {
    id: 'police-100',
    number: '100',
    categories: ['police'],
    name: {
      en: 'Police',
      hi: 'पुलिस',
    },
    whenToCall: {
      en: 'A crime is happening, someone is threatening safety, or you need to report an offence to the police.',
      hi: 'अपराध हो रहा हो, कोई सुरक्षा को खतरा पहुंचा रहा हो, या पुलिस में शिकायत दर्ज करानी हो।',
    },
    source: PORTAL,
  },
  {
    id: 'fire-101',
    number: '101',
    categories: ['fire'],
    name: {
      en: 'Fire and Rescue',
      hi: 'अग्निशमन एवं बचाव सेवा',
    },
    whenToCall: {
      en: 'Fire or smoke, or rescue is needed from a collapsed, flooded or otherwise unsafe structure.',
      hi: 'आग या धुआं हो, या गिरी हुई, बाढ़ग्रस्त या असुरक्षित इमारत से बचाव की जरूरत हो।',
    },
    source: PORTAL,
  },
  {
    id: 'ambulance-108',
    number: '108',
    categories: ['ambulance'],
    name: {
      en: 'Emergency Ambulance',
      hi: 'आपातकालीन एम्बुलेंस सेवा',
    },
    whenToCall: {
      en: 'A medical emergency where the patient needs an ambulance to reach a hospital quickly.',
      hi: 'चिकित्सीय आपात स्थिति में, जब मरीज को अस्पताल जल्दी पहुंचाने के लिए एम्बुलेंस चाहिए।',
    },
    source: PORTAL,
  },
  {
    id: 'ambulance-102',
    number: '102',
    categories: ['ambulance'],
    name: {
      en: 'National Ambulance Service',
      hi: 'राष्ट्रीय एम्बुलेंस सेवा',
    },
    whenToCall: {
      en: 'Ambulance transport to a hospital for urgent medical care that is not immediately life-threatening.',
      hi: 'तत्काल जान का खतरा न हो, लेकिन जरूरी चिकित्सा के लिए अस्पताल जाने हेतु एम्बुलेंस परिवहन।',
    },
    source: PORTAL,
  },
  {
    id: 'disaster-1078',
    number: '1078',
    categories: ['disaster'],
    name: {
      en: 'Disaster Management (NDMA)',
      hi: 'आपदा प्रबंधन (राष्ट्रीय आपदा प्रबंधन प्राधिकरण)',
    },
    whenToCall: {
      en: 'Flood, earthquake, cyclone, landslide or another disaster where official relief coordination is needed.',
      hi: 'बाढ़, भूकंप, चक्रवात, भूस्खलन या अन्य आपदा में, जब आधिकारिक राहत समन्वय की जरूरत हो।',
    },
    source: `${PORTAL}; National Disaster Management Authority`,
  },
  {
    id: 'child-1098',
    number: '1098',
    categories: ['child'],
    name: {
      en: 'Child Helpline',
      hi: 'चाइल्ड हेल्पलाइन (बच्चों के लिए)',
    },
    whenToCall: {
      en: 'A child is missing, abused, exploited, forced to work, or otherwise in distress and needs protection.',
      hi: 'बच्चा लापता हो, उसके साथ दुर्व्यवहार या शोषण हो रहा हो, जबरन काम कराया जा रहा हो, या उसे सुरक्षा की जरूरत हो।',
    },
    source: PORTAL,
  },
  {
    id: 'women-181',
    number: '181',
    categories: ['women'],
    name: {
      en: 'Women Helpline',
      hi: 'महिला हेल्पलाइन',
    },
    whenToCall: {
      en: 'A woman facing violence, harassment or distress needs support, counselling or referral to local services.',
      hi: 'हिंसा, उत्पीड़न या संकट का सामना कर रही महिला को सहायता, परामर्श या स्थानीय सेवाओं से जोड़ने की जरूरत हो।',
    },
    source: PORTAL,
  },
  {
    id: 'women-police-1091',
    number: '1091',
    categories: ['women', 'police'],
    name: {
      en: 'Women in Distress (Police)',
      hi: 'संकट में महिला हेल्पलाइन (पुलिस)',
    },
    whenToCall: {
      en: 'A woman is in immediate danger or distress and needs police help right away.',
      hi: 'महिला तत्काल खतरे या संकट में हो और उसे तुरंत पुलिस सहायता चाहिए।',
    },
    source: PORTAL,
  },
  {
    id: 'elderline-14567',
    number: '14567',
    categories: ['elderly'],
    name: {
      en: 'Elderline (senior citizens)',
      hi: 'एल्डरलाइन (वरिष्ठ नागरिक)',
    },
    whenToCall: {
      en: 'A senior citizen needs support with abuse, abandonment, health, shelter or access to services.',
      hi: 'वरिष्ठ नागरिक को दुर्व्यवहार, उपेक्षा, स्वास्थ्य, आश्रय या सेवाओं तक पहुंच में सहायता चाहिए।',
    },
    source: `${PORTAL}; Ministry of Social Justice and Empowerment`,
  },
  {
    id: 'telemanas-14416',
    number: '14416',
    categories: ['mental-health'],
    name: {
      en: 'Tele-MANAS (mental health)',
      hi: 'टेली-मानस (मानसिक स्वास्थ्य)',
    },
    whenToCall: {
      en: 'Mental health crisis, severe distress, anxiety or thoughts of self-harm; trained counsellors respond.',
      hi: 'मानसिक स्वास्थ्य संकट, गंभीर परेशानी, चिंता या आत्म-हानि के विचार हों; प्रशिक्षित परामर्शदाता जवाब देते हैं।',
    },
    source: `${PORTAL}; Ministry of Health and Family Welfare`,
  },
  {
    id: 'cyber-1930',
    number: '1930',
    categories: ['cyber-fraud'],
    name: {
      en: 'Cyber Crime and Financial Fraud Helpline',
      hi: 'साइबर अपराध एवं वित्तीय धोखाधड़ी हेल्पलाइन',
    },
    whenToCall: {
      en: 'Money was lost to online or phone fraud, or a cyber crime needs to be reported quickly to freeze the transaction.',
      hi: 'ऑनलाइन या फोन धोखाधड़ी में पैसे गए हों, या लेनदेन रुकवाने के लिए साइबर अपराध की तुरंत शिकायत करनी हो।',
    },
    source: `${PORTAL}; Indian Cyber Crime Coordination Centre`,
  },
];

const EMERGENCY_CONTACT: ResourceContact = RESOURCE_DIRECTORY[0];

/**
 * Picks verified contacts for the categories the AI selected.
 *
 * Ordering: 112 first when urgency is critical or high, or when the
 * 'emergency' category was requested; then contacts in the order the
 * categories were given (directory order within a category), deduped.
 * Critical urgency always includes 112 even if the categories omit
 * it. If nothing matches (empty or unknown categories), falls back
 * to 112 alone so the user is never left without a number.
 */
export function matchResources(
  categories: ResourceCategory[],
  urgency: Urgency,
): ResourceContact[] {
  const result: ResourceContact[] = [];
  const seen = new Set<string>();
  const add = (contact: ResourceContact): void => {
    if (!seen.has(contact.id)) {
      seen.add(contact.id);
      result.push(contact);
    }
  };

  if (
    urgency === 'critical' ||
    urgency === 'high' ||
    categories.includes('emergency')
  ) {
    add(EMERGENCY_CONTACT);
  }

  for (const category of categories) {
    for (const contact of RESOURCE_DIRECTORY) {
      if (contact.categories.includes(category)) {
        add(contact);
      }
    }
  }

  if (result.length === 0) {
    add(EMERGENCY_CONTACT);
  }
  return result;
}
