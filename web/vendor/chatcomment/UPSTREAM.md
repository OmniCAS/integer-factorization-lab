# ChatComment frontend source

Fixed upstream: ChatArch/ChatComment v0.4.0, commit dbff74efdc415b8ebd2d1a1232353f12603872ca.
Source: https://github.com/ChatArch/ChatComment/blob/dbff74efdc415b8ebd2d1a1232353f12603872ca/src/chatcomment/static/widget.js
Original widget SHA-256: a94ce3c2a62ce4121c074f22d6e6cc5e80a591e036da3a216fe7bebbfb861cfe.
Original widget.css SHA-256: 77dbfb4c27d31cce719a6e100474330f917e5d51d9e9db1133568532823b6f1d.
License: MIT, Copyright (c) 2026 ChatArch. See LICENSE.txt in this directory, which is published with the site.

Local browser-only adaptation: ES module mount export; local stylesheet URL; en/zh UI dictionary; locale option defaulting to en; returned setLocale updates UI without re-fetching or replacing the form or user comment content. The upstream refresh function and request paths, payloads, credentials and CSRF flow are retained. Unknown server errors are shown as untranslated text details after a localized generic message.

API: await mount({target, api, site, page, csrfEndpoint?, locale?}) returns {refresh, setLocale}. Only the frontend is vendored; no Python backend or package version is changed.

Copied unchanged from OmniCAS/riemann-claude-audit (src/vendor/chatcomment) on 2026-12-01.
