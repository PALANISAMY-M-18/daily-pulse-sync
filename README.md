# Daily Pulse Sync

Daily Pulse Sync is a daily rhythm challenge built for Reddit with Devvit. Each day, Redditors listen to three visual and audio beats, then tap or press **Space** to reproduce five beats. The final two beats are hidden, so players must continue by memory and rhythm.

The game uses a UTC date seed to produce the same beat pattern for everyone in a given day. It tracks today's community resonance and player count, grades each tap, calculates a final sync score, and lets players copy a compact results summary for sharing in comments.

## How to Play

1. Open **Daily Pulse Sync** from the inline Reddit post.
2. Select **Sync Today's Pulse** to open the expanded game.
3. During the watch phase, listen and watch the first three beats.
4. During the play phase, tap the central button or press **Space** for all five beats.
5. For beats four and five, the pulse disappears. Use the rhythm established in the watch phase.
6. View the final score and copy the result summary to share it in the Reddit discussion.

### Scoring

- **Perfect:** within 110 ms
- **Great:** within 220 ms
- **Good:** within 340 ms
- **Miss:** outside the timing windows or untapped

The final score is the weighted average of all five grades. Daily scores are combined by the server to show subreddit resonance and the number of players synced today.

## Features

- One deterministic beat sequence per UTC day
- Three-beat watch phase and five-beat play phase
- Audio tones and visual pulse feedback
- Keyboard and touch controls
- Perfect, Great, Good, and Miss timing grades
- Live daily resonance and player totals
- Copyable share text with a score grid
- Inline splash view and expanded React game view
- App-install and moderator-post creation endpoints

## Technology

- [Devvit](https://developers.reddit.com/) for Reddit posts, users, Redis, and app hosting
- [React 19](https://react.dev/) for the client
- [Vite](https://vite.dev/) for builds
- [TypeScript](https://www.typescriptlang.org/) for type safety
- [Tailwind CSS 4](https://tailwindcss.com/) for styling
- [Hono](https://hono.dev/) for server routes
- Reddit Redis storage for daily totals and player counts

## Project Structure

- `src/client/splash.tsx`: Inline post view and launch button
- `src/client/game.tsx`: Expanded rhythm game UI and client logic
- `src/server/index.ts`: Hono server entry point
- `src/server/routes/api.ts`: Pulse score and daily statistics endpoints
- `src/server/routes/menu.ts`: Moderator menu actions
- `src/server/routes/triggers.ts`: App-install trigger
- `src/server/core/post.ts`: Custom Reddit post creation
- `src/shared/api.ts`: Shared API response types
- `devvit.json`: Reddit post, server, menu, form, and trigger configuration

## Requirements

- Node.js 24 or newer
- npm
- A Reddit account
- Access to Reddit's [developer platform](https://developers.reddit.com/)

## Local Setup

1. Clone the repository and enter the project directory.
2. Install dependencies:

   ```sh
   npm install
   ```

3. Log in to Devvit:

   ```sh
   npm run login
   ```

4. Start the Reddit playtest environment:

   ```sh
   npm run dev
   ```

The playtest command builds the app and opens a configured development subreddit. Changes to the client or server are rebuilt through the Devvit development workflow.

## Available Commands

- `npm run dev`: Start Devvit playtest mode
- `npm run build`: Build the client and server bundles
- `npm run test:types`: Run the TypeScript project build
- `npm run lint`: Lint TypeScript and TSX source files
- `npm run test:unit`: Run unit tests
- `npm run deploy`: Type-check, lint, and upload the app
- `npm run launch`: Upload and publish the app for review
- `npm run login`: Authenticate the Devvit CLI

## Deployment

Before review or release, run:

```sh
npm run test:types
npm run lint
npm run test:unit
npm run build
```

To upload and open publishing for review:

```sh
npm run launch
```

Confirm the app name, subreddit, menu entries, and server endpoints in `devvit.json` before launching.

## API Endpoints

- `GET /api/pulse`: Returns today's resonance, player count, and current username.
- `POST /api/pulse`: Records a score and returns the updated daily resonance and player count.
- `POST /internal/menu/post-create`: Creates a custom Reddit post for moderators.
- `POST /internal/triggers/on-app-install`: Creates a post when the app is installed.
