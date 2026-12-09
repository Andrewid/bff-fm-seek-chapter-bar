# BFF.fm Seek & Chapter Bar

Adds a floating seek and chapter bar, delta skip buttons, clickable playlist timestamps, and a toggle control near the player bar on [BFF.fm](https://bff.fm) archive broadcasts.

## Features

* **Floating Seek & Chapter Bar (`#bff-custom-seek-bar`):** Displays `HH:MM:SS` playback progress (`elapsed / total`), delta skip buttons (`-30s`, `-10s`, `+15s`, `+30s`, `+60s`), and clickable track chapters extracted from the broadcast tracklist.
* **Clickable Playlist Timestamps:** Binds click-to-seek directly onto `.TracklistItem-timestamp` elements (`0′00″`, `20′27″`, `31′49″`, etc.) while keeping the playlist layout intact.
* **Active Track Highlighting:** Highlights and underlines the currently playing track's timestamp once playback starts (without highlighting tracks before playback begins).
* **Closeable Bar & Toggle Button:** Hide the bar with `×` and reopen it anytime via `#bff-seek-toggle-btn` near the player controls.

## Installation & Hosting

Install using a userscript manager such as [Violentmonkey](https://chromewebstore.google.com/detail/violentmonkey/jinjaccalgkegednnccohejagnlnfdag) from any of the following locations:

* **Greasy Fork:** [BFF.fm Seek & Chapter Bar](https://greasyfork.org/en/scripts/609886-bff-fm-seek-chapter-bar)
* **OpenUserJS:** [BFF.fm Seek & Chapter Bar](https://openuserjs.org/scripts/Drubuntu/BFF.fm_Seek_Chapter_Bar) (Author profile: [Drubuntu on OpenUserJS](https://openuserjs.org/users/Drubuntu))
* **GitHub:** Hosted in this repository 

## Notes & Limitations

* **Exact-second seeking:** Archive streams do not expose a direct, clean seek-to-second interface, so chapter and delta jumps step via the player's skip controls and archive caption clock (`.MusicPlayer-archiveMode .SourceInfo-caption`).
* **Landing slightly early:** Because seeking relies on fixed skip steps and asynchronous player/caption updates, jumping forward to a track can occasionally land a few seconds before the cue—often catching the lead-in or transition before the song starts.

## License

`AGPL-3.0-or-later` — Copyright (c) 2026, Drubuntu (`https://openuserjs.org/users/Drubuntu`)
