# 🗿 env-doctor

Validate your `.env` files and catch configuration issues before they break production.

## Install

```bash
npm install -g henry-env-doctor
# or
npx henry-env-doctor
```

## Usage

### Check your .env file

```bash
# Check .env in current directory
env-doctor

# Check specific file
env-doctor check .env .env.example

# Strict mode (fail on undefined variables)
env-doctor --strict
```

### Generate .env.example

```bash
# Create .env.example from .env
env-doctor example .env .env.example
```

## What it checks

- ✅ Empty values
- ✅ Missing required variables (compared to .env.example)
- ⚠️ Suspicious patterns (weak secrets, local URLs in production)
- ⚠️ Undefined variables (in strict mode)

## Example output

```
🗿 env-doctor checking .env...

Found 12 variables

Issues:
  ✗ DATABASE_URL — Empty value
  ✗ API_KEY — Missing required variable

Warnings:
  ⚠ SECRET_KEY — Potentially weak secret
  ⚠ REDIS_URL — Using local URL

2 issues, 2 warnings
```

## Exit codes

- `0` — All checks passed
- `1` — Issues found

## License

MIT
