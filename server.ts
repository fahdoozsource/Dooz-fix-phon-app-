import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import type {
  AppLanguage,
  DeviceSelection,
  DiagnosticMessage,
  LiveDiagnosticReport,
  RepairPlan,
  VerifiedFixRecord,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const FIXES_FILE = path.join(DATA_DIR, 'resolved-fixes.json');
const VERSION_FILE = path.join(DATA_DIR, 'version.json');

interface RemoteVersionManifest {
  latestVersion: string;
  releaseNotesAr: string;
  releaseNotesEn: string;
  releasedAt: string;
}

const DEFAULT_VERSION_MANIFEST: RemoteVersionManifest = {
  latestVersion: '1.1.0',
  releaseNotesAr:
    'تحديث قاعدة بيانات إصلاحات USB-C ومضخات الشحن، ومعايرة أدق لقراءات تيار الشحن والبطارية.',
  releaseNotesEn:
    'Expanded USB-C & charging IC repair memory, calibrated battery current telemetry, and bilingual triage.',
  releasedAt: '2026-12-05T12:00:00.000Z',
};

function ensureVersionFile(): RemoteVersionManifest {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(VERSION_FILE)) {
    fs.writeFileSync(VERSION_FILE, JSON.stringify(DEFAULT_VERSION_MANIFEST, null, 2), 'utf8');
    return { ...DEFAULT_VERSION_MANIFEST };
  }
  try {
    const raw = fs.readFileSync(VERSION_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<RemoteVersionManifest>;
    if (parsed && typeof parsed.latestVersion === 'string') {
      return {
        latestVersion: parsed.latestVersion,
        releaseNotesAr: parsed.releaseNotesAr || DEFAULT_VERSION_MANIFEST.releaseNotesAr,
        releaseNotesEn: parsed.releaseNotesEn || DEFAULT_VERSION_MANIFEST.releaseNotesEn,
        releasedAt: parsed.releasedAt || DEFAULT_VERSION_MANIFEST.releasedAt,
      };
    }
  } catch (err) {
    console.error('Failed to read version.json:', err);
  }
  return { ...DEFAULT_VERSION_MANIFEST };
}

function isRemoteVersionNewer(remote: string, current: string): boolean {
  const r = remote.split('.').map((n) => parseInt(n, 10) || 0);
  const c = current.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const rv = r[i] ?? 0;
    const cv = c[i] ?? 0;
    if (rv > cv) return true;
    if (rv < cv) return false;
  }
  return false;
}

const SEED_VERIFIED_FIXES: VerifiedFixRecord[] = [
  {
    id: 'fix_iphone14pro_usbc_lint_tristar',
    brand: 'Apple',
    model: 'iPhone 14 Pro',
    faultCategory: 'Power & Charging',
    faultDescription: 'No charging response or intermittent cable disconnect unless angled',
    rootCause: 'Compacted pocket lint preventing Lightning pins 1/4/8 from seating, or tripped U2/Hydra charging IC latch',
    safetyNotice: 'Power off the device completely before inserting any non-conductive tool into the Lightning port. Never use metal picks or tweezers inside a live charging port to avoid shorting VBUS to data lines.',
    diagnosticSummary: 'Charging current drops to 0 mA or fluctuates below 450 mA; battery level static while plugged in.',
    steps: [
      'Power down the iPhone completely and inspect the Lightning port under oblique LED magnification.',
      'Use a wooden or ESD-safe nylon spudger tip to gently hook compacted lint from the rear wall of the port without scraping gold contact pins.',
      'Lightly dampen a lint-free swab with 99% isopropyl alcohol and clean oxidized contact pads, then wait 3 minutes to dry.',
      'Test with a known-good MFi USB-C-to-Lightning cable on a 20W PD brick and verify steady charging current above 1,500 mA.',
      'If current remains 0 mA with clean pins, perform a hard reset (Vol Up, Vol Down, hold Side 15s) to clear Hydra IC protection latch.'
    ],
    resolvedCount: 14,
    notResolvedCount: 1,
    updatedAt: '2026-11-18T10:30:00.000Z',
    source: 'baseline',
  },
  {
    id: 'fix_s23ultra_moisture_subboard',
    brand: 'Samsung',
    model: 'Galaxy S23 Ultra',
    faultCategory: 'Power & Charging',
    faultDescription: 'Moisture detected alert stuck on screen and fast charging disabled',
    rootCause: 'Residual conductive residue across USB-C SBU/CC pins or corroded sub-board FPC connector',
    safetyNotice: 'Disconnect the battery FPC immediately after opening the rear glass before touching the charging sub-board. Heating the back panel above 75°C can delaminate the display polarizer or swell the lithium cell.',
    diagnosticSummary: 'Charging restricted or 0 mA draw; device shows USB moisture lockout despite dry exterior.',
    steps: [
      'Power off the phone and inspect the USB-C receptacle for green/white salt corrosion on the center tongue.',
      'Flush the USB-C port with 99% isopropyl alcohol and an ESD brush, then dry with cool (unheated) airflow for 10 minutes.',
      'Clear USBSettings system cache in Settings > Apps > Show system apps > USBSettings > Storage > Clear Cache.',
      'If lockout persists, warm the rear glass to 65°C, lift the back panel, and disconnect the main battery flex before unclipping the sub-board FPC.',
      'Clean or swap the USB-C charging sub-board module and re-test fast PD charging before resealing the rear frame.'
    ],
    resolvedCount: 11,
    notResolvedCount: 0,
    updatedAt: '2026-11-22T15:12:00.000Z',
    source: 'baseline',
  },
  {
    id: 'fix_pixel7pro_battery_pmic',
    brand: 'Google',
    model: 'Pixel 7 Pro',
    faultCategory: 'Battery & Thermal',
    faultDescription: 'Sudden shutdown at 25-35% battery and rapid heat buildup near camera bar',
    rootCause: 'High internal cell resistance (aged Li-Po pack) triggering PMIC under-voltage cutoff under peak load',
    safetyNotice: 'Never pry underneath a lithium-ion battery with sharp metal tools or bend the pouch cell. A punctured battery can vent toxic gas or ignite. Discharge the battery below 25% before removal.',
    diagnosticSummary: 'Battery health below 78%; voltage sags below 3.4V under load; thermal spike during cellular or camera use.',
    steps: [
      'Verify battery health degradation and run a controlled camera/network load check to confirm voltage drop shutdown.',
      'Discharge the device below 25% and power it off completely.',
      'Apply controlled 65°C heat to the display perimeter and lift the screen gently using a suction cup and plastic picks, guarding the display flex.',
      'Remove the mid-frame shield screws, disconnect the battery flex cable first, and release the adhesive pull tabs using 99% isopropyl alcohol.',
      'Install a fresh OEM-grade battery cell with new adhesive strips, reconnect battery flex last, and run one full 0-100% calibration charge.'
    ],
    resolvedCount: 9,
    notResolvedCount: 1,
    updatedAt: '2026-11-28T09:45:00.000Z',
    source: 'baseline',
  },
  {
    id: 'fix_iphone15pro_display_flex',
    brand: 'Apple',
    model: 'iPhone 15 Pro',
    faultCategory: 'Display & Touch',
    faultDescription: 'Unresponsive touch strip or intermittent black screen after drop while calls still ring',
    rootCause: 'Partially unseated display/digitizer FPC connector or micro-fractured OLED IC flex after impact',
    safetyNotice: 'Always disconnect the battery connector before reseating the display FPC. Reconnecting an OLED display flex with live battery rail power can blow the display backlight/touch filter on the logic board.',
    diagnosticSummary: 'Audio and haptics remain active; digitizer touch matrix drops zones or display remains black.',
    steps: [
      'Confirm phone vibrates or rings when toggled/called to verify the logic board is booting normally.',
      'Perform a hardware force restart (Vol Up, Vol Down, hold Side button 15s) to rule out a frozen display controller.',
      'Heat the bottom edge to 65°C, open the display from the bottom-left with a precision suction tool, and remove the lower cowling plate.',
      'Disconnect the battery FPC first, then unclip and inspect both display and touch FPC sockets with isopropyl alcohol for bent pins.',
      'Reseat the display connector firmly until it clicks flush, reconnect the battery flex, and verify full-screen touch continuity before sealing.'
    ],
    resolvedCount: 8,
    notResolvedCount: 0,
    updatedAt: '2026-12-01T14:20:00.000Z',
    source: 'baseline',
  },
  {
    id: 'fix_xiaomi13pro_fastcharge_thermal',
    brand: 'Xiaomi',
    model: '13 Pro',
    faultCategory: 'Battery & Thermal',
    faultDescription: 'HyperCharge drops to slow 5W charging and phone overheats near upper frame',
    rootCause: 'Dried thermal interface paste over dual-cell charge pump IC or oxidized battery thermistor line',
    safetyNotice: 'Disconnect both battery twin-cell connectors before scraping old thermal paste or pads off the motherboard shield. Use non-conductive ceramic or plastic tools only.',
    diagnosticSummary: 'Charging current throttles from 3,000+ mA down to ~480 mA within 90 seconds of plugging in.',
    steps: [
      'Test charging current with an original HyperCharge brick vs a standard 18W USB-PD charger to isolate charge-pump IC throttling.',
      'Remove the rear ceramic/glass cover after warming edges to 65°C and unclip the NFC/wireless charging coil frame.',
      'Disconnect both battery FPCs and inspect the battery thermistor pin for oxidation or loose seating.',
      'Replace degraded thermal pad/paste on the charge-pump IC shield with high-conductivity 12 W/mK thermal pad.',
      'Reassemble shields, reconnect battery flexes, and verify sustained charging current without thermal throttling.'
    ],
    resolvedCount: 6,
    notResolvedCount: 0,
    updatedAt: '2026-12-02T17:05:00.000Z',
    source: 'baseline',
  },
  {
    id: 'fix_generic_mic_mesh_clog',
    brand: 'Samsung',
    model: 'Galaxy S24',
    faultCategory: 'Audio & Mic',
    faultDescription: 'Callers hear muffled voice or silence on speakerphone while Bluetooth mic works',
    rootCause: 'Blocked primary MEMS microphone acoustic mesh or damaged sub-board mic gasket',
    safetyNotice: 'Never blow compressed air directly into a MEMS microphone pinhole or insert needles; high air pressure ruptures the internal silicone diaphragm permanently.',
    diagnosticSummary: 'Live microphone hardware probe shows weak or flat acoustic input floor despite granted mic permission.',
    steps: [
      'Run the DooZ Live Diagnostic microphone check while speaking near the bottom pinhole vs the top earpiece mic.',
      'Locate the primary mic pinhole beside the SIM tray (verify you are not poking the SIM eject hole).',
      'Clean the exterior acoustic mesh gently using a dry soft-bristle ESD brush and adhesive cleaning putty.',
      'Test voice memo recording and live mic input level; if still flat, open the rear cover and disconnect the battery flex.',
      'Inspect the rubber acoustic gasket on the charging sub-board for misalignment or replace the bottom sub-board assembly.'
    ],
    resolvedCount: 7,
    notResolvedCount: 0,
    updatedAt: '2026-12-03T11:15:00.000Z',
    source: 'baseline',
  },
];

function ensureFixesFile(): VerifiedFixRecord[] {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(FIXES_FILE)) {
    fs.writeFileSync(FIXES_FILE, JSON.stringify(SEED_VERIFIED_FIXES, null, 2), 'utf8');
    return [...SEED_VERIFIED_FIXES];
  }
  try {
    const raw = fs.readFileSync(FIXES_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as VerifiedFixRecord[];
    }
  } catch (err) {
    console.error('Failed to read resolved-fixes.json:', err);
  }
  return [...SEED_VERIFIED_FIXES];
}

function saveFixesFile(fixes: VerifiedFixRecord[]): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(FIXES_FILE, JSON.stringify(fixes, null, 2), 'utf8');
}

function mergeKnowledgeSources(
  serverFixes: VerifiedFixRecord[],
  clientFixes?: VerifiedFixRecord[],
): VerifiedFixRecord[] {
  const byId = new Map<string, VerifiedFixRecord>();
  for (const fix of serverFixes) {
    byId.set(fix.id, fix);
  }
  if (Array.isArray(clientFixes)) {
    for (const fix of clientFixes) {
      if (!fix || typeof fix.id !== 'string') continue;
      const existing = byId.get(fix.id);
      if (!existing || (fix.resolvedCount ?? 0) > (existing.resolvedCount ?? 0)) {
        byId.set(fix.id, fix);
      }
    }
  }
  return Array.from(byId.values()).sort((a, b) => (b.resolvedCount ?? 1) - (a.resolvedCount ?? 1));
}

function findRelevantFixes(
  allFixes: VerifiedFixRecord[],
  device: DeviceSelection,
  history: DiagnosticMessage[],
): VerifiedFixRecord[] {
  const queryText = [
    device.brand,
    device.model,
    device.faultCategory,
    device.faultDescription,
    ...history.map((m) => m.text),
  ]
    .join(' ')
    .toLowerCase();

  const tokens = queryText
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  const scored = allFixes.map((fix) => {
    let score = 0;
    if (fix.brand.toLowerCase() === device.brand.toLowerCase()) score += 12;
    if (fix.model.toLowerCase() === device.model.toLowerCase()) score += 20;
    else if (
      fix.model.toLowerCase().includes(device.model.toLowerCase()) ||
      device.model.toLowerCase().includes(fix.model.toLowerCase())
    ) {
      score += 10;
    }
    if (fix.faultCategory.toLowerCase() === device.faultCategory.toLowerCase()) score += 14;

    const fixBlob = `${fix.faultDescription} ${fix.rootCause} ${fix.diagnosticSummary}`.toLowerCase();
    for (const tok of tokens) {
      if (fixBlob.includes(tok)) score += 3;
    }

    score += Math.min(fix.resolvedCount ?? 1, 20);
    score -= Math.min((fix.notResolvedCount ?? 0) * 2, 10);
    return { fix, score };
  });

  return scored
    .filter((item) => item.score >= 10)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((item) => item.fix);
}

function formatLiveReportForPrompt(report?: LiveDiagnosticReport | null): string {
  if (!report) {
    return 'No live hardware diagnostic scan has been executed yet.';
  }
  return JSON.stringify(
    {
      scannedAt: report.scannedAt,
      batteryHealthPercent: report.batteryHealthPercent,
      batteryHealthLabel: report.batteryHealthLabel,
      chargingCurrentMa: report.chargingCurrentMa,
      chargingCurrentLabel: report.chargingCurrentLabel,
      batteryLevelPercent: report.batteryLevelPercent,
      isCharging: report.isCharging,
      voltageEstimateMv: report.voltageEstimateMv,
      micStatus: report.micStatus,
      cameraStatus: report.cameraStatus,
      motionSensorStatus: report.motionSensorStatus,
      networkType: report.networkType,
      cpuCores: report.cpuCores,
      deviceMemoryGb: report.deviceMemoryGb,
    },
    null,
    2,
  );
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractApiErrorStatus(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API permission denied. Please check your API key in Settings > Secrets.',
    };
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('API key not valid')) {
    return {
      status: 400,
      message: 'Invalid Gemini API key. Please check your API key in Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API quota exceeded. Please try again shortly or verify your billing tier in Settings > Secrets.',
    };
  }
  return { status: 500, message: msg || 'Diagnostic engine error.' };
}

async function startServer() {
  ensureFixesFile();
  ensureVersionFile();

  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.set('trust proxy', 1);

  // حدود الحماية على التشخيص (بتحمي مفتاح Gemini): 40 طلب/ساعة و12 تشخيص جديد/يوم لكل IP.
  // بتتخزن في الذاكرة بس، فبتتصفّر لو السيرفر اتعاد تشغيله.
  const HOUR = 60 * 60 * 1000;
  const DAY_MS = 24 * HOUR;
  const hourHits = new Map<string, { n: number; reset: number }>();
  const dayHits = new Map<string, { n: number; reset: number }>();
  const bump = (m: Map<string, { n: number; reset: number }>, k: string, win: number) => {
    const now = Date.now();
    let h = m.get(k);
    if (!h || h.reset <= now) {
      h = { n: 0, reset: now + win };
      m.set(k, h);
    }
    h.n += 1;
    if (m.size > 5000) for (const [kk, v] of m) if (v.reset <= now) m.delete(kk);
    return h;
  };
  const diagLimiter = (req: Request, res: Response, next: () => void) => {
    const lang = req.body && req.body.language === 'en' ? 'en' : 'ar';
    const ip = req.ip || 'unknown';
    const reject = (code: string, ar: string, en: string, retryAt: number) => {
      res.status(429).json({ error: lang === 'en' ? en : ar, code, retryAfterSec: Math.max(1, Math.ceil((retryAt - Date.now()) / 1000)) });
    };
    const hr = bump(hourHits, ip, HOUR);
    if (hr.n > 40) return reject('rate', 'الطلبات كتير في وقت قصير. استنى شوية وجرّب تاني.', 'Too many requests. Please wait a bit and try again.', hr.reset);
    const hist = req.body && Array.isArray(req.body.history) ? req.body.history : [];
    if (req.path === '/chat' && hist.length <= 1) {
      const d = bump(dayHits, ip, DAY_MS);
      if (d.n > 12) return reject('limit', 'وصلت للحد اليومي للتشخيص. جرّب بكرة.', 'Daily diagnosis limit reached. Try again tomorrow.', d.reset);
    }
    next();
  };
  app.use('/api/diagnose', diagLimiter);

  app.get('/api/app-version', (req: Request, res: Response) => {
    const currentVersion =
      typeof req.query.current === 'string' && /^\d+\.\d+\.\d+$/.test(req.query.current)
        ? req.query.current
        : '1.0.0';
    const manifest = ensureVersionFile();
    res.json({
      currentVersion,
      latestVersion: manifest.latestVersion,
      updateAvailable: isRemoteVersionNewer(manifest.latestVersion, currentVersion),
      releaseNotesAr: manifest.releaseNotesAr,
      releaseNotesEn: manifest.releaseNotesEn,
      releasedAt: manifest.releasedAt,
    });
  });

  app.get('/api/knowledge', (_req: Request, res: Response) => {
    const fixes = ensureFixesFile().sort((a, b) => (b.resolvedCount ?? 1) - (a.resolvedCount ?? 1));
    const totalResolvedCases = fixes.reduce((acc, item) => acc + (item.resolvedCount ?? 1), 0);
    const uniqueModels = new Set(fixes.map((f) => `${f.brand} ${f.model}`)).size;
    res.json({
      fixes,
      stats: {
        playbooksCount: fixes.length,
        totalResolvedCases,
        uniqueModels,
      },
    });
  });

  app.post('/api/knowledge/feedback', (req: Request, res: Response) => {
    const body = req.body as {
      brand?: string;
      model?: string;
      faultCategory?: string;
      faultDescription?: string;
      rootCause?: string;
      safetyNotice?: string;
      diagnosticSummary?: string;
      steps?: string[];
      outcome?: 'resolved' | 'not_resolved';
      matchedFixIds?: string[];
    };

    if (!body || !body.brand || !body.model || !body.outcome) {
      res.status(400).json({ error: 'Missing required feedback fields (brand, model, outcome).' });
      return;
    }

    const fixes = ensureFixesFile();
    const now = new Date().toISOString();

    if (body.outcome === 'not_resolved') {
      if (Array.isArray(body.matchedFixIds) && body.matchedFixIds.length > 0) {
        for (const fix of fixes) {
          if (body.matchedFixIds.includes(fix.id)) {
            fix.notResolvedCount = (fix.notResolvedCount ?? 0) + 1;
            fix.updatedAt = now;
          }
        }
        saveFixesFile(fixes);
      }
      res.json({
        saved: true,
        outcome: 'not_resolved',
        message: 'Unresolved feedback recorded to refine future diagnostics.',
      });
      return;
    }

    const cleanBrand = body.brand.trim().slice(0, 60);
    const cleanModel = body.model.trim().slice(0, 100);
    const cleanCategory = (body.faultCategory || 'Power & Charging').trim().slice(0, 80);
    const cleanFault = (body.faultDescription || 'Hardware fault').trim().slice(0, 400);
    const cleanCause = (body.rootCause || 'Verified hardware repair').trim().slice(0, 300);
    const cleanSafety = (
      body.safetyNotice ||
      'Power off device and disconnect battery flex before servicing internal components.'
    )
      .trim()
      .slice(0, 400);
    const cleanSummary = (body.diagnosticSummary || 'Confirmed via DooZ diagnostic flow.')
      .trim()
      .slice(0, 300);
    const cleanSteps = Array.isArray(body.steps)
      ? body.steps
          .map((s) => String(s).trim().slice(0, 240))
          .filter((s) => s.length > 0)
          .slice(0, 12)
      : [];

    if (cleanSteps.length === 0) {
      res.status(400).json({ error: 'At least one repair step is required to save a resolved fix.' });
      return;
    }

    const existingMatch = fixes.find(
      (f) =>
        f.brand.toLowerCase() === cleanBrand.toLowerCase() &&
        f.model.toLowerCase() === cleanModel.toLowerCase() &&
        (f.rootCause.toLowerCase() === cleanCause.toLowerCase() ||
          (Array.isArray(body.matchedFixIds) && body.matchedFixIds.includes(f.id))),
    );

    let savedRecord: VerifiedFixRecord;
    if (existingMatch) {
      existingMatch.resolvedCount = (existingMatch.resolvedCount ?? 1) + 1;
      existingMatch.updatedAt = now;
      savedRecord = existingMatch;
    } else {
      const slug = `${cleanBrand}_${cleanModel}_${Date.now()}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .slice(0, 64);
      savedRecord = {
        id: `fix_${slug}`,
        brand: cleanBrand,
        model: cleanModel,
        faultCategory: cleanCategory,
        faultDescription: cleanFault,
        rootCause: cleanCause,
        safetyNotice: cleanSafety,
        diagnosticSummary: cleanSummary,
        steps: cleanSteps,
        resolvedCount: 1,
        notResolvedCount: 0,
        updatedAt: now,
        source: 'community',
      };
      fixes.unshift(savedRecord);
    }

    saveFixesFile(fixes);
    res.json({
      saved: true,
      outcome: 'resolved',
      fix: savedRecord,
      totalPlaybooks: fixes.length,
    });
  });


  // === ربط الأبليكيشن بمحرك الموقع (الوكلاء + الداتا) — لو الـ Worker مش متاح بنرجع للمحرك المحلي ===
  const WORKER_URL = (process.env.WORKER_URL || 'https://dooz-fix-phone.fahdooz.workers.dev').replace(/\/$/, '');
  const viaWorker = async (
    path: string,
    req: Request,
    payload: Record<string, unknown>,
  ): Promise<{ status: number; data: any } | null> => {
    const key = (process.env.APP_API_KEY || '').trim();
    if (!key) return null;
    try {
      const r = await fetch(WORKER_URL + path, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-App-Key': key,
          'X-Client-IP': String(req.ip || ''),
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(50000),
      });
      const data = await r.json().catch(() => null);
      if (!data || r.status >= 500 || r.status === 401 || r.status === 403 || r.status === 503) return null;
      return { status: r.status, data };
    } catch {
      return null;
    }
  };

  app.post('/api/diagnose/chat', async (req: Request, res: Response) => {
    try {
      const { device, history, liveReport, clientVerifiedFixes, language } = req.body as {
        device?: DeviceSelection;
        history?: DiagnosticMessage[];
        liveReport?: LiveDiagnosticReport | null;
        clientVerifiedFixes?: VerifiedFixRecord[];
        language?: AppLanguage;
      };

      const activeLang: AppLanguage = language === 'en' ? 'en' : 'ar';

      if (!device || !device.brand || !device.model || !device.faultDescription) {
        res.status(400).json({ error: 'Device brand, model, and fault description are required.' });
        return;
      }

      const safeHistory = Array.isArray(history) ? history : [];
      {
        const w = await viaWorker('/api/app/chat', req, { device, history: safeHistory, language: activeLang, sessionId: (req.body as any).sessionId });
        if (w) {
          res.status(w.status).json(w.data);
          return;
        }
      }
      const allFixes = mergeKnowledgeSources(ensureFixesFile(), clientVerifiedFixes);
      const relevantFixes = findRelevantFixes(allFixes, device, safeHistory);

      const ai = getGeminiClient();

      const knowledgeContext =
        relevantFixes.length > 0
          ? JSON.stringify(
              relevantFixes.map((f) => ({
                id: f.id,
                brand: f.brand,
                model: f.model,
                faultCategory: f.faultCategory,
                faultDescription: f.faultDescription,
                rootCause: f.rootCause,
                diagnosticSummary: f.diagnosticSummary,
                resolvedCount: f.resolvedCount,
                notResolvedCount: f.notResolvedCount ?? 0,
              })),
              null,
              2,
            )
          : 'No exact prior resolved match in repair memory yet for this exact symptom.';

      const conversationTranscript =
        safeHistory.length > 0
          ? safeHistory
              .map((m) => `${m.role === 'user' ? 'User' : 'Technician'}: ${m.text}`)
              .join('\n')
          : 'Initial intake — no follow-up answers yet.';

      const userTurnCount = safeHistory.filter((m) => m.role === 'user').length;

      const languageDirective =
        activeLang === 'ar'
          ? 'OUTPUT LANGUAGE: Write reply, quickReplies (2-4 options), and suspectedComponent in precise, clear technical Arabic (الفصحى التقنية لصيانة الهواتف). Keep standard hardware identifiers like USB-C, PMIC, OLED, FPC, Tristar, IC, mA, mV intact.'
          : 'OUTPUT LANGUAGE: Write reply, quickReplies (2-4 options), and suspectedComponent in precise, concise technical English.';

      const systemInstruction = [
        'You are the senior hardware triage technician inside DooZ FIX PHONE.',
        languageDirective,
        'Your job is to ask crisp, targeted, component-level diagnostic questions to isolate the exact hardware or firmware root cause.',
        'STRICT ANTI-GENERIC RULES:',
        '- NEVER use generic AI filler ("I understand your frustration", "That must be annoying", "Have you tried restarting your device?", "Contact customer support", or Arabic equivalents).',
        '- Prioritize matching verified resolved fixes from DooZ Repair Memory below. Reference what specific physical check or symptom separates those verified causes.',
        '- Ask ONE sharp, high-signal diagnostic question per turn (max 2-3 short sentences).',
        '- Provide 2 to 4 concise quickReplies (under 6 words each) so the user can tap an answer with one thumb.',
        '- If live hardware scan readings are present, incorporate them directly (e.g. battery health %, charging current mA, mic/camera/motion status).',
        '- Set readyForPlan to true once 2 or more targeted answers are gathered OR when live diagnostic readings + symptom clearly isolate the root cause.',
      ].join('\n');

      const prompt = [
        `Target Device: ${device.brand} ${device.model}`,
        `Fault Category: ${device.faultCategory}`,
        `Reported Symptom: ${device.faultDescription}`,
        `User Follow-Up Answers Given: ${userTurnCount}`,
        '',
        'Live Hardware Telemetry Scan:',
        formatLiveReportForPrompt(liveReport),
        '',
        'DooZ Verified Repair Memory (Prior Resolved Fixes):',
        knowledgeContext,
        '',
        'Diagnostic Conversation So Far:',
        conversationTranscript,
        '',
        'Respond with the next targeted diagnostic question and structured metadata.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Concise technician diagnostic question (no generic fluff).',
              },
              quickReplies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2 to 4 short thumb-tap answer choices.',
              },
              suspectedComponent: {
                type: Type.STRING,
                description: 'Leading suspected hardware component or subsystem.',
              },
              confidence: {
                type: Type.INTEGER,
                description: 'Diagnostic confidence percentage from 15 to 98.',
              },
              readyForPlan: {
                type: Type.BOOLEAN,
                description: 'True when enough evidence is collected to show the repair steps.',
              },
              matchedFixIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'IDs of verified fixes from Repair Memory that match this case.',
              },
            },
            required: [
              'reply',
              'quickReplies',
              'suspectedComponent',
              'confidence',
              'readyForPlan',
              'matchedFixIds',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        reply?: string;
        quickReplies?: string[];
        suspectedComponent?: string;
        confidence?: number;
        readyForPlan?: boolean;
        matchedFixIds?: string[];
      };

      res.json({
        reply:
          parsed.reply ||
          (activeLang === 'ar'
            ? 'هل يستمر العطل عند تجربة كيبل وشاحن آخر معروفين بسلامتهما؟'
            : 'Does the fault persist when testing with a secondary known-good cable or charger?'),
        quickReplies:
          Array.isArray(parsed.quickReplies) && parsed.quickReplies.length > 0
            ? parsed.quickReplies.slice(0, 4)
            : activeLang === 'ar'
              ? ['نعم، نفس العطل', 'بشكل متقطع فقط', 'بدأ بعد سقوط الهاتف', 'غير متأكد']
              : ['Yes, identical issue', 'Only intermittently', 'Started after a drop', 'Not sure'],
        suspectedComponent: parsed.suspectedComponent || device.faultCategory,
        confidence: typeof parsed.confidence === 'number' ? Math.max(10, Math.min(99, parsed.confidence)) : 55,
        readyForPlan: Boolean(parsed.readyForPlan) || userTurnCount >= 3,
        matchedFixIds: Array.isArray(parsed.matchedFixIds)
          ? parsed.matchedFixIds
          : relevantFixes.map((f) => f.id),
      });
    } catch (err) {
      const { status, message } = extractApiErrorStatus(err);
      console.error('Error in /api/diagnose/chat:', err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/diagnose/plan', async (req: Request, res: Response) => {
    try {
      const { device, history, liveReport, clientVerifiedFixes, language } = req.body as {
        device?: DeviceSelection;
        history?: DiagnosticMessage[];
        liveReport?: LiveDiagnosticReport | null;
        clientVerifiedFixes?: VerifiedFixRecord[];
        language?: AppLanguage;
      };

      const activeLang: AppLanguage = language === 'en' ? 'en' : 'ar';

      if (!device || !device.brand || !device.model || !device.faultDescription) {
        res.status(400).json({ error: 'Device brand, model, and fault description are required.' });
        return;
      }

      const safeHistory = Array.isArray(history) ? history : [];
      {
        const w = await viaWorker('/api/app/plan', req, { device, history: safeHistory, language: activeLang });
        if (w) {
          res.status(w.status).json(w.data);
          return;
        }
      }
      const allFixes = mergeKnowledgeSources(ensureFixesFile(), clientVerifiedFixes);
      const relevantFixes = findRelevantFixes(allFixes, device, safeHistory);

      const ai = getGeminiClient();

      const knowledgeContext =
        relevantFixes.length > 0
          ? JSON.stringify(relevantFixes, null, 2)
          : 'No exact prior resolved match in repair memory yet.';

      const conversationTranscript =
        safeHistory.length > 0
          ? safeHistory
              .map((m) => `${m.role === 'user' ? 'User' : 'Technician'}: ${m.text}`)
              .join('\n')
          : 'No additional chat answers provided.';

      const languageDirective =
        activeLang === 'ar'
          ? 'OUTPUT LANGUAGE: Write ALL fields (rootCause, suspectedComponent, safetyNotice, diagnosticSummary, groundedSourceNote, and every step title, instruction, toolRequired, verificationHint) in precise, idiomatic technical Arabic (الفصحى التقنية لصيانة الهواتف). Keep exact technical codes like USB-C, PMIC, OLED, FPC, IPA 99%, ESD, mA, mV clear.'
          : 'OUTPUT LANGUAGE: Write all fields in precise, concise technical English.';

      const systemInstruction = [
        'You are the lead repair engineer for DooZ FIX PHONE.',
        languageDirective,
        'Generate an exact, actionable, step-by-step repair playbook based on the user device, symptom narrowing chat, live hardware telemetry, and DooZ Verified Repair Memory.',
        'STRICT ANTI-GENERIC RULES:',
        '- If DooZ Verified Repair Memory contains a matching resolved fix, adapt and prioritize its verified root cause, safety notice, and proven steps for the user model.',
        '- NEVER output vague filler steps like "Back up your data and contact manufacturer support" or "Try restarting your phone" unless a specific hardware-reset latch sequence (e.g. PMIC/Hydra reset) is technically warranted.',
        '- Every step must specify concrete physical actions, tool sizes/types (e.g., 99% IPA, ESD spudger, 65°C heat, P2/Tri-point Y000), and how to verify the step succeeded.',
        '- Provide a clear, prominent safetyNotice focused on battery/ESD/thermal/short-circuit hazards specific to this repair.',
      ].join('\n');

      const prompt = [
        `Target Device: ${device.brand} ${device.model}`,
        `Fault Category: ${device.faultCategory}`,
        `Reported Symptom: ${device.faultDescription}`,
        '',
        'Live Hardware Telemetry Scan:',
        formatLiveReportForPrompt(liveReport),
        '',
        'Diagnostic Triage Transcript:',
        conversationTranscript,
        '',
        'DooZ Verified Repair Memory (Prior Resolved Fixes):',
        knowledgeContext,
        '',
        'Generate the final structured repair plan.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              rootCause: {
                type: Type.STRING,
                description: 'Specific hardware or firmware root cause diagnosis.',
              },
              suspectedComponent: {
                type: Type.STRING,
                description: 'Exact component or module affected.',
              },
              confidence: {
                type: Type.INTEGER,
                description: 'Confidence score 50-99.',
              },
              safetyNotice: {
                type: Type.STRING,
                description: 'Critical hardware safety warning shown in the amber notice.',
              },
              diagnosticSummary: {
                type: Type.STRING,
                description: '1-line summary of observed symptoms and live telemetry.',
              },
              groundedFromFixIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'IDs of verified fixes from Repair Memory used in this plan.',
              },
              groundedSourceNote: {
                type: Type.STRING,
                description: 'Short factual note explaining whether this plan is backed by saved resolved fixes.',
              },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    stepNumber: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    instruction: { type: Type.STRING },
                    toolRequired: { type: Type.STRING },
                    verificationHint: { type: Type.STRING },
                  },
                  required: ['stepNumber', 'title', 'instruction'],
                },
                description: 'Ordered 4 to 7 actionable repair steps.',
              },
            },
            required: [
              'rootCause',
              'suspectedComponent',
              'confidence',
              'safetyNotice',
              'diagnosticSummary',
              'groundedFromFixIds',
              'groundedSourceNote',
              'steps',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<RepairPlan>;
      const steps = Array.isArray(parsed.steps)
        ? parsed.steps.slice(0, 10).map((s, idx) => ({
            stepNumber: idx + 1,
            title: s.title || `Step ${idx + 1}`,
            instruction: s.instruction || 'Inspect hardware connection and verify continuity.',
            toolRequired: s.toolRequired,
            verificationHint: s.verificationHint,
          }))
        : [];

      const result: RepairPlan = {
        rootCause:
          parsed.rootCause ||
          (activeLang === 'ar'
            ? `عطل عتاد في ${device.faultCategory}`
            : `${device.faultCategory} hardware fault`),
        suspectedComponent: parsed.suspectedComponent || device.faultCategory,
        confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 82,
        safetyNotice:
          parsed.safetyNotice ||
          (activeLang === 'ar'
            ? 'أغلق الهاتف تماماً وافصل شريط البطارية (FPC) قبل لمس الموصلات الداخلية أو اللوحة الأم، واستخدم أدوات عازلة للشحنات الساكنة ESD.'
            : 'Power off the phone completely and disconnect the battery FPC before touching internal connectors or boards. Use ESD-safe tools.'),
        diagnosticSummary:
          parsed.diagnosticSummary ||
          `${device.brand} ${device.model} — ${device.faultDescription}`,
        groundedFromFixIds: Array.isArray(parsed.groundedFromFixIds)
          ? parsed.groundedFromFixIds
          : relevantFixes.map((f) => f.id),
        groundedSourceNote:
          parsed.groundedSourceNote ||
          (relevantFixes.length > 0
            ? activeLang === 'ar'
              ? `مبني على ${relevantFixes.length} حالة إصلاح محلولة وموثقة لأجهزة ${device.brand}.`
              : `Grounded in ${relevantFixes.length} verified resolved ${device.brand} repair case(s).`
            : activeLang === 'ar'
              ? `خطة تشخيص عتاد مخصصة لجهاز ${device.brand} ${device.model}.`
              : `Component-level diagnostic plan for ${device.brand} ${device.model}.`),
        steps,
      };

      res.json(result);
    } catch (err) {
      const { status, message } = extractApiErrorStatus(err);
      console.error('Error in /api/diagnose/plan:', err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DooZ FIX PHONE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
