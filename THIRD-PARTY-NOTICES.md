# Third-party notices and provenance

Checked on 2026-12-26. This is a record of what was found, not legal advice.

## Nothing here is bundled

This release contains no third-party program, library, font, image or video. The parts below are installed or supplied separately and keep their own licenses. The MIT License in this folder does not apply to them.

| Part | How it is used | License, as its publisher states it |
|---|---|---|
| [uxplay-windows](https://github.com/leapbtw/uxplay-windows) 2.0.0.1736 | Started as a separate program | GPL-3.0. Its license file also lists UxPlay (GPL-3.0), mDNSResponder (BSD 3-Clause and Apache-2.0) and GStreamer (LGPL). |
| [UxPlay](https://github.com/FDH2/UxPlay) | Inside uxplay-windows | GPL-3.0 or later, with parts under LGPL-2.1 or later and MIT |
| PlayFair, in UxPlay's `lib/playfair` | Inside uxplay-windows, for Apple's FairPlay | GPL-3.0. UxPlay's README says its legal status is unclear. |
| [GStreamer](https://gstreamer.freedesktop.org/) | Inside uxplay-windows. | LGPL |
| [Bonjour for Windows](https://developer.apple.com/bonjour/) 3.1.0.1 | Windows service that lets the iPhone find the PC | Proprietary, © Apple Inc. |
| Claude desktop app | Runs the page and gives it desktop access | Anthropic's terms |
| Node.js, .NET Framework compiler | Tests only | Their own licenses |

If you pass on a copy of uxplay-windows with this project, you take on the GPL's duties for that copy, including offering its source. This project avoids that by not including it.

## Where the source came from

- **Written with AI.** The page, helper, tests and drawings were written by Claude, Anthropic's AI model, at the direction of the project's owner. How copyright applies to AI-written work differs between countries and is not settled.
- **UxPlay and uxplay-windows.** Their source and documentation were read to learn which options they accept and how they send video. The helper uses their option names and file format. A separate experimental video harness is not distributed.
- **Claude's artifact interface.** The page uses the names and the permission block that Anthropic's artifact documentation sets.
- **Video headers in the tests.** The short hexadecimal strings in `tests/logic.test.mjs` came from generated test video made with x264. They are data, not x264 code.
- **Removed before release.** An earlier version loaded the Overpass font from Google and held one line copied from Anthropic's artifact guide, whose license was not stated. Neither is in this release.

No automated search for similar code was run.
