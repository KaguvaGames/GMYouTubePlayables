# Playgama's bridge and YouTube Playables: what works

Tested on 2026-12-19: Playgama Bridge for GameMaker 2.5.0 (official release; its core 2.5.0 and 2.5.3 read as source), a small game built with GameMaker 2024.14.4.268 for HTML5, in headless Edge without any network. The page ran under the security rules that YouTube publishes, with a strict stand-in for YouTube's SDK. Nothing was sent to YouTube or Playgama.

| Part of YouTube's SDK | Playgama Bridge 2.5.0 | GMYouTubePlayables |
|---|---|---|
| Start as shipped | **Wrong**: the game never starts. The bridge waits for `ytgame`, but nothing in its page loads YouTube's SDK | Works: the SDK's script is put first in the page |
| `firstFrameReady`, then `gameReady` | Works, once the SDK's script is added by hand | Works; wrong order and repeats are prevented |
| `onPause` / `onResume` | **Partly**: a message only. Frames, music and timers go on until the game stops itself | Works: the whole game and its sound stop |
| `loadData` | **Partly**: a save that isn't JSON counts as empty, and the next save replaces it | Works, any text |
| `saveData` | **Partly**: sent at most every 5 s and not on pause, so the last seconds can be lost; reports success although the save failed | Works: at most 1 s apart, sent at once on pause, and reports what YouTube answered |
| Saves nowhere else | **Wrong**: writes to `localStorage` | Works |
| No page-visibility events | **Wrong**: two listeners of its own; GameMaker adds one more | Works: GameMaker's is kept out |
| `isAudioEnabled`, `onAudioEnabledChange` | Works as a message; the game must mute itself | Works: the game is muted |
| `getLanguage` | **Partly**: "pt-BR" arrives as "pt" | Works: the whole tag, and a helper that picks your language |
| `sendScore` | Works, after setting up a leaderboard in its config | Works |
| `requestInterstitialAd` | Works; a minimum wait between ads is on by default | Works |
| `requestRewardedAd` | Works | Works |
| `openYTContent` | **Partly**: only through its own panels, not from the game | Works |
| `logCoreEvent` (YouTube's preview) | Missing | Works |
| `logError`, `logWarning` | Missing | Works |
| Error types, SDK version | Missing | Works |
| YouTube's test suite (on localhost) | **Wrong** until the platform is forced in its config: it sees an unknown page | The page is ready for it; not tried, see TESTING.md |

About the bridge itself:

- The GameMaker part is under the MIT licence, the core is LGPL-3.
- No Playgama account is needed for these parts.
- Its page first loads the newest core from Playgama's server, not the version in the package. YouTube's rules block that; after the error it takes the copy in the game.
- On other sites it reports to Playgama's server every 30 seconds (device, session, errors). It leaves that out on YouTube.

## Decision

Our own extension. The bridge can be made to run on YouTube, but what YouTube checks before it accepts a game (pausing everything, saving only through YouTube, no page-visibility events) is missing or wrong there, and can't be put right from GML. For a game that goes to many other portals the bridge is still worth a look.
