# Tianyi Yang · Academic Homepage

A bilingual academic homepage for GitHub Pages. The original site used [Jon Barron’s template](https://github.com/jonbarron/jonbarron_website). The current page uses semantic HTML, local assets and vanilla JavaScript. It includes no analytics.

## Edit your page

- Edit `profile.js` for the profile, links and photo. Keep the initial English content and profile metadata in `index.html` in sync for search engines and visitors with JavaScript disabled.
- Edit `index.html` for news, papers, projects, links and experience.
- To add a project, copy an `article.project` inside `#projects` and update its IDs, labels, links and bilingual description. Keep the subject near the center of the cover so it stays visible on phones. For a still cover, omit the video and its toggle.
- Project clips use muted inline H.264 with a matching first-frame image. Keep the video URLs in `data-src` and `data-small-src` so the browser only requests one size after the cover enters the viewport. Reduced motion, data saver and slow connections default to a still image with a play button.
- Add `featured` to a paper’s class list in `index.html` (e.g. `<article class="publication featured">`) for a pale apricot venue label with dark orange text and a light orange highlight under each line of the title. Remove `featured` to restore the regular style.
- Edit `style.css` for responsive layouts and typography.
- Edit `main.js` for navigation, language switching, BibTeX and GitHub stars.
- Edit `scene.js` to change the depth palette or point cloud projection.
- Edit `basketball.js` for the bouncing ball in the footer. It plays once on entry and again on click, tap or keyboard activation. Reduced motion skips the animation.

The TY mark is drawn with the same path in the navigation link and `favicon.svg`. Its orange dot and the basketball use the `--orange` accent in `style.css`.

Run `python3 -m http.server 8000 --bind 127.0.0.1` at the repository root and visit http://127.0.0.1:8000/ to preview all views. Browsers restrict canvas pixel access when opening separate files over `file://`.

With Playwright and Chrome installed, run `node --test tests/loading.cjs` against the running preview. The tests delay image transfers and simulate the GitHub API. They check signature playback, reduced motion, view switching and star count caching.

## Cover

The heading contains accessible text and an inline SVG with the complete hand-lettered name. Each group stores the outline, the centerline in `data-pen`, its length in SVG units, and the start and duration in milliseconds. The inline script paints the pen movement on a temporary 2D canvas. It removes the canvas when the name is complete, leaving the original SVG visible. A changed profile name uses the text heading.

The intro waits up to 450 ms for the cover to decode. A small preview is embedded in `style.css`. Opening a link to a section defers the handwriting until the visitor sees the cover. Leaving the cover or hiding the tab pauses playback. Click the name or focus it and press Enter to replay. With reduced motion the signature stays still until explicitly activated.

The landscape is original artwork made with OpenAI image generation. Keep the preloaded `assets/horizon.avif`, its `assets/horizon.webp` fallback and the preview in sync. [Depth Anything V2 Small](https://huggingface.co/onnx-community/depth-anything-v2-small) supplied the offline relative depth estimate in `assets/distance.png`. The two alternate views illustrate the same fictional landscape. They use relative distances for visualization only. To change the landscape, regenerate its depth map with the same framing, storing near pixels as light grayscale values and far pixels as dark values. The browser fetches the lossless `assets/distance.webp` copy on intent to switch views and builds the point cloud on its first use.

The portrait and paper thumbnails use responsive image candidates. Update both the small and full-size images when replacing a figure. Star counts refresh near the publications section and reuse recent values for four minutes.

[Manrope](https://github.com/google/fonts/tree/main/ofl/manrope) is self-hosted under the [SIL Open Font License](assets/OFL.txt).

## Publish

Repository: `young-tianyi/young-tianyi.github.io`

In **Settings → Pages**, choose **Deploy from a branch → main → / (root)** and save.

Website: https://young-tianyi.github.io/

## Sources and credits

- [DC-SLAM](https://depthcore-intelligence.github.io/dc-slam/) uses the [DepthCore logo for dark backgrounds](https://depthcore-intelligence.github.io/dc-slam/assets/depthcore-dark.svg?v=serif2) and a cropped, looped excerpt of the [Courtyard sequence](https://depthcore-intelligence.github.io/dc-slam/media/courtyard-full.mp4). The still cover is its first frame. The underlying [LaMAria dataset](https://lamaria.ethz.ch/slam_datasets) is by Krishnan et al., ICCV 2025 ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).
- OmniNavBench: https://github.com/AutoLab-SAI-SJTU/OmniNavBench
- Drive3R: https://arxiv.org/abs/2610.15112
- DriveVerse: https://arxiv.org/abs/2612.17071
- OpenDepth: https://arxiv.org/abs/2610.17610

Paper thumbnails are sourced from their respective papers. The OmniNavBench thumbnail uses the teaser (Figure 1) extracted from https://arxiv.org/pdf/2605.09441. Layout references: https://jonbarron.info/ and https://ericaire.github.io/.


## Institution marks

- Peking University: official seal from https://www.pku.edu.cn/pku_logo_red.png
- BUPT: official identity header from https://vi.bupt.edu.cn/images/logo1.png; the seal is displayed using CSS framing, preserving the original asset.
- AutoLab: official organization avatar from https://github.com/AutoLab-SAI-SJTU (https://avatars.githubusercontent.com/u/219082940?v=4), edited to remove the black background and saved as `autolab-logo-transparent.png`.
- VCL Lab: the logo from the user-selected reference https://chang-xinhai.github.io/images/experience/webp/VCL.webp.

- DepthCore: owl logo supplied by Tianyi Yang, served in WebP from `depthcore-generated.png`.
- DiDi Voyager: orange symbol extracted from the official DiDi vector identity, https://website.didiglobal.com/dist/media/logo-en.cdc5b041.svg; original symbol geometry and colors retained in `didi-logo.svg`.

## Publication resources

- OmniNavBench project and leaderboard: https://huggingface.co/spaces/Sun-Season/omni-nav-bench (live app: https://sun-season-omni-nav-bench.static.hf.space/index.html); dataset: https://huggingface.co/datasets/AutoLab-SJTU/OmniNavBench.
- Drive3R [project](https://young-tianyi.github.io/Drive3R/), [code](https://github.com/AutoLab-SAI-SJTU/Drive3R) and [model weights](https://huggingface.co/Young857/Drive3R).
- DriveVerse [project](https://young-tianyi.github.io/driveverse/), [code](https://github.com/young-tianyi/driveverse) and [Final90 dataset](https://huggingface.co/datasets/Young857/DriveVerse-Final90). The thumbnail uses the project’s [Figure 1](https://young-tianyi.github.io/driveverse/assets/teaser.webp).
- OpenDepth code: https://github.com/zmkshakespar/OpenDepth. Its project-page link is intentionally omitted at the author's request.

## Profile illustration

`portrait-sketch.png` was created with the built-in image generation tool from a photograph supplied by Tianyi Yang. Final prompt: simplify the portrait into minimal black line art on white, keeping the glasses, tousled hair, red T-shirt, three-quarter pose, slight smile and thumbs-up; use black hair and flat red clothing, sparse facial and hand contours, no dormitory background, text or watermark, with a square composition suitable for circular cropping. The original photograph is not included in this repository.

An earlier avatar was `portrait-color-v2.png`, revised with the built-in image generation tool at Tianyi Yang's request: preserve the original face proportions and natural expression with less beautification, use the earlier colored drawing style, and keep the foreground thumbs-up deliberately blurred like the reference photograph. `portrait-sketch.png` is the previous unused variant.

The active portrait in `assets/portrait.webp` is a compressed copy of `portrait-selected.png`, the colored illustration selected and supplied by Tianyi Yang. The original file remains available. The earlier portrait files are unused variants.

## GitHub star counts

Each publication code link shows its repository star count. The browser checks GitHub’s public repository API when the page opens, regains focus, or reconnects, and every four minutes while visible. A short cooldown prevents duplicate requests when browser events fire together. Saved counts appear immediately and remain visible if a check fails. The hover text shows when the displayed count was last checked.
