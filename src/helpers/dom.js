const nodeMatchesSelector = (node, selector) => {
  if (!node) return false

  if (node.matches && node.matches(selector)) {
    return true
  }

  if (node.querySelector && node.querySelector(selector)) {
    return true
  }

  return false
}

export const hideSectionByTitle = (titleText) => {
  const sections = document.querySelectorAll("ytd-shelf-renderer.style-scope.ytd-item-section-renderer")
  const section = Array.from(sections).find(section => {
    const title = section.querySelector("#title")

    if (title) {
      return title.innerText.includes(titleText)
    } else {
      return false
    }
  })

  if (section) {
    section.classList.add("fy-invisible")
  }
}

// Every observer is tracked so that disabling the extension can stop all of
// them at once; otherwise they keep re-applying FY classes and DOM changes.
const activeObservers = new Set()

export const disconnectObservers = () => {
  activeObservers.forEach(observer => observer.disconnect())
  activeObservers.clear()
}

export const observeDOM = (obj, selector, callback) => {
  let observer = new window.MutationObserver(function (mutations) {
    if(mutations[0].addedNodes.length &&
      Array.from(mutations[0].addedNodes).some(node => nodeMatchesSelector(node, selector))) {

      callback()
    }
  })

  observer.observe(obj, {
    childList: true,
    subtree: true
  })

  activeObservers.add(observer)

  return observer
}

export const cleanUpFYClasses = () => {
  const currentFYBodyClasses = Array.from(document.body.classList).filter(className => className.startsWith("fy-"))

  currentFYBodyClasses.forEach(fyClassName => {
    document.body.classList.remove(fyClassName)
  })
}

// Reverts everything FY applied to the current page without a reload, so the
// page goes back to plain YouTube even when the reload does not happen.
export const teardownFY = () => {
  disconnectObservers()
  cleanUpFYClasses()

  document.querySelectorAll(".fy-logo-menu, .fy-review-reminder").forEach($el => $el.remove())
  document.querySelectorAll(".fy-invisible").forEach($el => $el.classList.remove("fy-invisible"))

  document.querySelectorAll("[data-fy-shorts-container]").forEach($el => {
    $el.removeAttribute("data-fy-shorts-container")
  })
}
