# Emma's 18 Wheel Engines

A 3D traffic jam puzzle for phones and computers. Tap a truck to drive it out of the lot the way its arrow points, park it at a loading dock, and load it with the crates of fruit and veggies that match its color.

## How to play

- Trucks only move the way their arrow points. If something is in the way, they honk and back up.
- The next crate on the belt can only go to a parked truck of the same color.
- A cab with no trailer holds 4 crates, a short trailer holds 6, and a full rig holds 10.
- Four docks are open. Three more can be opened with coins.
- If every dock is full and none of the trucks match the next crate, the docks are jammed.

## Levels

There is no last level. Each one is built on the phone from its number, so everyone gets the same level 200.

- Trucks are laid out in patterns: hearts, stars, a tire, a corgi paw, Emma's boot and many more. Every pattern shows up before any comes back, with a new layout each time.
- Level 18 and every 50th level spell out their own number in trucks.
- The place changes every 10 levels: farm, autumn, snow, desert, blossom, beach, sunset and night.
- The crate line is written from a secret winning run, so every level can be beaten without power-ups.

To add a pattern, add a line to `PATTERNS` in `index.html`. If existing layouts change, raise `LEVEL_MAKER` too, so half-played levels restart instead of loading wrong. Level numbers, coins and power-ups are never affected.

## Power-ups

- **Repaint** shuffles the colors of the trucks in the lot.
- **Airlift** sends a helicopter for any truck, even a blocked one.
- **Sort** moves the crates your parked trucks need to the front.

## Starting over

**Restart game** on the home screen asks twice, then sets the level, coins and power-ups back to the beginning. The online save starts over too.

## Online saves and login

This works on the website version only.

- **Guests:** once a player moves a truck, they are signed in to Firebase anonymously and backed up. There is no login screen. A guest belongs to one browser.
- **Email login:** optional, on the home screen and in the pause menu. Signing up keeps the same player and save. Logging in on another phone brings the game over, and players stay logged in.
- **Two phones:** the newer game wins by itself. If both have moved on since they last matched, the player picks which to keep.

The save in the browser always comes first, so the game works offline or if Firebase is down.

In the Firebase console, Authentication needs **Anonymous** and **Email/Password** turned on, and Firestore needs a database with the rules in `firebase/firestore.rules`. Never commit a service account key.

## Files

| File | What it holds |
|---|---|
| `index.html` | The whole game, artwork included |
| `preview.jpg` | The picture that shows when someone sends the link (1200 x 630) |
| `cloud.js` | When to save, when to bring a game over, and the login screens |
| `firebase-config.js` | The project's public web config. Blank turns online saves off |
| `firebase/firebase.js` | Sign-in, login and the online save |
| `firebase/firestore.rules` | Security rules. Publish changes in the Firebase console |
| `firebase.bundle.js` | Generated from `firebase/firebase.js` plus the Firebase SDK, with `npm run build:firebase` |
| `tests/cloud` | Checks logins and syncing without touching the real project. See the top of `check.py` |

The game loads three.js and its fonts from the internet, so it needs a connection to start. After changing `cloud.js` or the bundle, raise the `?v=` number where each is loaded, so phones don't mix old and new files.
