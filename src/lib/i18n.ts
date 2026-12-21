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
    title: string;
    subtitle: string;
    placeholder: string;
    send: string;
    micStart: string;
    micStop: string;
    confirmAction: string;
    cancel: string;
    hideRobot: string;
    showRobot: string;
    clearChat: string;
    close: string;
    welcome: string;
    voiceBtn: string;
    stopBtn: string;
    sendTranscript: string;
    speechLoading: string;
    retrySpeech: string;
    profileLabel: string;
    attachReport: string;
    sharedDevicePaused: string;
    returnToChat: string;
    langAutoLabel: string;
    prompts: {
      hi: { label: string; query: string };
      cardio: { label: string; query: string };
      affordable: { label: string; query: string };
      directions: { label: string; query: string };
      cataract: { label: string; query: string };
      hindiHosp: { label: string; query: string };
      hinglishAyushman: { label: string; query: string };
      report: { label: string; query: string };
      guardian: { label: string; query: string };
    };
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
    modulesTitle: string;
    languageLabel: string;
    login: string;
    logout: string;
    skipToMain: string;
    links: {
      home: string;
      intelligence: string;
      assistant: string;
      healthmap: string;
      discover: string;
      cost: string;
      schemes: string;
      compare: string;
      carePlan: string;
      records: string;
      guardian: string;
      appointments: string;
      business: string;
      settings: string;
    };
  };
  pages: {
    home: {
      badge: string;
      greetingSuffix: string;
      heroTitle: string;
      heroDesc: string;
      chatBtn: string;
      healthMapBtn: string;
      openAiBtn: string;
      fairBillBtn: string;
      hubBtn: string;
      notifications: string;
      updates: string;
      calcEyebrow: string;
      calcTitle: string;
      calcDesc: string;
      calcLink: string;
      localTotal: string;
      referralTotal: string;
      familyTitle: string;
      addProfile: string;
      offlineTitle: string;
      offlineDesc: string;
      syncOffline: string;
      previewOffline: string;
      exitOffline: string;
    };
    login: {
      eyebrow: string;
      heading: string;
      subtext: string;
      emailLabel: string;
      passwordLabel: string;
      signInBtn: string;
      signingIn: string;
      demoAccountsTitle: string;
      demoAccountsDesc: string;
      useDemoBtn: string;
      quickLoginBtn: string;
      publicHealthMap: string;
      demoNotice: string;
    };
    settings: {
      title: string;
      subtitle: string;
      sessionTitle: string;
      signOutBtn: string;
      onboardingTitle: string;
      langVoiceTitle: string;
      mvpLangLabel: string;
      spokenModeLabel: string;
      codeSwitchLabel: string;
      sharedDeviceLabel: string;
      accessibilityTitle: string;
      orbit2DLabel: string;
      reducedMotionLabel: string;
      highContrastLabel: string;
      consentsTitle: string;
    };
    healthmap: {
      title: string;
      subtitle: string;
      useGpsBtn: string;
      searchBtn: string;
      cityLabel: string;
      radiusLabel: string;
      typeLabel: string;
      emergencyOnly: string;
      searchPlaceholder: string;
      askAiBtn: string;
    };
    discover: {
      title: string;
      subtitle: string;
      openHealthMap: string;
      compareSelected: string;
      searchPlaceholder: string;
      verifiedEmpanelled: string;
      priceNotPublished: string;
    };
    compare: {
      title: string;
      subtitle: string;
      costWeight: string;
      distanceWeight: string;
      verifiedWeight: string;
      hardConstraint: string;
      emptyTitle: string;
      emptyDesc: string;
    };
    cost: {
      title: string;
      subtitle: string;
      providerPricingTitle: string;
      providerEmpty: string;
      govRefsTitle: string;
      govRefsNote: string;
      unavailableTitle: string;
      unavailableDesc: string;
      openHubBtn: string;
    };
    schemes: {
      title: string;
      subtitle: string;
      criteriaTitle: string;
      ayushmanHold: string;
      rationHold: string;
      cghsHold: string;
      updateBtn: string;
    };
    guardian: {
      title: string;
      subtitle: string;
      sendClarificationBtn: string;
      simulateReplyBtn: string;
    };
    records: {
      title: string;
      subtitle: string;
      uploadTitle: string;
      uploadHint: string;
    };
    carePlan: {
      title: string;
      subtitle: string;
      milestonesTitle: string;
    };
    appointments: {
      title: string;
      subtitle: string;
      requestTitle: string;
    };
    emergency: {
      badge: string;
      title: string;
      subtitle: string;
      call108: string;
      call112: string;
      facilitiesTitle: string;
      facilitiesNote: string;
      findNearMe: string;
    };
    intelligence: {
      title: string;
      subtitle: string;
      tabs: {
        reports: string;
        ml: string;
        recommend: string;
        sources: string;
        credibility: string;
        privacy: string;
      };
    };
    business: {
      title: string;
      subtitle: string;
    };
    admin: {
      title: string;
      subtitle: string;
      realDataTab: string;
    };
    partner: {
      logout: string;
      patientPortal: string;
    };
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
      title: "Universal AI Navigator",
      subtitle: "Gemini Multilingual Companion · EN / हिन्दी / Hinglish",
      placeholder: "Ask in English, हिन्दी, or Hinglish… e.g. 'Estimate cataract cost' or 'मुझे भोपाल में अस्पताल ढूंढना है'",
      send: "Send",
      micStart: "Start voice input",
      micStop: "Stop listening",
      confirmAction: "Confirm action",
      cancel: "Cancel",
      hideRobot: "Hide Robot",
      showRobot: "Show Robot",
      clearChat: "Clear",
      close: "Close",
      welcome:
        "Hello! I am NIROPATH Bot. Ask me in English, Hindi, or Hinglish to find nearby real hospitals, check scheme caveats, explain medical reports, or review a hospital bill.",
      voiceBtn: "Voice",
      stopBtn: "Stop",
      sendTranscript: "Send Transcript",
      speechLoading: "Generating Gemini voice…",
      retrySpeech: "Retry Audio",
      profileLabel: "Profile:",
      attachReport: "+ Attach lab report",
      sharedDevicePaused: "Shared-device privacy active: auto-readout is paused.",
      returnToChat: "Return to Conversation",
      langAutoLabel: "Auto-detect",
      prompts: {
        hi: { label: "Hi!", query: "Hi" },
        cardio: { label: "Cardiology near me", query: "Find affordable cardiology hospitals near me" },
        affordable: { label: "Affordable only", query: "Show affordable hospitals only" },
        directions: { label: "Directions to closest", query: "Give me directions to the closest one" },
        cataract: { label: "Hinglish: Cataract cost", query: "Mujhe cataract surgery ka estimated cost batao." },
        hindiHosp: { label: "हिन्दी: भोपाल अस्पताल", query: "मुझे भोपाल में नजदीकी अस्पताल ढूंढना है।" },
        hinglishAyushman: { label: "हिन्दी: आयुष्मान योजना", query: "क्या आयुष्मान भारत योजना में यह इलाज कवर हो सकता है?" },
        report: { label: "Explain my report", query: "Explain my uploaded report" },
        guardian: { label: "Review invoice vs quote", query: "Review this invoice against my quote" },
      },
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
      modulesTitle: "NIROPATH Modules",
      languageLabel: "Language:",
      login: "Login",
      logout: "Logout",
      skipToMain: "Skip to main content",
      links: {
        home: "Care Portal Home",
        intelligence: "Intelligence Hub (9 Reqs)",
        assistant: "AI Navigator",
        healthmap: "HealthMap",
        discover: "Discover Care",
        cost: "Cost Intelligence",
        schemes: "Scheme Navigator",
        compare: "Compare Providers",
        carePlan: "Care Journey",
        records: "Medical Records",
        guardian: "Fair-Bill AI / Guardian",
        appointments: "Appointments",
        business: "Business Model",
        settings: "Settings & Consent",
      },
    },
    pages: {
      home: {
        badge: "NIROPATH Care Portal · Patient & Family Workspace",
        greetingSuffix: "Good to see you",
        heroTitle: "Healthcare, made calmer and clearer.",
        heroDesc:
          "Explore your 3D Care Orbit, talk to NIROPATH Bot in English, Hindi, or Hinglish, locate hospitals on HealthMap, compare bills fairly, or calculate true family out-of-pocket expenses.",
        chatBtn: "Chat with NIROPATH Bot",
        healthMapBtn: "Open HealthMap",
        openAiBtn: "Open Full-Screen AI Navigator",
        fairBillBtn: "Fair-Bill AI",
        hubBtn: "Intelligence Hub (ML / Reports / Trust)",
        notifications: "Notifications",
        updates: "updates",
        calcEyebrow: "Beyond the Hospital Bill",
        calcTitle: "True Out-of-Pocket Calculator",
        calcDesc:
          "Combine medical estimates with travel, attendant stay, food, and estimated income loss. Values distinguish entered vs estimated amounts.",
        calcLink: "Full Cost Intelligence",
        localTotal: "Local City Total",
        referralTotal: "Referral City Comparison (with extra travel/stay)",
        familyTitle: "Family Profiles & Consent Scopes",
        addProfile: "Add Profile",
        offlineTitle: "Offline / Low-Bandwidth Vault",
        offlineDesc:
          "Cache saved emergency contacts, checklists, and last-synced details locally for weak-signal areas.",
        syncOffline: "Sync Offline Snapshot",
        previewOffline: "Preview Offline Mode",
        exitOffline: "Exit Offline Preview",
      },
      login: {
        eyebrow: "Single Unified Login",
        heading: "One login. Three tailored workspaces.",
        subtext:
          "NIROPATH detects your role automatically and routes you to the Control Centre, Care Portal, or Partner Hub.",
        emailLabel: "Email Address",
        passwordLabel: "Password",
        signInBtn: "Sign in to NIROPATH",
        signingIn: "Signing in…",
        demoAccountsTitle: "Demo Accounts",
        demoAccountsDesc:
          "Fill the form to test credential validation, or use One-Click Demo Login for instant evaluation.",
        useDemoBtn: "Use Demo Account",
        quickLoginBtn: "One-Click Login",
        publicHealthMap: "Public HealthMap",
        demoNotice:
          "Demo notice: All 7 accounts are fictional hackathon demonstration credentials stored locally — no real Gmail accounts or emails are used.",
      },
      settings: {
        title: "Settings, Language, Accessibility & Consent",
        subtitle:
          "Manage profile onboarding, English/Hindi/Hinglish voice preferences, accessibility modes, session expiry, and consent receipts.",
        sessionTitle: "Session & Identity",
        signOutBtn: "Sign Out",
        onboardingTitle: "Patient Profile & Optional Onboarding",
        langVoiceTitle: "Language & Voice Settings",
        mvpLangLabel: "Active Platform Language",
        spokenModeLabel: "Spoken Response Mode",
        codeSwitchLabel: "Allow EN/HI code-switching (Hinglish)",
        sharedDeviceLabel: "Shared/public device guard (never auto-read private data aloud)",
        accessibilityTitle: "Accessibility & Display Controls",
        orbit2DLabel: "2D Accessible Orbit Mode (bypass WebGL 3D)",
        reducedMotionLabel: "Reduced Motion (pause orbit & avatar animations)",
        highContrastLabel: "High-Contrast Mode",
        consentsTitle: "Consent Receipts & Privacy Controls",
      },
      healthmap: {
        title: "NIROPATH Interactive HealthMap",
        subtitle:
          "Live OpenStreetMap healthcare discovery + Admin-verified Partner Hub providers. Missing fields are never fabricated.",
        useGpsBtn: "Use Browser GPS",
        searchBtn: "Search Facilities",
        cityLabel: "City Preset",
        radiusLabel: "Radius",
        typeLabel: "Facility Type",
        emergencyOnly: "Emergency-tagged only",
        searchPlaceholder: "Filter by name, specialty, or area…",
        askAiBtn: "Ask AI on Map",
      },
      discover: {
        title: "Discover Healthcare",
        subtitle:
          "Location-aware directory synced with real OpenStreetMap & verified partner records.",
        openHealthMap: "Open Interactive HealthMap",
        compareSelected: "Compare Selected",
        searchPlaceholder: "Search cardiology, cataract, lab, hospital…",
        verifiedEmpanelled: "Verified Empanelled",
        priceNotPublished: "Price not published by provider",
      },
      compare: {
        title: "Provider Comparison & Explainable Ranking",
        subtitle:
          "Compare nearby facilities transparently. Weights adjust ranking openly; sponsored listings never affect scores.",
        costWeight: "Cost Weight",
        distanceWeight: "Distance Weight",
        verifiedWeight: "Verification & Freshness",
        hardConstraint: "Hard constraint: Verified Empanelled",
        emptyTitle: "No verified or mapped facilities matched",
        emptyDesc:
          "Try unchecking 'Verified Empanelled' or switching city above to inspect real facilities.",
      },
      cost: {
        title: "Cost Intelligence",
        subtitle:
          "Real provider-published tariffs and official government reference schedules — unpublished prices are never fabricated.",
        providerPricingTitle: "Verified Provider-Submitted Pricing",
        providerEmpty:
          "Price not published by provider. Verified hospital, clinic, diagnostic, and pharmacy tariffs appear here after Partner Hub submission and Admin approval.",
        govRefsTitle: "Official Government Reference Schedules",
        govRefsNote: "Kept strictly separate from private market quotes.",
        unavailableTitle: "Reliable market cost estimate currently unavailable",
        unavailableDesc:
          "Synthetic treatment estimates have been disabled so fabricated numbers are never shown as real hospital quotes. Use Fair-Bill AI or the ML Demonstration Sandbox in Intelligence Hub.",
        openHubBtn: "Open Cost & Document Intelligence",
      },
      schemes: {
        title: "Scheme Navigator",
        subtitle:
          "Explore health schemes with clear separation between scheme eligibility, provider empanelment, and ABDM digital status. NIROPATH never guarantees approval.",
        criteriaTitle: "Declared Household Criteria (Demo Rules)",
        ayushmanHold: "Holds Ayushman PM-JAY Card",
        rationHold: "State Yellow/Orange Ration Card",
        cghsHold: "CGHS Beneficiary Card",
        updateBtn: "Update Scheme Guidance",
      },
      guardian: {
        title: "CareCost Guardian (Fair-Bill AI)",
        subtitle:
          "Upload or inspect quotation vs final invoice line items with neutral, evidence-backed discrepancy categories.",
        sendClarificationBtn: "Send Clarification Request",
        simulateReplyBtn: "Simulate Provider Response",
      },
      records: {
        title: "Medical Records & Report Summary",
        subtitle:
          "Upload PDFs or images, verify OCR confidence without overwriting the original, and read plain-language summaries.",
        uploadTitle: "Upload Medical Document",
        uploadHint:
          "Accepted formats: PDF, PNG, JPG, JPEG · Max size: 15 MB · Original file is never overwritten.",
      },
      carePlan: {
        title: "Care Plan & Journey Tracker",
        subtitle:
          "Track milestones, dependencies, planned/quoted/actual expenses, reminders, and caregiver access.",
        milestonesTitle: "Journey Milestones & Dependencies",
      },
      appointments: {
        title: "Appointments & Verified Slot Booking",
        subtitle:
          "Slots appear only when supplied by a provider feed. References are generated after backend confirmation.",
        requestTitle: "Request Appointment",
      },
      emergency: {
        badge: "Emergency-First Priority Mode",
        title: "Seek Immediate Emergency Medical Care",
        subtitle:
          "Cost shopping and non-urgent questionnaires are suppressed. NIROPATH never fabricates hospital bed capacity, ICU status, or ambulance ETAs.",
        call108: "Call 108 (Ambulance)",
        call112: "Call 112 (National Emergency)",
        facilitiesTitle: "Real Emergency-Tagged Facilities (emergency=yes or Verified Partner)",
        facilitiesNote:
          "Only facilities explicitly tagged emergency-capable in OpenStreetMap or Admin-verified are shown. Call before travelling if safe.",
        findNearMe: "Find Near Me (GPS)",
      },
      intelligence: {
        title: "NIROPATH Clinical & Financial Intelligence Hub",
        subtitle:
          "Medical Report Summarisation, OCR Extraction, ML Cost Predictor, Explainable Recommender, Public Data Sources, Claim Credibility & Privacy Centre.",
        tabs: {
          reports: "Reports & OCR",
          ml: "ML Cost Predictor",
          recommend: "Recommender",
          sources: "Data Sources",
          credibility: "Claim Checker",
          privacy: "Privacy Centre",
        },
      },
      business: {
        title: "NIROPATH Business Model, Revenue Strategy & Trust Framework",
        subtitle:
          "B2B2C freemium healthcare ecosystem where patient navigation remains accessible while institutional SaaS and ethical advertising sustain operations.",
      },
      admin: {
        title: "NIROPATH Control Centre",
        subtitle:
          "Real-data source verification, user & organisation governance, ethical ad approvals, and audit trails.",
        realDataTab: "Real Data Management",
      },
      partner: {
        logout: "Logout",
        patientPortal: "Care Portal",
      },
    },
  },
  hi: {
    appName: "निरोपथ (NIROPATH)",
    tagline: "स्वास्थ्य मार्गदर्शन और खर्च की स्पष्ट जानकारी",
    askNiropath: "NIROPATH से पूछें",
    returnToOrbit: "ऑर्बिट पर लौटें",
    allModules: "सभी मॉड्यूल",
    emergencyCta: "आपातकाल",
    syntheticBanner: "कृत्रिम डेमो डेटा — किसी भी चिकित्सीय या वित्तीय निर्णय से पहले अस्पताल से पुष्टि करें।",
    delegationPrefix: "देखभालकर्ता के रूप में सक्रिय:",
    open2DMode: "2D सुलभ दृश्य चुनें",
    open3DMode: "3D ऑर्बिट चालू करें",
    orbitTitle: "आपका देखभाल कार्यक्षेत्र",
    orbitSubtitle: "ऑर्बिट से मॉड्यूल चुनें, सूची का उपयोग करें, या हिंदी, English या Hinglish में पूछें।",
    nodes: {
      discover: {
        title: "स्वास्थ्य सेवा खोजें",
        desc: "अस्पताल, डॉक्टर, क्लिनिक, जांच केंद्र और फार्मेसी",
        hint: "शॉर्टकट: 1",
      },
      cost: {
        title: "लागत अनुमान",
        desc: "अनुमानित खर्च सीमा, मदवार विवरण, स्रोत और विश्वसनीयता",
        hint: "शॉर्टकट: 2",
      },
      schemes: {
        title: "सरकारी योजना गाइड",
        desc: "संभावित योजना विकल्प, पैकेज दर और सत्यापन चरण",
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
        title: "देखभाल यात्रा",
        desc: "चरण, अपॉइंटमेंट, रिमाइंडर और खर्च खाता",
        hint: "शॉर्टकट: 6",
      },
    },
    assistant: {
      title: "यूनिवर्सल AI नेविगेटर",
      subtitle: "Gemini बहुभाषी साथी · हिन्दी / Hinglish / English",
      placeholder: "हिंदी, English या Hinglish में लिखें… जैसे 'मुझे भोपाल में नजदीकी अस्पताल ढूंढना है'",
      send: "भेजें",
      micStart: "बोलकर पूछें",
      micStop: "सुनना बंद करें",
      confirmAction: "पुष्टि करें",
      cancel: "रद्द करें",
      hideRobot: "रोबोट छिपाएं",
      showRobot: "रोबोट दिखाएं",
      clearChat: "साफ़ करें",
      close: "बंद करें",
      welcome:
        "नमस्ते! मैं NIROPATH Bot हूँ। आप हिंदी, English या Hinglish में लिखकर या बोलकर नज़दीकी वास्तविक अस्पताल खोजने, आयुष्मान योजना की जानकारी लेने, रिपोर्ट समझने या बिल मिलान करने के लिए पूछ सकते हैं।",
      voiceBtn: "बोलें",
      stopBtn: "रोकें",
      sendTranscript: "लिखित संदेश भेजें",
      speechLoading: "Gemini आवाज़ तैयार हो रही है…",
      retrySpeech: "आवाज़ फिर चलाएं",
      profileLabel: "प्रोफ़ाइल:",
      attachReport: "+ लैब रिपोर्ट जोड़ें",
      sharedDevicePaused: "साझा डिवाइस सुरक्षा सक्रिय: स्वतः आवाज़ पढ़ना रोका गया है।",
      returnToChat: "बातचीत पर लौटें",
      langAutoLabel: "स्वतः पहचान",
      prompts: {
        hi: { label: "नमस्ते!", query: "नमस्ते" },
        cardio: { label: "नज़दीकी कार्डियोलॉजी", query: "Find affordable cardiology hospitals near me" },
        affordable: { label: "कम खर्च वाले अस्पताल", query: "Show affordable hospitals only" },
        directions: { label: "सबसे नज़दीकी रास्ता", query: "Give me directions to the closest one" },
        cataract: { label: "मोतियाबिंद खर्च (Hinglish)", query: "Mujhe cataract surgery ka estimated cost batao." },
        hindiHosp: { label: "भोपाल में अस्पताल", query: "मुझे भोपाल में नजदीकी अस्पताल ढूंढना है।" },
        hinglishAyushman: { label: "आयुष्मान योजना जांच", query: "क्या आयुष्मान भारत योजना में यह इलाज कवर हो सकता है?" },
        report: { label: "मेरी रिपोर्ट समझाएं", query: "मेरी अपलोड की गई रिपोर्ट समझाएं" },
        guardian: { label: "बिल और कोटेशन मिलान", query: "मेरे बिल और कोटेशन का मिलान करें" },
      },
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
      modulesTitle: "NIROPATH मॉड्यूल",
      languageLabel: "भाषा:",
      login: "लॉगिन",
      logout: "लॉगआउट",
      skipToMain: "मुख्य सामग्री पर जाएं",
      links: {
        home: "केयर पोर्टल होम",
        intelligence: "इंटेलिजेंस हब (9 विशेषताएं)",
        assistant: "AI नेविगेटर",
        healthmap: "हेल्थ-मैप (HealthMap)",
        discover: "स्वास्थ्य सेवा खोजें",
        cost: "लागत अनुमान",
        schemes: "सरकारी योजना गाइड",
        compare: "अस्पताल तुलना",
        carePlan: "देखभाल यात्रा",
        records: "मेडिकल रिकॉर्ड्स",
        guardian: "फेयर-बिल AI / गार्जियन",
        appointments: "अपॉइंटमेंट",
        business: "बिज़नेस मॉडल",
        settings: "सेटिंग्स और सहमति",
      },
    },
    pages: {
      home: {
        badge: "NIROPATH केयर पोर्टल · रोगी और परिवार कार्यक्षेत्र",
        greetingSuffix: "स्वागत है",
        heroTitle: "स्वास्थ्य देखभाल, अब अधिक शांत और स्पष्ट।",
        heroDesc:
          "अपना 3D केयर ऑर्बिट देखें, हिंदी, English या Hinglish में NIROPATH Bot से बात करें, HealthMap पर अस्पताल खोजें, बिलों की निष्पक्ष तुलना करें, और परिवार का वास्तविक खर्च समझें।",
        chatBtn: "NIROPATH Bot से बात करें",
        healthMapBtn: "HealthMap खोलें",
        openAiBtn: "फुल-स्क्रीन AI नेविगेटर खोलें",
        fairBillBtn: "फेयर-बिल AI",
        hubBtn: "इंटेलिजेंस हब (ML / रिपोर्ट / जांच)",
        notifications: "सूचनाएं",
        updates: "अपडेट",
        calcEyebrow: "अस्पताल बिल से आगे की गणना",
        calcTitle: "वास्तविक पारिवारिक खर्च कैलकुलेटर",
        calcDesc:
          "इलाज के खर्च के साथ यात्रा, रुकने, भोजन और आय हानि को जोड़कर देखें। दर्ज किए गए और अनुमानित मान अलग दिखाए जाते हैं।",
        calcLink: "पूर्ण लागत जानकारी",
        localTotal: "स्थानीय शहर कुल खर्च",
        referralTotal: "अन्य शहर तुलना (अतिरिक्त यात्रा/रुकने सहित)",
        familyTitle: "परिवार प्रोफ़ाइल और सहमति",
        addProfile: "प्रोफ़ाइल जोड़ें",
        offlineTitle: "ऑफ़लाइन / कम नेटवर्क वॉल्ट",
        offlineDesc:
          "कमज़ोर नेटवर्क क्षेत्रों के लिए आपातकालीन नंबर, चेकलिस्ट और अंतिम सिंक जानकारी सुरक्षित रखें।",
        syncOffline: "ऑफ़लाइन स्नैपशॉट सहेजें",
        previewOffline: "ऑफ़लाइन मोड देखें",
        exitOffline: "ऑफ़लाइन दृश्य बंद करें",
      },
      login: {
        eyebrow: "एकीकृत लॉगिन",
        heading: "एक लॉगिन। तीन समर्पित कार्यक्षेत्र।",
        subtext:
          "NIROPATH आपकी भूमिका स्वतः पहचानकर आपको कंट्रोल सेंटर, केयर पोर्टल या पार्टनर हब पर ले जाता है।",
        emailLabel: "ईमेल पता",
        passwordLabel: "पासवर्ड",
        signInBtn: "NIROPATH में लॉगिन करें",
        signingIn: "लॉगिन हो रहा है…",
        demoAccountsTitle: "डेमो खाते",
        demoAccountsDesc:
          "फॉर्म भरकर जांचें या तुरंत परीक्षण के लिए वन-क्लिक डेमो लॉगिन चुनें।",
        useDemoBtn: "डेमो खाता भरें",
        quickLoginBtn: "वन-क्लिक लॉगिन",
        publicHealthMap: "सार्वजनिक HealthMap",
        demoNotice:
          "डेमो सूचना: सभी 7 खाते केवल स्थानीय हैकाथॉन डेमो के लिए काल्पनिक विवरण हैं।",
      },
      settings: {
        title: "सेटिंग्स, भाषा, सुलभता और सहमति",
        subtitle:
          "प्रोफ़ाइल, हिंदी/English/Hinglish आवाज़ प्राथमिकताएं, सुलभता मोड, सत्र समाप्ति और सहमति रसीदें प्रबंधित करें।",
        sessionTitle: "सत्र और पहचान",
        signOutBtn: "साइन आउट",
        onboardingTitle: "रोगी प्रोफ़ाइल और वैकल्पिक ऑनबोर्डिंग",
        langVoiceTitle: "भाषा और आवाज़ सेटिंग्स",
        mvpLangLabel: "सक्रिय वेबसाइट भाषा",
        spokenModeLabel: "बोलकर उत्तर देने का मोड",
        codeSwitchLabel: "EN/HI मिश्रित भाषा (Hinglish) की अनुमति दें",
        sharedDeviceLabel: "साझा/सार्वजनिक डिवाइस सुरक्षा (निजी जानकारी ज़ोर से न पढ़ें)",
        accessibilityTitle: "सुलभता और डिस्प्ले नियंत्रण",
        orbit2DLabel: "2D सुलभ ऑर्बिट मोड (WebGL 3D के बिना)",
        reducedMotionLabel: "कम एनीमेशन (ऑर्बिट और अवतार गति धीमी करें)",
        highContrastLabel: "उच्च कॉन्ट्रास्ट मोड",
        consentsTitle: "सहमति रसीदें और गोपनीयता नियंत्रण",
      },
      healthmap: {
        title: "NIROPATH इंटरैक्टिव HealthMap",
        subtitle:
          "OpenStreetMap द्वारा वास्तविक स्वास्थ्य केंद्र खोज + एडमिन-सत्यापित पार्टनर डेटा। अनुपलब्ध जानकारी कभी गढ़ी नहीं जाती।",
        useGpsBtn: "मेरा GPS उपयोग करें",
        searchBtn: "केंद्र खोजें",
        cityLabel: "शहर चुनें",
        radiusLabel: "दूरी सीमा",
        typeLabel: "सुविधा प्रकार",
        emergencyOnly: "केवल आपातकालीन सुविधाएं",
        searchPlaceholder: "नाम, विशेषज्ञता या क्षेत्र से खोजें…",
        askAiBtn: "मैप पर AI से पूछें",
      },
      discover: {
        title: "स्वास्थ्य सेवा खोजें",
        subtitle: "OpenStreetMap और सत्यापित पार्टनर रिकॉर्ड से जुड़ी वास्तविक सूची।",
        openHealthMap: "इंटरैक्टिव HealthMap खोलें",
        compareSelected: "चयनित तुलना करें",
        searchPlaceholder: "कार्डियोलॉजी, मोतियाबिंद, लैब, अस्पताल खोजें…",
        verifiedEmpanelled: "सत्यापित पैनलबद्ध",
        priceNotPublished: "प्रदाता द्वारा मूल्य प्रकाशित नहीं",
      },
      compare: {
        title: "अस्पताल तुलना और पारदर्शी रैंकिंग",
        subtitle:
          "नज़दीकी अस्पतालों की स्पष्ट तुलना करें। प्रायोजित विज्ञापन रैंकिंग को कभी प्रभावित नहीं करते।",
        costWeight: "लागत महत्व",
        distanceWeight: "दूरी महत्व",
        verifiedWeight: "सत्यापन और नवीनता",
        hardConstraint: "अनिवार्य शर्त: सत्यापित पैनलबद्ध",
        emptyTitle: "कोई मेल खाता अस्पताल नहीं मिला",
        emptyDesc: "अन्य वास्तविक अस्पताल देखने के लिए फ़िल्टर बदलें या दूसरा शहर चुनें।",
      },
      cost: {
        title: "लागत अनुमान और शुल्क पारदर्शिता",
        subtitle:
          "प्रदाताओं द्वारा प्रकाशित वास्तविक शुल्क और सरकारी संदर्भ दरें — अप्रकाशित मूल्य कभी गढ़े नहीं जाते।",
        providerPricingTitle: "प्रदाता-प्रकाशित सत्यापित शुल्क",
        providerEmpty:
          "प्रदाता द्वारा मूल्य प्रकाशित नहीं। पार्टनर हब से सबमिट और एडमिन स्वीकृति के बाद वास्तविक शुल्क यहाँ दिखेंगे।",
        govRefsTitle: "आधिकारिक सरकारी संदर्भ दर अनुसूचियाँ",
        govRefsNote: "निजी अस्पताल दरों से पूरी तरह अलग प्रदर्शित।",
        unavailableTitle: "विश्वसनीय बाज़ार लागत अनुमान अभी उपलब्ध नहीं है",
        unavailableDesc:
          "गढ़े हुए अनुमान दिखाने से बचने के लिए सिंथेटिक लागत कार्ड बंद कर दिए गए हैं। फेयर-बिल AI या इंटेलिजेंस हब का उपयोग करें।",
        openHubBtn: "लागत व दस्तावेज़ हब खोलें",
      },
      schemes: {
        title: "सरकारी योजना गाइड",
        subtitle:
          "योजना पात्रता, अस्पताल पैनल और ABDM स्थिति को अलग-अलग देखें। NIROPATH कभी स्वीकृति की गारंटी नहीं देता।",
        criteriaTitle: "घोषित परिवार मानदंड (डेमो नियम)",
        ayushmanHold: "आयुष्मान PM-JAY कार्ड उपलब्ध है",
        rationHold: "राज्य पीला/नारंगी राशन कार्ड",
        cghsHold: "CGHS लाभार्थी कार्ड",
        updateBtn: "योजना मार्गदर्शन अपडेट करें",
      },
      guardian: {
        title: "CareCost Guardian (फेयर-बिल AI)",
        subtitle:
          "कोटेशन और अंतिम बिल के मदों की तुलना निष्पक्ष व साक्ष्य-आधारित श्रेणियों के साथ करें।",
        sendClarificationBtn: "स्पष्टीकरण अनुरोध भेजें",
        simulateReplyBtn: "प्रदाता उत्तर देखें (डेमो)",
      },
      records: {
        title: "मेडिकल रिकॉर्ड्स और रिपोर्ट सारांश",
        subtitle:
          "PDF या छवि अपलोड करें, मूल फ़ाइल सुरक्षित रखते हुए OCR जांचें और सरल सारांश पढ़ें।",
        uploadTitle: "चिकित्सीय दस्तावेज़ अपलोड करें",
        uploadHint: "स्वीकृत प्रारूप: PDF, PNG, JPG, JPEG · अधिकतम 15 MB · मूल फ़ाइल सुरक्षित रहती है।",
      },
      carePlan: {
        title: "देखभाल योजना और यात्रा ट्रैकर",
        subtitle:
          "उपचार चरण, पूर्व-शर्तें, योजनाबद्ध/उद्धृत/वास्तविक खर्च, रिमाइंडर और देखभालकर्ता अनुमतियाँ देखें।",
        milestonesTitle: "यात्रा के चरण और निर्भरताएं",
      },
      appointments: {
        title: "अपॉइंटमेंट और स्लॉट बुकिंग",
        subtitle:
          "स्लॉट केवल प्रदाता फ़ीड उपलब्ध होने पर दिखते हैं। बैकएंड पुष्टि के बाद ही बुकिंग संदर्भ बनता है।",
        requestTitle: "अपॉइंटमेंट अनुरोध करें",
      },
      emergency: {
        badge: "आपातकालीन प्राथमिकता मोड",
        title: "तुरंत आपातकालीन चिकित्सा सहायता लें",
        subtitle:
          "इस मोड में लागत तुलना बंद रहती है। NIROPATH कभी अस्पताल के खाली बेड, ICU या एम्बुलेंस समय की गढ़ी जानकारी नहीं देता।",
        call108: "108 पर कॉल करें (एम्बुलेंस)",
        call112: "112 पर कॉल करें (राष्ट्रीय आपातकाल)",
        facilitiesTitle: "वास्तविक आपातकालीन सुविधाएं (OSM emergency=yes या सत्यापित पार्टनर)",
        facilitiesNote:
          "केवल स्पष्ट रूप से आपातकालीन चिह्नित केंद्र दिखाए जाते हैं। जाने से पहले उपलब्ध होने पर कॉल करके पुष्टि करें।",
        findNearMe: "मेरे पास खोजें (GPS)",
      },
      intelligence: {
        title: "NIROPATH क्लिनिकल एवं वित्तीय इंटेलिजेंस हब",
        subtitle:
          "मेडिकल रिपोर्ट सारांश, OCR निष्कर्षण, ML लागत मॉडल, पारदर्शी सिफारिशें, सार्वजनिक डेटा स्रोत, दावा जांच और गोपनीयता केंद्र।",
        tabs: {
          reports: "रिपोर्ट व OCR",
          ml: "ML लागत मॉडल",
          recommend: "सिफारिश इंजन",
          sources: "डेटा स्रोत",
          credibility: "दावा जांच",
          privacy: "गोपनीयता केंद्र",
        },
      },
      business: {
        title: "NIROPATH बिज़नेस मॉडल, राजस्व रणनीति और विश्वास नीति",
        subtitle:
          "B2B2C स्वास्थ्य पारिस्थितिकी तंत्र जहाँ रोगी मार्गदर्शन सुलभ रहता है और अस्पताल SaaS व नैतिक विज्ञापन प्लेटफ़ॉर्म का समर्थन करते हैं।",
      },
      admin: {
        title: "NIROPATH कंट्रोल सेंटर",
        subtitle: "वास्तविक डेटा स्रोत प्रबंधन, संगठन सत्यापन, विज्ञापन नियंत्रण और ऑडिट लॉग।",
        realDataTab: "वास्तविक डेटा प्रबंधन",
      },
      partner: {
        logout: "लॉगआउट",
        patientPortal: "केयर पोर्टल",
      },
    },
  },
  hinglish: {
    appName: "NIROPATH",
    tagline: "Healthcare navigation & kharch ki clear samajh",
    askNiropath: "NIROPATH se poochein",
    returnToOrbit: "Orbit par wapas jayein",
    allModules: "Saare Modules",
    emergencyCta: "Emergency",
    syntheticBanner: "SYNTHETIC DEMO DATA — Kisi bhi decision se pehle hospital se verify zaroor karein.",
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
      title: "Universal AI Navigator",
      subtitle: "Gemini Multilingual Companion · EN / हिन्दी / Hinglish",
      placeholder: "English, Hindi ya Hinglish mein poochein… jaise 'Mujhe cataract surgery ka estimated cost batao'",
      send: "Send",
      micStart: "Mic on karein",
      micStop: "Stop mic",
      confirmAction: "Confirm karein",
      cancel: "Cancel",
      hideRobot: "Robot chhupayein",
      showRobot: "Robot dikhayein",
      clearChat: "Clear karein",
      close: "Close",
      welcome:
        "Namaste! Main NIROPATH Bot hoon. Aap English, Hindi ya Hinglish mein real hospitals search karne, scheme details jaanne, report samajhne ya hospital bill check karne ke liye type ya bol sakte hain.",
      voiceBtn: "Bolein",
      stopBtn: "Rokein",
      sendTranscript: "Transcript bhejein",
      speechLoading: "Gemini voice taiyar ho rahi hai…",
      retrySpeech: "Audio dubara chalayein",
      profileLabel: "Profile:",
      attachReport: "+ Lab report jodein",
      sharedDevicePaused: "Shared-device privacy active: auto-readout band hai.",
      returnToChat: "Chat par wapas jayein",
      langAutoLabel: "Auto-detect",
      prompts: {
        hi: { label: "Namaste!", query: "Namaste" },
        cardio: { label: "Cardiology near me", query: "Find affordable cardiology hospitals near me" },
        affordable: { label: "Affordable hospitals", query: "Show affordable hospitals only" },
        directions: { label: "Closest route", query: "Give me directions to the closest one" },
        cataract: { label: "Cataract cost batao", query: "Mujhe cataract surgery ka estimated cost batao." },
        hindiHosp: { label: "Bhopal hospital (HI)", query: "मुझे भोपाल में नजदीकी अस्पताल ढूंढना है।" },
        hinglishAyushman: { label: "Ayushman coverage (HI)", query: "क्या आयुष्मान भारत योजना में यह इलाज कवर हो सकता है?" },
        report: { label: "Report samjhao", query: "Meri uploaded report samjhao" },
        guardian: { label: "Bill vs quote check", query: "Review this invoice against my quote" },
      },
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
      modulesTitle: "NIROPATH Modules",
      languageLabel: "Language:",
      login: "Login",
      logout: "Logout",
      skipToMain: "Main content par jayein",
      links: {
        home: "Care Portal Home",
        intelligence: "Intelligence Hub (9 Reqs)",
        assistant: "AI Navigator",
        healthmap: "HealthMap",
        discover: "Discover Care",
        cost: "Cost Intelligence",
        schemes: "Scheme Navigator",
        compare: "Compare Providers",
        carePlan: "Care Journey",
        records: "Medical Records",
        guardian: "Fair-Bill AI / Guardian",
        appointments: "Appointments",
        business: "Business Model",
        settings: "Settings & Consent",
      },
    },
    pages: {
      home: {
        badge: "NIROPATH Care Portal · Patient & Family Workspace",
        greetingSuffix: "Swagat hai",
        heroTitle: "Healthcare ab zyada clear aur aasaan.",
        heroDesc:
          "Apna 3D Care Orbit dekhein, NIROPATH Bot se English, Hindi ya Hinglish mein baat karein, HealthMap par real hospitals dhundhein, ya apna out-of-pocket kharch samjhein.",
        chatBtn: "NIROPATH Bot se baat karein",
        healthMapBtn: "HealthMap kholein",
        openAiBtn: "Full-Screen AI Navigator kholein",
        fairBillBtn: "Fair-Bill AI",
        hubBtn: "Intelligence Hub (ML / Reports / Trust)",
        notifications: "Notifications",
        updates: "updates",
        calcEyebrow: "Hospital Bill se Aage",
        calcTitle: "True Out-of-Pocket Calculator",
        calcDesc:
          "Treatment estimate ke saath travel, rukne, khana aur income loss jodein. Entered aur estimated values alag dikhti hain.",
        calcLink: "Poori Cost Intelligence",
        localTotal: "Local City Total",
        referralTotal: "Doosre City ka Comparison (travel/stay ke saath)",
        familyTitle: "Family Profiles & Consent Scopes",
        addProfile: "Profile jodein",
        offlineTitle: "Offline / Low-Bandwidth Vault",
        offlineDesc:
          "Weak network areas ke liye emergency numbers, checklists aur saved details locally store karein.",
        syncOffline: "Offline Snapshot Sync karein",
        previewOffline: "Offline Mode dekhein",
        exitOffline: "Offline Preview band karein",
      },
      login: {
        eyebrow: "Single Unified Login",
        heading: "Ek login. Teen tailored workspaces.",
        subtext:
          "NIROPATH aapka role automatically detect karke Control Centre, Care Portal ya Partner Hub par le jaata hai.",
        emailLabel: "Email Address",
        passwordLabel: "Password",
        signInBtn: "NIROPATH mein Login karein",
        signingIn: "Login ho raha hai…",
        demoAccountsTitle: "Demo Accounts",
        demoAccountsDesc:
          "Credentials test karein ya quick demo ke liye One-Click Demo Login use karein.",
        useDemoBtn: "Demo Account bharein",
        quickLoginBtn: "One-Click Login",
        publicHealthMap: "Public HealthMap",
        demoNotice:
          "Demo notice: Saare 7 accounts sirf local hackathon demo ke liye fictional credentials hain.",
      },
      settings: {
        title: "Settings, Language, Accessibility & Consent",
        subtitle:
          "Language, Hindi/English/Hinglish voice mode, accessibility controls aur consent receipts yahan manage karein.",
        sessionTitle: "Session & Identity",
        signOutBtn: "Sign Out",
        onboardingTitle: "Patient Profile & Optional Onboarding",
        langVoiceTitle: "Language & Voice Settings",
        mvpLangLabel: "Active Platform Language",
        spokenModeLabel: "Spoken Response Mode",
        codeSwitchLabel: "EN/HI code-switching (Hinglish) allow karein",
        sharedDeviceLabel: "Shared/public device guard (private data loudly read na karein)",
        accessibilityTitle: "Accessibility & Display Controls",
        orbit2DLabel: "2D Accessible Orbit Mode (WebGL 3D bypass)",
        reducedMotionLabel: "Reduced Motion (orbit & robot animations kam karein)",
        highContrastLabel: "High-Contrast Mode",
        consentsTitle: "Consent Receipts & Privacy Controls",
      },
      healthmap: {
        title: "NIROPATH Interactive HealthMap",
        subtitle:
          "OpenStreetMap real location discovery + Admin-verified Partner Hub providers. Missing fields kabhi fabricate nahi hoti.",
        useGpsBtn: "Browser GPS use karein",
        searchBtn: "Facilities search karein",
        cityLabel: "City Preset",
        radiusLabel: "Radius",
        typeLabel: "Facility Type",
        emergencyOnly: "Sirf Emergency-tagged",
        searchPlaceholder: "Naam, specialty ya area se search karein…",
        askAiBtn: "Map par AI se poochein",
      },
      discover: {
        title: "Discover Healthcare",
        subtitle: "OpenStreetMap aur verified partners se synced real healthcare directory.",
        openHealthMap: "Interactive HealthMap kholein",
        compareSelected: "Selected Compare karein",
        searchPlaceholder: "Cardiology, cataract, lab, hospital search karein…",
        verifiedEmpanelled: "Verified Empanelled",
        priceNotPublished: "Provider ne price publish nahi kiya hai",
      },
      compare: {
        title: "Provider Comparison & Explainable Ranking",
        subtitle:
          "Real facilities ko transparent weights se compare karein; sponsored ads score mein kabhi shamil nahi hote.",
        costWeight: "Cost Weight",
        distanceWeight: "Distance Weight",
        verifiedWeight: "Verification & Freshness",
        hardConstraint: "Required: Verified Empanelled",
        emptyTitle: "Koi matching facility nahi mili",
        emptyDesc: "Filter clear karein ya upar se doosra city select karein.",
      },
      cost: {
        title: "Cost Intelligence",
        subtitle:
          "Verified provider-submitted tariffs aur official government schedules — unpublished rates kabhi fabricate nahi kiye jaate.",
        providerPricingTitle: "Verified Provider-Submitted Pricing",
        providerEmpty:
          "Price not published by provider. Partner Hub submission aur Admin approval ke baad verified tariffs yahan dikhengi.",
        govRefsTitle: "Official Government Reference Schedules",
        govRefsNote: "Private market quotes se bilkul alag dikhaya gaya hai.",
        unavailableTitle: "Reliable market cost estimate abhi available nahi hai",
        unavailableDesc:
          "Fake rates dikhane se bachne ke liye synthetic cost estimates band kiye gaye hain. Fair-Bill AI ya Intelligence Hub use karein.",
        openHubBtn: "Intelligence Hub kholein",
      },
      schemes: {
        title: "Scheme Navigator",
        subtitle:
          "Scheme eligibility, provider empanelment aur ABDM status ko alag-alag dekhein. AI approval guarantee nahi deta.",
        criteriaTitle: "Declared Household Criteria (Demo Rules)",
        ayushmanHold: "Ayushman PM-JAY Card hai",
        rationHold: "State Yellow/Orange Ration Card hai",
        cghsHold: "CGHS Beneficiary Card hai",
        updateBtn: "Scheme Guidance update karein",
      },
      guardian: {
        title: "CareCost Guardian (Fair-Bill AI)",
        subtitle:
          "Initial quote aur final hospital bill ko neutral, evidence-backed categories mein compare karein.",
        sendClarificationBtn: "Clarification Request bhejein",
        simulateReplyBtn: "Provider Reply dekhein (Demo)",
      },
      records: {
        title: "Medical Records & Report Summary",
        subtitle:
          "PDFs ya photos upload karein, original file safe rakhein aur simple summary dekhein.",
        uploadTitle: "Medical Document upload karein",
        uploadHint: "Formats: PDF, PNG, JPG, JPEG · Max: 15 MB · Original file safe rehti hai.",
      },
      carePlan: {
        title: "Care Plan & Journey Tracker",
        subtitle:
          "Treatment milestones, dependencies, planned/quoted/actual kharch aur reminders track karein.",
        milestonesTitle: "Journey Milestones & Dependencies",
      },
      appointments: {
        title: "Appointments & Verified Slot Booking",
        subtitle:
          "Slots sirf tab dikhte hain jab provider feed connect ho. Confirmation ke baad booking reference milta hai.",
        requestTitle: "Appointment request karein",
      },
      emergency: {
        badge: "Emergency-First Priority Mode",
        title: "Turant Emergency Medical Help Lein",
        subtitle:
          "Emergency mode mein cost shopping band hai. NIROPATH kabhi fake bed availability ya ambulance ETA nahi dikhata.",
        call108: "108 par Call karein (Ambulance)",
        call112: "112 par Call karein (National Emergency)",
        facilitiesTitle: "Real Emergency-Tagged Facilities (emergency=yes ya Verified Partner)",
        facilitiesNote:
          "Sirf clearly tagged emergency centres dikhaye gaye hain. Jaane se pehle phone par confirm zaroor karein.",
        findNearMe: "Mere paas dhundhein (GPS)",
      },
      intelligence: {
        title: "NIROPATH Clinical & Financial Intelligence Hub",
        subtitle:
          "Medical Report Summary, OCR Extraction, ML Cost Predictor, Recommender, Public Data Sources, Claim Checker & Privacy.",
        tabs: {
          reports: "Reports & OCR",
          ml: "ML Cost Predictor",
          recommend: "Recommender",
          sources: "Data Sources",
          credibility: "Claim Checker",
          privacy: "Privacy Centre",
        },
      },
      business: {
        title: "NIROPATH Business Model & Trust Framework",
        subtitle:
          "B2B2C healthcare ecosystem jahan patient navigation accessible rehta hai aur institutional SaaS operations support karta hai.",
      },
      admin: {
        title: "NIROPATH Control Centre",
        subtitle: "Real-data sources, partner verification, ad governance aur audit logs.",
        realDataTab: "Real Data Management",
      },
      partner: {
        logout: "Logout",
        patientPortal: "Care Portal",
      },
    },
  },
};

export function getStrings(lang: AppLanguage): UIStrings {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.en;
}
