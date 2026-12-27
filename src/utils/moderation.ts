import { ModerationAction, ModerationRules } from '../types';

export interface EvaluationResult {
  action: ModerationAction;
  reason?: string;
}

const SCAM_PATTERNS: RegExp[] = [
  /free\s+(crypto|btc|eth|nitro|followers|gifts?|coins?)/i,
  /double\s+your\s+(money|crypto|btc|eth)/i,
  /claim\s+your\s+(prize|reward|airdrop)/i,
  /(whatsapp|telegram)\s*(me|us|\+)/i,
  /guaranteed\s+(profit|returns|income)/i,
  /buy\s+(cheap\s+)?followers/i,
  /dm\s+for\s+promo/i,
];

const URL_REGEX = /(https?:\/\/[^\s]+|(?:[a-z0-9-]+\.)+(?:com|net|org|io|gg|xyz|co|ru|link|me|tv|app|shop)\b[^\s]*)/gi;

export function evaluateMessage(
  text: string,
  rules: ModerationRules,
  recentTextsByAuthor: string[] = []
): EvaluationResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { action: 'allowed' };
  }

  if (rules.shieldMode) {
    return { action: 'hidden', reason: 'Shield Mode active (messages paused)' };
  }

  // 1. Blocked words / phrases
  const lower = trimmed.toLowerCase();
  for (const rawWord of rules.blockedWords) {
    const word = rawWord.trim().toLowerCase();
    if (!word) continue;
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = word.includes(' ')
      ? new RegExp(escaped, 'i')
      : new RegExp(`\\b${escaped}\\b`, 'i');
    if (pattern.test(lower)) {
      return {
        action: rules.autoAction === 'timeout' ? 'timed_out' : rules.autoAction === 'hide' ? 'hidden' : 'flagged',
        reason: `Blocked phrase: "${rawWord.trim()}"`,
      };
    }
  }

  // 2. Scam & phishing regex filter
  if (rules.scamFilter) {
    for (const pattern of SCAM_PATTERNS) {
      if (pattern.test(trimmed)) {
        return {
          action: 'timed_out',
          reason: 'Suspected scam or phishing offer',
        };
      }
    }
  }

  // 3. External link blocker with domain whitelist
  if (rules.blockLinks) {
    const matches = trimmed.match(URL_REGEX);
    if (matches && matches.length > 0) {
      const allowed = rules.allowedDomains.map((d) => d.trim().toLowerCase()).filter(Boolean);
      const unauthorized = matches.find((url) => {
        const normalized = url.toLowerCase().replace(/^https?:\/\//, '');
        return !allowed.some((domain) => normalized === domain || normalized.startsWith(`${domain}/`) || normalized.includes(`.${domain}`));
      });
      if (unauthorized) {
        return {
          action: rules.autoAction === 'flag' ? 'flagged' : 'hidden',
          reason: `Unapproved link: ${unauthorized.slice(0, 32)}`,
        };
      }
    }
  }

  // 4. All-caps ratio check (only messages >= 10 letters)
  if (rules.blockCaps) {
    const letters = trimmed.replace(/[^a-zA-Z]/g, '');
    if (letters.length >= 10) {
      const upperCount = (letters.match(/[A-Z]/g) || []).length;
      const ratio = (upperCount / letters.length) * 100;
      if (ratio >= rules.capsThresholdPercent) {
        return {
          action: rules.autoAction === 'hide' ? 'hidden' : 'flagged',
          reason: `Excessive caps (${Math.round(ratio)}%)`,
        };
      }
    }
  }

  // 5. Spam / repeat / character flood protection
  if (rules.spamProtection) {
    const repeatCharThreshold = rules.spamSensitivity > 75 ? 4 : rules.spamSensitivity > 45 ? 6 : 8;
    const repeatRegex = new RegExp(`(.)\\1{${repeatCharThreshold},}`, 'i');
    if (repeatRegex.test(trimmed)) {
      return {
        action: rules.autoAction === 'flag' ? 'flagged' : 'hidden',
        reason: 'Repeated character flood',
      };
    }

    if (recentTextsByAuthor.some((prev) => prev.trim().toLowerCase() === lower)) {
      return {
        action: 'timed_out',
        reason: 'Duplicate message spam',
      };
    }
  }

  return { action: 'allowed' };
}
