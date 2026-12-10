# Level Up

A 3D anime-style RPG hero that represents me and levels up with real-life achievements: learning new skills, losing weight, gaining muscle, learning languages, earning certifications and getting promoted.

Live at **game.tanseer.qd.je** (coming soon).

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
amplify/    Amplify Gen 2 backend (added in a later step)
```

## Local development

```bash
cd frontend
npm install
npm run dev
```

## Roadmap

1. [x] Scaffold
2. [x] 3D stage + VRM hero
3. [ ] XP / level engine
4. [ ] Body growth from stats
5. [ ] Achievement log + timeline
6. [ ] Amplify backend (Auth, Data, Lambda)
7. [ ] Gear system
8. [ ] Level-up effects
9. [ ] Public profile polish

## Credits

- Hero placeholder model: **Seed-san** by VirtualCast, Inc., licensed under the [VRM Public License 1.0](https://vrm.dev/licenses/1.0/). The robot arm and backpack are hidden at runtime to fit the fantasy setting.
