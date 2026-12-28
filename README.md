# AIOPlaylist Manager

Turn an MDBList, IMDb or AniList list, such as a watch order, into a playlist on your own
AIOStreams or AIOMetadata server.

**[Open the tool](https://og-geez.github.io/AIOPlaylist-Manager/)**


- Keeps the list's order, including single seasons and episodes.
- Takes pasted IMDb links as well as lists.
- Shows what will be added, and lets you edit it, before anything changes.
- Updates the same playlist when your list grows.
- Manages the playlists you have: reorder, sort, remove, rename and delete.
- Backs playlists up to a file and restores them.
- One HTML file with no backend. Nothing to install.

**Status: early.** MDBList and IMDb imports, AIOStreams and AIOMetadata servers,
and Quick Connect on both have all worked with real data. AniList is the newest
part. That is still only a few setups, so please report problems.

## What you need

- An AIOStreams or AIOMetadata server with its Jellyfin API turned on. A regular
  Jellyfin server is not supported.
- A list: an MDBList link and your free MDBList API key, a CSV exported from
  IMDb, some IMDb links, or your AniList username.

## Quick start

1. **Open the tool** in your browser. If your server is on plain `http://` (and
   not on this computer), download `index.html` and open that file instead,
   because browsers stop an `https://` page from reaching it.
2. **Load your list.**
   - **IMDb file:** open your list on IMDb, choose **Export**, and pick the CSV.
   - **IMDb links:** paste links or tt numbers ([details](#pasting-imdb-links)).
   - **MDBList link:** paste the list link and your API key, then **Load list**.
   - **AniList:** type your username, then **Load lists** ([details](#anilist-lists)).
3. **Check your list.** Untick anything you don't want, and change which
   seasons or episodes a show adds in the **Episodes** column (`all`, `2`,
   `1:1-7 2:3`).
4. **Connect to your server** ([two ways](#connecting)).
5. Press **Check against server**. This only reads, and marks in red anything it
   could not find.
6. Name your playlist and press **Create playlist** (or **Update playlist**).

A preview of the file inside an app or on GitHub will not run it.

## Connecting

| | Quick Connect | API key |
| --- | --- | --- |
| Works with | AIOStreams and AIOMetadata | AIOStreams |
| You paste into the tool | the server address | the server address and a key |
| Access it gets | the profile you pick when you approve | administrator |

**Quick Connect.** Enter the server address, choose **Quick Connect**, press **Sign in with Quick
Connect**, and approve the code it shows:

- AIOStreams: in the configuration page, **Save & Install**, then **Jellyfin
  apps**.
- AIOMetadata: in the configuration page, under **Jellyfin**. For this server the
  address ends in `/jellyfin/` and your ID.

**API key (AIOStreams).** In the configuration page, go to **Save & Install**,
**Jellyfin apps**, **API keys**. Add a key, save your configuration, then copy
it. Enter the server address, choose **API key**, paste it and press **Connect**.

## Pasting IMDb links

Choose **IMDb links** and paste one link or tt number per line, in the order you
want them. For a show you can add seasons or episodes on the same line, such as
`tt1234567 Season 1 Ep. 1-3`. Titles show as numbers until you check them
against your server, which says which are movies and which are shows. To update
a playlist later, paste the list again.

## Choosing seasons and episodes on IMDb

Write it in the list item's description on IMDb, then export the list again. (You
can also edit the **Episodes** column in the tool, which does not change your
IMDb list.)

| Note | Adds |
| --- | --- |
| `Season 2` | all of season 2 |
| `Seasons 1-3` or `Seasons 1 to 3` | seasons 1, 2 and 3 |
| `Seasons 1, 2 and 4` | those seasons |
| `Season 1 Ep. 1-7` | episodes 1 to 7 |
| `Season 1 Ep. 2, 4, 6-8` | those episodes |
| `Season 1 Ep. 17-22 Season 2 Ep. 1-2` | both, in that order |
| no season mentioned | every aired episode, no specials |

Other text is ignored, including references such as "after Season 1". Codes such
as `S01E05` are not read. Rows that were hard to read are flagged in the preview.

## MDBList lists

Movies, shows, seasons and episodes are read in list rank order. A show adds
every aired episode unless you change its selection.

- MDBList numbers episodes as TMDB does. Where your server's episode title
  differs from the list's, the row is flagged so you can correct the number.
- Seasons and episodes name their show only by TMDB number, so the tool asks
  MDBList once per show for the IMDb number. This counts against your daily API
  limit.
- External lists (other sites' lists added to MDBList) are not supported.

## AniList lists

Choose **AniList**, type your username (or paste your profile link) and pick one
of your lists, including custom ones. No key or sign-in is needed, but only what
your public profile shows can be read.

- **Order:** release date (oldest or newest first), title, your score, or the
  date you added it.
- **Matching:** your server is asked for each AniList number directly, so your
  metadata addon has to understand them. Each entry adds that entry's episodes,
  so a later season is its own entry, as on AniList.
- Titles that are not released yet start unticked.
- A new playlist is named after the list, for example `AniList Watching`. To
  update it later, load the list again and press **Update playlist**.

## Updating and undoing

- Before an update replaces anything, you are shown what it adds and removes.
- Rows you untick and **Episodes** boxes you change are remembered for that list,
  in the same browser, and put back when you load it again.
- To update a playlist, load the list again, connect, and pick the playlist in
  the **Playlist** box. If one matches the name in **Name for a new playlist**,
  it is picked for you. Updating **replaces** what is in it, and asks you first.
- **Restore previous contents** puts back what the last update replaced. It
  still works after a reload, in the same browser, once you connect to the same
  server. It does not delete playlists the tool created.
- **Copy missing titles** appears after a check or update that could not find
  everything, and copies those rows with the reason.
- **Stop** halts a run. If a new playlist is left partly filled, press **Update
  playlist** to finish it.

## Managing playlists

Choose **My playlists** at the top, connect to your server and pick a playlist.

- **Move** an item by dragging its ≡ handle with a finger or mouse, with its
  arrows, or by typing a new position. Ticked items can be moved to the top or
  bottom together.
- **Sort** by title, release date, unwatched first, or reverse the order.
- **Remove** ticked items, or tick everything you have watched first.
- Moves, sorting and removals change nothing until you press **Save changes**,
  and **Restore previous contents** undoes the last save.
- **Rename** happens straight away. **Delete playlist** asks first and can't be
  undone. Neither touches your films or shows.
- An item your server has no details for at the moment shows as *Unknown item*
  and stays in the playlist unless you remove it.

**Backups.** **Download backup** saves the open playlist to a file, and **Back up
all playlists** (under **Backups**) saves every one. Restoring a file makes new
playlists and leaves the ones you have alone. A backup works on the same kind of
server it came from, and holds no address or key.

## Your keys and data

- Your browser talks only to your server, to MDBList for MDBList lists, to
  AniList for AniList lists, and to TMDB if you look up single episodes.
  Each key goes only to the service it belongs to.
- Keys and sign-ins are not saved. Closing or reloading the page forgets them.
- Your browser remembers the last server address, MDBList link, AniList
  username (with the list and order you picked) and playlist name, so you don't have to type them again. **Forget them** at the top of the
  page clears them. For an IMDb list it also keeps a few of the list's title
  numbers, so the name is only filled in for the same list. The last update is
  kept too, as item numbers, so it can be undone, and so are your ticks and
  **Episodes** changes for the last ten lists, by title number.
- An AIOStreams API key has administrator access. Remove it in AIOStreams when
  you no longer need it, or use Quick Connect.
- AIOStreams can't end a Quick Connect sign-in early. This page only forgets it.

## Something went wrong?

| Message | What to do |
| --- | --- |
| This page is on https and your server is on http | Download `index.html` and open it from your computer. |
| The server answers, but the browser was not allowed to read the reply (CORS) | A reverse proxy or login page in front of your server is the usual cause. |
| Could not reach the server | Check the address, that the server is running, and that this device can reach it. |
| Server answered 401 or 403 | Check the API key, or sign in with Quick Connect again. |
| This is a preview inside an app | Save the file and open it in a browser. |
| Skipped because of a server error | Try again later. Updating now would remove those shows from the playlist. |
| Your server has no episode list for this show | Look the title up in the **Debugger** to see what your server knows about it. |

For anything else, open **Debugger** at the bottom of the page and use **Copy
report**. It removes your API keys, server address and profile names, but
includes your list's titles and notes, so read it before posting it in an
[issue](https://github.com/og-geez/AIOPlaylist-Manager/issues).

## Limits

- A playlist holds 1,000 items, so a longer list is saved as several, named
  `Name (part 1)`, `Name (part 2)` and so on. Running it again updates them by
  name, even if the list has since shrunk. Parts no longer needed are reported,
  not deleted.
- Each item appears once.
- A show your server returns an error for is skipped and named. If you then
  replace a playlist, you are asked first, because that show's episodes would be
  removed from it.
- Single TV episodes in an **IMDb** list need a free TMDB API key, because the
  export does not say which show they belong to. The page asks for it when your
  list has any. It goes only to TMDB and is not saved. This has only been
  tested against a stand-in, not TMDB itself.
- On AIOMetadata, a movie your server has no details for is left out and
  reported. Season and episode numbers depend on its metadata settings, so check
  the preview.
- The tool relies on the item ID format of AIOStreams and AIOMetadata, which is
  internal and could change.

This product uses the TMDB API but is not endorsed or certified by TMDB.

## Development

The whole app is `index.html`; there is no build step. Browser tests that run
against stand-in servers are described in [tests/README.md](tests/README.md).

## License

[MIT](LICENSE)
