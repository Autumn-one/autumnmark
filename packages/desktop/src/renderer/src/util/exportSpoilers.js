/* global document */
(() => {
  for (const spoiler of document.querySelectorAll('article.markdown-body span.mu-spoiler')) {
    const body = spoiler.firstElementChild
    if (spoiler.childNodes.length !== 1 || !body?.matches('span.mu-spoiler-body') ||
        spoiler.closest('a, button, pre, code, .katex') ||
        body.querySelector('a, button, input, select, textarea, [tabindex], .mu-spoiler')) continue

    function show (expanded) {
      spoiler.setAttribute('aria-expanded', String(expanded))
      if (expanded) {
        spoiler.removeAttribute('aria-label')
        body.removeAttribute('aria-hidden')
      } else {
        spoiler.setAttribute('aria-label', 'Reveal hidden text')
        body.setAttribute('aria-hidden', 'true')
      }
    }

    function toggle (event) {
      event.preventDefault()
      event.stopPropagation()
      if (!event.repeat) show(spoiler.getAttribute('aria-expanded') !== 'true')
    }
    spoiler.setAttribute('role', 'button')
    spoiler.tabIndex = 0
    show(false)
    spoiler.addEventListener('click', toggle)
    spoiler.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') toggle(event)
    })
  }
})()
