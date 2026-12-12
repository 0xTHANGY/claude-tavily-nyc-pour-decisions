export async function auditContrast(page) {
  return page.evaluate(() => {
    const color = value => value.match(/[\d.]+/g)?.map(Number)
    const luminance = rgb => rgb.slice(0, 3).reduce((sum, channel, index) => {
      const value = channel / 255
      return sum + [0.2126, 0.7152, 0.0722][index] * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    }, 0)
    const ratio = (a, b) => {
      const values = [luminance(a), luminance(b)].sort((x, y) => y - x)
      return (values[0] + 0.05) / (values[1] + 0.05)
    }
    function backgrounds(element) {
      for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
        const style = getComputedStyle(ancestor)
        if (style.backgroundImage.includes('repeating-linear-gradient')) {
          return [...style.backgroundImage.matchAll(/rgba?\([^)]+\)/g)].map(match => color(match[0]))
        }
        const bg = color(style.backgroundColor)
        if (bg && (bg[3] ?? 1) === 1) return [bg]
      }
      return [[255, 255, 255]]
    }
    const failures = []
    let checks = 0
    function check(label, fg, bgs, threshold) {
      if (!fg || !bgs.length) return
      for (const bg of bgs) {
        checks++
        const result = ratio(fg, bg)
        if (result < threshold) failures.push(`${label}: ${result.toFixed(2)} < ${threshold}`)
      }
    }
    for (const element of document.querySelectorAll('body *')) {
      if (!element.getClientRects().length || element.closest('.sr-only')) continue
      const style = getComputedStyle(element)
      const large = parseFloat(style.fontSize) >= (Number(style.fontWeight) >= 700 ? 18.67 : 24)
      if ([...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim()) || element.matches('textarea')) {
        check(element.className || element.tagName, color(style.color), backgrounds(element), large ? 3 : 4.5)
      }
      if (element.matches('.timeline-bar, .legend i, .temp-segment, .milestone, .button, .filters button, textarea')) {
        const swatch = getComputedStyle(element, element.matches('.milestone') ? '::before' : null)
        const edge = parseFloat(swatch.borderTopWidth) ? swatch.borderTopColor : swatch.backgroundColor
        check(`UI ${element.className || element.tagName}`, color(edge), backgrounds(element.parentElement), 3)
      }
      if (element.matches(':focus-visible')) check('Focus ring', color(style.outlineColor), backgrounds(element.parentElement), 3)
    }
    return { checks, failures }
  })
}
