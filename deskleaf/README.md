# Deskleaf

Free documents, spreadsheets and presentations that stay on your computer.
It opens and saves .docx, .xlsx and .pptx files. There is no account and nothing is uploaded.

## Install

Open <https://aipowerunlimited-coder.github.io/PublicProjects/deskleaf/> in Microsoft Edge or Google Chrome and choose **Install Deskleaf**.
It then opens from the Start menu, works offline and updates itself.

To use it without installing, download this repository (Code > Download ZIP), unzip it and open `deskleaf/app/index.html`.
A downloaded copy does not update itself.

## Limits

No macros, tracked changes, footnotes, equations or editing together. It cannot open .doc, .xls or .ppt files.
Complex files can lose some formatting, so keep the original.

## How updates work

Every change on the `main` branch is built and published by GitHub Actions. Installed copies check for a new
version when they start, when they come back to the front and every hour. The new version is downloaded in the
background and switched on when no document is open in the window that found it. Every file is checked against its SHA-256 first.

## Develop

There are no packages to install. Run `node tools/build.mjs`, then serve the `_site` folder with any local web server.

## License

Free to use, read, download and share unmodified. Modified versions may not be published. See [LICENSE](LICENSE).

Not made by, endorsed by or connected with Microsoft. Word, Excel and PowerPoint are trademarks of Microsoft.
