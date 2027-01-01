# Deskleaf

<img src="icons/tm.png" alt="TM" width="84" align="right">

Free documents, spreadsheets, presentations, snapshots and screen recordings that stay on your computer.
It opens and saves .docx, .xlsx and .pptx files. There is no account and nothing is uploaded.

Made for Windows PCs, not tested on other devices.

▶ [Watch the two-minute video on installing and using Deskleaf](https://youtu.be/JHaT_p4-ORc)

![Deskleaf home screen with Writer, Sheets, Slides and Snap](icons/home.png)

| Tool | What it does |
| --- | --- |
| Writer | Letters, reports and résumés |
| Sheets | Budgets and lists, with formulas and charts |
| Slides | Presentations with themes, animations and a presenter view |
| Snap | Pictures of your screen or of a whole scrolling page, with arrows, text and blur, and screen recordings with sound |

## Install

Open <https://aipowerunlimited-coder.github.io/PublicProjects/deskleaf/> in Microsoft Edge or Google Chrome and choose **Install Deskleaf**.
It then opens from the Start menu, works offline and updates itself.

To use it without installing, download this repository (Code > Download ZIP), unzip it and open `deskleaf/app/index.html`.
A downloaded copy does not update itself.

### Open files by double-clicking

Once installed, right-click a file in Windows, choose **Open with > Choose another app**, pick **Deskleaf** and then **Always**.
After that, files of that type open in Deskleaf when you double-click them. Windows asks once for each type.
This works for .docx, .xlsx, .pptx, .csv, .tsv, .txt, .html, .htm, .png, .jpg, .jpeg, .webp, .gif, .bmp, .mp4 and .webm.

## Languages

Menus, messages and the install page are available in English, Italian, Spanish, German, Hindi and Tamil. Deskleaf follows your browser's language; change it with the language button on the home screen. Your documents are never translated. Function names, fonts and the text inside templates stay in English.

The translations were made with AI and have not yet been checked by native speakers. If a text is wrong, please open an issue. The texts are in the `lang` folder.

## Snap: pictures and recordings of the screen

Choose **Deskleaf Snap** to take a picture, or **Record the screen** to make a video. The browser asks every time which screen, window or tab to share. For a whole screen you get three seconds to switch to what you want to show.

For a page longer than the screen, choose **Scrolling snapshot** and share that tab or window. Scroll down slowly to the end, come back to Deskleaf and press **Finish**. The parts are joined into one long picture. Deskleaf cannot scroll another page by itself. Moving pictures or pages that load while you scroll can leave a visible join.

There is no shortcut that works from inside other programs. Instead, press Windows+Shift+S in any program and then Ctrl+V in Deskleaf.

- **Hiding private details:** use **Cover up**. It replaces that part completely. **Blur** is weaker, because large or simple text can sometimes be guessed.
- **Before you share:** saved, copied and printed pictures contain only what you see. Deskleaf itself and its backup file still keep the whole original picture, so do not pass on a backup.
- **Recordings** are saved as .mp4 where the browser can make it, otherwise .webm. They are not part of the backup file, so save each one with **Save the video**.
- Recording other people may need their permission.

## Limits

No macros, tracked changes, footnotes, equations or editing together. It cannot open .doc, .xls or .ppt files.
Complex files can lose some formatting, so keep the original.

## How updates work

Every change on the `main` branch is built and published by GitHub Actions. Installed copies check for a new
version when they start, when they come back to the front and every hour. The new version is downloaded in the
background and switched on when no document is open in the window that found it. Every file is checked against its SHA-256 first.

## Develop

There are no packages to install. Run `node tools/build.mjs`, then serve the `_site` folder with any local web server.

After changing a text in `lang`, run `node tools/lang.mjs`.

## License

Free to use, read, download and share unmodified. Modified versions may not be published. See [LICENSE](LICENSE).

Deskleaf is an independent project, not connected with or endorsed by any company. Word, Excel and PowerPoint are trademarks of Microsoft.
