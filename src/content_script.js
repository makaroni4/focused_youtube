import {
  SETTINGS_COMMENTS_KEY,
  EXTENSION_ENABLED_KEY,
  INFINITE_SCROLL_KEY,
  SETTINGS_DESCRIPTION_KEY,
  SETTINGS_SHORTS_KEY,
  readStorageKeys,
  recordInstalledAtTimestamp
} from "@helpers/chrome-storage"

import "./style-overrides.css"

import {
  enableTheaterMode,
  clearTheaterModeCookie
} from "@helpers/youtube"

import {
  observeDOM,
  hideSectionByTitle,
  cleanUpFYClasses,
  teardownFY
} from "@helpers/dom"

import { browserAPI } from "@helpers/browser.js"

import { mountReviewReminder } from "@components/review-reminder"
import { mountLogoMenu } from "@components/logo-menu"
import { initHomePage } from "@helpers/pages/home-page"
import { initVideoPage } from "@helpers/pages/video-page"
import { initPlaylistPage } from "@helpers/pages/playlist-page"
import { initPlaylistsPage } from "@helpers/pages/playlists-page"
import { initHistoryPage } from "@helpers/pages/history-page"
import { initChannelPage } from "@helpers/pages/channel-page"
import { initSearchPage } from "@helpers/pages/search-page"
import { initSubscriptionsPage } from "@helpers/pages/subscriptions-page"

recordInstalledAtTimestamp()

// Marks the document as FY-enabled. Lives on <html> rather than <body> so that
// cleanUpFYClasses() on SPA navigation does not drop it; CSS rules that must
// stay applied across navigations are gated on it.
const FY_ENABLED_CLASS = "fy-enabled"

// The stylesheet hides <body> until we know whether FY is enabled, so rules
// gated on FY_ENABLED_CLASS never flash content on first paint.
const showPage = () => {
  document.body.style.display = "block"
}

// Safety net: if the storage read below fails or never calls back, show the
// page anyway rather than leaving YouTube blank. showPage() is idempotent.
setTimeout(showPage, 1000)

// Mirrors EXTENSION_ENABLED_KEY so async callbacks (timers, observers) can
// bail out once the user disables the extension on an already open page.
let fyEnabled = false

const initFY = () => {
  cleanUpFYClasses()

  enableTheaterMode()

  const pathname = window.location.pathname

  if (pathname === "/") {
    initHomePage()
  } else if (pathname === "/results") {
    initSearchPage()
  } else if (pathname === "/watch" || pathname.match(/\/live\/[\w-]+/)) {
    initVideoPage()
  } else if (pathname === "/feed/history") {
    initHistoryPage()
  } else if (pathname === "/feed/subscriptions") {
    initSubscriptionsPage()
  } else if (pathname === "/playlist") {
    initPlaylistPage()
  } else if (pathname === "/feed/playlists") {
    initPlaylistsPage()
  } else if (pathname.startsWith("/@") || pathname.startsWith("/channel")) {  // channel begins with /@ or /channel
    initChannelPage()
  }

  document.body.classList.add("fy-page")

  setTimeout(() => {
    if (fyEnabled) {
      mountReviewReminder()
    }
  }, 5000)
}

browserAPI.storage.onChanged.addListener((changes) => {
  for (let [key, { newValue }] of Object.entries(changes)) {
    if(key === SETTINGS_COMMENTS_KEY) {
      const $body = document.querySelector("body")

      if(newValue) {
        $body.classList.add("fy-watch-page--comments-visible")
      } else {
        $body.classList.remove("fy-watch-page--comments-visible")
      }
    }

    if(key === SETTINGS_DESCRIPTION_KEY) {
      const $body = document.querySelector("body")

      if(newValue) {
        $body.classList.add("fy-watch-page--description-visible")
      } else {
        $body.classList.remove("fy-watch-page--description-visible")
      }
    }

    if(key === INFINITE_SCROLL_KEY) {
      const $body = document.querySelector("body")

      if(newValue) {
        $body.classList.add("fy-results-page--infinite-scroll-enabled")
      } else {
        $body.classList.remove("fy-results-page--infinite-scroll-enabled")
      }
    }

    if(key === SETTINGS_SHORTS_KEY) {
      const $body = document.querySelector("body")

      if(newValue) {
        $body.classList.add("fy--shorts-visible")
      } else {
        $body.classList.remove("fy--shorts-visible")
      }
    }

    if(key === EXTENSION_ENABLED_KEY) {
      if(newValue) {
        enableTheaterMode()
      } else {
        fyEnabled = false
        clearTheaterModeCookie()

        // Revert FY changes right away instead of relying solely on the reload
        // below: background tabs only reload once a visibilitychange fires, which
        // is not guaranteed in every Chromium browser (reported on Dia, #86), and
        // until then the page stayed "focused".
        document.documentElement.classList.remove(FY_ENABLED_CLASS)
        teardownFY()
      }

      // When changing the extension state, we need to reload the page to properly
      // apply UI changes. That works terribly when we refresh 5 open YouTube tabs —
      // they start playing all at once. To mitigate that, we only reload
      // the current page and set the session flag to reload the page we can check
      // when opening another tab.
      if (document.visibilityState === "visible") {
        window.location.reload()
      } else {
        sessionStorage.setItem("fy_pending_reload", "true")
      }
    }
  }
})

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" &&
    sessionStorage.getItem("fy_pending_reload") === "true") {

    sessionStorage.removeItem("fy_pending_reload")
    window.location.reload()
  }
})

readStorageKeys([EXTENSION_ENABLED_KEY], (result) => {
  // Chrome calls back with no result when the read fails.
  const config = result || {}

  if(config[EXTENSION_ENABLED_KEY] || typeof(config[EXTENSION_ENABLED_KEY]) === "undefined") {
    fyEnabled = true
    document.documentElement.classList.add(FY_ENABLED_CLASS)
    showPage()

    initFY()

    mountLogoMenu()

    observeDOM(document.body, "ytd-shelf-renderer.style-scope.ytd-item-section-renderer", function () {
      hideSectionByTitle("For you")
      hideSectionByTitle("Latest posts from")
      hideSectionByTitle("Latest from")
      hideSectionByTitle("Popular today")
    })

    observeDOM(document.body, "ytd-topbar-logo-renderer#logo", function () {
      mountLogoMenu()
    })

    let currentUrl = window.location.href

    observeDOM(document.body, "*", function () {
      if (currentUrl !== window.location.href) {
        currentUrl = window.location.href

        initFY()
      }
    })
  } else {
    showPage()
    clearTheaterModeCookie()
  }
})
