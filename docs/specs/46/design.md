# Design for #46: Add image support

This change adds no new screens. It changes one menu command, adds a native
file dialog, and adds drop and paste behaviour inside the editor.

## Menu

- **Insert → Image** keeps its label and position, between Link and Table.
  - Before: it inserted the placeholder text `![text](assets/image.png)`.
  - After: it opens the native open dialog.

## The "Insert Image" dialog (native)

- Title: `Insert Image`. macOS may not show it.
- Filter: `Images` (`png, jpg, jpeg, gif, webp, svg, avif, bmp`).
- The user can select more than one file.
- Cancel: nothing happens.
- Open: every chosen file is copied into `assets/`, and its link is inserted
  at the cursor. Several links are separated by a space.

## States

| State | What the user sees |
| --- | --- |
| Saved document | The image is inserted straight away and renders in rich view. |
| Untitled document | The usual Save dialog appears first. If the user cancels it, nothing happens. If the user saves, the image is inserted. |
| Settings open | Insert → Image, paste and drop do nothing. |
| Dragging image files over the editor | The cursor shows a copy indicator. Dropping inserts the images where they land. |
| Dragging non-image files | Same as now. |
| Error | The existing error banner shows one of these: |

Error messages:

- `Markus can only add PNG, JPEG, GIF, WebP, SVG, AVIF or BMP images.`
- `Images must be 50 MB or smaller.`
- `The image is empty.`
- `Can't save images: "assets" next to this document isn't a folder.`
- `Couldn't find a free image name.`

## Inserted Markdown

- File: `![lake view](assets/lake-view.jpg)`. The alt text is the original
  filename without its extension. The saved name has spaces and symbols
  replaced with `-`.
- Clipboard bitmap: `![Image](assets/image-20261221-093005.png)`.
- Collision: `assets/lake-view-1.jpg`, `-2`, and so on. Existing files are
  never replaced.

## User docs (README.md)

- In the "rendered editor" paragraph, replace the sentence "Pasted images are
  saved in an adjacent assets directory after the document has a file
  location." with a pointer to the new section.
- Add a section `### Images` after that paragraph, before
  "Document templates". It should say:
  - You can add an image four ways: paste a screenshot, paste or drop an
    image file onto the document, or choose **Insert → Image**.
  - Markus copies the image into an `assets` folder next to the document,
    creating it if needed, and inserts a relative link.
  - An untitled document must be saved first, and Markus asks for this.
  - Image files keep their format and their name, with spaces and symbols
    replaced by `-`. Screenshots are saved as `image-YYYYMMDD-HHMMSS.png`.
    If a name is taken, Markus adds `-1`, `-2` and so on. It never replaces
    a file.
  - Supported formats are PNG, JPEG, GIF, WebP, SVG, AVIF and BMP, up to
    50 MB each.
  - Pasting a file copied in Explorer or Finder depends on the system. If it
    doesn't work, drop the file or use Insert → Image.
- Keep the existing note in the recovery paragraph. It applies to all added
  images, so change "Images pasted into a saved document" to "Images added
  to a saved document".
