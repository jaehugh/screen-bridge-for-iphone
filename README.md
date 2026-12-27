# Screen Bridge for iPhone

See your iPhone's screen live in a window on your Windows PC, and record that window with any screen recorder.

Screen Bridge for iPhone is a single HTML file that runs as a Claude artifact with desktop access and installs as a Windows app. It starts a separate AirPlay receiver, takes the video from it and draws it in its own window. There is no server and no build step.

## Screenshots

Real Windows captures from the development build, cropped to show mirroring only. Personal widgets are hidden.

**Ready to cast**

![Screen Bridge on Windows showing the Ready to cast status and Start casting button](docs/screenshots/ready-to-cast.png)

**Live mirroring**

![Screen Bridge showing a mirrored iPhone with Fill the window and Stop casting controls](docs/screenshots/live-mirroring.png)

## What it does not do

- **No remote control.** You can't tap, type or control the iPhone from the PC.
- **No recording of its own.** Use the screen recorder you like.
- **No bundled receiver.** The receiver and Bonjour come from their own publishers. See [What you need](#what-you-need).
- **No use as an ordinary web page.** Opened in a normal browser, it only explains itself.

## What you need

| Part | Where it comes from |
|---|---|
| Windows 10 or 11 PC | |
| Claude desktop app, signed in | Anthropic. Your account must be able to create artifacts with desktop access. |
| uxplay-windows 2.0.0.1736 | [Its own project](https://github.com/leapbtw/uxplay-windows/releases/tag/2.0.0.1736), GPL-3.0. The program is not code signed, so Windows may warn you. |
| A Bonjour service | The winget package for the receiver also installs Apple's Bonjour. The receiver's own notes say it can supply the service itself. This app was tested with Apple's Bonjour 3.1.0.1. |
| iPhone on the same network as the PC | |

You can install the receiver yourself before you start:

```powershell
winget install --id leapbtw.uxplay --exact --version 2.0.0.1736 --source winget
```

Or press **Install** in the app, which runs winget for you and accepts the receiver's and Apple's license terms on your behalf. The app says so next to the button. Read the dependency terms before choosing Install.

## Set it up

1. Download this folder.
2. In the Claude desktop app, start a Code session in the folder.
3. Paste this message:

   ```text
   Please make me my own private copy of Screen Bridge for iPhone from the file index.html in this folder.

   1. Read all of it and tell me in a few lines what it does on my PC and whether you see anything unsafe.
   2. If it looks safe, create a new private artifact in my account titled "Screen Bridge for iPhone" from that file, unchanged.
   3. Declare its capabilities as {"desktop": {}}.
   4. Tell me how to open it in the Claude desktop app on Windows and choose Install as app.
   ```

4. Open the artifact in the Claude desktop app and choose **Install as app** from its menu.
5. Open Screen Bridge for iPhone from the Start menu and press **Turn on**. Claude asks whether the app may have full access to your computer. It needs this to start the receiver and write its few small files.

You need your own copy because Claude does not let an artifact with full computer access be shared publicly.

## Use it

1. Press **Start casting**. If Windows asks about network access, allow it on private networks.
2. On the iPhone, open Control Center, tap **Screen Mirroring** and pick the name shown in the app.
3. Press **Fill the window** so only the iPhone shows. Press Esc to come back.
4. In your screen recorder, pick the Screen Bridge for iPhone window.
5. Press **Stop casting** when you are done.

## Know before you use it

- **Full access is a lot of trust.** Claude has no smaller permission that covers starting programs. Read `index.html` before you allow it.
- **Sound plays through the PC** while you cast. If you hear nothing, check that the PC is not muted. To record sound, turn on computer audio in your recorder.
- **Anyone on your network may be able to connect** to the receiver while it is on. Use a network you trust and stop casting when you are done.
- **Public networks.** Windows often blocks casting when the network is set to Public. The app warns you but never changes network or firewall settings.
- **Protected video**, such as films in streaming apps, may show as black.
- **FairPlay.** The authors of UxPlay, which the receiver is built on, say the legal status of the library it uses for Apple's FairPlay is unclear. Decide for yourself whether to use it where you live.

## What it stores

Up to three files in `%USERPROFILE%\.screen-bridge`:

- `bridge.ps1`: the helper, copied out of `index.html`
- `view.txt`: the receiver options for the current cast
- `settings.json`: the receiver's location, only if you set one yourself

The app itself uploads nothing and saves no video. It reads the receiver's own settings to show the right name, and does not change them. It does not cover what Claude, Windows, the receiver or your recorder do.

To remove it, uninstall Screen Bridge for iPhone, uxplay-windows and Bonjour in Windows Settings, then delete that folder. Other programs may use Bonjour, so check first.

## How it works

1. The page writes the PowerShell helper to disk and starts it.
2. The helper opens a private named pipe and starts the receiver. The `UXPLAYRC` environment variable points the receiver to `view.txt`, which tells it to send video to the pipe instead of a window.
3. The receiver writes the iPhone's H.264 video into the pipe, one message per frame. The helper prints each frame as text.
4. The page decodes the frames with WebCodecs and draws them on a canvas.

The page also marks the video header as "frames arrive in order", because the decoder otherwise holds frames back and adds delay.

## Tests

You need Node.js 24 or later on Windows. There are no packages to install.

```powershell
node --test tests/logic.test.mjs tests/helper.test.mjs tests/package.test.mjs
```

- `logic.test.mjs`: status, connection and video handling
- `helper.test.mjs`: runs the real PowerShell helper with small stand-in receivers that it compiles with the .NET Framework compiler in Windows
- `package.test.mjs`: the release holds only the listed files, with no private details

## Not yet checked

A real iPhone was confirmed working in the version this release was cut from. This release has fewer parts and a new data folder, and has not itself been run with a real iPhone. These also need a check:

- installing from this folder in a different Claude account
- a full screen recording with picture and sound
- delay, long sessions and turning the phone, on a real iPhone
- other iPhone models and iOS versions, and Windows 10

## License

The original source here is under the [MIT License](LICENSE). It does not cover the receiver, Bonjour or anything else you install separately. See [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

iPhone, AirPlay, Bonjour and FairPlay are trademarks of Apple Inc. This is an independent project and has not been authorized, sponsored or otherwise approved by Apple Inc.
