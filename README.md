# Security Pulse

A security news dashboard that also teaches you what the news means. It collects advisories and articles, marks the flaws attackers are using right now, and explains each attack type in plain English. It is a static site on GitHub Pages with no backend.

## Features

- **News from 8 sources**, rebuilt every 3 hours.
- **Being attacked now:** the newest entries on CISA's Known Exploited Vulnerabilities list, with an "Actively exploited" label on matching articles.
- **Attack chance:** the EPSS estimate for articles that name a CVE.
- **Honest severity:** set only from a CVSS score, explicit wording or GitHub's rating. Anything else is "Unrated".
- **Story view:** tap a card to read it on this site, with a plain-English explanation and your next move. Save, share and arrow through stories.
- **Light and dark:** a switch in the left sidebar, starting from your device setting.
- **Daily chart:** flaws CISA added to its exploited list on each of the last 30 days.
- **Learn page:** attack types, a 4-stage roadmap and a glossary.
- **One filter row:** search, source, severity, "Exploited only" and "Saved", with active filters highlighted.
- **Severity at a glance:** counts sit with the alerts, and critical stories carry a strong colour label.

## Sources

| Source | Type |
|--------|------|
| The Hacker News | RSS |
| BleepingComputer | RSS |
| Krebs on Security | RSS |
| Dark Reading | RSS |
| SecurityWeek | RSS |
| WIRED Security | RSS |
| CISA Advisories | RSS |
| GitHub Advisories | API |
| CISA Known Exploited Vulnerabilities | JSON |
| FIRST EPSS | API |

## How it works

`scripts/build-data.mjs` fetches everything during the GitHub Action and writes `data/feed.json`. The browser only loads files from this site. If every source fails, the build stops and the previous deploy stays live.

## Run it locally

Needs Node 20 or newer. There are no packages to install.

```bash
node scripts/build-data.mjs   # fetch the latest data
node scripts/serve.mjs        # http://127.0.0.1:8077
npm test
```

## Deploy

1. In **Settings → Pages**, set the source to **GitHub Actions**.
2. Push to `main`. The workflow tests, builds the data and deploys.

## Customise

| To change | Edit |
|-----------|------|
| Sources | `RSS_SOURCES` in `scripts/build-data.mjs` |
| Tags and severity rules | `scripts/lib.mjs` |
| Explanations, roadmap, glossary | `content.js` |
| Colours, type, spacing | `tokens.css` and `styles.css` |

The design uses the Coral theme from [Hallmark](https://github.com/Nutlope/hallmark).

## Disclaimer

For education only. Check primary sources before acting. Practise only on systems you own or have written permission to test.

## License

MIT

---

Built for the [Orca Brain](https://github.com/unihemisphericorca/orca-brain) project.
