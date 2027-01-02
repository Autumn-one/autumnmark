/* global document, window */
// This file runs in the exported document, without the editor or its dependencies.
(() => {
  const reveal = new Map()
  let serial = 0

  for (const group of document.querySelectorAll('.markdown-body .mu-export-tabs')) {
    const panels = [...group.querySelectorAll(':scope > .mu-export-panel')]
    const headings = panels.map(panel => panel.firstElementChild)
    if (!panels.length || !headings.every(h => h?.matches('h1,h2,h3,h4,h5,h6'))) continue

    const bar = document.createElement('div')
    bar.className = 'mu-export-tablist'
    bar.setAttribute('role', 'tablist')
    const tabs = headings.map((heading, index) => {
      const tab = document.createElement('button')
      tab.type = 'button'
      tab.textContent = heading.textContent.trim() || String(index + 1)
      tab.setAttribute('role', 'tab')
      bar.append(tab)
      return tab
    })

    function select (index) {
      for (const [i, tab] of tabs.entries()) {
        tab.tabIndex = i === index ? 0 : -1
        tab.setAttribute('aria-selected', String(i === index))
        panels[i].classList.toggle('is-active', i === index)
      }
    }

    for (const [index, tab] of tabs.entries()) {
      const panel = panels[index]
      do {
        serial++
      } while (document.getElementById('am-tab-' + serial) || document.getElementById('am-panel-' + serial))
      tab.id = 'am-tab-' + serial
      panel.id = 'am-panel-' + serial
      tab.setAttribute('aria-controls', panel.id)
      panel.setAttribute('role', 'tabpanel')
      panel.setAttribute('aria-labelledby', tab.id)
      panel.tabIndex = 0
      reveal.set(panel, () => select(index))
      tab.addEventListener('click', () => select(index))
      tab.addEventListener('keydown', event => {
        const next = {
          ArrowLeft: (index + tabs.length - 1) % tabs.length,
          ArrowRight: (index + 1) % tabs.length,
          Home: 0,
          End: tabs.length - 1
        }[event.key]
        if (!Number.isInteger(next)) return
        event.preventDefault()
        select(next)
        tabs[next].focus()
      })
    }
    group.prepend(bar)
    select(0)
  }

  function followAnchor () {
    // On first load the browser may not have assigned :target yet.
    const fragment = window.location.hash.slice(1)
    if (!fragment) return
    let target
    try {
      target = document.getElementById(decodeURIComponent(fragment))
    } catch {
      target = document.getElementById(fragment)
    }
    if (!target) return
    let panel = target.closest('.mu-export-panel')
    if (!panel) return
    const destination = panel.firstElementChild === target ? panel.parentElement : target
    while (panel) {
      reveal.get(panel)?.()
      panel = panel.parentElement.closest('.mu-export-panel')
    }
    destination.scrollIntoView()
  }

  window.addEventListener('hashchange', followAnchor)
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]')
    if (link && link.hash === window.location.hash) followAnchor()
  })
  followAnchor()
})()
