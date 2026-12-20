import type { AppLanguage } from "./types";

export interface UIStrings {
  appName: string;
  tagline: string;
  askNiropath: string;
  returnToOrbit: string;
  allModules: string;
  emergencyCta: string;
  syntheticBanner: string;
  delegationPrefix: string;
  open2DMode: string;
  open3DMode: string;
  orbitTitle: string;
  orbitSubtitle: string;
  nodes: {
    discover: { title: string; desc: string; hint: string };
    cost: { title: string; desc: string; hint: string };
    schemes: { title: string; desc: string; hint: string };
    guardian: { title: string; desc: string; hint: string };
    records: { title: string; desc: string; hint: string };
    carePlan: { title: string; desc: string; hint: string };
  };
  assistant: {
    placeholder: string;
    send: string;
    micStart: string;
    micStop: string;
    confirmAction: string;
    cancel: string;
  };
  nav: {
    orbit: string;
    assistant: string;
    discover: string;
    carePlan: string;
    more: string;
    settings: string;
    provider: string;
    admin: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, UIStrings> = {
  en: {
    appName: "NIROPATH",
    tagline: "Healthcare navigation & financial clarity",
    askNiropath: "Ask NIROPATH",
    returnToOrbit: "Return to Orbit",
    allModules: "All Modules",
    emergencyCta: "Emergency",
    syntheticBanner: "SYNTHETIC DEMO DATA — Verify with provider before clinical or financial decisions.",
    delegationPrefix: "Acting as caregiver for",
    open2DMode: "Switch to 2D Accessible Orbit",
    open3DMode: "Enable 3D Orbit",
    orbitTitle: "Your Care Workspace",
    orbitSubtitle: "Select a module around the orbit, use the accessible list, or ask NIROPATH in English, Hindi, or Hinglish.",
    nodes: {
      discover: {
        title: "Discover Care",
        desc: "Hospitals, doctors, clinics, diagnostics & pharmacies",
        hint: "Shortcut: 1",
      },
      cost: {
        title: "Cost Intelligence",
        desc: "Estimate ranges, itemized breakdown, sources & confidence",
        hint: "Shortcut: 2",
      },
      schemes: {
        title: "Scheme Navigator",
        desc: "Potential scheme options, package rates & verification steps",
        hint: "Shortcut: 3",
      },
      guardian: {
        title: "CareCost Guardian",
        desc: "Compare earlier quote against final invoice & clarify differences",
        hint: "Shortcut: 4",
      },
      records: {
        title: "Medical Records",
        desc: "Reports, prescriptions, invoices & patient-friendly summaries",
        hint: "Shortcut: 5",
      },
      carePlan: {
        title: "Care Journey",
        desc: "Milestones, appointments, reminders & expense ledger",
        hint: "Shortcut: 6",
      },
    },
    assistant: {
      placeholder: "Ask in English, हिन्दी, or Hinglish… e.g. 'Estimate cataract cost' or 'Review this invoice'",
      send: "Send",
      micStart: "Start voice input",
      micStop: "Stop listening",
      confirmAction: "Confirm action",
      cancel: "Cancel",
    },
    nav: {
      orbit: "Orbit",
      assistant: "Ask AI",
      discover: "Discover",
      carePlan: "Care Plan",
      more: "More",
      settings: "Settings",
      provider: "Provider",
      admin: "Admin",
    },
  },
  hi: {
    appName: "निरोपथ (NIROPATH)",
    tagline: "स्वास्थ्य मार्गदर्शन और खर्च की स्पष्ट जानकारी",
    askNiropath: "NIROPATH से पूछें",
    returnToOrbit: "ऑर्बिट पर लौटें",
    allModules: "सभी मॉड्यूल",
    emergencyCta: "आपातकाल",
    syntheticBanner: "कृत्रिम डेमो डेटा — किसी भी निर्णय से पहले अस्पताल से पुष्टि करें।",
    delegationPrefix: "देखभालकर्ता के रूप में सक्रिय:",
    open2DMode: "2D सुलभ दृश्य चुनें",
    open3DMode: "3D ऑर्बिट चालू करें",
    orbitTitle: "आपका देखभाल कार्यक्षेत्र",
    orbitSubtitle: "ऑर्बिट से मॉड्यूल चुनें, सूची का उपयोग करें, या हिंदी, English या Hinglish में पूछें।",
    nodes: {
      discover: {
        title: "स्वास्थ्य सेवा खोजें",
        desc: "अस्पताल, डॉक्टर, क्लिनिक, जांच और फार्मेसी",
        hint: "शॉर्टकट: 1",
      },
      cost: {
        title: "लागत अनुमान",
        desc: "अनुमानित खर्च सीमा, मदवार विवरण, स्रोत और विश्वसनीयता",
        hint: "शॉर्टकट: 2",
      },
      schemes: {
        title: "सरकारी योजना गाइड",
        desc: "संभावित योजना पात्रता, पैकेज दर और सत्यापन चरण",
        hint: "शॉर्टकट: 3",
      },
      guardian: {
        title: "CareCost Guardian",
        desc: "अनुमानित कोटेशन और अंतिम बिल का मिलान व स्पष्टीकरण",
        hint: "शॉर्टकट: 4",
      },
      records: {
        title: "मेडिकल रिकॉर्ड्स",
        desc: "रिपोर्ट, पर्ची, बिल अपलोड और सरल सारांश",
        hint: "शॉर्टकट: 5",
      },
      carePlan: {
        title: "देखभाल योजना",
        desc: "चरण, अपॉइंटमेंट, रिमाइंडर और खर्च खाता",
        hint: "शॉर्टकट: 6",
      },
    },
    assistant: {
      placeholder: "हिंदी, English या Hinglish में लिखें… जैसे 'कार्डियोलॉजी अस्पताल खोजें'",
      send: "भेजें",
      micStart: "बोलकर पूछें",
      micStop: "सुनना बंद करें",
      confirmAction: "पुष्टि करें",
      cancel: "रद्द करें",
    },
    nav: {
      orbit: "ऑर्बिट",
      assistant: "सहायक",
      discover: "खोजें",
      carePlan: "योजना",
      more: "अन्य",
      settings: "सेटिंग्स",
      provider: "प्रदाता",
      admin: "एडमिन",
    },
  },
  hinglish: {
    appName: "NIROPATH",
    tagline: "Healthcare navigation & kharch ki clear samajh",
    askNiropath: "NIROPATH se poochein",
    returnToOrbit: "Orbit par wapas jayein",
    allModules: "Saare Modules",
    emergencyCta: "Emergency",
    syntheticBanner: "SYNTHETIC DEMO DATA — Final decision se pehle hospital se verify zaroor karein.",
    delegationPrefix: "Caregiver mode active for",
    open2DMode: "2D Accessible View dekhein",
    open3DMode: "3D Orbit chalayein",
    orbitTitle: "Aapka Care Workspace",
    orbitSubtitle: "Orbit se koi module chunein, list use karein, ya English, Hindi ya Hinglish mein poochein.",
    nodes: {
      discover: {
        title: "Discover Care",
        desc: "Hospitals, doctors, diagnostics aur pharmacy dhundhein",
        hint: "Shortcut: 1",
      },
      cost: {
        title: "Cost Intelligence",
        desc: "Estimate range, itemized kharch, source aur confidence",
        hint: "Shortcut: 2",
      },
      schemes: {
        title: "Scheme Navigator",
        desc: "Ayushman/scheme eligibility, package rate aur verification steps",
        hint: "Shortcut: 3",
      },
      guardian: {
        title: "CareCost Guardian",
        desc: "Pehle ka quote aur final bill compare karein",
        hint: "Shortcut: 4",
      },
      records: {
        title: "Medical Records",
        desc: "Reports, prescriptions, bills aur aasaan summary",
        hint: "Shortcut: 5",
      },
      carePlan: {
        title: "Care Journey",
        desc: "Milestones, appointments, reminders aur expense ledger",
        hint: "Shortcut: 6",
      },
    },
    assistant: {
      placeholder: "English, Hindi ya Hinglish mein poochein… jaise 'cataract ka estimate batao'",
      send: "Send",
      micStart: "Mic on karein",
      micStop: "Stop mic",
      confirmAction: "Confirm karein",
      cancel: "Cancel",
    },
    nav: {
      orbit: "Orbit",
      assistant: "Ask AI",
      discover: "Discover",
      carePlan: "Care Plan",
      more: "More",
      settings: "Settings",
      provider: "Provider",
      admin: "Admin",
    },
  },
};

export function getStrings(lang: AppLanguage): UIStrings {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.en;
}
