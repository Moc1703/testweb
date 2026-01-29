# Quick Test Reference

## Setup (One-time)

```bash
# Run the setup script
setup.bat

# Or manually:
pnpm install
pnpm prisma generate
pnpm prisma db push
pnpm db:seed
```

## Start Development

```bash
# Terminal 1: Next.js
pnpm dev

# Terminal 2: Inngest (optional - for automation testing)
pnpm inngest

# Terminal 3: Prisma Studio (optional - view database)
pnpm db:studio
```

## URLs to Test

| Page | URL | What to Check |
|------|-----|---------------|
| Home | http://localhost:3000 | Hero section, links work |
| Dashboard | http://localhost:3000/dashboard | See Jane's enrollment, modules list |
| CRM | http://localhost:3000/admin/crm | See 3 test students, filters work |
| Prisma Studio | http://localhost:5555 | Browse tables, see seed data |

## Test Accounts

| Email | Role | Status |
|-------|------|--------|
| jane@example.com | Student | Enrolled, 3/8 modules complete |
| john@example.com | Student | Payment pending, 3-month plan |
| sarah@example.com | Lead | Inquiry stage |

## Quick Functionality Checks

### CRM Dashboard
- [ ] All 3 students appear
- [ ] Search "jane" shows Jane Smith
- [ ] Filter by Lead Status works
- [ ] Expiry dates show correctly

### Student Portal
- [ ] See enrollment for jane@example.com
- [ ] Module list shows 8 modules
- [ ] Progress bar shows 37.5% (3/8)
- [ ] Days remaining shows ~335 days

### API Endpoints
```bash
# Test students API
curl http://localhost:3000/api/admin/students

# Expected output:
# {"students":[...],"total":3,"limit":50,"offset":0}
```

## Troubleshooting

| Issue | Fix |
|-------|-----|
| `pnpm: command not found` | Run `npm install -g pnpm` |
| `Connection refused` | Start PostgreSQL service |
| `PrismaClientInitializationError` | Check DATABASE_URL in .env.local |
| Page is blank | Check browser console for errors |
| AI chat doesn't work | Add GEMINI_API_KEY to .env.local |

## Common Commands

```bash
# Clean slate - reset everything
rm -rf node_modules .next
pnpm install
pnpm prisma db push --force-reset
pnpm db:seed
pnpm dev
```

## Status Indicators

- ✅ Green = Working
- ⚠️ Yellow = Partial / Needs setup
- ❌ Red = Error
- ○ Gray = Not implemented yet
