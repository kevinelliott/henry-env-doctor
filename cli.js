#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const COLORS = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m'
};

function color(name, text) {
  return `${COLORS[name]}${text}${COLORS.reset}`;
}

function parseEnv(content) {
  const vars = {};
  const lines = content.split('\n');
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#')) continue;
    
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (match) {
      const [, key, value] = match;
      vars[key] = {
        value: value.replace(/^["']|["']$/g, ''),
        line: i + 1,
        raw: line
      };
    }
  }
  
  return vars;
}

function loadSchema(schemaPath) {
  if (!fs.existsSync(schemaPath)) return null;
  const content = fs.readFileSync(schemaPath, 'utf-8');
  
  try {
    return JSON.parse(content);
  } catch {
    // Try parsing as .env.example format
    return parseEnv(content);
  }
}

function checkEnv(envPath, schemaPath, options = {}) {
  const { strict = false, verbose = false } = options;
  
  if (!fs.existsSync(envPath)) {
    console.log(color('red', '✗'), `.env file not found: ${envPath}`);
    return false;
  }
  
  const envContent = fs.readFileSync(envPath, 'utf-8');
  const envVars = parseEnv(envContent);
  
  console.log(color('cyan', '🗿'), color('blue', 'env-doctor'), `checking ${path.basename(envPath)}...\n`);
  
  let issues = [];
  let warnings = [];
  
  // Check for empty values
  for (const [key, data] of Object.entries(envVars)) {
    if (data.value === '') {
      issues.push({ type: 'empty', key, line: data.line, message: `Empty value` });
    }
  }
  
  // Check for suspicious values
  const suspiciousPatterns = [
    { pattern: /password|secret|key|token/i, check: (v) => v.length < 8, msg: 'Potentially weak secret' },
    { pattern: /url|uri|endpoint/i, check: (v) => v.includes('localhost') || v.includes('127.0.0.1'), msg: 'Using local URL' },
    { pattern: /prod|production/i, check: (v) => v === 'false' || v === '0', msg: 'Production flag disabled' }
  ];
  
  for (const [key, data] of Object.entries(envVars)) {
    for (const { pattern, check, msg } of suspiciousPatterns) {
      if (pattern.test(key) && check(data.value)) {
        warnings.push({ type: 'suspicious', key, line: data.line, message: msg });
      }
    }
  }
  
  // Schema validation
  if (schemaPath && fs.existsSync(schemaPath)) {
    const schema = loadSchema(schemaPath);
    
    if (schema) {
      const schemaKeys = Object.keys(schema);
      const envKeys = Object.keys(envVars);
      
      // Check for missing required vars
      for (const key of schemaKeys) {
        if (!(key in envVars)) {
          issues.push({ type: 'missing', key, line: null, message: `Missing required variable` });
        }
      }
      
      // Check for extra vars (in strict mode)
      if (strict) {
        for (const key of envKeys) {
          if (!schemaKeys.includes(key)) {
            warnings.push({ type: 'extra', key, line: envVars[key].line, message: 'Undefined variable' });
          }
        }
      }
    }
  }
  
  // Report results
  const totalVars = Object.keys(envVars).length;
  console.log(color('gray', `Found ${totalVars} variables\n`));
  
  if (issues.length === 0 && warnings.length === 0) {
    console.log(color('green', '✓'), 'All environment variables look good!');
    return true;
  }
  
  if (issues.length > 0) {
    console.log(color('red', 'Issues:'));
    for (const issue of issues) {
      const line = issue.line ? color('gray', `:${issue.line}`) : '';
      console.log(`  ${color('red', '✗')} ${color('yellow', issue.key)}${line} — ${issue.message}`);
    }
    console.log();
  }
  
  if (warnings.length > 0) {
    console.log(color('yellow', 'Warnings:'));
    for (const warning of warnings) {
      const line = warning.line ? color('gray', `:${warning.line}`) : '';
      console.log(`  ${color('yellow', '⚠')} ${color('cyan', warning.key)}${line} — ${warning.message}`);
    }
    console.log();
  }
  
  console.log(color('gray', `${issues.length} issues, ${warnings.length} warnings`));
  
  return issues.length === 0;
}

function generateExample(envPath, outputPath) {
  if (!fs.existsSync(envPath)) {
    console.log(color('red', '✗'), `.env file not found: ${envPath}`);
    return false;
  }
  
  const envContent = fs.readFileSync(envPath, 'utf-8');
  const lines = envContent.split('\n');
  const example = [];
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      example.push(line);
      continue;
    }
    
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (match) {
      const [, key] = match;
      example.push(`${key}=YOUR_${key.toUpperCase()}_HERE`);
    } else {
      example.push(line);
    }
  }
  
  fs.writeFileSync(outputPath, example.join('\n'));
  console.log(color('green', '✓'), `Generated example file: ${outputPath}`);
  return true;
}

function showHelp() {
  console.log(`
${color('cyan', '🗿')} ${color('blue', 'env-doctor')} — Validate your environment variables

${color('yellow', 'Usage:')}
  env-doctor [command] [options]

${color('yellow', 'Commands:')}
  check [env-file] [schema-file]   Validate .env file (default)
  example [env-file] [output]      Generate .env.example from .env

${color('yellow', 'Options:')}
  --strict                         Fail on undefined variables
  --verbose                        Show all variables
  -h, --help                       Show this help

${color('yellow', 'Examples:')}
  env-doctor                       Check .env in current directory
  env-doctor check .env .env.example
  env-doctor example .env .env.example
`);
}

function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('-h') || args.includes('--help')) {
    showHelp();
    process.exit(0);
  }
  
  const strict = args.includes('--strict');
  const verbose = args.includes('--verbose');
  
  // Remove flags from args
  const cleanArgs = args.filter(a => !a.startsWith('--'));
  const command = cleanArgs[0];
  
  // Check if first arg is a command or a file path
  const isCommand = ['check', 'example'].includes(command);
  
  if (command === 'example') {
    const envFile = cleanArgs[1] || '.env';
    const outputFile = cleanArgs[2] || '.env.example';
    const success = generateExample(envFile, outputFile);
    process.exit(success ? 0 : 1);
  }
  
  // Default: check command (explicit or implicit)
  const envFile = isCommand ? (cleanArgs[1] || '.env') : (cleanArgs[0] || '.env');
  const schemaFile = isCommand ? (cleanArgs[2] || '.env.example') : (cleanArgs[1] || '.env.example');
  const success = checkEnv(envFile, schemaFile, { strict, verbose });
  process.exit(success ? 0 : 1);
}

main();
