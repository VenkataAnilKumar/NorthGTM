| System                       | File                                 |
| ---------------------------- | ------------------------------------ |
| Windows 11 (x64)             | `NorthGTM-{version}-windows-x64.exe` |
| macOS 15+, Apple silicon     | `NorthGTM-{version}-mac-arm64.dmg`   |
| macOS 15+, Intel             | `NorthGTM-{version}-mac-x64.dmg`     |
| Ubuntu 22.04 and 24.04 (x64) | `NorthGTM-{version}-ubuntu-x64.deb`  |

## Install

- **Windows.** NorthGTM isn't signed yet, so Windows warns about it. In
  **Windows protected your PC**, select **More info**, then **Run anyway**. If
  **Smart App Control** blocks it, this installer can't be used on that
  computer: Windows has no way to allow one app.
- **macOS.** NorthGTM isn't signed yet, so macOS blocks it the first time. Open
  it once and close the message. Within an hour, go to **System Settings** >
  **Privacy & Security**, scroll to **Security** and select **Open Anyway**,
  then enter your login password. Do this again after each update.
- **Ubuntu.** Open the file with **App Center** and select **Install**. Or run
  `sudo apt install ./NorthGTM-{version}-ubuntu-x64.deb` in its folder.

To check a download, compare its SHA-256 with `SHA256SUMS.txt`:

- Windows (PowerShell): `Get-FileHash NorthGTM-{version}-windows-x64.exe`
- macOS: `shasum -a 256 NorthGTM-{version}-mac-arm64.dmg`
- Ubuntu: `sha256sum NorthGTM-{version}-ubuntu-x64.deb`

## What changed

New features, fixes and known limits: [release notes](https://github.com/VenkataAnilKumar/NorthGTM/blob/v{version}/docs/guides/release-notes.md).
Then follow [Set up GTM](https://github.com/VenkataAnilKumar/NorthGTM/blob/v{version}/docs/guides/getting-started.md#set-up-gtm-on-home).
