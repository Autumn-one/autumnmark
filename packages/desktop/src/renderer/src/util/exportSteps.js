/* global document */
(() => {
  for (const group of document.querySelectorAll('article.markdown-body div.mu-rich-group.mu-steps')) {
    const headings = group.querySelectorAll(':scope > div.mu-step-heading')
    if (headings.length < 2) continue
    for (const [index, item] of headings.entries()) {
      const toggle = item.firstElementChild
      const heading = toggle?.nextElementSibling
      if (!toggle?.matches('button.mu-step-toggle[type="button"][disabled]') ||
          toggle.getAttribute('data-step') !== String(index + 1) ||
          !heading?.matches('h1,h2,h3,h4,h5,h6')) continue
      toggle.setAttribute('aria-label', String(index + 1) + ' ' + heading.textContent.trim())
      toggle.disabled = false
      toggle.addEventListener('click', event => {
        event.preventDefault()
        const checked = toggle.getAttribute('aria-pressed') !== 'true'
        toggle.setAttribute('aria-pressed', String(checked))
        item.classList.toggle('mu-step-done', checked)
      })
    }
  }
})()
