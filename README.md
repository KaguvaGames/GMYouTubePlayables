# GMYouTubePlayables

YouTube Playables for GameMaker: YouTube's official SDK in an HTML5 game, with functions that start with `ytgame_`.

- Start messages in the right order, pause and resume that really stop the game and its sound, YouTube's sound switch.
- Saves in the player's YouTube account: one at a time, sent at once on pause, never over a save that wasn't loaded.
- Language, scores, ads with and without a reward, opening videos and other playables, events and problem counts.
- Every callback runs exactly once. Nothing happens outside YouTube and on other platforms.
- A pretend mode, so that you can test without YouTube: `?ytgame_mock=1`.

[Guide](docs/GUIDE.md) with every function, YouTube's rules and how to send a game in. [Comparison](docs/COMPARISON.md) with Playgama's bridge. [Tests](TESTING.md).

## When to use it

**A good choice for:**

- A web game for YouTube Playables, with YouTube's saves, ads, scores, language and sound switch.
- Following YouTube's pause rule: the whole game and its sound stop, and the save is sent at once.
- Testing in your own browser first: a pretend mode answers without YouTube.

**Better with something else:**

- One web game for many portals at once: Playgama's bridge covers more sites with one set of functions.
- Developers YouTube hasn't accepted yet: Playables are by application, so a normal web export elsewhere is quicker.
- Anyone who needs a proven path: it was tested with a stand-in, never on YouTube itself, with real ads or on real phones.

## Tests

| Where | Result |
|---|---|
| HTML5, headless Edge on Windows: pretend mode | 61 passed, 0 failed |
| HTML5, headless Edge on Windows: pretend mode, requests fail | 16 passed, 0 failed |
| HTML5, headless Edge on Windows: strict stand-in for YouTube's SDK | 51 passed, 0 failed |
| HTML5, headless Edge on Windows: stand-in, requests fail without a reason | 16 passed, 0 failed |
| HTML5, headless Edge on Windows: stand-in, requests fail with a reason | 16 passed, 0 failed |
| HTML5, headless Edge on Windows: outside YouTube | 20 passed, 0 failed |
| Windows, macOS, Linux, Android, iOS: the functions do nothing there | not run |

**Not tried:** YouTube itself, its SDK Test Suite, real ads, real phones. Playables are open only to developers that YouTube has accepted, so this needs your account. YouTube's own script was read, and the stand-in used here was written from its public documentation.

<img src="docs/images/phone.png" width="240" alt="The demo on a phone-sized page"> <img src="docs/images/desktop.png" width="480" alt="The demo on a wide page">

## Support

GMYouTubePlayables is free, also in games that you sell (see the licence). If it helps your game, you can support Kaguva Games
on Ko-fi: https://ko-fi.com/kaguva. Tips pay for new extensions and test devices. They are never required.

## Licence

Free to use, also in games you sell: put "Uses GMYouTubePlayables by Kaguva Games" in the credits. See [LICENSE](LICENSE). YouTube's SDK isn't in this repository: the page loads it from YouTube, under YouTube's terms. This project isn't made or approved by YouTube or Google.
