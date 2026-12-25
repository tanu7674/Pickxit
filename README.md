# PikXit

A free passport, visa and OCI photo maker that runs in the browser: [pikxit.com](https://pikxit.com)

It finds the face, crops and resizes to the document's size, checks the result and makes a 4×6 inch print sheet. Photos are never uploaded, retouched or given a new background.

## Run it on your computer

There is nothing to install or build. You do need a local web server, because face finding doesn't work if you open `index.html` by double-clicking it.

```
python -m http.server 8000
```

Then open http://localhost:8000. On a Mac, use `python3`.

## Where things are

| Path | What it is |
|---|---|
| `index.html` | The whole tool: layout, styles and code |
| `models/face-mesh/` | Google's face-finding model, served from this site |
| `india-passport-photo/`, `oci-photo/`, … | Guide pages |
| `counter/` | Code and setup steps for the optional download counter |
| `assets/page.css` | Styles for the guide, privacy and terms pages |
| `assets/fonts/` | Instrument Sans, and Hind for Hindi, served from this site |

## Common changes

- **Colours:** change the variables at the top of the styles in `index.html`, and the same ones in `assets/page.css`.
- **Add a document:** add it to `SPECS` in `index.html`, with a link to the source of its size. If you don't have a source, leave it out.
- **Turn on the feedback form or chat:** fill in `formEndpoint` or `chatWorkerUrl` in `CONFIG` near the start of the script. Each one stays hidden until it has an address. Update `privacy.html` at the same time, because both send visitors' messages to another service.
- **Link to a document:** `/?country=IN&doc=oci` opens the tool with OCI chosen. `/?country=XX&w=35&h=45&kb=50` opens a custom size with a file limit.
- **Add a page:** copy a guide folder, give it its own title, description and canonical link, then add it to `sitemap.xml` and the page footers.

## Measuring use

Google Analytics (`G-G4Y4B8BFVW`) receives these events from pikxit.com. Local testing isn't counted.

| Event | When it is sent | Extra detail |
|---|---|---|
| `document_selected` | The country or document is changed | |
| `photo_added` | A photo opens | |
| `photo_checked` | The checks finish | `result`: `passed` or `needs_fixes` |
| `photo_failed` | A photo can't be used | `reason`: `no_face`, `cannot_open` or `model_not_loaded` |
| `photo_download` | The photo is saved | |
| `sheet_download` | The print sheet is saved | |
| `photo_feedback` | "Did you get the photo you needed?" is answered | `answer`: `yes` or `no` |

Every event also carries `photo_country` and `photo_document`. To see these details in reports, add each one as an event-scoped custom dimension in Google Analytics.
