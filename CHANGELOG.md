# Changelog

## 1.1.0 - 2027-01-01

### Features
- **`animations: false`**: stops everything that moves in one card, its animations and its transitions, and keeps its states and its buttons. In YAML and in the visual editor, for the full card and the mini card. Nothing changes without it, and the reduced motion setting of the system still stops them everywhere.

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.

## 1.0.2 - 2026-12-27

### Fixes
- With the classic header (`illustration: false`), a page scrolled to its end no longer moves up when the card is drawn again.

## 1.0.1 - 2026-12-24

### Fixes

- French, Spanish, Portuguese, Italian and Romanian: a single copy ready is no longer told in the plural

## 1.0.0 - 2026-12-24

### Features

- First version: `custom:kubernetes-card` and `custom:kubernetes-mini-card`, for the two Kubernetes integrations of Home Assistant, the cluster found by itself
- Pods that fail first, with the reason in plain words, the restarts or the wait
- Workloads short of copies or stalled, failed jobs, certificates, volumes and pods that keep restarting
- Nodes with a box per pod, their processor, their memory and what puts them under pressure
- Namespaces with their workloads ready and what they use
- Illustrated container ship header that follows the cluster, by day and by night
