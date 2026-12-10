# Level Up

A 3D anime-style RPG hero that represents me and levels up with real-life achievements: learning new skills, losing weight, gaining muscle, learning languages, earning certifications and getting promoted.

Live at **game.tanseer.qd.je**.

## Concept

- The hero starts as a **weak, generic squire** in a cloth tunic.
- Logging an achievement grants XP to stats, and the hero visibly grows:
  - **STR**: muscle gain, strength PRs → broader shoulders, bigger arms
  - **VIT**: weight loss, cardio → leaner build
  - **INT**: skills, certifications → magic gear
  - **LANG**: languages → cape crests
  - **RANK**: promotions → titles and armor tiers (Squire → Knight → Commander)
- Certifications and promotions unlock fantasy gear (shields, helmets, capes, armor).
- Public, read-only profile; only the owner can log achievements (single Cognito user).

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | Vite, React, TypeScript, React Three Fiber, `@pixiv/three-vrm` |
| Backend | AWS Amplify Gen 2: Data (AppSync + DynamoDB), Auth (Cognito), Functions (Lambda), Storage (S3) |
| Hosting | Managed by the owner (custom domain) |

## Project structure

```
frontend/   Vite + React app (3D hero, HUD, achievement log)
shared/     Game rules (XP, levels, titles, growth) shared by frontend and Lambda
amplify/    Amplify Gen 2 backend: Cognito auth, AppSync/DynamoDB data, Lambda functions
```

## Game rules

| Achievement | Stats | Default size |
|---|---|---|
| 💪 Strength (muscle, PRs) | STR 80% · VIT 20% | Medium |
| 🏃 Fitness (weight loss, cardio) | VIT 80% · STR 20% | Medium |
| 📚 Learning (skills, courses) | INT 100% | Medium |
| 📜 Certification | INT 70% · RANK 30% | Large |
| 🗣️ Language | LANG 80% · INT 20% | Medium |
| 👑 Promotion | RANK 100% | Epic |

Sizes: Small 10 XP · Medium 50 · Large 200 · Epic 1000.
Hero level needs `100 × level^1.5` XP per level; stats level faster (`50 × level^1.5`).
Gear unlocks (best tier per slot is worn):

| Gear | Unlocked by |
|---|---|
| 🛡️ Wooden Buckler → Iron Kite Shield → Runed Aegis | 1 / 3 / 5 certifications |
| 🦺 Leather Jerkin → Iron Breastplate (+ Steel Pauldrons) → Gilded Commander Plate | 1 / 2 / 3 promotions |
| 🗡️ Squire’s Longsword | STR level 3 |
| 💠 Scholar’s Circlet | INT level 3 |
| 🥾 Pathfinder Boots | VIT level 3 |
| 🧣 Traveller’s Cape → Polyglot’s Royal Cape | LANG level 2 / 5 |

Titles rise from *Wandering Squire* → Knight Errant → Knight → Commander → … → *Living Legend*.

### Worlds

Promotions upgrade where the hero stands: 🏕️ Wilderness Camp → 🏘️ Village Square (1 promotion) →
🏰 Castle Courtyard (2) → 👑 Throne Hall (3). The stage follows the app theme: light mode is daytime,
dark mode is night.

### Quests

Goals with a deadline and a reward size. A quest tracks progress manually (a slider) or from a
measurement (e.g. *Reach 80 kg* fills as you log weigh-ins). Claiming it before the deadline pays
**1.5× XP**.

### Body

Log body weight, body fat and bench/squat/deadlift. Once there are two entries of a kind, real
numbers drive 60% of the hero's physique (lean from weight/fat progress toward your target, muscle
from lift gains, +50% = fully grown). New lift PRs are celebrated. Numbers are private unless you
turn on *public measurements* in Settings; visitors still see the resulting physique.

### Streaks, fatigue and badges

- **Weekly streaks** for training, learning, language and any activity. Flames at 2, 4 and 12 weeks.
- **Stat fatigue** (optional, Settings): an attribute with no XP for 30 days is shown as *rusty*.
  Cosmetic only, no XP is lost.
- **16 badges** such as First Steps, Polyglot (3 large language milestones), Iron Will (12-week
  training streak), Year of Growth (4 levels in a calendar year), Quest Master and Transformation.

### Year in review

`/?review=2026` (or *Badges → Year in review*) opens a shareable summary of the year: levels
gained, XP, certifications, promotions, best month, longest streak, PRs and badges. It can be
downloaded as a 1080×1350 image or shared with the Web Share API.

## Local development

```bash
cd frontend
npm install
npm run dev
npm test     # game engine unit tests
```

Without an `amplify_outputs.json` the app runs in **local mode** (data saved in the browser).

## Backend

Amplify Gen 2 (`amplify/`):

- **Auth**: Cognito user pool with email login. Self sign-up is disabled, so the only account is the owner's.
  Guest identities are enabled so visitors can read the public profile.
- **Data**: `Achievement` model in DynamoDB. Only the signed-in owner can read, update (visibility) or delete.
- **Lambda `log-achievement`**: validates input and computes XP server-side with `shared/game`, so XP can't be faked from the browser.
- **Lambda `get-profile`**: public read-only list where secret achievements are redacted (XP kept, details hidden).

The frontend loads `/amplify_outputs.json` at runtime; the CI deploy writes it into `frontend/public/`.

### Create the owner account

After the first backend deploy: **Cognito → User pools → (amplify pool) → Users → Create user** with your email
and a temporary password. On first sign-in (🔑 button on the site) you'll be asked to choose a new password.

### Cloud sandbox (optional, for local development against AWS)

```bash
npm install
npm run sandbox   # deploys a personal sandbox and writes frontend/public/amplify_outputs.json
```

## Roadmap

1. [x] Scaffold
2. [x] 3D stage + VRM hero
3. [x] XP / level engine
4. [x] Body growth from stats
5. [x] Achievement log + timeline
6. [x] Amplify backend (Auth, Data, Lambda)
7. [x] Gear system
8. [x] Level-up effects
9. [x] Public profile polish

## Credits

Hero models (selectable in ⚙ Settings; textures recompressed to shrink downloads):

- **Seed**: Seed-san by VirtualCast, Inc., [VRM Public License 1.0](https://vrm.dev/licenses/1.0/). The robot arm and backpack are hidden at runtime.
- **Fumiriya**, **Kai**, **Shibu**: VRoid Studio sample models by pixiv Inc., released under [CC0](https://vroid.pixiv.help/hc/en-us/articles/4402614652569).

Gear and body growth fit any VRoid-style model automatically: the body is measured in its rest pose
(torso, head, calves, feet, forearms) and bone axes are detected at load.
