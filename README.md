# ha-kubernetes-card

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-kubernetes-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-kubernetes-card/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-kubernetes-card/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-kubernetes-card/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-kubernetes-card/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-kubernetes-card/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-kubernetes-card)](https://github.com/juju35/ha-kubernetes-card/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-kubernetes-card/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/images/icon.svg" alt="Kubernetes Card" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-kubernetes-card">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

<p align="center">
  <a href="https://kubernetes.io"><img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/images/kubernetes.svg" alt="Kubernetes" height="48"></a>
</p>

A **Kubernetes cluster** at a glance in Home Assistant, **what is wrong first**: the pods that fail and **why, in plain words**, the workloads short of copies, the jobs that failed, then the nodes with their pods and their load. When all is well, the card says so.

It works on top of either of the two Kubernetes integrations, and finds your cluster by itself.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-kubernetes-card&category=plugin)

| Card | Type | What it shows |
|---|---|---|
| [Kubernetes Card](#kubernetes-card) | `custom:kubernetes-card` | What fails, the nodes with their pods, the namespaces |
| [Kubernetes Mini Card](#kubernetes-mini-card) | `custom:kubernetes-mini-card` | The state of the cluster and the first problem, with a zoom to the full card |

| Kubernetes Card | Kubernetes Mini Card |
|---|---|
| <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/card-dark.png"><img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/card.png" alt="Kubernetes card" width="400"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/mini-card-dark.png"><img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/mini-card.png" alt="Kubernetes mini card" width="380"></picture> |

## Features

- Visual editor for both cards; options left at their default are kept out of the YAML
- Light and dark themes, `prefers-reduced-motion` honoured (everything stays still)
- French, English, German, Spanish, Serbian (Cyrillic and Latin), Italian, Dutch, European Portuguese, Polish, Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian and Greek
- No external dependency: the header and the icons are drawn in SVG

### Kubernetes Card

- **Pods that fail**, with the reason in plain words and the word of Kubernetes beside it: out of memory, image not found, no node with enough room, incomplete configuration… and how many restarts, or for how long it has been waiting
- **What needs a look**: a workload short of copies or whose update is stalled, a job that failed in the last 24 hours, a certificate, a volume, a pod that keeps restarting
- **The nodes**: processor and memory, a box per pod (ready, of the system, waiting, failing), memory or disk under pressure, a node that takes no new pod
- **The namespaces**, folded: workloads ready, processor and memory used, those with a problem first
- A click opens the entity in Home Assistant. The card only reads: it changes nothing in the cluster
- The header follows the cluster: a calm sea when all is well, a container on fire when something fails, the load of the nodes on the monitor

### Kubernetes Mini Card

- The same header, and one line for the first problem. Nothing under it when all is well
- A detail button that unfolds the full card; a click anywhere outside folds it back

## Supported integrations

| Integration | What the cards show |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/images/kubernetes.svg" alt="" width="16"> [Kubernetes by tibuntu](https://github.com/tibuntu/homeassistant-kubernetes) | Everything above |
| <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/images/kubernetes.svg" alt="" width="16"> [Kubernetes by Adi146](https://github.com/Adi146/home-assistant-kubernetes) | Nodes, pods, deployments and daemon sets. It gives neither the load of the nodes nor the jobs, the certificates and the volumes |

## Prerequisites

- Home Assistant 2026.11 or later
- One of the integrations above, with the sensors of its pods and of its nodes enabled
- For the processor and the memory: [metrics-server](https://github.com/kubernetes-sigs/metrics-server) in the cluster

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-kubernetes-card&category=plugin)

Then click **Install**, and reload your browser when the Marketplace asks you to.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-kubernetes-card` — Category: **Dashboard** (Lovelace)
3. Open **Kubernetes Card** and click **Install**
4. Clear your browser cache and refresh

The Marketplace registers the dashboard resource for you (`/local/community/ha-kubernetes-card/kubernetes-card.js`); the single file provides both cards.

### Manual

1. Download `kubernetes-card.js` and the `kubernetes-card.i18n.*.js` translation files from the [latest release](https://github.com/juju35/ha-kubernetes-card/releases/latest)
2. Copy them all to `/config/www/` (without the translation files, the cards show in English)
3. Go to **Settings → Dashboards → ⋮ → Resources** → Add resource:
   - URL: `/local/kubernetes-card.js`
   - Type: **JavaScript Module**
4. Clear your browser cache and refresh
<!-- ha-marketplace:exclude-end -->

## Configuration

### Visual editor

Edit a dashboard, click **Add card** and search for **Kubernetes Card** or **Kubernetes Mini Card**. The mini card's editor also has the full card's options, used by its unfolded view. `exclude` and `system_namespaces` are set in YAML only.

### Minimal

```yaml
type: custom:kubernetes-card
```

```yaml
type: custom:kubernetes-mini-card
```

### Full options

```yaml
type: custom:kubernetes-card
cluster: 1a2b3c4d5e6f
title: Homelab
show_title: true
show_subtitle: true
show_nodes: true
show_namespaces: true
exclude:
  - sandbox
system_namespaces:
  - storage
illustration: true
illustration_theme: auto
language: en
```

### Options reference

| Option | Card | Default | Description |
|---|---|---|---|
| `cluster` | both | the first cluster | The cluster shown, when there are several: the id of its device (chosen by name in the editor) |
| `title` | both | name of the cluster | Card title |
| `show_title` | both | `true` | Show the title in the header; the status pill stays |
| `show_subtitle` | both | `true` | Show the line under the title (nodes, pods) |
| `show_nodes` | both | `true` | The nodes and their pods |
| `show_namespaces` | both | `true` | The namespaces |
| `exclude` | both | — | **YAML only.** Namespaces left out everywhere: a list of names |
| `system_namespaces` | both | — | **YAML only.** Namespaces shown as the system's, besides `kube-*` and the usual ones (storage, network, certificates…) |
| `illustration` | both | `true` | The illustrated header; `false` for a classic header with a round icon |
| `animations` | both | `true` | The animations and the transitions: `false` stops everything that moves in this card, as the reduced motion setting of the system does for all of them |
| `illustration_theme` | both | `auto` | `auto` (night with a dark theme, day with a light theme), `day` or `night` |
| `zoom` | mini | `true` | Detail button at the top right: unfolds the full card and back (`false` removes it) |
| `language` | both | Auto | Force language: `en`, `fr`, `de`, `es`, `sr`, `sr-Latn`, `it`, `nl`, `pt`, `pl`, `ro`, `da`, `sv`, `bg`, `ru`, `uk`, `hu`, `sk`, `cs`, `sl`, `lv` or `el` |

## Screenshots

### Animations

A 6-second loop. With `prefers-reduced-motion`, everything stays still.

All is well:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/banner.gif" alt="header animation, all is well" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/banner-dark.gif" alt="header animation, all is well, dark theme" width="400"> |

Pods fail:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/banner-failing.gif" alt="header animation, pods fail" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/banner-failing-dark.gif" alt="header animation, pods fail, dark theme" width="400"> |

### Kubernetes Card

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/card.png" alt="kubernetes card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/card-dark.png" alt="kubernetes card, dark theme" width="400"> |

All is well:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/card-healthy.png" alt="kubernetes card, all is well" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/card-healthy-dark.png" alt="kubernetes card, all is well, dark theme" width="400"> |

The namespaces unfolded, without the nodes (`show_nodes: false`):

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/card-namespaces.png" alt="kubernetes card, the namespaces" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/card-namespaces-dark.png" alt="kubernetes card, the namespaces, dark theme" width="400"> |

Classic header (`illustration: false`):

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/card-classic.png" alt="classic header" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/card-classic-dark.png" alt="classic header, dark theme" width="400"> |

### Kubernetes Mini Card

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/mini-card.png" alt="mini card" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/mini-card-dark.png" alt="mini card, dark theme" width="380"> |

All is well:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/mini-card-healthy.png" alt="mini card, all is well" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/mini-card-healthy-dark.png" alt="mini card, all is well, dark theme" width="380"> |

Unfolded with its detail button (top right; click it again or anywhere outside the card to go back):

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/mini-card-zoom.png" alt="mini card unfolded" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-kubernetes-card/main/screenshots/mini-card-zoom-dark.png" alt="mini card unfolded, dark theme" width="400"> |

## How it works

### What counts as a failure

A pod fails when one of its containers cannot start, keeps crashing or ended on an error, when no node can take it, or when its node is lost. A pod that starts is *waiting*; one that ended its work (a job) is left out. A node needs a look when a pressure is reported, above 90 % of processor or memory, or when it takes no new pod.

### A workload and its pod

When a workload is short of copies because of a pod already listed as failing, it is not told twice, unless its update is stalled.

### Trademarks

Kubernetes is a registered trademark of The Linux Foundation; this project is not affiliated with it. The cluster of the screenshots is fictional.

## Development

```bash
npm install
npm run build        # bundles src/ into dist/kubernetes-card.js and stamps the version of package.json
npm run check        # builds and checks the bundle (run in CI)
npm test             # unit tests, and the browser layout tests (Chromium through Playwright)
npm run screenshots  # renders the cards with mock data (scripts/screenshots/mock.mjs) into screenshots/, and the animation GIFs (needs ffmpeg)
```

The source is split into ES modules under `src/` (entry `src/index.js`); `npm run build` assembles them (`scripts/bundle.mjs`) into the single file the Marketplace serves.

`dist/` is not committed: `npm run build` creates it locally, CI builds it on every push, and the release workflow attaches the built file to the release, which is where the Marketplace installs it from. The **Screenshots** workflow renders the captures again on every pull request that changes the sources and commits them to its branch.

### Releasing

1. Bump `version` in `package.json` (and `package-lock.json`)
2. Add a `## <version>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-kubernetes-card/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it builds the card, creates the tag and the GitHub release with the changelog section as notes, and attaches `kubernetes-card.js` and its translation files

## Translations

The cards follow the language of Home Assistant. Currently supported:

| Language | Code |
|---|---|
| Français | `fr` |
| English | `en` |
| Deutsch | `de` |
| Español | `es` |
| Српски (Serbian, Cyrillic) | `sr` |
| Srpski (Serbian, Latin) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (Portugal) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-kubernetes-card/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
