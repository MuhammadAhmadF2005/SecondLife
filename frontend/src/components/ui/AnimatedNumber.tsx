import { useEffect, useRef, useState } from 'react'
import { animate, useInView } from 'motion/react'
import { useReducedMotion } from '@/lib/hooks/useReducedMotion'

/** Counts up once when scrolled into view. Renders the final value for reduced motion. */
export function AnimatedNumber({ value, format, duration = 1.1 }: { value: number; format: (v: number) => string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '-40px' })
  const reduced = useReducedMotion()
  const [display, setDisplay] = useState(reduced ? value : 0)

  useEffect(() => {
    if (reduced) {
      setDisplay(value)
      return
    }
    if (!inView) return
    const controls = animate(0, value, { duration, ease: [0.25, 1, 0.5, 1], onUpdate: setDisplay })
    return () => controls.stop()
  }, [inView, value, duration, reduced])

  return (
    <span ref={ref} className="tabular" aria-label={format(value)}>
      <span aria-hidden>{format(display)}</span>
    </span>
  )
}
