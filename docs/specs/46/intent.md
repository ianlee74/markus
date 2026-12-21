# Intent for #46: Add image support

Source: the `sdlc:intent` comment on issue #46. Nobody has answered its open
questions, so this file records the defaults the spec uses. The owner can
override any of them when reviewing the spec PR.

## Summary

Finish image support in Markus. A user can get an image into a Markdown
document in four ways:

- paste a bitmap (for example a screenshot)
- paste an image file
- drop an image file
- choose a file from disk with **Insert → Image**

Every image is saved to an `assets` folder next to the document. The folder is
created if it doesn't exist. Markus picks the filename and inserts a relative
`![alt](assets/<name>)` reference.

## Type

Feature. Pasting a clipboard bitmap already works (`src/app.tsx` paste
handler and the `image` action in `desktop/main.ts`). The issue mainly asks
for a way to upload or choose an image file, which doesn't exist yet.

## Current behaviour

- Window `paste` handler: it runs only when `clipboardData.files` holds an
  `image/*` file. If the document is unsaved, it asks for a save first. It
  re-encodes the image to PNG on a canvas and calls the `image` action, which
  writes `assets/<uuid>.png` with flag `wx`. It then inserts
  `![Image](assets/<uuid>.png)`.
- **Insert → Image** (`src/editor.ts` `tasks.Image`) only inserts the
  placeholder `![…](assets/image.png)`.
- There is no drop handler.
- Every image is converted to PNG, which loses GIF animation and makes JPEGs
  bigger. UUID filenames are hard to read.

## Answers to the open questions (defaults adopted, not yet confirmed by the owner)

| Question | Decision |
| --- | --- |
| Filename scheme | Image files keep their original name, sanitized. Clipboard bitmaps are named `image-YYYYMMDD-HHMMSS.png` in local time. On a collision Markus adds `-1`, `-2`, … and never overwrites a file. |
| Keep format or convert to PNG? | Image files keep their original bytes and extension. Only raw clipboard bitmaps become PNG. |
| Unsaved documents | Same as now: Markus asks to save first. If the user cancels the save, nothing is inserted. |
| Drag-and-drop | In scope. It uses the same path as pasting a file. |
| Image already inside the document folder | Always copied into `assets/`, to keep things simple. |
| Alt text | The original filename without its extension. Clipboard bitmaps use `Image`. |

## Acceptance

- Pasting a screenshot into a saved document creates `assets/` if needed,
  writes a PNG and inserts a relative link. The image renders in rich view and
  the link is visible in source view.
- Pasting or dropping an image file copies it into `assets/` with the same
  format and extension.
- **Insert → Image** opens a file dialog filtered to images, copies the chosen
  file or files and inserts the links at the cursor.
- A name collision never overwrites an existing file.
- An unsaved document asks to be saved first.
