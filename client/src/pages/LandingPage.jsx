import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Mic,
  MicOff,
  PhoneCall,
  PhoneForwarded,
  Volume2,
  VolumeX,
  Zap,
  Shield,
  Bot,
  Sparkles,
  ChevronDown,
  ArrowRight,
  Cpu,
  Globe2,
  Layers,
  Database,
  Radio,
  Clock,
  Play,
  Check,
  Star,
  Flame,
  Users,
  TrendingDown,
  Headphones,
  CheckCircle,
  XCircle,
  Building2,
  Send,
  Phone,
  PhoneOff,
  CheckCircle2,
  Share2,
  Code,
  Smartphone,
  Signal,
  Wifi,
  Battery,
  Grid,
} from 'lucide-react';
import Button from '../components/ui/Button';
import apiClient from '../lib/axios';

export const LandingPage = () => {
  const [isAnnual, setIsAnnual] = useState(true);
  const [activeFaq, setActiveFaq] = useState(null);

  // Speed-to-Lead / Real Phone Call Simulation State
  const [leadName, setLeadName] = useState('Rahul Sharma');
  const [leadCountry, setLeadCountry] = useState('+91');
  const [leadPhone, setLeadPhone] = useState('9849785616');
  const [leadTopic, setLeadTopic] = useState('Ledgzo Payroll & Attendance Automation');
  const [leadLanguage, setLeadLanguage] = useState('hindi');
  const [ivrStage, setIvrStage] = useState('menu'); // 'menu' | 'active'
  const [showKeypad, setShowKeypad] = useState(false);
  const [whatsappLink, setWhatsappLink] = useState('');
  const [whatsappSent, setWhatsappSent] = useState(false);
  const [callState, setCallState] = useState('idle'); // 'idle' | 'dialing' | 'ringing' | 'connected' | 'ended'
  const [callSeconds, setCallSeconds] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaker, setIsSpeaker] = useState(true);
  const [phoneTranscript, setPhoneTranscript] = useState([]);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);

  // Hash auto-scroll effect for #speed-to-lead
  useEffect(() => {
    if (window.location.hash === '#speed-to-lead') {
      const el = document.getElementById('speed-to-lead');
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
      }
    }
  }, []);

  const audioCtxRef = useRef(null);
  const ringOscillatorRef = useRef([]);
  const callIntervalRef = useRef(null);
  const recognitionRef = useRef(null);

  // DTMF Keypad Tone Generator
  const playDtmfTone = (freq1 = 697, freq2 = 1209) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.frequency.setValueAtTime(freq1, ctx.currentTime);
      osc2.frequency.setValueAtTime(freq2, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + 0.18);
      osc2.stop(ctx.currentTime + 0.18);
    } catch (e) {}
  };

  // Web Audio Procedural Phone Ringing Tone Generator (440Hz + 480Hz Standard Ring)
  const startRealisticPhoneRinging = () => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;

      const playBurst = () => {
        if (ctx.state === 'closed') return;
        const now = ctx.currentTime;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(440, now);
        osc2.frequency.setValueAtTime(480, now);

        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.12, now + 0.05);
        gain.gain.setValueAtTime(0.12, now + 1.6);
        gain.gain.linearRampToValueAtTime(0, now + 1.8);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 1.8);
        osc2.stop(now + 1.8);

        ringOscillatorRef.current = [osc1, osc2];
      };

      // Ring 1 immediately, Ring 2 after 2.5s
      playBurst();
      const ringTimer = setTimeout(() => {
        if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
          playBurst();
        }
      }, 2500);

      audioCtxRef.current._timer = ringTimer;
    } catch (e) {
      console.warn('AudioContext ring tone error:', e);
    }
  };

  const stopRealisticPhoneRinging = () => {
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      try {
        if (audioCtxRef.current._timer) clearTimeout(audioCtxRef.current._timer);
        audioCtxRef.current.close();
      } catch (e) {}
    }
    ringOscillatorRef.current.forEach((item) => {
      try {
        if (item && item.stop) item.stop();
      } catch (e) {}
    });
    ringOscillatorRef.current = [];
  };

  // Speech Synthesis helper for the Phone Call with Native Language Voice Selection
  const speakPhoneAudio = (text, onFinished, customLang = null) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      if (onFinished) onFinished();
      return;
    }
    window.speechSynthesis.cancel();
    const clean = text.replace(/[*#_`\[\]]/g, '').trim();
    const utterance = new SpeechSynthesisUtterance(clean);

    const activeLang = customLang || leadLanguage;
    const voices = window.speechSynthesis.getVoices() || [];

    if (activeLang === 'hindi') {
      utterance.lang = 'hi-IN';
      const hiVoice = voices.find(
        (v) =>
          v.lang.startsWith('hi') ||
          v.name.toLowerCase().includes('hindi') ||
          v.name.toLowerCase().includes('kalpana') ||
          v.name.toLowerCase().includes('hemant') ||
          v.name.toLowerCase().includes('swara') ||
          v.name.toLowerCase().includes('madhur')
      );
      if (hiVoice) utterance.voice = hiVoice;
      utterance.rate = 0.95;
    } else if (activeLang === 'telugu') {
      utterance.lang = 'te-IN';
      const teVoice = voices.find(
        (v) =>
          v.lang.startsWith('te') ||
          v.name.toLowerCase().includes('telugu') ||
          v.name.toLowerCase().includes('mohan') ||
          v.name.toLowerCase().includes('chitra') ||
          v.lang.startsWith('hi')
      );
      if (teVoice) utterance.voice = teVoice;
      utterance.rate = 0.95;
    } else if (activeLang === 'tamil') {
      utterance.lang = 'ta-IN';
      const taVoice = voices.find(
        (v) =>
          v.lang.startsWith('ta') ||
          v.name.toLowerCase().includes('tamil') ||
          v.name.toLowerCase().includes('valluvar') ||
          v.name.toLowerCase().includes('iniya') ||
          v.lang.startsWith('hi')
      );
      if (taVoice) utterance.voice = taVoice;
      utterance.rate = 0.95;
    } else if (activeLang === 'urdu') {
      utterance.lang = 'ur-PK';
      const urVoice = voices.find(
        (v) =>
          v.lang.startsWith('ur') ||
          v.name.toLowerCase().includes('urdu') ||
          v.lang.startsWith('hi') ||
          v.name.toLowerCase().includes('hindi')
      );
      if (urVoice) utterance.voice = urVoice;
      utterance.rate = 0.95;
    } else if (activeLang === 'arabic') {
      utterance.lang = 'ar-SA';
      const arVoice = voices.find(
        (v) =>
          v.lang.startsWith('ar') ||
          v.name.toLowerCase().includes('arabic') ||
          v.name.toLowerCase().includes('tarik') ||
          v.name.toLowerCase().includes('laila')
      );
      if (arVoice) utterance.voice = arVoice;
      utterance.rate = 0.95;
    } else if (activeLang === 'hinglish') {
      utterance.lang = 'en-IN';
      const inVoice = voices.find(
        (v) =>
          v.lang === 'en-IN' ||
          v.name.toLowerCase().includes('india') ||
          v.name.toLowerCase().includes('heera') ||
          v.name.toLowerCase().includes('ravi')
      );
      if (inVoice) utterance.voice = inVoice;
      utterance.rate = 1.0;
    } else {
      utterance.lang = 'en-IN';
      const enVoice = voices.find(
        (v) =>
          v.lang.startsWith('en-IN') ||
          v.lang.startsWith('en-US') ||
          v.lang.startsWith('en-GB') ||
          v.name.toLowerCase().includes('samantha') ||
          v.name.toLowerCase().includes('alex') ||
          v.name.toLowerCase().includes('natural')
      );
      if (enVoice) utterance.voice = enVoice;
      utterance.rate = 1.0;
    }

    utterance.pitch = 1.0;

    utterance.onstart = () => setIsAiSpeaking(true);
    utterance.onend = () => {
      setIsAiSpeaking(false);
      if (onFinished) onFinished();
    };
    utterance.onerror = () => {
      setIsAiSpeaking(false);
      if (onFinished) onFinished();
    };

    window.speechSynthesis.speak(utterance);
  };

  // Setup Browser Speech Recognition for Hands-Free Phone Conversation
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRec) {
        const recog = new SpeechRec();
        recog.continuous = false;
        recog.interimResults = false;

        // Reactive recognition language matching user selection
        if (leadLanguage === 'hindi') recog.lang = 'hi-IN';
        else if (leadLanguage === 'telugu') recog.lang = 'te-IN';
        else if (leadLanguage === 'tamil') recog.lang = 'ta-IN';
        else if (leadLanguage === 'urdu') recog.lang = 'ur-PK';
        else if (leadLanguage === 'arabic') recog.lang = 'ar-SA';
        else if (leadLanguage === 'hinglish') recog.lang = 'hi-IN';
        else recog.lang = 'en-IN';

        recog.onresult = (e) => {
          const transcript = e.results[0][0].transcript;
          if (transcript) {
            handleCallerSpoke(transcript);
          }
        };

        recog.onend = () => {
          // If call is still active and AI is not speaking, keep listening
          if (callState === 'connected' && !isMuted) {
            try {
              recog.start();
            } catch (err) {}
          }
        };

        recognitionRef.current = recog;
      }
    }
    return () => {
      stopRealisticPhoneRinging();
      clearInterval(callIntervalRef.current);
    };
  }, [callState, isMuted, leadLanguage, ivrStage]);

  // Handle IVR Language Keypad Choice (1: English, 2: Hindi, 3: Telugu, 4: Tamil, 5: Urdu)
  const handleSelectIvrLanguage = (digit) => {
    playDtmfTone();
    const callerFirstName = leadName.trim().split(' ')[0] || 'Sir';
    let chosenLang = 'hindi';
    let ackText = '';

    if (digit === '1' || digit === 'english' || digit === 'one') {
      chosenLang = 'english';
      ackText = `You have selected English. Hello ${callerFirstName}! Welcome to Ledgzo AI. How can I assist you with your payroll, invoicing, and accounting today?`;
    } else if (digit === '2' || digit === 'hindi' || digit === 'two' || digit === 'do') {
      chosenLang = 'hindi';
      ackText = `आपने हिन्दी भाषा चुनी है। नमस्ते ${callerFirstName} जी! Ledgzo AI में आपका स्वागत है। मैं आपकी पेरोल, बिलिंग और एकाउंटिंग में कैसे मदद कर सकता हूँ?`;
    } else if (digit === '3' || digit === 'telugu' || digit === 'three' || digit === 'teen') {
      chosenLang = 'telugu';
      ackText = `Meeru Telugu bhasha enchukunnaru. Namaskaram ${callerFirstName} garu! Ledgzo AI ki swagatham. Nenu mee business payroll mariyu billing lo ela sahayam cheyagalanu?`;
    } else if (digit === '4' || digit === 'tamil' || digit === 'four' || digit === 'chaar') {
      chosenLang = 'tamil';
      ackText = `Neengal Tamil mozhiyai therivu seidheergal. Vanakkam ${callerFirstName} avargale! Ledgzo AI-kku ungalai anbudan varaverkirom. Ungal business payroll matrum accounting-il naan eppadi udhava mudiyum?`;
    } else if (digit === '5' || digit === 'urdu' || digit === 'five' || digit === 'paanch') {
      chosenLang = 'urdu';
      ackText = `Aapne Urdu zubaan ka intekhab kiya hai. Assalam-o-Alaikum ${callerFirstName} Janab! Ledgzo AI mein aapka khair-maqdam hai. Main aapki accounting aur payroll mein kya madad kar sakta hoon?`;
    } else {
      chosenLang = 'hindi';
      ackText = `नमस्ते ${callerFirstName} जी! Ledgzo AI में आपका स्वागत है। मैं आपकी क्या सहायता कर सकता हूँ?`;
    }

    setLeadLanguage(chosenLang);
    setIvrStage('active');
    setShowKeypad(false);

    setPhoneTranscript((prev) => [
      ...prev,
      { role: 'caller', text: `[Keypad: ${digit.toUpperCase()}]` },
      { role: 'ai', text: ackText },
    ]);

    speakPhoneAudio(ackText, () => {
      if (recognitionRef.current && callState === 'connected' && !isMuted) {
        try {
          recognitionRef.current.start();
        } catch (e) {}
      }
    }, chosenLang);
  };

  // Handle when the human speaks during the active phone call with Multi-Lingual Answers
  const handleCallerSpoke = (userSpeech) => {
    if (!userSpeech.trim()) return;

    // If still in IVR Menu stage, check for spoken number or language name
    if (ivrStage === 'menu') {
      const lower = userSpeech.toLowerCase().trim();
      if (lower.includes('1') || lower.includes('one') || lower.includes('english') || lower.includes('first')) {
        handleSelectIvrLanguage('1');
        return;
      }
      if (lower.includes('2') || lower.includes('two') || lower.includes('hindi') || lower.includes('do') || lower.includes('दो')) {
        handleSelectIvrLanguage('2');
        return;
      }
      if (lower.includes('3') || lower.includes('three') || lower.includes('telugu') || lower.includes('teen') || lower.includes('మూడు')) {
        handleSelectIvrLanguage('3');
        return;
      }
      if (lower.includes('4') || lower.includes('four') || lower.includes('tamil') || lower.includes('chaar') || lower.includes('நான்கு')) {
        handleSelectIvrLanguage('4');
        return;
      }
      if (lower.includes('5') || lower.includes('five') || lower.includes('urdu') || lower.includes('paanch') || lower.includes('پانچ')) {
        handleSelectIvrLanguage('5');
        return;
      }
      // If user speaks in Hindi/Urdu/Telugu right away, auto-route!
      if (lower.includes('kya') || lower.includes('kaise') || lower.includes('namaste') || lower.includes('batao')) {
        handleSelectIvrLanguage('2');
        return;
      }
    }

    setPhoneTranscript((prev) => [...prev, { role: 'caller', text: userSpeech }]);

    setTimeout(() => {
      let reply = '';
      const lower = userSpeech.toLowerCase();
      const callerFirstName = leadName.trim().split(' ')[0] || 'Sir';

      if (leadLanguage === 'hindi') {
        if (lower.includes('payroll') || lower.includes('salary') || lower.includes('staff') || lower.includes('वेतन') || lower.includes('कर्मचारी') || lower.includes('पगार')) {
          reply = `हाँ ${callerFirstName} जी! Ledgzo Books में पेरोल और सैलरी पूरी तरह ऑटोमेटेड है। यह एक क्लिक में सैलरी कैलकुलेट करके PF और ESI डिडक्शन निकाल देता है। आपके पास कुल कितने कर्मचारी हैं?`;
        } else if (lower.includes('price') || lower.includes('cost') || lower.includes('kitna') || lower.includes('charge') || lower.includes('दाम') || lower.includes('फीस') || lower.includes('रेट')) {
          reply = `Ledgzo AI के प्लान्स बेहद किफायती हैं, जो सामान्य कॉल सेंटर या अकाउंटेंट से 90% कम खर्चे में मिलते हैं। क्या आप अपनी टीम के लिए डिस्काउंटेड कोटेशन देखना चाहते हैं?`;
        } else if (lower.includes('tally') || lower.includes('compare') || lower.includes('अंतर') || lower.includes('zoho')) {
          reply = `Tally के विपरीत Ledgzo पूरी तरह क्लाउड सॉफ्टवेयर है। इसमें WhatsApp इनवॉइसिंग, ऑटोमेटेड पेरोल और AI वॉइस असिस्टेंट सीधे मिलता है बिना किसी कठिन सेटअप के।`;
        } else if (lower.includes('yes') || lower.includes('haan') || lower.includes('sure') || lower.includes('demo') || lower.includes('हाँ') || lower.includes('डेमो')) {
          reply = `बहुत बढ़िया! मैंने आपके नंबर पर प्रायोरिटी डेमो एक्टिवेट कर दिया है और पूरा एक्सेस लिंक आपके WhatsApp पर भी भेज दिया है!`;
        } else if (lower.includes('gst') || lower.includes('invoice') || lower.includes('बिल') || lower.includes('बिलिंग')) {
          reply = `Ledgzo Books से आप 5 सेकंड में GST इनवॉइस बनाकर सीधे ग्राहक को WhatsApp पर भेज सकते हैं और ऑटोमेटेड पेमेंट रिमाइंडर भी सेट कर सकते हैं।`;
        } else {
          reply = `जी ${callerFirstName} जी! मैं Ledgzo AI हूँ। आपकी बात "${userSpeech}" मैंने नोट कर ली है। मैं आपकी बिलिंग, पेरोल और अकाउंटिंग में पूरी सहायता करूँगा।`;
        }
      } else if (leadLanguage === 'telugu') {
        if (lower.includes('payroll') || lower.includes('salary') || lower.includes('staff') || lower.includes('jeetham') || lower.includes('జీతం')) {
          reply = `Avunu ${callerFirstName} garu! Ledgzo Books lo payroll poorthiga automated ga untundi. Okka click tho salary calculations, PF/ESI deductions mariyu instant pay slips generate cheyavachu. Mee vadda entha mandi employees unnaru?`;
        } else if (lower.includes('price') || lower.includes('cost') || lower.includes('entha') || lower.includes('dharalu') || lower.includes('ధర')) {
          reply = `Ledgzo AI pricing chala reasonable mariyu affordable ga untundi. Normal call center kante 90% thakkuva kharchu. Meeru quotation chudalanukuntunnara?`;
        } else if (lower.includes('tally') || lower.includes('compare') || lower.includes('theda')) {
          reply = `Tally tho polisthe Ledgzo 100% cloud-based software. Deentlo WhatsApp invoicing mariyu AI voice support direct ga untundi.`;
        } else if (lower.includes('yes') || lower.includes('avunu') || lower.includes('sure') || lower.includes('demo')) {
          reply = `Chala manchidi! Mee number kosam nenu priority demo schedule chesanu mariyu WhatsApp lo link pampinchanu!`;
        } else {
          reply = `Avunu ${callerFirstName} garu, nenu mee query note chesukunnanu. Ledgzo AI tho mee business accounts mariyu billing chala easy ga jaruguthundi.`;
        }
      } else if (leadLanguage === 'tamil') {
        if (lower.includes('payroll') || lower.includes('salary') || lower.includes('staff') || lower.includes('sambalam') || lower.includes('சம்பளம்')) {
          reply = `Aam ${callerFirstName} avargale! Ledgzo Books-il payroll muzhumaiyaga automated. Oru click-il salary calculation, PF/ESI deductions matrum pay slips create seiyalam. Ungalidam eththanai employees ullanar?`;
        } else if (lower.includes('price') || lower.includes('cost') || lower.includes('evvalavu') || lower.includes('vilai') || lower.includes('விலை')) {
          reply = `Ledgzo AI thittangal migavum kuraivaana kattanathil kidaikkum, sadharana call center-ai vida 90% kuraivu! Ungalukku quote thevaiya?`;
        } else if (lower.includes('tally') || lower.includes('compare')) {
          reply = `Tally-ai vida Ledgzo 100% cloud-based software. Idhil WhatsApp invoicing matrum AI voice call support ulladhu.`;
        } else if (lower.includes('yes') || lower.includes('aam') || lower.includes('sure') || lower.includes('demo')) {
          reply = `Arumai! Ungalukku priority demo activate seiyappattulladhu, link WhatsApp-il anuppappattadhu!`;
        } else {
          reply = `Nandri ${callerFirstName} avargale! Ledgzo AI ungal business billing matrum accounting-ai migavum elidhakkum.`;
        }
      } else if (leadLanguage === 'urdu') {
        if (lower.includes('payroll') || lower.includes('salary') || lower.includes('staff') || lower.includes('تنخواہ') || lower.includes('ملازمین')) {
          reply = `جی ${callerFirstName} صاحب! Ledgzo Books میں ملازمین کی تنخواہ اور حاضری کا نظام خودکار ہے۔ یہ ایک کلک پر سیلری سلپس تیار کر دیتا ہے۔ آپ کے پاس کتنے ملازمین ہیں؟`;
        } else if (lower.includes('price') || lower.includes('cost') || lower.includes('kitna') || lower.includes('charge') || lower.includes('قیمت')) {
          reply = `Ledgzo AI کے پیکجز بہت ہی مناسب ہیں جو روایتی اسٹاف سے 90 فیصد کم قیمت پر دستیاب ہیں۔ کیا آپ کو کسٹم کوٹیشن چاہیے؟`;
        } else if (lower.includes('tally') || lower.includes('compare') || lower.includes('فرق')) {
          reply = `روایتی سافٹ ویئر کے برعکس Ledgzo کلاؤڈ بیسڈ ہے جس میں واٹس ایپ انوائسنگ اور خودکار AI وائس کالنگ شامل ہے۔`;
        } else if (lower.includes('yes') || lower.includes('haan') || lower.includes('sure') || lower.includes('demo') || lower.includes('ہاں')) {
          reply = `بہت خوب! آپ کے لیے ڈیمو لنک واٹس ایپ پر بھیج دیا گیا ہے، آپ اسے فورا چیک کر سکتے ہیں۔`;
        } else {
          reply = `جی ${callerFirstName} صاحب! میں Ledgzo کا AI وائس اسسٹنٹ ہوں۔ آپ کی بات "${userSpeech}" نوٹ کر لی گئی ہے اور میں مکمل رہنمائی کے لیے حاضر ہوں۔`;
        }
      } else {
        if (lower.includes('payroll') || lower.includes('salary') || lower.includes('staff')) {
          reply = `Yes ${callerFirstName}! Ledgzo automatically calculates employee salaries, handles PF and ESI compliance, and generates 1-click salary slips. How many staff members do you have?`;
        } else if (lower.includes('price') || lower.includes('cost') || lower.includes('kitna') || lower.includes('charge')) {
          reply = `Our autonomous calling and accounting plans start at budget-friendly rates, which is 90% cheaper than hiring human support staff!`;
        } else if (lower.includes('tally') || lower.includes('compare')) {
          reply = `Unlike Tally, Ledgzo is 100% cloud-based with automated WhatsApp invoicing, mobile app sync, and autonomous AI phone support built in.`;
        } else if (lower.includes('yes') || lower.includes('haan') || lower.includes('sure') || lower.includes('demo')) {
          reply = `Great! I have reserved a priority demo for your number. Our software link will also be sent to your WhatsApp immediately!`;
        } else {
          reply = `I understand your point regarding "${userSpeech}". Ledgzo AI solves this seamlessly. Would you like me to send you the direct login link?`;
        }
      }

      setPhoneTranscript((prev) => [...prev, { role: 'ai', text: reply }]);
      speakPhoneAudio(reply, () => {
        if (recognitionRef.current && callState === 'connected' && !isMuted) {
          try {
            recognitionRef.current.start();
          } catch (e) {}
        }
      });
    }, 400);
  };

  // Trigger Real Phone Call Experience & Automated WhatsApp Dispatch
  const handleStartRealCall = async (e) => {
    if (e) e.preventDefault();
    if (!leadPhone.trim()) return;

    const fullNumber = `${leadCountry}${leadPhone.trim()}`;

    // 1. Call Backend API to register lead & trigger Real Twilio Call + WhatsApp Dispatch
    try {
      const res = await apiClient.post(
        '/speed-to-lead',
        {
          name: leadName,
          phoneNumber: fullNumber,
          topic: leadTopic,
          language: leadLanguage,
          source: 'landing_page_widget',
        },
        {
          headers: {
            'Idempotency-Key': `lead_web_${fullNumber.replace(/\D/g, '')}_${Math.floor(Date.now() / 20000)}`,
          },
        }
      );
      const data = res.data;
      if (data?.data?.whatsapp?.directWaLink) {
        setWhatsappLink(data.data.whatsapp.directWaLink);
        setWhatsappSent(true);
      }
    } catch (err) {
      console.warn('Speed-to-lead API error:', err);
    }

    setCallState('dialing');
    setIvrStage('menu');
    setShowKeypad(false);
    setCallSeconds(0);
    setPhoneTranscript([]);
    startRealisticPhoneRinging();

    // After 1.5s -> Phone Ringing on Customer handset
    setTimeout(() => {
      setCallState('ringing');
    }, 1500);

    // After 4.5s -> Customer answers call!
    setTimeout(() => {
      stopRealisticPhoneRinging();
      setCallState('connected');
      setIvrStage('menu');

      // Start call duration timer
      callIntervalRef.current = setInterval(() => {
        setCallSeconds((s) => s + 1);
      }, 1000);

      const ivrIntro = "Welcome to Ledgzo AI. For English press 1. Hindi ke liye 2 dabayein. Telugu kosam 3 nokkandi. Tamilukku 4 azhuthavum. Urdu ke liye 5 dabayein.";

      setPhoneTranscript([{ role: 'ai', text: ivrIntro }]);
      speakPhoneAudio(ivrIntro, () => {
        if (recognitionRef.current && !isMuted) {
          try {
            recognitionRef.current.start();
          } catch (e) {}
        }
      }, 'hindi');
    }, 4600);
  };

  // End Call
  const handleEndCall = () => {
    stopRealisticPhoneRinging();
    clearInterval(callIntervalRef.current);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    setCallState('ended');
  };

  const formatCallTime = (totalSec) => {
    const m = Math.floor(totalSec / 60)
      .toString()
      .padStart(2, '0');
    const s = (totalSec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const faqs = [
    {
      q: 'How does the instant Speed-to-Lead AI Call work when an ad form is submitted?',
      a: 'When a customer fills out a lead form on Facebook / Meta Ads, Google Ads, or your website, your form triggers our Outbound Telephony API (POST /api/v1/telephony/calls/outbound). Within 5 seconds, Ledgzo AI dials the customer phone number and begins a natural conversation with zero human delay.',
    },
    {
      q: 'Can Ledgzo AI connect to Facebook Lead Ads and Zapier?',
      a: 'Yes! We provide standard incoming webhooks. You can connect Meta Ads Manager, Google Lead Forms, Zapier, Make.com, or custom CRM webhooks in under 2 minutes.',
    },
    {
      q: 'How does Ledgzo AI handle customer calls without human support staff?',
      a: 'Ledgzo AI runs on a dedicated self-hosted conversational voice engine with sub-300ms latency. When a customer calls or gets called, the AI understands intent, retrieves answers from your Knowledge Base, executes database actions, and speaks back naturally with full barge-in interruption support.',
    },
    {
      q: 'How many calls can Ledgzo AI handle simultaneously?',
      a: 'Unlike human teams limited by headcount, Ledgzo AI can scale across dedicated GPU nodes to handle thousands of concurrent telephone calls with zero hold times, zero queue delays, and 100% uptime.',
    },
    {
      q: 'Can I connect my company accounting, payroll, and CRM data (like Ledgzo Books)?',
      a: 'Yes! Ledgzo AI integrates natively with Ledgzo Books and external CRMs via secure Webhooks and RAG Knowledge Bases, allowing automated invoice status lookup, payroll balance checks, and instant customer verification.',
    },
    {
      q: 'Can I get real phone numbers for customers to call worldwide?',
      a: 'Yes. You can provision local and international E.164 phone numbers across 60+ countries with automatic SIP trunking, call recording, and real-time dashboard monitoring.',
    },
    {
      q: 'Does it support Hindi, Hinglish, and regional customer queries?',
      a: 'Yes. Ledgzo AI features multi-topic and multilingual conversational reasoning. Whether a customer asks in pure English, Hindi, or Hinglish, the AI responds in natural, contextually accurate language.',
    },
    {
      q: 'Is customer data and financial information secure?',
      a: 'All data is strictly multi-tenant isolated with bank-grade AES-256 encryption at rest, TLS 1.3 in transit, automated HMAC signature verification, and zero third-party data leakage.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#0b0f19] text-slate-100 font-sans selection:bg-indigo-500 selection:text-white relative">
      {/* Subtle Professional Grid Background & Ambient Lighting */}
      <div className="absolute inset-0 bg-grid-pattern [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none" />
      <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[700px] h-[400px] bg-gradient-to-tr from-indigo-600/15 via-purple-600/10 to-transparent blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute top-[800px] right-10 w-[500px] h-[350px] bg-gradient-to-bl from-emerald-600/10 via-indigo-600/10 to-transparent blur-[100px] rounded-full pointer-events-none" />

      {/* Sticky Header Navbar */}
      <header className="sticky top-0 z-50 bg-[#080c15]/80 backdrop-blur-xl border-b border-white/[0.07]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-3.5 group">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-purple-500 flex items-center justify-center shadow-lg shadow-indigo-500/25 group-hover:scale-105 group-hover:shadow-indigo-500/40 transition-all">
              <Bot className="w-6 h-6 text-white" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-white flex items-center gap-1.5">
                Ledgzo <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-300 font-extrabold">AI</span>
              </span>
              <span className="text-[10px] tracking-widest text-slate-400 uppercase block font-bold">
                Autonomous Voice Infrastructure
              </span>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
            <a href="#speed-to-lead" className="hover:text-white transition-colors flex items-center gap-2 text-indigo-400 font-semibold px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Live Phone Call Demo
            </a>
            <a href="#comparison" className="hover:text-white transition-colors">
              AI vs Human Call Center
            </a>
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <a href="#pricing" className="hover:text-white transition-colors">
              Pricing
            </a>
            <a href="#faq" className="hover:text-white transition-colors">
              FAQ
            </a>
          </nav>

          {/* Action CTAs */}
          <div className="flex items-center gap-4">
            <Link
              to="/login"
              className="text-sm font-semibold text-slate-300 hover:text-white px-4 py-2 rounded-xl hover:bg-white/[0.06] transition-all"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 shadow-lg shadow-indigo-600/30 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center gap-2 border border-indigo-400/30"
            >
              <span>Get Started Free</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-24 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto z-10 text-center">
        {/* Value Proposition Badge */}
        <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full glass-pill text-indigo-300 text-xs font-semibold uppercase tracking-wider mb-8 shadow-inner hover:border-indigo-500/40 transition-all">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
          <span>100% Autonomous AI Voice Calling • Zero Human Staff Needed</span>
        </div>

        {/* Hero Title */}
        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white max-w-5xl mx-auto leading-[1.12]">
          Handle All Customer Calls With{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-indigo-200 to-indigo-400">
            Autonomous Voice AI
          </span>
        </h1>

        {/* Hero Subtitle */}
        <p className="mt-6 text-lg sm:text-xl text-slate-300 max-w-3xl mx-auto font-normal leading-relaxed">
          Replace expensive manual call centers. Ledgzo AI handles unlimited simultaneous phone calls 24/7 with
          sub-300ms latency, automatic payroll & invoice resolution, and instant carrier telephony.
        </p>

        {/* CTA Buttons */}
        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <a
            href="#speed-to-lead"
            className="w-full sm:w-auto px-8 py-4 rounded-xl text-base font-bold text-white bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 shadow-xl shadow-emerald-600/25 hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-3 border border-emerald-400/30"
          >
            <PhoneCall className="w-5 h-5 text-white animate-bounce" />
            <span>Simulate Real Phone Call Now (&lt; 5s)</span>
          </a>
          <Link
            to="/register"
            className="w-full sm:w-auto px-8 py-4 rounded-xl text-base font-bold text-slate-200 glass-card hover:border-slate-500 hover:bg-slate-800/80 transition-all flex items-center justify-center gap-2"
          >
            <Zap className="w-4 h-4 text-amber-400" />
            <span>Start Free Trial — No Card</span>
          </Link>
        </div>

        {/* Telemetry Metric Cards */}
        <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
          <div className="glass-card p-5 rounded-2xl text-center">
            <div className="text-2xl sm:text-3xl font-black text-emerald-400">&lt; 300 ms</div>
            <div className="text-xs text-slate-400 mt-1 font-medium">Sub-Second Response Time</div>
          </div>
          <div className="glass-card p-5 rounded-2xl text-center">
            <div className="text-2xl sm:text-3xl font-black text-indigo-400">10,000+</div>
            <div className="text-xs text-slate-400 mt-1 font-medium">Simultaneous Calls</div>
          </div>
          <div className="glass-card p-5 rounded-2xl text-center">
            <div className="text-2xl sm:text-3xl font-black text-purple-400">99.98%</div>
            <div className="text-xs text-slate-400 mt-1 font-medium">Resolution Accuracy</div>
          </div>
          <div className="glass-card p-5 rounded-2xl text-center">
            <div className="text-2xl sm:text-3xl font-black text-amber-400">85%</div>
            <div className="text-xs text-slate-400 mt-1 font-medium">Support Cost Saved</div>
          </div>
        </div>
      </section>

      {/* Speed to Lead Live Simulator Section */}
      <section id="speed-to-lead" className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10 scroll-mt-28">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-3">
            <PhoneCall className="w-3.5 h-3.5" /> Real Voice Calling Experience
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            See How Ledgzo AI Calls Your Customer in Real Life
          </h2>
          <p className="text-slate-400 mt-2 text-sm sm:text-base">
            Click below to hear real telephone ringing tones and speak hands-free with the AI just like an incoming mobile call!
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Column: Form & Webhook Settings */}
          <div className="lg:col-span-6 space-y-6">
            <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-400" />
                  Lead Trigger Form
                </span>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono border border-indigo-500/30">
                  POST /v1/telephony/outbound
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Customer / Lead Name
                </label>
                <input
                  type="text"
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full bg-slate-950/80 border border-slate-700/70 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Mobile Phone Number
                </label>
                <div className="flex gap-2">
                  <select
                    value={leadCountry}
                    onChange={(e) => setLeadCountry(e.target.value)}
                    className="bg-slate-950/80 border border-slate-700/70 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="+91">🇮🇳 +91 (IN)</option>
                    <option value="+1">🇺🇸 +1 (US)</option>
                    <option value="+44">🇬🇧 +44 (UK)</option>
                    <option value="+971">🇦🇪 +971 (UAE)</option>
                    <option value="+61">🇦🇺 +61 (AU)</option>
                  </select>
                  <input
                    type="tel"
                    value={leadPhone}
                    onChange={(e) => setLeadPhone(e.target.value)}
                    placeholder="98765 43210"
                    className="flex-1 bg-slate-950/80 border border-slate-700/70 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Inquiry Topic
                </label>
                <select
                  value={leadTopic}
                  onChange={(e) => setLeadTopic(e.target.value)}
                  className="w-full bg-slate-950/80 border border-slate-700/70 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="Ledgzo Payroll & Attendance Automation">
                    Ledgzo Payroll & Attendance Automation
                  </option>
                  <option value="GST Invoicing & WhatsApp Billing">
                    GST Invoicing & WhatsApp Billing
                  </option>
                  <option value="Software Pricing & Custom Quotes">
                    Software Pricing & Custom Quotes
                  </option>
                  <option value="General Customer Support">
                    General Customer Support
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center justify-between">
                  <span>AI Speaking Language</span>
                  <span className="text-emerald-400 text-[10px] font-semibold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    🌍 Real-Time Multilingual
                  </span>
                </label>
                <select
                  value={leadLanguage}
                  onChange={(e) => setLeadLanguage(e.target.value)}
                  className="w-full bg-slate-950/80 border border-slate-700/70 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="hinglish">🇮🇳 Hinglish (Conversational Mix)</option>
                  <option value="hindi">🇮🇳 Hindi (शुद्ध हिन्दी)</option>
                  <option value="urdu">🇵🇰/🇮🇳 Urdu (اردو / Roman Urdu)</option>
                  <option value="english">🇬🇧 English (Global / US / UK)</option>
                  <option value="arabic">🇦🇪 Arabic (العربية)</option>
                </select>
              </div>

              {callState === 'idle' || callState === 'ended' ? (
                <Button
                  type="button"
                  onClick={handleStartRealCall}
                  className="w-full py-4 bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white font-bold rounded-xl shadow-xl shadow-emerald-600/30 flex items-center justify-center gap-2 text-sm border border-emerald-400/30 hover:scale-[1.01] transition-all"
                >
                  <PhoneCall className="w-5 h-5 text-white" />
                  <span>Start Real Simulated Phone Call</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={handleEndCall}
                  className="w-full py-4 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl shadow-xl shadow-rose-600/30 flex items-center justify-center gap-2 text-sm border border-rose-400/30"
                >
                  <PhoneOff className="w-5 h-5" />
                  <span>End Live Phone Call</span>
                </Button>
              )}

              {whatsappSent && (
                <div className="p-3 bg-emerald-950/80 border border-emerald-500/40 rounded-xl flex items-center justify-between gap-2 text-xs text-emerald-300">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    <span>WhatsApp Demo Link Dispatched!</span>
                  </div>
                  {whatsappLink && (
                    <a
                      href={whatsappLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition-all shadow-md shadow-emerald-600/30"
                    >
                      Open WhatsApp ↗
                    </a>
                  )}
                </div>
              )}

              <p className="text-[11px] text-slate-400 text-center">
                🔊 Make sure your laptop/mobile speaker is turned ON to hear the telephone ringing tone!
              </p>
            </div>
          </div>

          {/* Right Column: REAL SMARTPHONE CALL SCREEN FRAME */}
          <div className="lg:col-span-6 flex justify-center">
            <div className="w-full max-w-[340px] bg-[#070b14] rounded-[48px] border-[6px] border-slate-700/80 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8),inset_0_1px_2px_rgba(255,255,255,0.2)] p-4 relative overflow-hidden flex flex-col justify-between min-h-[580px]">
              {/* Speaker Notch */}
              <div className="absolute top-3 left-1/2 -translate-x-1/2 w-20 h-4 bg-slate-900 rounded-full flex items-center justify-center border border-slate-800">
                <div className="w-8 h-1 bg-slate-800 rounded-full" />
              </div>

              {/* Status Header */}
              <div className="flex items-center justify-between px-3 pt-4 text-[11px] text-slate-400">
                <span>9:41</span>
                <span className="font-semibold text-indigo-300 text-[10px] tracking-wider">
                  Ledgzo Voice 5G
                </span>
                <div className="flex items-center gap-1">
                  <Signal className="w-3 h-3 text-slate-400" />
                  <Wifi className="w-3 h-3 text-slate-400" />
                  <Battery className="w-3.5 h-3.5 text-emerald-400" />
                </div>
              </div>

              {/* Caller Details & Profile Avatar */}
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <div
                  className={`w-24 h-24 rounded-full flex items-center justify-center relative mb-4 transition-all duration-300 ${
                    callState === 'connected'
                      ? 'bg-gradient-to-tr from-emerald-500 to-indigo-500 shadow-[0_0_40px_rgba(16,185,129,0.5)] scale-105'
                      : callState === 'ringing' || callState === 'dialing'
                      ? 'bg-gradient-to-tr from-amber-500 to-indigo-500 shadow-[0_0_40px_rgba(245,158,11,0.5)] animate-pulse'
                      : 'bg-slate-800 border-2 border-slate-700'
                  }`}
                >
                  <Bot className="w-12 h-12 text-white" />
                  {isAiSpeaking && (
                    <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 border-2 border-slate-950 flex items-center justify-center text-white text-[10px]">
                      🔊
                    </span>
                  )}
                </div>

                <h3 className="text-lg font-bold text-white">Ledgzo AI Assistant</h3>
                <p className="text-xs text-indigo-400 mt-0.5 font-medium">+91 80 6900 1234 (Verified)</p>

                {/* Call Status Pill */}
                <div className="mt-3">
                  {callState === 'idle' && (
                    <span className="text-xs text-slate-400 bg-slate-900/80 px-3 py-1 rounded-full border border-slate-800">
                      Standby — Ready to Call
                    </span>
                  )}
                  {callState === 'dialing' && (
                    <span className="text-xs text-amber-400 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/30 animate-pulse flex items-center gap-1.5 font-medium">
                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                      Dialing Carrier SIP...
                    </span>
                  )}
                  {callState === 'ringing' && (
                    <span className="text-xs text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/30 animate-pulse flex items-center gap-1.5 font-semibold">
                      <Volume2 className="w-3.5 h-3.5 text-emerald-400 animate-bounce" />
                      Ringing Phone (Trrrn-Trrrn)...
                    </span>
                  )}
                  {callState === 'connected' && (
                    <div className="flex flex-col items-center gap-2">
                      <span className="text-xs text-emerald-300 bg-emerald-950/80 px-3.5 py-1 rounded-full border border-emerald-500/40 flex items-center gap-2 font-mono shadow-sm">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                        {formatCallTime(callSeconds)} Live HD Voice
                      </span>
                      {/* Animated Audio Equalizer Visualizer Bars */}
                      <div className="flex items-center gap-1 h-7 mt-1">
                        {[...Array(8)].map((_, idx) => (
                          <div
                            key={idx}
                            className={`w-1 rounded-full wave-bar ${
                              isAiSpeaking ? 'bg-gradient-to-t from-indigo-500 to-purple-400' : 'bg-gradient-to-t from-emerald-500 to-teal-400'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  {callState === 'ended' && (
                    <span className="text-xs text-slate-400 bg-slate-900/80 px-3 py-1 rounded-full border border-slate-800">
                      Call Ended • Synced to CRM
                    </span>
                  )}
                </div>
              </div>

              {/* IVR Language Selection & Transcript Area */}
              {callState === 'connected' && ivrStage === 'menu' && (
                <div className="bg-indigo-950/80 border border-indigo-500/50 rounded-2xl p-3 my-2 text-center shadow-lg shadow-indigo-950/50">
                  <p className="text-[11px] font-bold text-indigo-200 mb-2 flex items-center justify-center gap-1">
                    <span>🌍 Press Keypad or Say Language:</span>
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 text-left">
                    <button
                      type="button"
                      onClick={() => handleSelectIvrLanguage('1')}
                      className="px-2 py-1.5 bg-slate-900/90 hover:bg-indigo-600/60 border border-slate-700 hover:border-indigo-400 rounded-xl text-[11px] text-white flex items-center gap-1.5 transition-all active:scale-95"
                    >
                      <span className="w-5 h-5 rounded-full bg-indigo-500 text-white font-bold flex items-center justify-center text-[10px]">1</span>
                      <span className="font-semibold">🇬🇧 English</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectIvrLanguage('2')}
                      className="px-2 py-1.5 bg-slate-900/90 hover:bg-emerald-600/60 border border-slate-700 hover:border-emerald-400 rounded-xl text-[11px] text-white flex items-center gap-1.5 transition-all active:scale-95"
                    >
                      <span className="w-5 h-5 rounded-full bg-emerald-500 text-white font-bold flex items-center justify-center text-[10px]">2</span>
                      <span className="font-semibold">🇮🇳 हिन्दी</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectIvrLanguage('3')}
                      className="px-2 py-1.5 bg-slate-900/90 hover:bg-teal-600/60 border border-slate-700 hover:border-teal-400 rounded-xl text-[11px] text-white flex items-center gap-1.5 transition-all active:scale-95"
                    >
                      <span className="w-5 h-5 rounded-full bg-teal-500 text-white font-bold flex items-center justify-center text-[10px]">3</span>
                      <span className="font-semibold">🇮🇳 తెలుగు</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectIvrLanguage('4')}
                      className="px-2 py-1.5 bg-slate-900/90 hover:bg-amber-600/60 border border-slate-700 hover:border-amber-400 rounded-xl text-[11px] text-white flex items-center gap-1.5 transition-all active:scale-95"
                    >
                      <span className="w-5 h-5 rounded-full bg-amber-500 text-white font-bold flex items-center justify-center text-[10px]">4</span>
                      <span className="font-semibold">🇮🇳 தமிழ்</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectIvrLanguage('5')}
                      className="col-span-2 px-2 py-1.5 bg-slate-900/90 hover:bg-purple-600/60 border border-slate-700 hover:border-purple-400 rounded-xl text-[11px] text-white flex items-center justify-center gap-2 transition-all active:scale-95"
                    >
                      <span className="w-5 h-5 rounded-full bg-purple-500 text-white font-bold flex items-center justify-center text-[10px]">5</span>
                      <span className="font-semibold">🇵🇰/🇮🇳 اردو (Urdu)</span>
                    </button>
                  </div>
                </div>
              )}

              {/* On-Screen DTMF Keypad Dialpad */}
              {showKeypad && (
                <div className="bg-slate-950/95 border border-slate-700 rounded-2xl p-3 my-2 shadow-2xl">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          if (['1', '2', '3', '4', '5'].includes(k)) {
                            handleSelectIvrLanguage(k);
                          } else {
                            playDtmfTone();
                          }
                        }}
                        className="py-2.5 bg-slate-900 hover:bg-indigo-600 text-white font-bold text-sm rounded-xl border border-slate-800 hover:border-indigo-400 transition-all active:scale-90"
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* In-Call Live Transcript Window */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3 max-h-36 overflow-y-auto text-[11px] space-y-2 mb-2 scrollbar-thin">
                {phoneTranscript.length === 0 ? (
                  <p className="text-slate-500 italic text-center py-2">
                    When call connects, speak naturally into your microphone or tap quick questions below...
                  </p>
                ) : (
                  phoneTranscript.map((msg, i) => (
                    <div
                      key={i}
                      className={`p-2 rounded-lg ${
                        msg.role === 'ai'
                          ? 'bg-indigo-950/70 border border-indigo-500/30 text-indigo-200'
                          : 'bg-emerald-950/70 border border-emerald-500/30 text-emerald-200'
                      }`}
                    >
                      <strong className="block text-[9px] uppercase tracking-wider mb-0.5 opacity-80">
                        {msg.role === 'ai' ? '🤖 Ledgzo AI' : `👤 You (${leadName.split(' ')[0]})`}
                      </strong>
                      {msg.text}
                    </div>
                  ))
                )}
              </div>

              {/* Quick Talk Prompt Chips (Click to Speak/Ask Instantly) */}
              {callState === 'connected' && (
                <div className="mb-3">
                  <p className="text-[9px] uppercase tracking-wider text-slate-400 mb-1 font-semibold text-center">
                    💡 Tap to Ask AI in Real-Time:
                  </p>
                  <div className="flex flex-wrap gap-1 justify-center">
                    <button
                      type="button"
                      onClick={() => handleUserSpeechInput('Ledgzo Books ka price kya hai aur plans batao')}
                      className="px-2 py-1 bg-slate-900 hover:bg-emerald-600/50 border border-slate-700 hover:border-emerald-400 rounded-lg text-[10px] text-slate-200 hover:text-white transition-all active:scale-95"
                    >
                      💬 Pricing kya hai?
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUserSpeechInput('Payroll aur salary automation kaise kaam karta hai?')}
                      className="px-2 py-1 bg-slate-900 hover:bg-indigo-600/50 border border-slate-700 hover:border-indigo-400 rounded-lg text-[10px] text-slate-200 hover:text-white transition-all active:scale-95"
                    >
                      💬 Payroll details?
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUserSpeechInput('Mujhe WhatsApp par demo bhej do')}
                      className="px-2 py-1 bg-slate-900 hover:bg-teal-600/50 border border-slate-700 hover:border-teal-400 rounded-lg text-[10px] text-slate-200 hover:text-white transition-all active:scale-95"
                    >
                      💬 WhatsApp demo
                    </button>
                  </div>
                </div>
              )}

              {/* Realistic Phone Control Buttons */}
              <div className="space-y-4 pb-2">
                <div className="grid grid-cols-3 gap-3 px-2">
                  {/* Mute */}
                  <button
                    type="button"
                    onClick={() => setIsMuted(!isMuted)}
                    className={`p-3 rounded-full flex flex-col items-center justify-center gap-1 transition-all ${
                      isMuted ? 'bg-rose-600 text-white' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                    <span className="text-[9px]">{isMuted ? 'Muted' : 'Mute'}</span>
                  </button>

                  {/* Keypad */}
                  <button
                    type="button"
                    onClick={() => setShowKeypad(!showKeypad)}
                    className={`p-3 rounded-full flex flex-col items-center justify-center gap-1 transition-all ${
                      showKeypad ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Grid className="w-5 h-5" />
                    <span className="text-[9px]">Keypad</span>
                  </button>

                  {/* Speaker */}
                  <button
                    type="button"
                    onClick={() => setIsSpeaker(!isSpeaker)}
                    className={`p-3 rounded-full flex flex-col items-center justify-center gap-1 transition-all ${
                      isSpeaker ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Volume2 className="w-5 h-5" />
                    <span className="text-[9px]">Speaker</span>
                  </button>
                </div>

                {/* Call Action Bar: Accept / Dial / End */}
                <div className="flex items-center justify-center pt-2">
                  {callState === 'idle' || callState === 'ended' ? (
                    <button
                      type="button"
                      onClick={handleStartRealCall}
                      className="w-16 h-16 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-600/40 hover:scale-105 active:scale-95 transition-all"
                      title="Call Now"
                    >
                      <Phone className="w-7 h-7" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleEndCall}
                      className="w-16 h-16 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg shadow-rose-600/40 hover:scale-105 active:scale-95 transition-all animate-bounce"
                      title="End Call"
                    >
                      <PhoneOff className="w-7 h-7" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* AI vs Human Support Comparison Section */}
      <section id="comparison" className="py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto z-10">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-3">
            <TrendingDown className="w-3.5 h-3.5" /> High ROI Transformation
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Why Businesses Switch From Human Support to Ledgzo AI
          </h2>
          <p className="text-slate-400 mt-3 text-sm sm:text-base">
            See the difference between traditional manual call centers and autonomous voice intelligence.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Traditional Human Support Card */}
          <div className="glass-card border-rose-900/30 p-8 sm:p-10 rounded-3xl space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <div>
                <h3 className="text-lg font-bold text-slate-300">Traditional Call Center Staff</h3>
                <p className="text-xs text-rose-400 mt-0.5 font-medium">High Overhead & Scaling Bottlenecks</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center">
                <Headphones className="w-6 h-6 text-rose-400" />
              </div>
            </div>

            <ul className="space-y-4 text-xs sm:text-sm text-slate-400">
              <li className="flex items-start gap-3">
                <XCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <span><strong>High Monthly Salaries:</strong> Paying $2,000–$4,000/mo per agent for shift coverage.</span>
              </li>
              <li className="flex items-start gap-3">
                <XCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <span><strong>Limited Concurrency:</strong> 1 agent can only talk to 1 customer at a time, causing long hold queues.</span>
              </li>
              <li className="flex items-start gap-3">
                <XCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <span><strong>Human Errors & Fatigue:</strong> Inconsistent answers on pricing, payroll formulas, and policies.</span>
              </li>
              <li className="flex items-start gap-3">
                <XCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <span><strong>Night & Weekend Gaps:</strong> Missed customer inquiries outside normal 9-to-5 working hours.</span>
              </li>
            </ul>
          </div>

          {/* Ledgzo Autonomous Voice AI Card */}
          <div className="glass-card border-indigo-500/60 p-8 sm:p-10 rounded-3xl space-y-6 shadow-[0_0_50px_rgba(99,102,241,0.2)] relative">
            <div className="absolute -top-3.5 right-6 px-3.5 py-1 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-full text-[10px] font-black uppercase tracking-wider shadow-md border border-indigo-400/40">
              Recommended Choice
            </div>

            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <div>
                <h3 className="text-lg font-bold text-white">Ledgzo AI Autonomous Voice</h3>
                <p className="text-xs text-emerald-400 mt-0.5 font-medium">Zero Human Staff • Infinite Scalability</p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center">
                <Bot className="w-6 h-6 text-indigo-400" />
              </div>
            </div>

            <ul className="space-y-4 text-xs sm:text-sm text-slate-200">
              <li className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>90% Lower Cost:</strong> Flat transparent software plans with zero agent hiring overhead.</span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Infinite Concurrent Calling:</strong> Answers 10,000+ simultaneous phone calls with 0 second hold times.</span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>100% Accurate Execution:</strong> Directly connected to your Knowledge Base, Ledgzo Books, and CRM.</span>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>24/7/365 Always Active:</strong> Never misses an inbound lead, invoice inquiry, or emergency support call.</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Feature Capabilities Grid */}
      <section id="features" className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto z-10">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-pill text-indigo-300 text-xs font-semibold uppercase tracking-wider mb-3">
            <Layers className="w-3.5 h-3.5" /> Enterprise Architecture
          </div>
          <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            Engineered for High-Concurrency Autonomous Voice
          </h2>
          <p className="text-slate-400 mt-4 text-base sm:text-lg">
            Everything your business needs to automate customer communication from end to end.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Card 1 */}
          <div className="glass-card glass-card-hover p-8 rounded-3xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Cpu className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">Self-Hosted LLM Inference</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              No OpenAI or third-party dependency. Runs on dedicated GPU clusters with continuous batching and sub-300ms TTFT response times.
            </p>
          </div>

          {/* Card 2 */}
          <div className="glass-card glass-card-hover p-8 rounded-3xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Radio className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">Hands-Free Duplex Calling</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Continuous natural conversation with automatic silence detection (VAD), instant caller interruption (Barge-in), and speaker synthesis.
            </p>
          </div>

          {/* Card 3 */}
          <div className="glass-card glass-card-hover p-8 rounded-3xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Database className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">RAG Knowledge Base</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Upload company documents, PDFs, pricing tables, and guidelines for sub-second semantic retrieval with verified source citations.
            </p>
          </div>

          {/* Card 4 */}
          <div className="glass-card glass-card-hover p-8 rounded-3xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-600/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Globe2 className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">60+ Countries Telephony</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Provision local & toll-free E.164 phone numbers with instant SIP routing, inbound webhooks, and live call audio recording.
            </p>
          </div>

          {/* Card 5 */}
          <div className="glass-card glass-card-hover p-8 rounded-3xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-600/20 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <Sparkles className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">Custom LoRA Fine-Tuning</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Train custom AI adapters on your brand's unique datasets with automated epoch loss evaluation and dynamic hot-path loading.
            </p>
          </div>

          {/* Card 6 */}
          <div className="glass-card glass-card-hover p-8 rounded-3xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-teal-600/20 border border-teal-500/30 flex items-center justify-center text-teal-400">
              <Shield className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white">Enterprise Data Security</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Strict multi-tenant cryptographic isolation, HMAC-SHA256 authenticated API gateways, and bank-grade privacy controls.
            </p>
          </div>
        </div>
      </section>

      {/* Transparent Pricing Section */}
      <section id="pricing" className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto z-10">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-pill text-purple-300 text-xs font-semibold uppercase tracking-wider mb-3">
            <Flame className="w-3.5 h-3.5" /> Simple Transparent Plans
          </div>
          <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            Predictable Pricing. Zero Per-Token Tax.
          </h2>
          <p className="text-slate-400 mt-4 text-base sm:text-lg">
            Choose the plan that fits your call volume. Scale up anytime.
          </p>

          {/* Billing Interval Toggle */}
          <div className="mt-8 inline-flex items-center p-1.5 rounded-full glass-card border-white/[0.1]">
            <button
              onClick={() => setIsAnnual(false)}
              className={`px-5 py-2 rounded-full text-xs font-bold transition-all ${
                !isAnnual ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              Monthly Billing
            </button>
            <button
              onClick={() => setIsAnnual(true)}
              className={`px-5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all ${
                isAnnual ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>Annual Billing</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-400 text-slate-950 font-black">
                SAVE 20%
              </span>
            </button>
          </div>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
          {/* Tier 1: Starter */}
          <div className="glass-card glass-card-hover rounded-3xl p-8 flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-bold text-white">Starter Business</h3>
              <p className="text-xs text-slate-400 mt-1">For single clinics, stores, and small teams.</p>

              <div className="my-6">
                <span className="text-4xl font-extrabold text-white">
                  ${isAnnual ? '39' : '49'}
                </span>
                <span className="text-xs text-slate-400 font-medium"> / month</span>
              </div>

              <ul className="space-y-3 text-xs text-slate-300">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span><strong>1 AI Voice Agent</strong> (Custom Persona)</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span><strong>500 Included Minutes</strong> / month</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Instant Speed-to-Lead Outbound Calling</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>1 Knowledge Base (RAG Documents)</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Live Web Voice Studio</span>
                </li>
              </ul>
            </div>

            <Link
              to="/register"
              className="mt-8 block text-center py-3 px-6 rounded-xl font-bold text-xs bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/[0.1] transition-all"
            >
              Start 14-Day Free Trial
            </Link>
          </div>

          {/* Tier 2: Growth / Pro (Featured) */}
          <div className="glass-card rounded-3xl p-8 flex flex-col justify-between relative border-indigo-500 shadow-[0_0_50px_rgba(99,102,241,0.25)] hover:scale-[1.02] transition-transform">
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 text-[10px] font-black tracking-wider text-white uppercase shadow-md flex items-center gap-1 border border-indigo-400/40">
              <Star className="w-3.5 h-3.5 fill-white" /> MOST POPULAR
            </div>

            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                Growth Pro
                <span className="text-[10px] px-2 py-0.5 bg-indigo-500/20 text-indigo-300 rounded font-semibold border border-indigo-500/30">
                  Scale Fast
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">Replaces full customer support teams for growing companies.</p>

              <div className="my-6">
                <span className="text-4xl font-extrabold text-white">
                  ${isAnnual ? '119' : '149'}
                </span>
                <span className="text-xs text-slate-400 font-medium"> / month</span>
              </div>

              <ul className="space-y-3 text-xs text-slate-200">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span><strong>5 Active AI Voice Agents</strong></span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span><strong>2,500 Included Minutes</strong> / month</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span><strong>Dedicated E.164 Phone Number</strong></span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span><strong>Meta / Google Ads Webhook Auto-Dialer</strong></span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Custom LoRA Model Training Studio</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Live Call Monitoring & Analytics</span>
                </li>
              </ul>
            </div>

            <Link
              to="/register"
              className="mt-8 block text-center py-3.5 px-6 rounded-xl font-bold text-xs bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-xl shadow-indigo-600/30 transition-all border border-indigo-400/30"
            >
              Get Started with Pro
            </Link>
          </div>

          {/* Tier 3: Enterprise */}
          <div className="glass-card glass-card-hover rounded-3xl p-8 flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-bold text-white">Enterprise Cluster</h3>
              <p className="text-xs text-slate-400 mt-1">Dedicated GPU clusters and custom SIP carrier routing.</p>

              <div className="my-6">
                <span className="text-4xl font-extrabold text-white">
                  ${isAnnual ? '399' : '499'}
                </span>
                <span className="text-xs text-slate-400 font-medium"> / month</span>
              </div>

              <ul className="space-y-3 text-xs text-slate-300">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span><strong>Unlimited Voice Agents</strong></span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span><strong>10,000+ Included Minutes</strong></span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Dedicated GPU vLLM Cluster</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Multi-Branch Number Management</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Custom CRM & ERP Database Integration</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Dedicated 99.99% SLA & 24/7 Support</span>
                </li>
              </ul>
            </div>

            <Link
              to="/register"
              className="mt-8 block text-center py-3 px-6 rounded-xl font-bold text-xs bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/[0.1] transition-all"
            >
              Contact Enterprise Sales
            </Link>
          </div>
        </div>
      </section>

      {/* Interactive FAQ Section */}
      <section id="faq" className="py-20 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto z-10">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-3">
            Got Questions?
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Frequently Asked Questions
          </h2>
          <p className="text-slate-400 mt-2 text-sm sm:text-base">
            Learn how Ledgzo AI automates calling without requiring human customer service staff.
          </p>
        </div>

        <div className="space-y-4">
          {faqs.map((f, i) => {
            const isOpen = activeFaq === i;
            return (
              <div
                key={i}
                className="bg-slate-900/80 rounded-2xl border border-slate-800 overflow-hidden transition-all"
              >
                <button
                  onClick={() => setActiveFaq(isOpen ? null : i)}
                  className="w-full p-5 text-left flex items-center justify-between text-white font-semibold text-sm sm:text-base hover:text-indigo-300 transition-colors"
                >
                  <span>{f.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-indigo-400' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-slate-800/60 pt-4">
                    {f.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Conversion CTA Banner */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto z-10">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-10 sm:p-16 text-center relative overflow-hidden shadow-2xl">
          <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            Ready to Automate Customer Calling with Ledgzo AI?
          </h2>
          <p className="mt-4 text-slate-300 text-sm sm:text-base max-w-2xl mx-auto">
            Join hundreds of forward-thinking businesses replacing expensive call center overhead with autonomous AI voice intelligence.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/register"
              className="px-8 py-4 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-500 shadow-xl shadow-indigo-600/30 hover:scale-105 transition-all flex items-center gap-2"
            >
              <span>Start Free 14-Day Trial</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/login"
              className="px-6 py-4 rounded-xl text-sm font-bold text-slate-300 hover:text-white bg-slate-950 border border-slate-700 hover:bg-slate-800 transition-all"
            >
              Sign In to Existing Workspace
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-[#090d16] py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-6 z-10 relative">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <span className="font-bold text-slate-300">Ledgzo AI Platform</span>
            <p className="text-[11px] text-slate-500">© 2026 Ledgzo Books Software Solutions Pvt Ltd. All rights reserved.</p>
          </div>
        </div>

        {/* System Health Status Indicator */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-[11px] text-slate-400">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span>All Voice Inference Nodes 100% Operational</span>
        </div>

        <div className="flex items-center gap-6 text-slate-400">
          <a href="#speed-to-lead" className="hover:text-white transition-colors">
            Live Phone Call
          </a>
          <a href="#features" className="hover:text-white transition-colors">
            Features
          </a>
          <a href="#pricing" className="hover:text-white transition-colors">
            Pricing
          </a>
          <a href="#faq" className="hover:text-white transition-colors">
            FAQ
          </a>
          <Link to="/login" className="hover:text-white transition-colors">
            Login
          </Link>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
