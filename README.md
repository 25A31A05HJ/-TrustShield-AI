# TrustShield AI
One web app combining **DeepFake Hunter** (identity fraud detection) and **VoiceGuard** (voice scam detection).
Plain HTML, CSS and JavaScript. No build step, no server, no API keys.

## Deploy on Netlify (drag and drop)
1. Unzip the project.
2. Sign in at https://app.netlify.com and open https://app.netlify.com/drop
3. Drag the whole `trustshield` folder onto the page.
4. Open the https link Netlify gives you.

From GitHub instead: push the folder's contents to a repository, choose "Import from Git" in Netlify,
leave the build command empty and set the publish directory to `.`

## Run on your computer
    cd trustshield
    python -m http.server 8000
Then open http://localhost:8000 (opening index.html by double-click will not load the face model).

## Features and problem statement mapping
| Requirement | Where |
|---|---|
| Detect manipulated faces and videos | Face & Video page |
| Identify suspicious KYC videos | Face & Video page (framing, blinking) and Live KYC page (random challenges) |
| Analyse facial inconsistencies | Sharpness, skin texture, colour, shape stability, flicker |
| Authenticity confidence score | Every result card |
| Analyse voice recordings | Voice page (upload or record) |
| Detect synthetic voice manipulation | Pitch, jitter, shimmer, noise, frequency range, pauses |
| Identify impersonation patterns | Scam-language check and genuine-sample comparison |
| Evidence for human review | Report page: combined risk, decision, notes, PDF, JSON |

## How it works
Face detection uses the bundled face-api model (MIT licence, see vendor/). The scores come from hand-set
rules on measurements. **This is a prototype screening tool, not a trained deepfake or voice-clone
classifier.** Its accuracy has not been measured on a labelled dataset.

The login is for demonstration: accounts live in the visitor's browser and do not protect any server data.

## Future scope
Train a classifier on FaceForensics++ (faces) and ASVspoof (voice), serve it from an API, and use real authentication.
