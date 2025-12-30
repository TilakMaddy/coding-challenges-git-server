import { TestResult } from '../runner/test-runner';

// ANSI color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
};

type MessageType = 'info' | 'success' | 'failure' | 'error' | 'warning';

export function formatMessage(type: MessageType, message: string): string {
  const prefixes: Record<MessageType, string> = {
    info: `${colors.cyan}[INFO]${colors.reset}`,
    success: `${colors.green}${colors.bright}[SUCCESS]${colors.reset}`,
    failure: `${colors.red}${colors.bright}[FAILED]${colors.reset}`,
    error: `${colors.red}[ERROR]${colors.reset}`,
    warning: `${colors.yellow}[WARNING]${colors.reset}`,
  };

  return `${prefixes[type]} ${message}`;
}

export function formatTestResults(result: TestResult): string {
  const lines: string[] = [];

  // Header with decorative line
  lines.push(`${colors.bright}Test Results${colors.reset}`);
  lines.push(`${colors.dim}${'─'.repeat(45)}${colors.reset}`);

  // Individual test results
  if (result.output) {
    // Color the checkmarks and x marks
    const coloredOutput = result.output
      .replace(/✓/g, `${colors.green}✓${colors.reset}`)
      .replace(/✗/g, `${colors.red}✗${colors.reset}`);
    lines.push(coloredOutput);
  }

  lines.push(`${colors.dim}${'─'.repeat(45)}${colors.reset}`);

  // Summary stats
  const passColor = result.passedTests > 0 ? colors.green : colors.dim;
  const failColor = result.failedTests > 0 ? colors.red : colors.dim;

  lines.push(
    `Tests: ${passColor}${result.passedTests} passed${colors.reset}, ` +
      `${failColor}${result.failedTests} failed${colors.reset}, ` +
      `${result.totalTests} total`
  );

  lines.push(`Time:  ${(result.duration / 1000).toFixed(2)}s`);

  // Error details
  if (result.errors.length > 0) {
    lines.push('');
    lines.push(`${colors.red}${colors.bright}Failures:${colors.reset}`);
    for (const error of result.errors) {
      lines.push(`  ${colors.red}•${colors.reset} ${error}`);
    }
  }

  return lines.join('\n');
}

export function formatWelcomeBanner(challengeName: string): string {
  const width = 45;
  const title = 'Git Challenge Server';
  const subtitle = `Challenge: ${challengeName}`;

  return `
${colors.cyan}╔${'═'.repeat(width)}╗
║${colors.bright}${centerText(title, width)}${colors.reset}${colors.cyan}║
║${centerText(subtitle, width)}║
╚${'═'.repeat(width)}╝${colors.reset}
`;
}

function centerText(text: string, width: number): string {
  const padding = Math.max(0, Math.floor((width - text.length) / 2));
  return ' '.repeat(padding) + text + ' '.repeat(width - padding - text.length);
}
