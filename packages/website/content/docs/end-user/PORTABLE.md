# Portable mode

AutumnMark uses the folder specified by `--user-data-dir` first. Without that option, it looks for an existing `autumnmark-user-data` folder beside the executable. Otherwise it uses the [application data directory](APPLICATION_DATA_DIRECTORY.md), normally `%APPDATA%\autumnmark` on Windows.

## Keep settings beside the app on Windows or Linux

Exit AutumnMark and create the folder before starting the app. Keep your own documents outside the application's runtime folders such as `resources` and `locales`.

```
autumnmark-portable/
 ├── autumnmark (Linux) or autumnmark-editor.exe (Windows)
 ├── autumnmark-user-data/
 ├── resources/
 ├── THIRD-PARTY-LICENSES.txt
 └── ...
```

## Update or recover a portable Windows copy manually

Older versions still use their original updater when upgrading. If security software blocks the update or the app no longer starts, leave protection on and use a fresh copy.

1. Save your work if possible and close AutumnMark. Keep the old folder, including any `.autumnmark-update-*` and `backup` folders. Do not run files left in an interrupted update.
2. Back up your documents and the active settings folder described above.
3. Download the Windows x64 ZIP and `SHA256SUMS.txt` from the same [official release](https://github.com/Autumn-one/autumnmark/releases/latest). Compare the ZIP's SHA-256 with its entry in the checksum file. For example, run `Get-FileHash -Algorithm SHA256 -LiteralPath .\autumnmark-win-x64-0.32.16.zip` in PowerShell, substituting your downloaded filename. Stop if the values differ.
4. Extract the verified ZIP into a new empty folder. If you used a local `autumnmark-user-data` folder, copy it beside the new executable before opening the app. If you used `--user-data-dir`, keep the same option and path. Default Windows settings remain in place.
5. Start the new copy and check your settings and documents before removing anything from the old folder.
